import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import crypto from "crypto";
import { NextRequest } from "next/server";
import {
  claimAdminBootstrap,
  sendBootstrapOtp,
  resetBootstrapForTesting,
} from "@/lib/auth/bootstrap";
import { POST as bootstrapPost, GET as bootstrapGet } from "@/app/api/auth/bootstrap/route";
import { POST as sessionPost } from "@/app/api/auth/session/route";
import { GET as mfaGet, POST as mfaPost, PUT as mfaPut } from "@/app/api/auth/mfa/route";
import { computeTotpCode } from "@/lib/auth/totp";
import { DEV_SEEDED_USERS, resetSeededUsersForTesting } from "@/lib/auth/user-resolver";
import { resetRateLimitsForTesting } from "@/lib/security/rate-limit";

const TEST_DEV_PASSWORD = "TestDevPassword_2026!#";

describe("Admin Bootstrap Safety, Concurrency, and MFA Lifecycle (SEC-08, OSC-2)", () => {
  beforeEach(() => {
    process.env.DEV_TEST_PASSWORD = TEST_DEV_PASSWORD;
    process.env.DEV_TEST_OTP_CODE = "123456";
    process.env.ADMIN_BOOTSTRAP_EMAIL = "owner.bootstrap@pearlians.com";
    process.env.ADMIN_BOOTSTRAP_PHONE = "+94771234567";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    resetBootstrapForTesting();
    resetRateLimitsForTesting();
    resetSeededUsersForTesting();

    delete DEV_SEEDED_USERS["owner.bootstrap@pearlians.com"];
    const testRecoveryHash = crypto.createHash("sha256").update("RECO-1234").digest("hex");
    DEV_SEEDED_USERS["admin@pearlians.com"].recoveryCodesHash = [testRecoveryHash];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // 1. Wrong email rejection
  it("rejects bootstrap attempt when email does not match ADMIN_BOOTSTRAP_EMAIL", async () => {
    const res = await claimAdminBootstrap({
      email: "attacker@malicious.com",
      phone: "+94771234567",
      otpCode: "123456",
    });
    expect(res.success).toBe(false);
    expect(res.error).toBe("BOOTSTRAP_EMAIL_MISMATCH");
  });

  // 2. Wrong phone rejection
  it("rejects bootstrap attempt when phone does not match ADMIN_BOOTSTRAP_PHONE", async () => {
    const res = await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94779999999",
      otpCode: "123456",
    });
    expect(res.success).toBe(false);
    expect(res.error).toBe("BOOTSTRAP_PHONE_MISMATCH");
  });

  // 3. Unverified identity rejection
  it("rejects bootstrap attempt when OTP / identity is unverified", async () => {
    const res = await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94771234567",
      otpCode: "000000",
    });
    expect(res.success).toBe(false);
    expect(res.error).toBe("UNVERIFIED_IDENTITY_INVALID_OTP");
  });

  // 4. Forged role in request body is strictly ignored
  it("strictly forces role to ADMIN and ignores forged client-supplied role", async () => {
    const res = await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94771234567",
      otpCode: "123456",
      role: "CUSTOMER",
    });
    expect(res.success).toBe(true);
    expect(res.adminUser?.role).toBe("ADMIN");
  });

  // 5. Successful bootstrap creates exactly one admin and disables future calls
  it("creates admin and permanently disables bootstrap on subsequent call", async () => {
    const firstCall = await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94771234567",
      otpCode: "123456",
    });
    expect(firstCall.success).toBe(true);
    expect(firstCall.adminUser?.role).toBe("ADMIN");

    const secondCall = await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94771234567",
      otpCode: "123456",
    });
    expect(secondCall.success).toBe(false);
    expect(secondCall.error).toMatch(/ADMIN_ALREADY_/);

    const statusRes = await bootstrapGet();
    expect(statusRes.status).toBe(404);
  });

  // 6. Concurrency protection: concurrent calls create at most one admin
  it("creates at most one admin when multiple concurrent requests race", async () => {
    const attempts = [
      claimAdminBootstrap({ email: "owner.bootstrap@pearlians.com", phone: "+94771234567", otpCode: "123456" }),
      claimAdminBootstrap({ email: "owner.bootstrap@pearlians.com", phone: "+94771234567", otpCode: "123456" }),
      claimAdminBootstrap({ email: "owner.bootstrap@pearlians.com", phone: "+94771234567", otpCode: "123456" }),
      claimAdminBootstrap({ email: "owner.bootstrap@pearlians.com", phone: "+94771234567", otpCode: "123456" }),
    ];

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.success);
    const failures = results.filter((r) => !r.success);

    expect(successes.length).toBe(1);
    expect(failures.length).toBe(3);
  });

  // 7. Full First-Login Path: Bootstrap -> MFA Enrollment (without code first) -> Login with TOTP
  it("walks through the full first-login path: bootstrap, MFA setup without code, and TOTP login", async () => {
    const bootstrapReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: TEST_DEV_PASSWORD,
      }),
    });
    const bootRes = await bootstrapPost(bootstrapReq);
    expect(bootRes.status).toBe(200);
    const bootData = await bootRes.json();
    expect(bootData.redirectUrl).toBe("/auth/mfa-setup");

    const sessionCookie = bootRes.cookies.get(SESSION_COOKIE_NAME)?.value;
    const mfaSetupReq = new NextRequest(
      "http://localhost:3000/api/auth/mfa?email=owner.bootstrap@pearlians.com",
      {
        method: "GET",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${sessionCookie}`,
        },
      }
    );
    const setupRes = await mfaGet(mfaSetupReq);
    expect(setupRes.status).toBe(200);
    const setupData = await setupRes.json();
    expect(setupData.secret).toBeDefined();
    expect(setupData.otpAuthUri).toContain("otpauth://totp/");
    expect(setupData.recoveryCodes.length).toBe(8);

    const validFirstCode = computeTotpCode(setupData.secret);
    const mfaEnrollReq = new NextRequest("http://localhost:3000/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        secret: setupData.secret,
        code: validFirstCode,
        recoveryCodeHashes: setupData.recoveryCodeHashes,
      }),
    });
    const enrollRes = await mfaPost(mfaEnrollReq);
    expect(enrollRes.status).toBe(200);
    const enrollData = await enrollRes.json();
    expect(enrollData.mfaEnrolled).toBe(true);

    const loginReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "owner.bootstrap@pearlians.com",
        password: TEST_DEV_PASSWORD,
        mfaCode: validFirstCode,
      }),
    });
    const loginRes = await sessionPost(loginReq);
    expect(loginRes.status).toBe(200);
    const loginData = await loginRes.json();
    expect(loginData.session.role).toBe("ADMIN");
  });

  // 8. Staff member without MFA enrolled gets enrollment prompt instead of lockout
  it("prompts un-enrolled staff to enroll MFA rather than locking them out", async () => {
    await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94771234567",
      otpCode: "123456",
    });

    const loginReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "owner.bootstrap@pearlians.com",
        password: TEST_DEV_PASSWORD,
      }),
    });

    const res = await sessionPost(loginReq);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.mfaRequired).toBe(true);
    expect(data.mfaEnrolled).toBe(false);
    expect(data.redirectUrl).toBe("/auth/mfa-setup");
  });

  // 9. Recovery code login and burning
  it("authenticates staff using a valid single-use recovery code and burns it", async () => {
    const loginWithRecoveryReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: TEST_DEV_PASSWORD,
        recoveryCode: "RECO-1234",
      }),
    });

    const res1 = await sessionPost(loginWithRecoveryReq);
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.session.role).toBe("ADMIN");

    const secondLoginReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: TEST_DEV_PASSWORD,
        recoveryCode: "RECO-1234",
      }),
    });
    const res2 = await sessionPost(secondLoginReq);
    expect(res2.status).toBe(401);
    const data2 = await res2.json();
    expect(data2.error).toBe("INVALID_RECOVERY_CODE");
  });

  // 10. Recovery codes regeneration
  it("allows authenticated staff to regenerate 8 new recovery codes via PUT /api/auth/mfa", async () => {
    const regenReq = new NextRequest("http://localhost:3000/api/auth/mfa", {
      method: "PUT",
    });
    const { signSessionToken, SESSION_COOKIE_NAME } = await import("@/lib/auth/session");
    const token = await signSessionToken({
      userId: "usr-admin-001",
      email: "admin@pearlians.com",
      name: "Nalin Perera",
      role: "ADMIN",
      status: "ACTIVE",
    });
    regenReq.cookies.set(SESSION_COOKIE_NAME, token);

    const res = await mfaPut(regenReq);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.recoveryCodes.length).toBe(8);
  });

  // 11. Password Policy Enforcement (Item I: min 12 chars + common password blacklist)
  it("enforces password policy on admin bootstrap: rejects < 12 chars and blacklisted passwords", async () => {
    const shortReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: "Short1!",
      }),
    });
    const shortRes = await bootstrapPost(shortReq);
    expect(shortRes.status).toBe(400);
    const shortData = await shortRes.json();
    expect(shortData.error).toMatch(/VALIDATION_ERROR|WEAK_PASSWORD/);

    const blacklistReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: "password12345",
      }),
    });
    const blacklistRes = await bootstrapPost(blacklistReq);
    expect(blacklistRes.status).toBe(400);
    const blacklistData = await blacklistRes.json();
    expect(blacklistData.error).toBe("WEAK_PASSWORD");
    expect(blacklistData.message).toContain("blacklist");

    const strongReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: "CeylonEmerald2026!#",
      }),
    });
    const strongRes = await bootstrapPost(strongReq);
    expect(strongRes.status).toBe(200);
    const strongData = await strongRes.json();
    expect(strongData.success).toBe(true);
  });

  // 12. Fix 4: Bootstrap password handled strictly via Supabase Auth Admin API; zero password or OTP logging
  it("Fix 4: provisions admin password exclusively via Supabase Auth Admin API (no p_password_hash in RPC) and writes zero passwords or OTP codes to console.log/error", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const secretPassword = "UniqueAdminSecret_2026!#";
    const secretOtp = "849201";
    const capturedCalls: Array<{ url: string; body: any }> = [];

    vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : null;
      capturedCalls.push({ url, body: parsedBody });

      if (url.includes("/rest/v1/rpc/check_and_increment_rate_limit")) {
        return new Response(JSON.stringify({ allowed: true, remaining: 4, reset_seconds: 300 }), { status: 200 });
      }
      if (url.includes("/rest/v1/users?role=eq.ADMIN")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("/auth/v1/admin/users")) {
        return new Response(JSON.stringify({ id: "auth-usr-001" }), { status: 200 });
      }
      if (url.includes("/rest/v1/rpc/claim_admin_bootstrap_tx")) {
        return new Response(JSON.stringify({ success: true, user_id: "usr-admin-db-001" }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    try {
      await sendBootstrapOtp({
        destination: "owner.bootstrap@pearlians.com",
        channel: "EMAIL",
        clientIp: "198.51.100.1",
      });

      const bootReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "owner.bootstrap@pearlians.com",
          phone: "+94771234567",
          otpCode: secretOtp,
          password: secretPassword,
        }),
      });
      const res = await bootstrapPost(bootReq);
      expect(res.status).toBe(200);

      // 1. Verify Supabase Auth Admin API received the password
      const authAdminCall = capturedCalls.find((c) => c.url.includes("/auth/v1/admin/users"));
      expect(authAdminCall).toBeDefined();
      expect(authAdminCall?.body.password).toBe(secretPassword);
      expect(authAdminCall?.body.email).toBe("owner.bootstrap@pearlians.com");

      // 2. Verify claim_admin_bootstrap_tx RPC payload has NO p_password_hash or password field
      const rpcCall = capturedCalls.find((c) => c.url.includes("/rest/v1/rpc/claim_admin_bootstrap_tx"));
      expect(rpcCall).toBeDefined();
      expect(rpcCall?.body).not.toHaveProperty("p_password_hash");
      expect(rpcCall?.body).not.toHaveProperty("password");
      expect(JSON.stringify(rpcCall?.body)).not.toContain(secretPassword);
      const sha256Password = crypto.createHash("sha256").update(secretPassword).digest("hex");
      expect(JSON.stringify(rpcCall?.body)).not.toContain(sha256Password);

      // 3. Verify neither password nor OTP code was ever written to console.log, console.error, or console.warn
      const allConsoleOutput = [
        ...logSpy.mock.calls.flat(),
        ...errSpy.mock.calls.flat(),
        ...warnSpy.mock.calls.flat(),
      ]
        .map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg)))
        .join(" ");

      expect(allConsoleOutput).not.toContain(secretPassword);
      expect(allConsoleOutput).not.toContain(sha256Password);
      expect(allConsoleOutput).not.toContain(secretOtp);
    } finally {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });
});
