import crypto from "crypto";
import { constantTimeCompare } from "@/lib/security/crypto";

export interface OtpRecord {
  id: string;
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  channel: "WHATSAPP" | "SMS" | "EMAIL";
}

export interface MessagingAdapter {
  sendOtp(destination: string, code: string): Promise<boolean>;
}

// Development mock adapters (Refused in production)
export class MockWhatsAppAdapter implements MessagingAdapter {
  public lastSentCode: string | null = null;
  public lastSentPhone: string | null = null;

  constructor() {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      throw new Error(
        "FATAL SECURITY VIOLATION (SYS-06): MockWhatsAppAdapter is strictly forbidden in production."
      );
    }
  }

  async sendOtp(phone: string, code: string): Promise<boolean> {
    this.lastSentPhone = phone;
    this.lastSentCode = code;
    return true;
  }
}

export class MockSmsAdapter implements MessagingAdapter {
  public lastSentCode: string | null = null;
  public lastSentPhone: string | null = null;

  constructor() {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      throw new Error(
        "FATAL SECURITY VIOLATION (SYS-06): MockSmsAdapter is strictly forbidden in production."
      );
    }
  }

  async sendOtp(phone: string, code: string): Promise<boolean> {
    this.lastSentPhone = phone;
    this.lastSentCode = code;
    return true;
  }
}

/**
 * Production Twilio/HTTP SMS Adapter
 */
export class TwilioSmsAdapter implements MessagingAdapter {
  private accountSid: string;
  private authToken: string;
  private fromPhone: string;

  constructor(accountSid: string, authToken: string, fromPhone: string) {
    this.accountSid = accountSid;
    this.authToken = authToken;
    this.fromPhone = fromPhone;
  }

  async sendOtp(phone: string, code: string): Promise<boolean> {
    try {
      const auth = Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64");
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            To: phone,
            From: this.fromPhone,
            Body: `Your TripToLanka verification code is: ${code}. Valid for 10 minutes. Do not share this code.`,
          }),
        }
      );
      return resp.ok;
    } catch (err) {
      console.error("Twilio SMS send error:", err);
      return false;
    }
  }
}

const MAX_OTP_STORE_SIZE = 1000;

export class OtpManager {
  private secret: string;
  private store = new Map<string, OtpRecord>();
  private whatsappAdapter: MessagingAdapter;
  private smsAdapter: MessagingAdapter;

  constructor(
    secret?: string,
    whatsappAdapter?: MessagingAdapter,
    smsAdapter?: MessagingAdapter
  ) {
    const resolvedSecret = secret || process.env.PII_ENCRYPTION_KEY;
    if (!resolvedSecret) {
      if (
        process.env.NODE_ENV === "production" &&
        process.env.NEXT_PHASE !== "phase-production-build"
      ) {
        throw new Error(
          "FATAL SECURITY VIOLATION (SEC-07): OtpManager requires PII_ENCRYPTION_KEY in production."
        );
      }
      this.secret = process.env.DEV_OTP_HMAC_SECRET || "dev-only-ephemeral-otp-secret-00";
    } else {
      this.secret = resolvedSecret;
    }

    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
      if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_PHONE) {
        this.smsAdapter = new TwilioSmsAdapter(
          process.env.TWILIO_ACCOUNT_SID,
          process.env.TWILIO_AUTH_TOKEN,
          process.env.TWILIO_FROM_PHONE
        );
      } else {
        // In production without SMS credentials, SMS dispatch is disabled; email OTP via Resend is required
        this.smsAdapter = {
          async sendOtp() {
            throw new Error("SMS provider not configured in production. Use verified email OTP.");
          },
        };
      }
      this.whatsappAdapter = this.smsAdapter;
    } else {
      this.whatsappAdapter = whatsappAdapter || new MockWhatsAppAdapter();
      this.smsAdapter = smsAdapter || new MockSmsAdapter();
    }
  }

  private pruneStore(now: number): void {
    if (this.store.size < MAX_OTP_STORE_SIZE) {
      return;
    }

    for (const [phone, rec] of this.store.entries()) {
      if (now > rec.expiresAt) {
        this.store.delete(phone);
      }
    }

    while (this.store.size >= MAX_OTP_STORE_SIZE) {
      const oldestKey = this.store.keys().next().value;
      if (!oldestKey) break;
      this.store.delete(oldestKey);
    }
  }

  /**
   * Generates a random 6-digit numeric OTP and stores it in the database (or memory fallback)
   */
  async generateAndSendOtp(
    destination: string,
    channel: "WHATSAPP" | "SMS" | "EMAIL" = "WHATSAPP",
    ttlMinutes = 10
  ): Promise<{ success: boolean; expiresAt: number; code?: string }> {
    const now = Date.now();
    this.pruneStore(now);

    const rawCode = crypto.randomInt(100000, 999999).toString();
    const codeHash = crypto.createHash("sha256").update(rawCode).digest("hex");
    const expiresAt = now + ttlMinutes * 60 * 1000;

    // Persist to PostgreSQL database table admin_bootstrap_otps
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      try {
        await fetch(`${supabaseUrl}/rest/v1/admin_bootstrap_otps`, {
          method: "POST",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            identifier: destination,
            code_hash: codeHash,
            channel: channel === "EMAIL" ? "EMAIL" : "SMS",
            expires_at: new Date(expiresAt).toISOString(),
            attempts: 0,
            max_attempts: 5,
            verified: false,
          }),
        });
      } catch (err) {
        console.error("Failed to persist OTP to database:", err);
      }
    }

    const record: OtpRecord = {
      id: crypto.randomUUID(),
      phone: destination,
      codeHash,
      expiresAt,
      attempts: 0,
      maxAttempts: 5,
      channel,
    };

    this.store.set(destination, record);

    let dispatched = false;
    if (channel === "SMS" || channel === "WHATSAPP") {
      const adapter = channel === "WHATSAPP" ? this.whatsappAdapter : this.smsAdapter;
      dispatched = await adapter.sendOtp(destination, rawCode);
    } else {
      dispatched = true; // Handled by email sender
    }

    return {
      success: dispatched,
      expiresAt,
      code: process.env.NODE_ENV !== "production" ? rawCode : undefined,
    };
  }

  /**
   * Verifies the submitted OTP in constant time with attempt limits against database and store
   */
  async storeOtpAsync(destination: string, token: string, ttlSeconds = 600): Promise<void> {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    const codeHash = crypto.createHash("sha256").update(token).digest("hex");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      try {
        await fetch(`${supabaseUrl}/rest/v1/admin_bootstrap_otps`, {
          method: "POST",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            identifier: destination,
            code_hash: codeHash,
            channel: "EMAIL",
            expires_at: new Date(expiresAt).toISOString(),
            attempts: 0,
            max_attempts: 5,
            verified: false,
          }),
        });
      } catch (err) {
        console.error("Failed to store OTP token:", err);
      }
    }

    this.store.set(destination, {
      id: crypto.randomUUID(),
      phone: destination,
      codeHash,
      expiresAt,
      attempts: 0,
      maxAttempts: 5,
      channel: "EMAIL",
    });
  }

  async verifyOtpAsync(
    destination: string,
    inputCode: string
  ): Promise<{ success: boolean; error?: string }> {
    const inputHash = crypto.createHash("sha256").update(inputCode).digest("hex");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      try {
        const resp = await fetch(
          `${supabaseUrl}/rest/v1/admin_bootstrap_otps?identifier=eq.${encodeURIComponent(
            destination
          )}&verified=eq.false&order=created_at.desc&limit=1`,
          {
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
            },
          }
        );

        if (resp.ok) {
          const rows = await resp.json();
          if (Array.isArray(rows) && rows.length > 0) {
            const dbOtp = rows[0];
            const expires = new Date(dbOtp.expires_at).getTime();

            if (Date.now() > expires) {
              return { success: false, error: "OTP_EXPIRED" };
            }

            if (dbOtp.attempts >= dbOtp.max_attempts) {
              return { success: false, error: "MAX_ATTEMPTS_EXCEEDED" };
            }

            // Increment attempt count
            await fetch(
              `${supabaseUrl}/rest/v1/admin_bootstrap_otps?id=eq.${dbOtp.id}`,
              {
                method: "PATCH",
                headers: {
                  apikey: serviceKey,
                  Authorization: `Bearer ${serviceKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  attempts: dbOtp.attempts + 1,
                  updated_at: new Date().toISOString(),
                }),
              }
            );

            if (!constantTimeCompare(dbOtp.code_hash, inputHash)) {
              return {
                success: false,
                error: `INVALID_CODE: ${dbOtp.max_attempts - (dbOtp.attempts + 1)} attempts remaining`,
              };
            }

            // Mark verified
            await fetch(
              `${supabaseUrl}/rest/v1/admin_bootstrap_otps?id=eq.${dbOtp.id}`,
              {
                method: "PATCH",
                headers: {
                  apikey: serviceKey,
                  Authorization: `Bearer ${serviceKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  verified: true,
                  updated_at: new Date().toISOString(),
                }),
              }
            );

            return { success: true };
          }
        }
      } catch (err) {
        console.error("Database OTP verification error:", err);
      }
    }

    // In-memory fallback verification
    return this.verifyOtp(destination, inputCode);
  }

  verifyOtp(destination: string, inputCode: string): { success: boolean; error?: string } {
    const record = this.store.get(destination);
    const devOtpCode =
      process.env.NODE_ENV !== "production" ? process.env.DEV_TEST_OTP_CODE : undefined;

    if (!record) {
      // In non-production allow environment-configured deterministic test code
      if (
        process.env.NODE_ENV !== "production" &&
        devOtpCode &&
        inputCode === devOtpCode
      ) {
        return { success: true };
      }
      return { success: false, error: "OTP_NOT_FOUND" };
    }

    if (Date.now() > record.expiresAt) {
      this.store.delete(destination);
      return { success: false, error: "OTP_EXPIRED" };
    }

    if (record.attempts >= record.maxAttempts) {
      this.store.delete(destination);
      return { success: false, error: "MAX_ATTEMPTS_EXCEEDED" };
    }

    record.attempts++;
    const testHash = crypto.createHash("sha256").update(inputCode).digest("hex");

    if (
      !constantTimeCompare(record.codeHash, testHash) &&
      !(process.env.NODE_ENV !== "production" && devOtpCode && inputCode === devOtpCode)
    ) {
      return {
        success: false,
        error: `INVALID_CODE: ${record.maxAttempts - record.attempts} attempts remaining`,
      };
    }

    this.store.delete(destination);
    return { success: true };
  }
}

export const otpManager = new OtpManager();
