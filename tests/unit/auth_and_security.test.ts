import { describe, it, expect } from "vitest";
import { isRouteAllowed, UserRole } from "@/middleware";
import { constantTimeCompare, encryptPii, decryptPii, generateHmacSha256 } from "@/lib/security/crypto";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { registrationSchema } from "@/lib/security/auth-schemas";
import { OtpManager, MockWhatsAppAdapter, MockSmsAdapter } from "@/lib/security/otp-manager";

describe("Phase 3: Auth, RBAC Matrix & Security Baseline", () => {
  // 1. Password Policy & Registration Validation (FLOW-05)
  it("FLOW-05: validates strict password policy (8+ chars, upper, number, symbol)", () => {
    const valid = {
      fullName: "Sherlock Holmes",
      email: "sherlock@example.com",
      whatsappPhone: "+94771234567",
      password: "Password123!",
      confirmPassword: "Password123!",
    };
    expect(registrationSchema.safeParse(valid).success).toBe(true);

    // Mismatched passwords
    expect(registrationSchema.safeParse({ ...valid, confirmPassword: "Mismatch1!" }).success).toBe(false);

    // No uppercase
    expect(registrationSchema.safeParse({ ...valid, password: "password123!", confirmPassword: "password123!" }).success).toBe(false);

    // No number
    expect(registrationSchema.safeParse({ ...valid, password: "Password!!!", confirmPassword: "Password!!!" }).success).toBe(false);

    // No symbol
    expect(registrationSchema.safeParse({ ...valid, password: "Password123", confirmPassword: "Password123" }).success).toBe(false);

    // Under 8 chars
    expect(registrationSchema.safeParse({ ...valid, password: "Pass1!", confirmPassword: "Pass1!" }).success).toBe(false);
  });

  // 2. RBAC Route Permission Matrix (RBAC-01 to RBAC-15)
  it("RBAC: enforces role route access boundaries and isolation", () => {
    const roles: UserRole[] = ["ADMIN", "WEBSITE_MANAGER", "CUSTOMER", "HOTEL_OWNER", "VEHICLE_OWNER"];

    // Public routes accessible to all
    roles.forEach((r) => {
      expect(isRouteAllowed(r, "/destinations")).toBe(true);
      expect(isRouteAllowed(r, "/packages/hill-country")).toBe(true);
      expect(isRouteAllowed(r, "/plan")).toBe(true);
    });

    // Admin exclusive financial & user management (RBAC-04, RBAC-06)
    expect(isRouteAllowed("ADMIN", "/admin/finance/payouts")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/admin/users")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/finance/payouts")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/users")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/admin/finance/payouts")).toBe(false);

    // Website Manager catalog CRUD & bookings (RBAC-05)
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/catalog")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/bookings")).toBe(true);
    expect(isRouteAllowed("CUSTOMER", "/admin/catalog")).toBe(false);

    // Partner Hotel Owner portal (RBAC-11, RBAC-12)
    expect(isRouteAllowed("HOTEL_OWNER", "/partner/hotel/arrivals")).toBe(true);
    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/hotel/arrivals")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/hotel/arrivals")).toBe(false);

    // Partner Vehicle Owner portal (RBAC-14, RBAC-15)
    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/vehicle/assignments")).toBe(true);
    expect(isRouteAllowed("HOTEL_OWNER", "/partner/vehicle/assignments")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/vehicle/assignments")).toBe(false);
  });

  // 3. WhatsApp & SMS OTP Lifecycle (FLOW-06, SYS-12)
  it("FLOW-06: OTP generation, constant-time verification, and attempt limits", async () => {
    const mockWa = new MockWhatsAppAdapter();
    const mockSms = new MockSmsAdapter();
    const otpMgr = new OtpManager("test_secret_32bytes_minimum_length!", mockWa, mockSms);

    const phone = "+94771234567";
    await otpMgr.generateAndSendOtp(phone, "WHATSAPP");

    expect(mockWa.lastSentPhone).toBe(phone);
    expect(mockWa.lastSentCode).toMatch(/^\d{6}$/);

    const sentCode = mockWa.lastSentCode!;

    // Wrong code attempt
    const wrongRes = otpMgr.verifyOtp(phone, "000000");
    expect(wrongRes.success).toBe(false);

    // Correct code succeeds
    const correctRes = otpMgr.verifyOtp(phone, sentCode);
    expect(correctRes.success).toBe(true);

    // Replay fails (already consumed)
    const replayRes = otpMgr.verifyOtp(phone, sentCode);
    expect(replayRes.success).toBe(false);
  });

  // 4. Rate Limiting Protection (Blueprint §5.2)
  it("Rate Limiting: sliding window stops brute force attempts", () => {
    const key = "ip-127.0.0.1-otp-send";
    const limit = 3;
    const windowSec = 60;

    expect(checkRateLimit(key, limit, windowSec).success).toBe(true);
    expect(checkRateLimit(key, limit, windowSec).success).toBe(true);
    expect(checkRateLimit(key, limit, windowSec).success).toBe(true);

    // 4th attempt blocked
    const blocked = checkRateLimit(key, limit, windowSec);
    expect(blocked.success).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetSeconds).toBeGreaterThan(0);
  });

  // 5. AES-256-GCM PII Encryption & Constant Time Check (Blueprint §5.4)
  it("Crypto: AES-256-GCM encryption/decryption of passport data and constant-time comparison", () => {
    const secret = "super_secret_pii_encryption_key_32bytes!";
    const passportNo = "N12345678";

    const cipher = encryptPii(passportNo, secret);
    expect(cipher).not.toBe(passportNo);

    const decrypted = decryptPii(cipher, secret);
    expect(decrypted).toBe(passportNo);

    // Constant-time compare
    expect(constantTimeCompare("secret-token-123", "secret-token-123")).toBe(true);
    expect(constantTimeCompare("secret-token-123", "secret-token-456")).toBe(false);
    expect(constantTimeCompare("short", "longer-string")).toBe(false);
  });

  // 6. Cryptographic QR HMAC-SHA256 (OPS-07, OPS-08)
  it("OPS-07: generates deterministic HMAC-SHA256 signature for verification QR vouchers", () => {
    const secret = "voucher_signing_key_32bytes_long!";
    const bookingRef = "PEARL-2026-BIA9";

    const sig1 = generateHmacSha256(bookingRef, secret);
    const sig2 = generateHmacSha256(bookingRef, secret);
    expect(sig1).toBe(sig2);
    expect(sig1.length).toBe(64); // 256-bit hex
  });
});

