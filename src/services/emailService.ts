import { SavedTourBooking } from "../types/tour";

export interface EmailDispatchResult {
  success: boolean;
  provider: "resend" | "sendgrid" | "console_dev";
  messageId?: string;
  error?: string;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export class EmailService {
  private fromEmail: string;

  constructor() {
    this.fromEmail = process.env.EMAIL_FROM || "hello@pearlians.lk";
  }

  private async dispatchRaw(
    to: string,
    subject: string,
    html: string
  ): Promise<EmailDispatchResult> {
    const resendApiKey = process.env.RESEND_API_KEY;
    const sendgridApiKey = process.env.SENDGRID_API_KEY;

    // 1. Resend Provider
    if (resendApiKey) {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: `Pearlians Luxury Safaris <${this.fromEmail}>`,
            to: [to],
            subject,
            html,
          }),
        });
        const data = await response.json();
        if (response.ok) {
          return { success: true, provider: "resend", messageId: data.id };
        }
      } catch (err: unknown) {
        console.error("[EmailService] Resend dispatch failed:", err);
      }
    }

    // 2. SendGrid Provider
    if (sendgridApiKey) {
      try {
        const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${sendgridApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: to }] }],
            from: { email: this.fromEmail, name: "Pearlians Luxury Safaris" },
            subject,
            content: [{ type: "text/html", value: html }],
          }),
        });
        if (response.ok) {
          return { success: true, provider: "sendgrid" };
        }
      } catch (err: unknown) {
        console.error("[EmailService] SendGrid dispatch failed:", err);
      }
    }

    // 3. Local Development Console Fallback
    console.log(
      `[EmailService:DEV_CONSOLE] To: ${to} | Subject: "${subject}" | Provider: console_dev`
    );
    return {
      success: true,
      provider: "console_dev",
      messageId: `dev-${Date.now()}`,
    };
  }

  /**
   * Dispatches official booking confirmation & digital voucher receipt to guest
   */
  async sendBookingConfirmation(
    booking: SavedTourBooking,
    siteOrigin = "https://pearlians.lk"
  ): Promise<EmailDispatchResult> {
    const safeName = escapeHtml(booking.customerName);
    const safeRef = escapeHtml(booking.bookingRef);
    const safeStart = escapeHtml(booking.startDate);
    const safeEnd = escapeHtml(booking.endDate);
    const safeCurrency = escapeHtml(booking.currency);
    const verifyUrl = `${siteOrigin}/verify/${encodeURIComponent(booking.bookingRef)}`;

    const html = `
      <!DOCTYPE html>
      <html>
        <head><meta charset="utf-8" /></head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0B130B; color: #F5F0E8; margin: 0; padding: 24px;">
          <div style="max-width: 600px; margin: 0 auto; background: #050C05; border: 1px solid #D4AF37; border-radius: 16px; padding: 32px;">
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="color: #D4AF37; font-size: 11px; letter-spacing: 3px; font-weight: 800; text-transform: uppercase;">Pearlians Luxury Safaris Sri Lanka</div>
              <h1 style="color: #F5F0E8; font-size: 22px; margin: 8px 0;">Reservation Confirmed</h1>
              <div style="color: #D4AF37; font-size: 14px; font-weight: 700;">Ref: ${safeRef}</div>
            </div>

            <p style="color: #F5F0E8; line-height: 1.6;">Dear ${safeName},</p>
            <p style="color: rgba(245,240,232,0.8); line-height: 1.6;">Your private Sri Lanka luxury expedition has been secured and locked into our central itinerary and DWC permit registry.</p>

            <div style="background: rgba(212,175,55,0.08); border: 1px solid rgba(212,175,55,0.25); border-radius: 12px; padding: 16px; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <tr><td style="color: rgba(245,240,232,0.6); padding: 4px 0;">Dates:</td><td style="color: #F5F0E8; font-weight: 700; text-align: right;">${safeStart} → ${safeEnd}</td></tr>
                <tr><td style="color: rgba(245,240,232,0.6); padding: 4px 0;">Payment Option:</td><td style="color: #F5F0E8; font-weight: 700; text-align: right;">${escapeHtml(booking.paymentOption)}</td></tr>
                <tr><td style="color: rgba(245,240,232,0.6); padding: 4px 0;">Amount Paid:</td><td style="color: #5edf78; font-weight: 800; text-align: right;">$${booking.amountPaidUsd.toLocaleString()} (${safeCurrency})</td></tr>
                ${booking.balanceDueUsd > 0 ? `<tr><td style="color: rgba(245,240,232,0.6); padding: 4px 0;">Balance on Arrival:</td><td style="color: #D4AF37; font-weight: 700; text-align: right;">$${booking.balanceDueUsd.toLocaleString()}</td></tr>` : ""}
              </table>
            </div>

            <div style="text-align: center; margin: 28px 0;">
              <a href="${verifyUrl}" style="background: linear-gradient(135deg, #E67E22, #D4AF37); color: #fff; padding: 12px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; display: inline-block;">View Official Digital Voucher</a>
            </div>

            <p style="font-size: 11px; color: rgba(245,240,232,0.5); text-align: center; border-top: 1px solid rgba(212,175,55,0.2); padding-top: 16px;">
              Pearlians Luxury Safari Operations · Colombo 03, Sri Lanka · WhatsApp: +94 70 177 5656
            </p>
          </div>
        </body>
      </html>
    `;

    return this.dispatchRaw(
      booking.customerEmail,
      `Your Pearlians Tour Voucher & Confirmation (${safeRef})`,
      html
    );
  }

  /**
   * Dispatches reservation notice to partner hotel
   */
  async sendHotelPartnerDispatch(
    partnerEmail: string,
    hotelName: string,
    booking: SavedTourBooking,
    dayDate: string,
    roomsBooked: number
  ): Promise<EmailDispatchResult> {
    const safeHotel = escapeHtml(hotelName);
    const safeRef = escapeHtml(booking.bookingRef);
    const safeDate = escapeHtml(dayDate);

    const html = `
      <div style="font-family: sans-serif; padding: 20px; background: #fafafa;">
        <h2>Pearlians Luxury Safari - Hotel Booking Dispatch</h2>
        <p>A new guest reservation has been confirmed for <strong>${safeHotel}</strong>.</p>
        <ul>
          <li><strong>Booking Ref:</strong> ${safeRef}</li>
          <li><strong>Check-in Date:</strong> ${safeDate}</li>
          <li><strong>Rooms Reserved:</strong> ${roomsBooked}</li>
          <li><strong>Meal Preference:</strong> ${escapeHtml(booking.customerDietaryPref || "None")}</li>
        </ul>
        <p>Please log in to your Pearlians Partner Portal to confirm allocation.</p>
      </div>
    `;

    return this.dispatchRaw(
      partnerEmail,
      `[Pearlians Dispatch] Booking Allocation for ${safeHotel} (${safeRef})`,
      html
    );
  }
}

export const emailService = new EmailService();


