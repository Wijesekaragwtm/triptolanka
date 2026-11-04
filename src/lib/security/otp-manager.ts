import crypto from "crypto";
import { generateHmacSha256, constantTimeCompare } from "@/lib/security/crypto";

export interface OtpRecord {
  id: string;
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  channel: "WHATSAPP" | "SMS";
}

export interface MessagingAdapter {
  sendOtp(phone: string, code: string): Promise<boolean>;
}

// Development mock adapters (SYS-06)
export class MockWhatsAppAdapter implements MessagingAdapter {
  public lastSentCode: string | null = null;
  public lastSentPhone: string | null = null;

  async sendOtp(phone: string, code: string): Promise<boolean> {
    this.lastSentPhone = phone;
    this.lastSentCode = code;
    return true;
  }
}

export class MockSmsAdapter implements MessagingAdapter {
  public lastSentCode: string | null = null;
  public lastSentPhone: string | null = null;

  async sendOtp(phone: string, code: string): Promise<boolean> {
    this.lastSentPhone = phone;
    this.lastSentCode = code;
    return true;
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
    whatsappAdapter: MessagingAdapter = new MockWhatsAppAdapter(),
    smsAdapter: MessagingAdapter = new MockSmsAdapter()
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
      this.secret = "dev_otp_hmac_secret_32bytes_long!";
    } else {
      this.secret = resolvedSecret;
    }

    this.whatsappAdapter = whatsappAdapter;
    this.smsAdapter = smsAdapter;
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
   * Generates a random 6-digit numeric OTP and stores only its HMAC
   */
  async generateAndSendOtp(
    phone: string,
    channel: "WHATSAPP" | "SMS" = "WHATSAPP",
    ttlMinutes = 10
  ): Promise<{ success: boolean; expiresAt: number }> {
    const now = Date.now();
    this.pruneStore(now);

    const rawCode = crypto.randomInt(100000, 999999).toString();
    const codeHash = generateHmacSha256(rawCode, this.secret);
    const expiresAt = now + ttlMinutes * 60 * 1000;

    const record: OtpRecord = {
      id: crypto.randomUUID(),
      phone,
      codeHash,
      expiresAt,
      attempts: 0,
      maxAttempts: 5,
      channel,
    };

    this.store.set(phone, record);

    const adapter = channel === "WHATSAPP" ? this.whatsappAdapter : this.smsAdapter;
    const dispatched = await adapter.sendOtp(phone, rawCode);

    return { success: dispatched, expiresAt };
  }

  /**
   * Verifies the submitted OTP in constant time with attempt limits
   */
  verifyOtp(phone: string, inputCode: string): { success: boolean; error?: string } {
    const record = this.store.get(phone);

    if (!record) {
      return { success: false, error: "OTP_NOT_FOUND" };
    }

    if (Date.now() > record.expiresAt) {
      this.store.delete(phone);
      return { success: false, error: "OTP_EXPIRED" };
    }

    if (record.attempts >= record.maxAttempts) {
      this.store.delete(phone);
      return { success: false, error: "MAX_ATTEMPTS_EXCEEDED" };
    }

    record.attempts++;
    const testHash = generateHmacSha256(inputCode, this.secret);

    if (!constantTimeCompare(record.codeHash, testHash)) {
      return {
        success: false,
        error: `INVALID_CODE: ${record.maxAttempts - record.attempts} attempts remaining`,
      };
    }

    // Success: consume OTP immediately (single use)
    this.store.delete(phone);
    return { success: true };
  }
}

export const otpManager = new OtpManager();
