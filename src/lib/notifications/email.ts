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
    this.sentMessages.push(message);
    return {
      id: `mock-email-${Date.now()}`,
      status: "MOCKED",
    };
  }
}

export class ResendEmailAdapter implements EmailAdapter {
  private apiKey: string;
  private from: string;

  constructor(apiKey: string, from = "Pearlians Concierge <concierge@pearlians.com>") {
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
  const from = process.env.EMAIL_FROM || "Pearlians Concierge <concierge@pearlians.com>";
  if (apiKey && apiKey.trim().length > 0) {
    return new ResendEmailAdapter(apiKey, from);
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

  const subject = `Pearlians Booking Confirmed — ${safeRef}`;
  const html = `
    <div style="font-family: sans-serif; color: #0F2329; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #0B6E7F;">Ayubowan, ${safeName}!</h1>
      <p>Your bespoke Sri Lanka journey (<strong>${safeRef}</strong>) starting on <strong>${safeDate}</strong> is confirmed and locked.</p>
      <p><strong>Amount Paid:</strong> $${params.amountPaidUsd.toFixed(2)} USD<br/>
         <strong>Balance Due:</strong> $${params.balanceDueUsd.toFixed(2)} USD</p>
      <p>View your live itinerary, QR voucher, and passenger manifest in your Pearlians account portal.</p>
    </div>
  `.trim();
  const text = `Ayubowan, ${params.customerName}! Your Pearlians journey (${params.bookingRef}) starting on ${params.startDate} is confirmed. Paid: $${params.amountPaidUsd.toFixed(2)} USD. Balance Due: $${params.balanceDueUsd.toFixed(2)} USD.`;

  return getEmailAdapter().send({
    to: params.to,
    subject,
    html,
    text,
  });
}

