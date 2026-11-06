import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { isRouteAllowed, middleware } from "@/middleware";
import {
  signSessionToken,
  verifySessionToken,
  SESSION_COOKIE_NAME,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  getBootstrapStatus,
  claimAdminBootstrap,
  resetBootstrapForTesting,
} from "@/lib/auth/bootstrap";
import { resetRateLimitsForTesting } from "@/lib/security/rate-limit";
import { POST as sessionPost } from "@/app/api/auth/session/route";
import { computeTotpCode } from "@/lib/auth/totp";
import { blockUser, revokeUserSessions, resetSeededUsersForTesting } from "@/lib/auth/user-resolver";

describe("Phase 2: Auth, Escalation Prevention & Bootstrap Security", () => {
  beforeEach(() => {
    resetBootstrapForTesting();
    resetRateLimitsForTesting();
    resetSeededUsersForTesting();
  });

  // 1. RBAC Isolation Matrix across all 6 Roles (OSC-1)
  it("enforces strict boundary isolation across all 6 roles", () => {
    // INFLUENCER isolation
    expect(isRouteAllowed("INFLUENCER", "/influencer")).toBe(true);
    expect(isRouteAllowed("INFLUENCER", "/influencer/payouts")).toBe(true);
    expect(isRouteAllowed("INFLUENCER", "/admin")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/account")).toBe(false);

    // CUSTOMER isolation
    expect(isRouteAllowed("CUSTOMER", "/account")).toBe(true);
    expect(isRouteAllowed("CUSTOMER", "/influencer")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/admin")).toBe(false);

    // HOTEL_OWNER isolation
    expect(isRouteAllowed("HOTEL_OWNER", "/partner/hotel")).toBe(true);
    expect(isRouteAllowed("HOTEL_OWNER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("HOTEL_OWNER", "/influencer")).toBe(false);
    expect(isRouteAllowed("HOTEL_OWNER", "/admin")).toBe(false);

    // VEHICLE_OWNER isolation
    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/vehicle")).toBe(true);
    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("VEHICLE_OWNER", "/influencer")).toBe(false);
    expect(isRouteAllowed("VEHICLE_OWNER", "/admin")).toBe(false);

    // WEBSITE_MANAGER vs ADMIN
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/catalog")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/bookings")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/users")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/settings")).toBe(false);

    // ADMIN has full administrative oversight
    expect(isRouteAllowed("ADMIN", "/admin")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/admin/finance")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/admin/users")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/admin/settings")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/partner/hotel")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/partner/vehicle")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/influencer")).toBe(true);
  });

  // 2. Session Integrity & Tamper Resistance (SEC-01)
  it("rejects forged or modified session claims and tokens", async () => {
    const validPayload: Omit<SessionPayload, "exp"> = {
      userId: "usr-guest-999",
      email: "guest@example.com",
      name: "Guest User",
      role: "CUSTOMER",
      status: "ACTIVE",
    };

    const token = await signSessionToken(validPayload, 3600);
    expect(token).toBeTruthy();

    // Legitimate token succeeds
    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.role).toBe("CUSTOMER");
    expect(verified?.userId).toBe("usr-guest-999");

    // Tamper with payload: Change CUSTOMER to ADMIN
    const [payloadB64, sig] = token.split(".");
    const decoded = JSON.parse(
      Buffer.from(payloadB64.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8")
    );
    decoded.role = "ADMIN";
    const forgedPayloadB64 = Buffer.from(JSON.stringify(decoded))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const forgedToken = `${forgedPayloadB64}.${sig}`;

    const forgedVerified = await verifySessionToken(forgedToken);
    expect(forgedVerified).toBeNull();

    // Tamper with signature
    const corruptSigToken = `${payloadB64}.${sig.slice(0, -4)}0000`;
    expect(await verifySessionToken(corruptSigToken)).toBeNull();

    // Expired token
    const expiredToken = await signSessionToken(validPayload, -60); // expired 60s ago
    expect(await verifySessionToken(expiredToken)).toBeNull();

    // Completely bogus token
    expect(await verifySessionToken("invalid.token.here")).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
  });

  // 3. One-Time Self-Disabling Admin Bootstrap (OSC-2, WS1)
  it("enforces admin bootstrap verification, MFA requirement, and permanent self-disable", async () => {
    // Initial status available
    const initialStatus = await getBootstrapStatus();
    expect(initialStatus.available).toBe(true);

    // Mismatched email fails
    const failEmail = await claimAdminBootstrap({
      email: "intruder@evil.com",
      phone: "+94770000000",
      mfaSecret: "JBSWY3DPEHPK3PXP_MFA_SECRET_KEY",
    });
    expect(failEmail.success).toBe(false);
    expect(failEmail.error).toBe("BOOTSTRAP_EMAIL_MISMATCH");

    // Missing MFA secret fails
    const failMfa = await claimAdminBootstrap({
      email: "admin@pearlians.com",
      phone: "+94770000000",
      mfaSecret: "short",
    });
    expect(failMfa.success).toBe(false);
    expect(failMfa.error).toBe("MFA_ENROLLMENT_REQUIRED");

    // Valid claim succeeds
    const successResult = await claimAdminBootstrap({
      email: "admin@pearlians.com",
      phone: "+94770000000",
      mfaSecret: "BASE32SECRETKEY1234567890EXTRA",
    });
    expect(successResult.success).toBe(true);
    expect(successResult.adminUser?.role).toBe("ADMIN");
    expect(successResult.adminUser?.mfaEnrolled).toBe(true);

    // Subsequent bootstrap attempts are locked out permanently
    const replayStatus = await getBootstrapStatus();
    expect(replayStatus.available).toBe(false);
    expect(replayStatus.reason).toMatch(/ADMIN_ALREADY_/);

    const replayClaim = await claimAdminBootstrap({
      email: "admin@pearlians.com",
      phone: "+94770000000",
      mfaSecret: "BASE32SECRETKEY1234567890EXTRA",
    });
    expect(replayClaim.success).toBe(false);
    expect(replayClaim.error).toMatch(/ADMIN_ALREADY_/);
  });

  // 4. Rejection of DEV_ROLE in production (FIND-01)
  it("rejects DEV_ROLE mode with HTTP 404 in production environment", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = "production";

    try {
      const req = new NextRequest("http://localhost:3000/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "DEV_ROLE",
          role: "ADMIN",
        }),
      });

      const res = await sessionPost(req);
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe("NOT_FOUND");
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
    }
  });

  // 5. Rejection of client-supplied role in EMAIL_PASSWORD (FIND-01)
  it("ignores client-supplied role in EMAIL_PASSWORD and resolves role strictly from database", async () => {
    // Attacker sends request with role: "ADMIN" for a regular customer email
    const req = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "test.traveler@example.com",
        password: "secure_password_123",
        role: "ADMIN", // Attacker attempt to escalate
      }),
    });

    const res = await sessionPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    // Role MUST be CUSTOMER from the database, not ADMIN!
    expect(data.session.role).toBe("CUSTOMER");
    expect(data.session.role).not.toBe("ADMIN");
  });

  // 6. Zero fallback for missing SESSION_HMAC_SECRET in production (FIND-04)
  it("throws fatal error when SESSION_HMAC_SECRET is missing in production with zero fallback", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSessionSecret = process.env.SESSION_HMAC_SECRET;
    const prevQrSecret = process.env.QR_HMAC_SECRET_V1;
    const prevPiiSecret = process.env.PII_ENCRYPTION_KEY;

    (process.env as any).NODE_ENV = "production";
    delete process.env.SESSION_HMAC_SECRET;
    // Even if other keys exist, session must NOT reuse them
    process.env.QR_HMAC_SECRET_V1 = "some_qr_secret_key_32bytes_long!";
    process.env.PII_ENCRYPTION_KEY = "some_pii_secret_key_32bytes_long!";

    try {
      await expect(
        signSessionToken({
          userId: "usr-test",
          email: "test@example.com",
          name: "Test",
          role: "CUSTOMER",
          status: "ACTIVE",
        })
      ).rejects.toThrowError(/SESSION_HMAC_SECRET is strictly required in production with zero fallback/);
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      if (prevSessionSecret) process.env.SESSION_HMAC_SECRET = prevSessionSecret;
      if (prevQrSecret) process.env.QR_HMAC_SECRET_V1 = prevQrSecret;
      if (prevPiiSecret) process.env.PII_ENCRYPTION_KEY = prevPiiSecret;
    }
  });

  // 7. Wrong password gets no session (HTTP 401 and no session cookie)
  it("rejects wrong password in EMAIL_PASSWORD mode with HTTP 401 and sets no session cookie", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "test.traveler@example.com",
        password: "wrong_password_999",
      }),
    });

    const res = await sessionPost(req);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toBe("INVALID_CREDENTIALS");
    // Ensure no session cookie is returned
    expect(res.cookies.get("pearlians_session")).toBeUndefined();
  });

  // 8. Unknown email gets no session (HTTP 401 and no session cookie)
  it("rejects unknown email in EMAIL_PASSWORD mode with HTTP 401 and sets no session cookie", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "nonexistent_traveler_xyz@example.com",
        password: "secure_password_123",
      }),
    });

    const res = await sessionPost(req);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toBe("INVALID_CREDENTIALS");
    expect(res.cookies.get("pearlians_session")).toBeUndefined();
  });

  // 9. Mandatory MFA for ADMIN and WEBSITE_MANAGER
  it("strictly enforces MFA challenge for ADMIN and WEBSITE_MANAGER; blocks session without MFA", async () => {
    // 9a. ADMIN without MFA code: returns mfaRequired: true and NO session cookie
    const adminReqNoMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: "secure_password_123",
      }),
    });
    const adminResNoMfa = await sessionPost(adminReqNoMfa);
    expect(adminResNoMfa.status).toBe(200);
    const adminDataNoMfa = await adminResNoMfa.json();
    expect(adminDataNoMfa.mfaRequired).toBe(true);
    expect(adminDataNoMfa.authenticated).toBe(false);
    expect(adminResNoMfa.cookies.get("pearlians_session")).toBeUndefined();

    // 9b. ADMIN with invalid MFA code: returns HTTP 401
    const adminReqBadMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: "secure_password_123",
        mfaCode: "000000",
      }),
    });
    const adminResBadMfa = await sessionPost(adminReqBadMfa);
    expect(adminResBadMfa.status).toBe(401);
    expect(adminResBadMfa.cookies.get("pearlians_session")).toBeUndefined();

    // 9c. ADMIN with valid MFA code: issues authenticated session cookie
    const validMfaCode = computeTotpCode("JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP");
    const adminReqGoodMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: "secure_password_123",
        mfaCode: validMfaCode,
      }),
    });
    const adminResGoodMfa = await sessionPost(adminReqGoodMfa);
    expect(adminResGoodMfa.status).toBe(200);
    const adminDataGood = await adminResGoodMfa.json();
    expect(adminDataGood.authenticated).toBe(true);
    expect(adminDataGood.session.role).toBe("ADMIN");
    expect(adminResGoodMfa.cookies.get("pearlians_session")).toBeDefined();

    // 9d. WEBSITE_MANAGER without MFA: blocked from session cookie
    const managerReqNoMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "ops@pearlians.com",
        password: "secure_password_123",
      }),
    });
    const managerResNoMfa = await sessionPost(managerReqNoMfa);
    expect(managerResNoMfa.status).toBe(200);
    const managerDataNoMfa = await managerResNoMfa.json();
    expect(managerDataNoMfa.mfaRequired).toBe(true);
    expect(managerResNoMfa.cookies.get("pearlians_session")).toBeUndefined();
  });

  // 10. Rate limiting with lockout after repeated failed attempts
  it("locks out authentication attempts after 5 consecutive failures", async () => {
    const targetEmail = "test.traveler@example.com";

    // 5 consecutive failed attempts
    for (let i = 0; i < 5; i++) {
      const failReq = new NextRequest("http://localhost:3000/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "192.168.1.100" },
        body: JSON.stringify({
          mode: "EMAIL_PASSWORD",
          email: targetEmail,
          password: `wrong_pass_${i}`,
        }),
      });
      const failRes = await sessionPost(failReq);
      expect(failRes.status).toBe(401);
    }

    // 6th attempt must be locked out (HTTP 429)
    const lockedReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "192.168.1.100" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: targetEmail,
        password: "secure_password_123", // Even with right password, locked out!
      }),
    });
    const lockedRes = await sessionPost(lockedReq);
    expect(lockedRes.status).toBe(429);
    const lockedData = await lockedRes.json();
    expect(lockedData.error).toBe("ACCOUNT_LOCKED_TEMPORARILY");
  });

  // 11. Immediate Session Revocation on User Block (SEC-08, FIND-01)
  it("blocks user immediately and revokes active valid session cookie on next request", async () => {
    const targetEmail = "test.traveler@example.com";
    const token = await signSessionToken({
      userId: "usr-customer-001",
      email: targetEmail,
      name: "Test Traveler",
      role: "CUSTOMER",
      status: "ACTIVE",
      sessionVersion: 1,
    });

    // Valid before block
    const reqBefore = new NextRequest("http://localhost:3000/account", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const resBefore = await middleware(reqBefore);
    expect(resBefore.status).toBe(200);

    // Administrative block action
    await blockUser(targetEmail);

    // Next request MUST fail immediately and clear the cookie
    const reqAfter = new NextRequest("http://localhost:3000/account", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const resAfter = await middleware(reqAfter);
    expect(resAfter.status).toBe(307);
    expect(resAfter.headers.get("location")).toContain("/auth/sign-in");
    expect(resAfter.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);
  });

  // 12. Immediate Session Revocation via session_version (SEC-08)
  it("immediately revokes all active sessions when session_version is incremented", async () => {
    const hotelEmail = "reservations@heritance.lk";
    const tokenV1 = await signSessionToken({
      userId: "usr-hotel-001",
      email: hotelEmail,
      name: "Heritance Kandalama Partner",
      role: "HOTEL_OWNER",
      status: "ACTIVE",
      sessionVersion: 1,
    });

    const req1 = new NextRequest("http://localhost:3000/partner/hotel", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenV1}` },
    });
    const res1 = await middleware(req1);
    expect(res1.status).toBe(200);

    // Global session revocation for this account
    await revokeUserSessions(hotelEmail);

    // Subsequent request with V1 token is rejected
    const req2 = new NextRequest("http://localhost:3000/partner/hotel", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenV1}` },
    });
    const res2 = await middleware(req2);
    expect(res2.status).toBe(307);
    expect(res2.headers.get("location")).toContain("/auth/sign-in");
    expect(res2.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);
  });

  // 13. Role-Based Idle Timeouts: Staff sessions timeout after 30 minutes of inactivity
  it("enforces 30-minute idle timeout on staff sessions (SEC-08)", async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    // Staff session created 35 minutes ago, last active 35 minutes ago
    const expiredStaffToken = await signSessionToken(
      {
        userId: "usr-admin-001",
        email: "admin@pearlians.com",
        name: "Nalin Perera (Admin)",
        role: "ADMIN",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: nowSec - 2100,
        lastActive: nowSec - 2100, // 35 minutes ago (> 30 min idle timeout)
      },
      28800
    );

    const verified = await verifySessionToken(expiredStaffToken);
    expect(verified).toBeNull(); // Rejected due to idle timeout

    // Active staff session (active 5 minutes ago) is valid
    const activeStaffToken = await signSessionToken(
      {
        userId: "usr-admin-001",
        email: "admin@pearlians.com",
        name: "Nalin Perera (Admin)",
        role: "ADMIN",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: nowSec - 300,
        lastActive: nowSec - 300, // 5 minutes ago (< 30 min)
      },
      28800
    );

    const activeVerified = await verifySessionToken(activeStaffToken);
    expect(activeVerified).not.toBeNull();
    expect(activeVerified?.role).toBe("ADMIN");
  });
});
