import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import crypto from "crypto";
import fs from "fs";
import path from "path";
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

describe("Admin Bootstrap Safety, Concurrency, and MFA Lifecycle (SEC-08, OSC-2, Hotfix-3 Item 4 & Item 9)", () => {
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

  // 12. Fix 4 & Hotfix-3 Item 4: Bootstrap password handled via Supabase Auth Admin API; NO role in user_metadata; zero password or OTP logging
  it("Fix 4 & Hotfix-3 Item 4: provisions admin password via Supabase Auth Admin API with NO role in user_metadata, and writes zero passwords or OTP codes to console", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const secretPassword = "UniqueAdminSecret_2026!#";
    const secretOtp = "849201";
    const capturedCalls: Array<{ url: string; method: string; body: any }> = [];

    vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method || "GET";
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : null;
      capturedCalls.push({ url, method, body: parsedBody });

      if (url.includes("/rest/v1/rpc/check_and_increment_rate_limit")) {
        return new Response(JSON.stringify({ allowed: true, remaining: 4, reset_seconds: 300 }), { status: 200 });
      }
      if (url.includes("/rest/v1/users?role=eq.ADMIN")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("/auth/v1/admin/users") && method === "POST") {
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

      // 1. Verify Supabase Auth Admin API received the password and user_metadata has NO role property (Hotfix-3 Item 4)
      const authAdminCall = capturedCalls.find((c) => c.url.includes("/auth/v1/admin/users") && c.method === "POST");
      expect(authAdminCall).toBeDefined();
      expect(authAdminCall?.body.password).toBe(secretPassword);
      expect(authAdminCall?.body.email).toBe("owner.bootstrap@pearlians.com");
      expect(authAdminCall?.body.user_metadata).not.toHaveProperty("role");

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

  // 13. Hotfix-3 Item 4: Codebase-wide search test proving no code under src/ reads user_metadata for authorization or role
  it("Hotfix-3 Item 4: verifies no source file under src/ reads user_metadata for authorization or role", () => {
    const srcDir = path.join(__dirname, "../../src");
    function collectTsFiles(dir: string): string[] {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...collectTsFiles(full));
        } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
          files.push(full);
        }
      }
      return files;
    }

    const allSrcFiles = collectTsFiles(srcDir);
    expect(allSrcFiles.length).toBeGreaterThan(20);

    for (const file of allSrcFiles) {
      const content = fs.readFileSync(file, "utf-8");
      // Ensure no code reads user_metadata.role or user_metadata["role"]
      expect(content).not.toMatch(/user_metadata\s*(\?\.|\.)\s*role/);
      expect(content).not.toMatch(/user_metadata\s*\[\s*['"]role['"]\s*\]/);
    }
  });

  // 14. Hotfix-3 Item 9: If claim_admin_bootstrap_tx fails after Supabase Auth user was created, deletes the orphan Auth user so flow is retryable and lost race leaves no usable admin credential
  it("Hotfix-3 Item 9: deletes orphan Supabase Auth user when claim_admin_bootstrap_tx fails (lost race or invalid OTP), leaving no usable admin credential and allowing clean retry", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = "production";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const deletedAuthUserIds: string[] = [];
    let rpcShouldFailWith = "INVALID_EMAIL_OTP_CODE";

    vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method || "GET";

      if (url.includes("/rest/v1/users?role=eq.ADMIN")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("/auth/v1/admin/users") && method === "POST") {
        return new Response(JSON.stringify({ id: "orphan-auth-id-999" }), { status: 200 });
      }
      if (url.includes("/auth/v1/admin/users/") && method === "DELETE") {
        const id = url.split("/auth/v1/admin/users/")[1];
        deletedAuthUserIds.push(decodeURIComponent(id));
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (url.includes("/rest/v1/rpc/claim_admin_bootstrap_tx")) {
        if (rpcShouldFailWith) {
          return new Response(JSON.stringify({ message: rpcShouldFailWith }), { status: 400 });
        }
        return new Response(JSON.stringify({ success: true, user_id: "usr-admin-final-001" }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    try {
      // Attempt 1: RPC fails with INVALID_EMAIL_OTP_CODE -> orphan Auth user is immediately deleted
      const failedAttempt = await claimAdminBootstrap({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "000000",
        password: "StrongAdminPassword_2026!#",
      });
      expect(failedAttempt.success).toBe(false);
      expect(failedAttempt.error).toBe("UNVERIFIED_IDENTITY_INVALID_OTP");
      expect(failedAttempt.orphanAuthUserCleanedUp).toBe(true);
      expect(deletedAuthUserIds).toEqual(["orphan-auth-id-999"]);

      // Attempt 2: Retry with valid OTP after orphan cleanup -> succeeds cleanly!
      rpcShouldFailWith = "";
      const retryAttempt = await claimAdminBootstrap({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "849201",
        password: "StrongAdminPassword_2026!#",
      });
      expect(retryAttempt.success).toBe(true);
      expect(retryAttempt.adminUser?.userId).toBe("usr-admin-final-001");
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });

  // 15. Hotfix-5 Item 5: Mock OTP/Email adapters are refused in production, and bootstrap completes with email OTP verification alone when SMS is not used
  it("Hotfix-5 Item 5: refuses MockSmsAdapter, MockWhatsAppAdapter, and ConsoleMockEmailAdapter in production, and completes bootstrap with email OTP verification alone (phoneOtpCode omitted)", async () => {
    const { MockSmsAdapter, MockWhatsAppAdapter } = await import("@/lib/security/otp-manager");
    const { getEmailAdapter } = await import("@/lib/notifications/email");

    const prevNodeEnv = process.env.NODE_ENV;
    const prevResendKey = process.env.RESEND_API_KEY;
    const prevEmailFrom = process.env.EMAIL_FROM;
    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_FROM;
      delete process.env.TWILIO_ACCOUNT_SID;
      delete process.env.TWILIO_AUTH_TOKEN;
      delete process.env.TWILIO_FROM_PHONE;

      // 1) Mock adapters throw FATAL SECURITY VIOLATION in production
      expect(() => new MockSmsAdapter()).toThrow(/FATAL SECURITY VIOLATION \(SYS-06\)/);
      expect(() => new MockWhatsAppAdapter()).toThrow(/FATAL SECURITY VIOLATION \(SYS-06\)/);
      expect(() => getEmailAdapter()).toThrow(/FATAL SECURITY VIOLATION \(SYS-11\)/);

      // 2) Bootstrap completes in production with email OTP verification alone (phoneOtpCode omitted -> p_phone_code: null)
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
      process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
      process.env.RESEND_API_KEY = "re_test_live_key";
      process.env.EMAIL_FROM = "bookings@pearlians.com";
      process.env.SESSION_HMAC_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

      let capturedRpcBody: any = null;
      vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        const method = init?.method || "GET";

        if (url.includes("/rest/v1/rpc/check_and_increment_rate_limit")) {
          return new Response(JSON.stringify({ allowed: true, remaining: 4, reset_seconds: 300 }), { status: 200 });
        }
        if (url.includes("/rest/v1/users?role=eq.ADMIN")) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.includes("/auth/v1/admin/users") && method === "POST") {
          return new Response(JSON.stringify({ id: "auth-email-only-001" }), { status: 200 });
        }
        if (url.includes("/rest/v1/rpc/claim_admin_bootstrap_tx")) {
          capturedRpcBody = init?.body ? JSON.parse(String(init.body)) : null;
          return new Response(JSON.stringify({ success: true, user_id: "usr-admin-email-only-001" }), { status: 200 });
        }
        return new Response(JSON.stringify({}), { status: 200 });
      });

      const req = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-nf-client-connection-ip": "198.51.100.42",
        },
        body: JSON.stringify({
          email: "owner.bootstrap@pearlians.com",
          phone: "+94771234567",
          otpCode: "849201",
          // phoneOtpCode intentionally omitted: email verification alone
          password: "CeylonEmerald2026!#",
        }),
      });

      const res = await bootstrapPost(req);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.adminUser.userId).toBe("usr-admin-email-only-001");
      expect(capturedRpcBody).toBeDefined();
      expect(capturedRpcBody.p_email_code).toBe("849201");
      expect(capturedRpcBody.p_phone_code).toBeNull();
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      if (prevResendKey !== undefined) process.env.RESEND_API_KEY = prevResendKey;
      else delete process.env.RESEND_API_KEY;
      if (prevEmailFrom !== undefined) process.env.EMAIL_FROM = prevEmailFrom;
      else delete process.env.EMAIL_FROM;
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.SESSION_HMAC_SECRET;
    }
  });
});
