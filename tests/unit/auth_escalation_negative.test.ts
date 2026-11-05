import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { isRouteAllowed } from "@/middleware";
import {
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  getBootstrapStatus,
  claimAdminBootstrap,
  resetBootstrapForTesting,
} from "@/lib/auth/bootstrap";
import { POST as sessionPost } from "@/app/api/auth/session/route";

describe("Phase 2: Auth, Escalation Prevention & Bootstrap Security", () => {
  beforeEach(() => {
    resetBootstrapForTesting();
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
    const initialStatus = getBootstrapStatus();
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
    const replayStatus = getBootstrapStatus();
    expect(replayStatus.available).toBe(false);
    expect(replayStatus.reason).toBe("ADMIN_ALREADY_BOOTSTRAPPED");

    const replayClaim = await claimAdminBootstrap({
      email: "admin@pearlians.com",
      phone: "+94770000000",
      mfaSecret: "BASE32SECRETKEY1234567890EXTRA",
    });
    expect(replayClaim.success).toBe(false);
    expect(replayClaim.error).toBe("ADMIN_ALREADY_BOOTSTRAPPED");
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
        email: "marcus.vance@example.com",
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
});
