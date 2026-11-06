import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  claimAdminBootstrap,
  resetBootstrapForTesting,
} from "@/lib/auth/bootstrap";
import { POST as bootstrapPost, GET as bootstrapGet } from "@/app/api/auth/bootstrap/route";
import { POST as sessionPost } from "@/app/api/auth/session/route";
import { GET as mfaGet, POST as mfaPost, PUT as mfaPut } from "@/app/api/auth/mfa/route";
import { computeTotpCode } from "@/lib/auth/totp";
import { DEV_SEEDED_USERS } from "@/lib/auth/user-resolver";

describe("Admin Bootstrap Safety, Concurrency, and MFA Lifecycle (SEC-08, OSC-2)", () => {
  beforeEach(() => {
    resetBootstrapForTesting();
    process.env.ADMIN_BOOTSTRAP_EMAIL = "owner.bootstrap@pearlians.com";
    process.env.ADMIN_BOOTSTRAP_PHONE = "+94771234567";
    delete DEV_SEEDED_USERS["owner.bootstrap@pearlians.com"];
    DEV_SEEDED_USERS["admin@pearlians.com"].recoveryCodesHash = [
      "9aed62993d2cc88b1b48d0602865466e46bfee559c32b745d1aae11a32b764c3",
    ];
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
      otpCode: "000000", // invalid OTP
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
      role: "CUSTOMER", // Attacker attempts to downgrade or inject unauthorized role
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

    // Second call must fail
    const secondCall = await claimAdminBootstrap({
      email: "owner.bootstrap@pearlians.com",
      phone: "+94771234567",
      otpCode: "123456",
    });
    expect(secondCall.success).toBe(false);
    expect(secondCall.error).toMatch(/ADMIN_ALREADY_/);

    // GET /api/auth/bootstrap status returns disabled (404)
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
    // A. Bootstrap endpoint call
    const bootstrapReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: "Secure_password_123",
      }),
    });
    const bootRes = await bootstrapPost(bootstrapReq);
    expect(bootRes.status).toBe(200);
    const bootData = await bootRes.json();
    expect(bootData.redirectUrl).toBe("/auth/mfa-setup");

    // B. First visit to /api/auth/mfa: generates setup parameters without requiring a prior code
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

    // C. User submits initial 6-digit code to complete enrollment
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

    // D. Normal login with valid password and TOTP code succeeds
    const loginReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "owner.bootstrap@pearlians.com",
        password: "Secure_password_123",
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
    // Bootstrap the admin account (creates account with mfaEnabled: false)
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
        password: "Secure_password_123",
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
    // admin@pearlians.com is seeded with test recovery code "RECO-1234"
    const loginWithRecoveryReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: "Secure_password_123",
        recoveryCode: "RECO-1234",
      }),
    });

    const res1 = await sessionPost(loginWithRecoveryReq);
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.session.role).toBe("ADMIN");

    // Second login attempt with the SAME recovery code MUST FAIL (code was burned)
    const secondLoginReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: "secure_password_123",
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
    // Set admin cookie on request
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
    // A. Too short (< 12 chars)
    const shortReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: "Short1!", // 7 chars
      }),
    });
    const shortRes = await bootstrapPost(shortReq);
    expect(shortRes.status).toBe(400);
    const shortData = await shortRes.json();
    expect(shortData.error).toMatch(/VALIDATION_ERROR|WEAK_PASSWORD/);

    // B. Blacklisted common password
    const blacklistReq = new NextRequest("http://localhost:3000/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner.bootstrap@pearlians.com",
        phone: "+94771234567",
        otpCode: "123456",
        password: "password12345", // 13 chars, but on blacklist
      }),
    });
    const blacklistRes = await bootstrapPost(blacklistReq);
    expect(blacklistRes.status).toBe(400);
    const blacklistData = await blacklistRes.json();
    expect(blacklistData.error).toBe("WEAK_PASSWORD");
    expect(blacklistData.message).toContain("blacklist");

    // C. Strong password with 12+ chars, mixed case, and numbers succeeds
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
});
