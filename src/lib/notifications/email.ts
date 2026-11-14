/**
 * Swappable Email Notification Adapter (SYS-11)
 * Uses Resend HTTP API in production when RESEND_API_KEY is set, and falls back to
 * ConsoleMockEmailAdapter in local development/test.
 * Strictly escapes user-supplied fields before interpolating into HTML templates.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailAdapter {
  send(message: EmailMessage): Promise<{ id: string; status: "SENT" | "MOCKED" }>;
}

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export class ConsoleMockEmailAdapter implements EmailAdapter {
  public sentMessages: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<{ id: string; status: "MOCKED" }> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("FATAL SECURITY VIOLATION: Mock email adapter cannot execute in production.");
    }
    this.sentMessages.push(message);
    try {
      const { recordMockOutboxMessage } = await import("./mock-outbox");
      await recordMockOutboxMessage({
        channel: "EMAIL",
        recipient: message.to,
        subject: message.subject,
        body_text: message.text || message.html,
      });
    } catch {}
    return {
      id: `mock-email-${Date.now()}`,
      status: "MOCKED",
    };
  }
}

export class ResendEmailAdapter implements EmailAdapter {
  private apiKey: string;
  private from: string;

  constructor(apiKey: string, from = process.env.EMAIL_FROM || "TripToLanka Concierge <concierge@example.com>") {
    this.apiKey = apiKey;
    this.from = from;
  }

  async send(message: EmailMessage): Promise<{ id: string; status: "SENT" }> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Email delivery failed with HTTP ${response.status}`);
    }

    const data = (await response.json()) as { id?: string };
    return {
      id: data.id || `resend-${Date.now()}`,
      status: "SENT",
    };
  }
}

export const mockEmailAdapter = new ConsoleMockEmailAdapter();

export function getEmailAdapter(): EmailAdapter {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (apiKey && apiKey.trim().length > 0) {
    return new ResendEmailAdapter(apiKey, from || "TripToLanka <noreply@example.com>");
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    throw new Error(
      "FATAL SECURITY VIOLATION (SYS-11): Mock email adapter is strictly forbidden in production. Configure RESEND_API_KEY."
    );
  }

  return mockEmailAdapter;
}

export async function sendBookingConfirmationEmail(params: {
  to: string;
  customerName: string;
  bookingRef: string;
  startDate: string;
  amountPaidUsd: number;
  balanceDueUsd: number;
}): Promise<{ id: string; status: "SENT" | "MOCKED" }> {
  const safeName = escapeHtml(params.customerName);
  const safeRef = escapeHtml(params.bookingRef);
  const safeDate = escapeHtml(params.startDate);

  const subject = `TripToLanka Booking Confirmed — ${safeRef}`;
  const html = `
    <div style="font-family: sans-serif; color: #0F2329; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #0B6E7F;">Ayubowan, ${safeName}!</h1>
      <p>Your bespoke Sri Lanka journey (<strong>${safeRef}</strong>) starting on <strong>${safeDate}</strong> is confirmed and locked.</p>
      <p><strong>Amount Paid:</strong> $${params.amountPaidUsd.toFixed(2)} USD<br/>
         <strong>Balance Due:</strong> $${params.balanceDueUsd.toFixed(2)} USD</p>
      <p>View your live itinerary, QR voucher, and passenger manifest in your TripToLanka account portal.</p>
    </div>
  `.trim();
  const text = `Ayubowan, ${params.customerName}! Your TripToLanka journey (${params.bookingRef}) starting on ${params.startDate} is confirmed. Paid: $${params.amountPaidUsd.toFixed(2)} USD. Balance Due: $${params.balanceDueUsd.toFixed(2)} USD.`;

  return getEmailAdapter().send({
    to: params.to,
    subject,
    html,
    text,
  });
}

export async function sendAdminMismatchAlertEmail(params: {
  orderId: string;
  reason: string;
  details: string;
}): Promise<{ id: string; status: "SENT" | "MOCKED" }> {
  const safeOrderId = escapeHtml(params.orderId);
  const safeReason = escapeHtml(params.reason);
  const safeDetails = escapeHtml(params.details);

  const adminEmail = process.env.ADMIN_ALERT_EMAIL || process.env.ADMIN_BOOTSTRAP_EMAIL || "ops@example.com";
  const subject = `[URGENT SECURITY ALERT] Payment Mismatch Detected: ${safeOrderId}`;
  const html = `
    <div style="font-family: sans-serif; color: #0F2329; max-width: 600px; margin: 0 auto; border: 1px solid #E11D48; border-radius: 8px; padding: 20px;">
      <h2 style="color: #E11D48; margin-top: 0;">Payment Mismatch Detected</h2>
      <p>A webhook notification with a verified signature reported inconsistent payment parameters:</p>
      <ul>
        <li><strong>Order ID:</strong> ${safeOrderId}</li>
        <li><strong>Mismatch Type:</strong> ${safeReason}</li>
        <li><strong>Details:</strong> ${safeDetails}</li>
        <li><strong>Timestamp:</strong> ${new Date().toISOString()}</li>
      </ul>
      <p style="color: #64748B; font-size: 13px;">This booking has NOT been confirmed. Please inspect this transaction in the Admin Command Center overview dashboard.</p>
    </div>
  `.trim();
  const text = `URGENT SECURITY ALERT: Payment Mismatch Detected for Order ${params.orderId}.\nType: ${params.reason}\nDetails: ${params.details}\nTimestamp: ${new Date().toISOString()}`;

  return getEmailAdapter().send({
    to: adminEmail,
    subject,
    html,
    text,
  });
}
