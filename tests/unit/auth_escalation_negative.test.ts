import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { isRouteAllowed, middleware } from "@/middleware";
import {
  signSessionToken,
  verifySessionToken,
  SESSION_COOKIE_NAME,
  type SessionPayload,
  type UserRole,
} from "@/lib/auth/session";
import {
  getBootstrapStatus,
  claimAdminBootstrap,
  resetBootstrapForTesting,
} from "@/lib/auth/bootstrap";
import { resetRateLimitsForTesting } from "@/lib/security/rate-limit";
import { POST as sessionPost, GET as sessionGet } from "@/app/api/auth/session/route";
import { computeTotpCode } from "@/lib/auth/totp";
import {
  blockUser,
  revokeUserSessions,
  resetSeededUsersForTesting,
  validateActiveUserSession,
  resolveUserByEmailOrId,
  resolveUserFromDatabase,
  invalidateUserCache,
} from "@/lib/auth/user-resolver";

const TEST_DEV_PASSWORD = "TestDevPassword_2026!#";
const TEST_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

describe("Phase 2: Auth, Escalation Prevention & Bootstrap Security", () => {
  beforeEach(() => {
    process.env.DEV_TEST_PASSWORD = TEST_DEV_PASSWORD;
    process.env.DEV_TEST_TOTP_SECRET = TEST_TOTP_SECRET;
    process.env.DEV_TEST_OTP_CODE = "123456";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetBootstrapForTesting();
    resetRateLimitsForTesting();
    resetSeededUsersForTesting();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // 1. RBAC Isolation Matrix across all 6 Roles (OSC-1)
  it("enforces strict boundary isolation across all 6 roles", () => {
    expect(isRouteAllowed("INFLUENCER", "/influencer")).toBe(true);
    expect(isRouteAllowed("INFLUENCER", "/influencer/payouts")).toBe(true);
    expect(isRouteAllowed("INFLUENCER", "/admin")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/account")).toBe(false);

    expect(isRouteAllowed("CUSTOMER", "/account")).toBe(true);
    expect(isRouteAllowed("CUSTOMER", "/influencer")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/admin")).toBe(false);

    expect(isRouteAllowed("HOTEL_OWNER", "/partner/hotel")).toBe(true);
    expect(isRouteAllowed("HOTEL_OWNER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("HOTEL_OWNER", "/influencer")).toBe(false);
    expect(isRouteAllowed("HOTEL_OWNER", "/admin")).toBe(false);

    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/vehicle")).toBe(true);
    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("VEHICLE_OWNER", "/influencer")).toBe(false);
    expect(isRouteAllowed("VEHICLE_OWNER", "/admin")).toBe(false);

    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/catalog")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/bookings")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/users")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/settings")).toBe(false);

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

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.role).toBe("CUSTOMER");
    expect(verified?.userId).toBe("usr-guest-999");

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

    const corruptSigToken = `${payloadB64}.${sig.slice(0, -4)}0000`;
    expect(await verifySessionToken(corruptSigToken)).toBeNull();

    const expiredToken = await signSessionToken(validPayload, -60);
    expect(await verifySessionToken(expiredToken)).toBeNull();

    expect(await verifySessionToken("invalid.token.here")).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
  });

  // 3. One-Time Self-Disabling Admin Bootstrap (OSC-2, WS1)
  it("enforces admin bootstrap verification, MFA requirement, and permanent self-disable", async () => {
    const initialStatus = await getBootstrapStatus();
    expect(initialStatus.available).toBe(true);

    const failEmail = await claimAdminBootstrap({
      email: "intruder@evil.com",
      phone: "+94770000000",
      mfaSecret: "JBSWY3DPEHPK3PXP_MFA_SECRET_KEY",
    });
    expect(failEmail.success).toBe(false);
    expect(failEmail.error).toBe("BOOTSTRAP_EMAIL_MISMATCH");

    const failMfa = await claimAdminBootstrap({
      email: "admin@pearlians.com",
      phone: "+94770000000",
      mfaSecret: "short",
    });
    expect(failMfa.success).toBe(false);
    expect(failMfa.error).toBe("MFA_ENROLLMENT_REQUIRED");

    const successResult = await claimAdminBootstrap({
      email: "admin@pearlians.com",
      phone: "+94770000000",
      mfaSecret: "BASE32SECRETKEY1234567890EXTRA",
    });
    expect(successResult.success).toBe(true);
    expect(successResult.adminUser?.role).toBe("ADMIN");
    expect(successResult.adminUser?.mfaEnrolled).toBe(true);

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
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ allowed: true, remaining: 19, reset_seconds: 60 }), {
        status: 200,
      })
    );

    try {
      const req = new NextRequest("http://localhost:3000/api/auth/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-nf-client-connection-ip": "203.0.113.10",
        },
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
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });

  // 5. Rejection of client-supplied role in EMAIL_PASSWORD (FIND-01)
  it("ignores client-supplied role in EMAIL_PASSWORD and resolves role strictly from database", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "test.traveler@example.com",
        password: TEST_DEV_PASSWORD,
        role: "ADMIN",
      }),
    });

    const res = await sessionPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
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
        password: TEST_DEV_PASSWORD,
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
    const adminReqNoMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: TEST_DEV_PASSWORD,
      }),
    });
    const adminResNoMfa = await sessionPost(adminReqNoMfa);
    expect(adminResNoMfa.status).toBe(200);
    const adminDataNoMfa = await adminResNoMfa.json();
    expect(adminDataNoMfa.mfaRequired).toBe(true);
    expect(adminDataNoMfa.authenticated).toBe(false);
    expect(adminResNoMfa.cookies.get("pearlians_session")).toBeUndefined();

    const adminReqBadMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: TEST_DEV_PASSWORD,
        mfaCode: "000000",
      }),
    });
    const adminResBadMfa = await sessionPost(adminReqBadMfa);
    expect(adminResBadMfa.status).toBe(401);
    expect(adminResBadMfa.cookies.get("pearlians_session")).toBeUndefined();

    const validMfaCode = computeTotpCode(TEST_TOTP_SECRET);
    const adminReqGoodMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "admin@pearlians.com",
        password: TEST_DEV_PASSWORD,
        mfaCode: validMfaCode,
      }),
    });
    const adminResGoodMfa = await sessionPost(adminReqGoodMfa);
    expect(adminResGoodMfa.status).toBe(200);
    const adminDataGood = await adminResGoodMfa.json();
    expect(adminDataGood.authenticated).toBe(true);
    expect(adminDataGood.session.role).toBe("ADMIN");
    expect(adminResGoodMfa.cookies.get("pearlians_session")).toBeDefined();

    const managerReqNoMfa = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: "ops@pearlians.com",
        password: TEST_DEV_PASSWORD,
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

    const lockedReq = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "192.168.1.100" },
      body: JSON.stringify({
        mode: "EMAIL_PASSWORD",
        email: targetEmail,
        password: TEST_DEV_PASSWORD,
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

    const reqBefore = new NextRequest("http://localhost:3000/account", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const resBefore = await middleware(reqBefore);
    expect(resBefore.status).toBe(200);

    await blockUser(targetEmail);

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

    await revokeUserSessions(hotelEmail);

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
    const expiredStaffToken = await signSessionToken(
      {
        userId: "usr-admin-001",
        email: "admin@pearlians.com",
        name: "Nalin Perera (Admin)",
        role: "ADMIN",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: nowSec - 2100,
        lastActive: nowSec - 2100,
      },
      28800
    );

    const verified = await verifySessionToken(expiredStaffToken);
    expect(verified).toBeNull();

    const activeStaffToken = await signSessionToken(
      {
        userId: "usr-admin-001",
        email: "admin@pearlians.com",
        name: "Nalin Perera (Admin)",
        role: "ADMIN",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: nowSec - 300,
        lastActive: nowSec - 300,
      },
      28800
    );

    const activeVerified = await verifySessionToken(activeStaffToken);
    expect(activeVerified).not.toBeNull();
    expect(activeVerified?.role).toBe("ADMIN");
  });

  // 14. Fix 1: 3-state lookup (FOUND, NOT_FOUND, LOOKUP_FAILED) and Fail-Closed across ALL 6 roles
  it("Fix 1: enforces 401 on deleted user, 403 on blocked user, and 503 fail-closed on DB error & timeout for every role (including CUSTOMER)", async () => {
    const allRoles: Array<{ role: UserRole; path: string; apiPath: string }> = [
      { role: "ADMIN", path: "/admin", apiPath: "/api/admin/alerts" },
      { role: "WEBSITE_MANAGER", path: "/admin/catalog", apiPath: "/api/admin/catalog" },
      { role: "CUSTOMER", path: "/account", apiPath: "/api/account/manifest" },
      { role: "HOTEL_OWNER", path: "/partner/hotel", apiPath: "/api/partner/hotel" },
      { role: "VEHICLE_OWNER", path: "/partner/vehicle", apiPath: "/api/partner/vehicle" },
      { role: "INFLUENCER", path: "/influencer", apiPath: "/api/influencer" },
    ];

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.SESSION_HMAC_SECRET = "prod-session-hmac-secret-32bytes-minimum!";

    try {
      for (const { role, apiPath } of allRoles) {
        const userId = `usr-role-${role.toLowerCase()}`;
        const email = `${role.toLowerCase()}@pearlians.com`;
        const token = await signSessionToken({
          userId,
          email,
          name: `${role} User`,
          role,
          status: "ACTIVE",
          sessionVersion: 1,
        });

        // Case A: Deleted user (DB returns 200 OK with empty array []) -> NOT_FOUND -> HTTP 401 & clears cookie
        vi.spyOn(global, "fetch").mockResolvedValueOnce(
          new Response(JSON.stringify([]), { status: 200 })
        );
        const lookupNotFound = await resolveUserByEmailOrId(userId);
        expect(lookupNotFound.status).toBe("NOT_FOUND");

        vi.spyOn(global, "fetch").mockResolvedValueOnce(
          new Response(JSON.stringify([]), { status: 200 })
        );
        const reqDeleted = new NextRequest(`http://localhost:3000${apiPath}`, {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        });
        const resDeleted = await middleware(reqDeleted);
        expect(resDeleted.status).toBe(401);
        expect(resDeleted.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);

        // Case B: Blocked user (DB returns user with status: BLOCKED) -> HTTP 403/401 & clears cookie
        vi.spyOn(global, "fetch").mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                id: userId,
                email,
                full_name: `${role} User`,
                role,
                status: "BLOCKED",
                session_version: 1,
              },
            ]),
            { status: 200 }
          )
        );
        const checkBlocked = await validateActiveUserSession(
          {
            userId,
            email,
            name: `${role} User`,
            role,
            status: "ACTIVE",
            sessionVersion: 1,
            exp: Math.floor(Date.now() / 1000) + 3600,
          },
          { bypassCache: true }
        );
        expect(checkBlocked.valid).toBe(false);
        expect(checkBlocked.reason).toBe("ACCOUNT_BLOCKED");
        expect(checkBlocked.httpStatus).toBe(403);

        // Clear cache after blocked user test so Case C and Case D hit the database
        invalidateUserCache(userId);
        invalidateUserCache(email);

        // Case C: Database HTTP 500 error -> LOOKUP_FAILED -> HTTP 503 Service Unavailable for ALL roles (including CUSTOMER!)
        vi.spyOn(global, "fetch").mockResolvedValueOnce(
          new Response("Internal Server Error", { status: 500 })
        );
        const reqDbError = new NextRequest(`http://localhost:3000${apiPath}`, {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        });
        const resDbError = await middleware(reqDbError);
        expect(resDbError.status).toBe(503);
        const dbErrBody = await resDbError.json();
        expect(dbErrBody.error).toBe("SERVICE_UNAVAILABLE");
        expect(dbErrBody.reason).toContain("LOOKUP_FAILED:DB_HTTP_500");

        // Case D: Database Timeout (AbortError / TimeoutError) -> LOOKUP_FAILED -> HTTP 503 Service Unavailable for ALL roles
        const timeoutErr = new Error("The operation was aborted due to timeout");
        timeoutErr.name = "TimeoutError";
        vi.spyOn(global, "fetch").mockRejectedValueOnce(timeoutErr);

        const reqTimeout = new NextRequest(`http://localhost:3000${apiPath}`, {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        });
        const resTimeout = await middleware(reqTimeout);
        expect(resTimeout.status).toBe(503);
        const timeoutBody = await resTimeout.json();
        expect(timeoutBody.error).toBe("SERVICE_UNAVAILABLE");
        expect(timeoutBody.reason).toContain("LOOKUP_FAILED:DB_TIMEOUT");

        // Also verify GET /api/auth/session returns 503 on DB timeout
        vi.spyOn(global, "fetch").mockRejectedValueOnce(timeoutErr);
        const sessionGetReq = new NextRequest("http://localhost:3000/api/auth/session", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        });
        const sessionGetRes = await sessionGet(sessionGetReq);
        expect(sessionGetRes.status).toBe(503);
      }
    } finally {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });

  // 15. Fix 3: Proof that dev credential paths are completely unreachable when NODE_ENV=production
  it("Fix 3: proves dev credential paths and DEV_SEEDED_USERS fallback are unreachable when NODE_ENV=production", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = "production";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    try {
      const lookup = await resolveUserFromDatabase("admin@pearlians.com");
      expect(lookup.status).toBe("LOOKUP_FAILED");
      expect(lookup.user).toBeNull();

      const credCheck = await (await import("@/lib/auth/user-resolver")).verifyUserCredentials(
        "admin@pearlians.com",
        TEST_DEV_PASSWORD
      );
      expect(credCheck.valid).toBe(false);
      expect(credCheck.error).toBe("PRODUCTION_DATABASE_REQUIRED");
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
    }
  });
});
