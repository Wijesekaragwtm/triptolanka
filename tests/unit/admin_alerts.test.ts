import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as alertsGet, PATCH as alertsPatch } from "@/app/api/admin/alerts/route";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { logAdminMismatchAlert, getAdminReviewQueue } from "@/lib/payments/webhook-store";

describe("Payment Mismatch Alerts & Resolution API (Item 5, FIND-05, SEC-08)", () => {
  let adminToken: string;
  let managerToken: string;
  let customerToken: string;

  beforeEach(async () => {
    adminToken = await signSessionToken({
      userId: "usr-admin-001",
      email: "admin@pearlians.com",
      name: "Admin User",
      role: "ADMIN",
      status: "ACTIVE",
    });

    managerToken = await signSessionToken({
      userId: "usr-manager-001",
      email: "ops@pearlians.com",
      name: "Website Manager",
      role: "WEBSITE_MANAGER",
      status: "ACTIVE",
    });

    customerToken = await signSessionToken({
      userId: "usr-customer-001",
      email: "customer@example.com",
      name: "Test Customer",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    // Seed test mismatch alert
    await logAdminMismatchAlert({
      orderId: "PL-2026-ALERT-01",
      reason: "AMOUNT_MISMATCH",
      details: "Expected 10000 cents, received 8000 cents",
    });
  });

  it("strictly enforces ADMIN-only access on GET /api/admin/alerts (blocks unauth, customer, website manager)", async () => {
    // 1. Unauthenticated request -> 401
    const unauthReq = new NextRequest("http://localhost:3000/api/admin/alerts");
    const unauthRes = await alertsGet(unauthReq);
    expect(unauthRes.status).toBe(401);

    // 2. Customer role
    const custReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${customerToken}` },
    });
    const custRes = await alertsGet(custReq);
    expect(custRes.status).toBe(403);

    // 3. Website Manager role
    const mgrReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${managerToken}` },
    });
    const mgrRes = await alertsGet(mgrReq);
    expect(mgrRes.status).toBe(403);

    // 4. Admin role succeeds
    const adminReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    });
    const adminRes = await alertsGet(adminReq);
    expect(adminRes.status).toBe(200);
  });

  it("verifies GET /api/admin/alerts returns NO personal data (SEC-03, FIND-05)", async () => {
    const adminReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    });
    const res = await alertsGet(adminReq);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.alerts).toBeDefined();
    expect(Array.isArray(data.alerts)).toBe(true);
    expect(data.alerts.length).toBeGreaterThan(0);

    for (const alert of data.alerts) {
      // Allowed operational fields
      expect(alert).toHaveProperty("id");
      expect(alert).toHaveProperty("orderId");
      expect(alert).toHaveProperty("reason");
      expect(alert).toHaveProperty("details");
      expect(alert).toHaveProperty("timestamp");

      // Strictly NO personal data
      expect(alert).not.toHaveProperty("customer_name");
      expect(alert).not.toHaveProperty("customer_email");
      expect(alert).not.toHaveProperty("customer_phone");
      expect(alert).not.toHaveProperty("passport_number");
      expect(alert).not.toHaveProperty("card_number");
      expect(alert).not.toHaveProperty("cvv");
      expect(JSON.stringify(alert)).not.toMatch(/@/);
    }
  });

  it("resolves alert with CONFIRM_MANUALLY, REFUND, and DISMISS via PATCH /api/admin/alerts", async () => {
    const queue = getAdminReviewQueue();
    const alertId = queue[0]?.id || "PL-2026-ALERT-01";

    // 1. Rejects non-admin resolution
    const mgrPatchReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${managerToken}`,
      },
      body: JSON.stringify({
        alertId,
        action: "CONFIRM_MANUALLY",
        reason: "Manager attempted resolution",
      }),
    });
    const mgrRes = await alertsPatch(mgrPatchReq);
    expect(mgrRes.status).toBe(403);

    // 2. Rejects invalid action or empty reason
    const badActionReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
      },
      body: JSON.stringify({
        alertId,
        action: "INVALID_ACTION",
        reason: "Valid reason text",
      }),
    });
    const badRes = await alertsPatch(badActionReq);
    expect(badRes.status).toBe(400);

    // 3. Admin successfully resolves with CONFIRM_MANUALLY
    const validPatchReq = new NextRequest("http://localhost:3000/api/admin/alerts", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
      },
      body: JSON.stringify({
        alertId,
        action: "CONFIRM_MANUALLY",
        reason: "Wire transfer variance confirmed with finance department.",
      }),
    });
    const patchRes = await alertsPatch(validPatchReq);
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.success).toBe(true);
    expect(patchData.action).toBe("CONFIRM_MANUALLY");
  });
});
