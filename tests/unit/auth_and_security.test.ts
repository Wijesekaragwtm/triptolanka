import { describe, it, expect } from "vitest";
import { isRouteAllowed, UserRole } from "@/middleware";
import { constantTimeCompare, encryptPii, decryptPii, generateHmacSha256 } from "@/lib/security/crypto";
import { checkRateLimit, checkRateLimitAsync, cleanupExpiredRateLimitsAsync, resetRateLimitsForTesting } from "@/lib/security/rate-limit";
import {
  getClientIp,
  resolveRateLimitSubject,
  getObservedRequestHeaderNames,
  getDegradedMissingIpCount,
  resetDegradedMissingIpCountForTesting,
} from "@/lib/security/client-ip";
import { registrationSchema } from "@/lib/security/auth-schemas";
import { OtpManager, MockWhatsAppAdapter, MockSmsAdapter } from "@/lib/security/otp-manager";
import { POST as sessionPost } from "@/app/api/auth/session/route";
import { resetSeededUsersForTesting } from "@/lib/auth/user-resolver";
import { NextRequest } from "next/server";
import { vi } from "vitest";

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

  // 7. Fix 5: Production Client IP Refuses Spoofable X-Forwarded-For & Database-Backed Rate Limiter Fails Closed
  it("Fix 5: getClientIp refuses X-Forwarded-For in production when x-nf-client-connection-ip is missing, and checkRateLimitAsync fails closed in production", async () => {
    resetRateLimitsForTesting();
    const prevNodeEnv = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = "production";
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      // 1. x-nf-client-connection-ip present in production -> returned
      const reqWithNf = new NextRequest("http://localhost:3000/api/auth/session", {
        headers: {
          "x-nf-client-connection-ip": "198.51.100.42",
          "x-forwarded-for": "10.0.0.1",
        },
      });
      expect(getClientIp(reqWithNf)).toBe("198.51.100.42");

      // 2. Missing x-nf-client-connection-ip in production -> does NOT fall back to x-forwarded-for or x-real-ip
      const reqSpoofed = new NextRequest("http://localhost:3000/api/auth/session", {
        headers: {
          "x-forwarded-for": "203.0.113.99",
          "x-real-ip": "203.0.113.88",
        },
      });
      expect(getClientIp(reqSpoofed)).toBe("missing-platform-ip");
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining("Missing x-nf-client-connection-ip header in production")
      );

      // 3. checkRateLimitAsync in production with no Supabase config -> fails closed (no in-memory fallback)
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const unconfigRes = await checkRateLimitAsync("prod:unconfig:1", 10, 60);
      expect(unconfigRes.success).toBe(false);

      // 4. checkRateLimitAsync in production when DB RPC returns HTTP 500 -> fails closed
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
      process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
      vi.spyOn(global, "fetch").mockResolvedValueOnce(
        new Response("RPC Error", { status: 500 })
      );
      const rpcFailRes = await checkRateLimitAsync("prod:rpc-fail:1", 10, 60);
      expect(rpcFailRes.success).toBe(false);

      // 5. checkRateLimitAsync in production when DB RPC succeeds -> returns DB decision
      vi.spyOn(global, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ allowed: true, remaining: 9, reset_seconds: 60 }), {
          status: 200,
        })
      );
      const rpcOkRes = await checkRateLimitAsync("prod:rpc-ok:1", 10, 60);
      expect(rpcOkRes.success).toBe(true);
      expect(rpcOkRes.remaining).toBe(9);

      // 6. cleanupExpiredRateLimitsAsync calls cleanup_expired_rate_limits RPC
      vi.spyOn(global, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify(12), { status: 200 })
      );
      const cleanupRes = await cleanupExpiredRateLimitsAsync();
      expect(cleanupRes.ok).toBe(true);
      expect(cleanupRes.deletedCount).toBe(12);
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      vi.restoreAllMocks();
    }
  });

  // 8. Hotfix-3 Item 3 & Hotfix-4 Item 3: Degraded mode when x-nf-client-connection-ip is missing in production
  it("Hotfix-4 Item 3: when x-nf-client-connection-ip is missing in production, isolates by account/token/bookingRef, enforces degraded_anon_surge_cap for anonymous callers, increments degraded counter, and logs header names only", async () => {
    resetRateLimitsForTesting();
    resetSeededUsersForTesting();
    resetDegradedMissingIpCountForTesting();
    const prevNodeEnv = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
    process.env.SESSION_HMAC_SECRET = "prod-test-session-secret-32-bytes-minimum!!";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rateLimitCounters = new Map<string, number>();

    vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = init?.body ? JSON.parse(String(init.body)) : {};

      if (url.includes("/rest/v1/rpc/check_and_increment_rate_limit")) {
        const key = String(body.p_key);
        const maxReq = Number(body.p_max_requests);
        const current = (rateLimitCounters.get(key) || 0) + 1;
        rateLimitCounters.set(key, current);
        const allowed = current <= maxReq;
        return new Response(
          JSON.stringify({
            allowed,
            remaining: Math.max(0, maxReq - current),
            reset_seconds: 60,
          }),
          { status: 200 }
        );
      }

      if (url.includes("/rest/v1/auth_lockouts")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }

      if (url.includes("/auth/v1/token?grant_type=password")) {
        if (body.email === "victim@pearlians.com" && body.password === "CorrectVictimPass_2026!#") {
          return new Response(JSON.stringify({ access_token: "tok-victim" }), { status: 200 });
        }
        return new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 });
      }

      if (url.includes("/rest/v1/users?email=eq.victim%40pearlians.com")) {
        return new Response(
          JSON.stringify([
            {
              id: "usr-victim-001",
              email: "victim@pearlians.com",
              full_name: "Legitimate User",
              role: "CUSTOMER",
              status: "ACTIVE",
              session_version: 1,
            },
          ]),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify([]), { status: 200 });
    });

    try {
      // 1. Direct unit checks on resolveRateLimitSubject without x-nf-client-connection-ip
      const reqNoIp = new NextRequest("http://localhost:3000/api/auth/session", {
        headers: {
          "x-forwarded-for": "203.0.113.55",
          authorization: "Bearer secret-do-not-log-this-value",
        },
      });
      const observedNames = getObservedRequestHeaderNames(reqNoIp);
      expect(observedNames).toContain("x-forwarded-for");
      expect(observedNames).toContain("authorization");
      expect(JSON.stringify(observedNames)).not.toContain("secret-do-not-log-this-value");

      const subAcctA = resolveRateLimitSubject(reqNoIp, "login", 20, {
        accountIdentifier: "attacker@example.com",
        conservativeCap: 10,
      });
      const subAcctB = resolveRateLimitSubject(reqNoIp, "login", 20, {
        accountIdentifier: "victim@pearlians.com",
        conservativeCap: 10,
      });

      expect(subAcctA.missingPlatformIp).toBe(true);
      expect(subAcctA.degradedModeReason).toBe("IDENTIFIED_BY_ACCOUNT");
      expect(subAcctA.limit).toBe(10); // conservative cap applied (10 instead of 20)
      expect(subAcctA.key).toBe("login:acct:attacker@example.com");
      expect(subAcctB.key).toBe("login:acct:victim@pearlians.com");
      expect(subAcctA.key).not.toBe(subAcctB.key);

      const subTok1 = resolveRateLimitSubject(reqNoIp, "checkout", 20, {
        tokenValue: "token-alpha",
        conservativeCap: 10,
      });
      const subTok2 = resolveRateLimitSubject(reqNoIp, "checkout", 20, {
        tokenValue: "token-beta",
        conservativeCap: 10,
      });
      expect(subTok1.degradedModeReason).toBe("IDENTIFIED_BY_TOKEN");
      expect(subTok1.key).toMatch(/^checkout:tok:/);
      expect(subTok1.key).not.toBe(subTok2.key);

      const subRef = resolveRateLimitSubject(reqNoIp, "checkout-get", 60, {
        bookingRef: "PL-2026-BOOK1",
        conservativeCap: 20,
      });
      expect(subRef.degradedModeReason).toBe("IDENTIFIED_BY_BOOKING_REF");
      expect(subRef.key).toBe("checkout-get:ref:PL-2026-BOOK1");
      expect(subRef.limit).toBe(20);

      const subAnon1 = resolveRateLimitSubject(reqNoIp, "checkout-token", 30, { conservativeCap: 10 });
      const subAnon2 = resolveRateLimitSubject(reqNoIp, "checkout-token", 30, { conservativeCap: 10 });
      expect(subAnon1.degradedModeReason).toBe("ANONYMOUS_SURGE_CAP");
      expect(subAnon1.key).toBe("checkout-token:degraded_anon_surge_cap");
      expect(subAnon1.key).toBe(subAnon2.key); // Bounded endpoint surge cap for anonymous callers (never unthrottled random UUID)
      expect(subAnon1.limit).toBe(10);
      expect(getDegradedMissingIpCount()).toBe(7);

      // Verify structured alert logged header NAMES only and never header values
      const warnCalls = warnSpy.mock.calls.map((c) => String(c[0])).join("\n");
      expect(warnCalls).toContain("[DEGRADED RATE-LIMIT ALERT]");
      expect(warnCalls).toContain("headerNames=");
      expect(warnCalls).not.toContain("secret-do-not-log-this-value");
      expect(warnCalls).not.toContain("203.0.113.55");

      // 2. End-to-end route test: Attacker sends 11 requests without x-nf-client-connection-ip and gets rate-limited (429),
      //    while Legitimate User B (also without x-nf-client-connection-ip) still logs in with 200 OK!
      for (let i = 1; i <= 10; i++) {
        const attackerReq = new NextRequest("http://localhost:3000/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "EMAIL_PASSWORD",
            email: "attacker@example.com",
            password: "WrongPassword123!",
          }),
        });
        const res = await sessionPost(attackerReq);
        expect(res.status).toBe(401);
      }

      // 11th request for attacker@example.com hits the conservative cap (10) -> 429 RATE_LIMIT_EXCEEDED
      const attackerBlockedReq = new NextRequest("http://localhost:3000/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "EMAIL_PASSWORD",
          email: "attacker@example.com",
          password: "WrongPassword123!",
        }),
      });
      const blockedRes = await sessionPost(attackerBlockedReq);
      expect(blockedRes.status).toBe(429);

      // Legitimate User B (victim@pearlians.com) without x-nf-client-connection-ip is NOT locked out!
      const victimReq = new NextRequest("http://localhost:3000/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "EMAIL_PASSWORD",
          email: "victim@pearlians.com",
          password: "CorrectVictimPass_2026!#",
        }),
      });
      const victimRes = await sessionPost(victimReq);
      expect(victimRes.status).toBe(200);
      const victimJson = await victimRes.json();
      expect(victimJson.authenticated).toBe(true);
      expect(victimJson.session.email).toBe("victim@pearlians.com");
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      delete process.env.SESSION_HMAC_SECRET;
      vi.restoreAllMocks();
    }
  });
});
