import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import {
  signSessionToken,
  verifySessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { middleware, isRouteAllowed } from "@/middleware";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as webhookPost } from "@/app/api/webhooks/payhere/route";
import { POST as manifestPost, GET as manifestGet } from "@/app/api/account/manifest/route";
import { createSignedPayHereSandboxFixture } from "@/lib/payments/payhere";
import { serverBookingsStore, serverPaymentsStore } from "@/lib/payments/store";

describe("Session HMAC, Middleware RBAC & Server API Routes (SEC-01, SEC-02, SEC-03, SEC-06, SEC-10)", () => {
  it("signs and verifies HMAC session tokens and rejects tampered tokens", async () => {
    const token = await signSessionToken({
      userId: "usr-1",
      email: "guest@pearlians.com",
      name: "Guest",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.role).toBe("CUSTOMER");

    // Tamper with signature
    const tampered = `${token.slice(0, -4)}ffff`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("blocks unauthenticated requests to /admin and /api/admin in middleware (SEC-01)", async () => {
    const pageReq = new NextRequest("http://localhost:3000/admin");
    const pageRes = await middleware(pageReq);
    expect(pageRes.status).toBe(307);
    expect(pageRes.headers.get("location")).toContain("/auth/sign-in?next=%2Fadmin");
    expect(pageRes.headers.get("Strict-Transport-Security")).toContain("max-age=63072000");

    const apiReq = new NextRequest("http://localhost:3000/api/admin/finance");
    const apiRes = await middleware(apiReq);
    expect(apiRes.status).toBe(401);
  });

  it("enforces role boundaries in middleware (CUSTOMER blocked from /admin, WEBSITE_MANAGER blocked from /admin/finance)", async () => {
    const customerToken = await signSessionToken({
      userId: "usr-cust",
      email: "c@pearlians.com",
      name: "Customer",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const req = new NextRequest("http://localhost:3000/api/admin/catalog", {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${customerToken}`,
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(403);

    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("ADMIN", "/admin/finance")).toBe(true);
  });

  it("recomputes authoritative tour price including packages on POST /api/checkout (SEC-02)", async () => {
    const req = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        adults: 2,
        children: 0,
        childAges: [],
        infants: 0,
        residencyTier: "FOREIGN",
        startDate: "2026-12-01",
        pickupMode: "BIA_AIRPORT",
        dropoffMode: "BIA_AIRPORT",
        stops: [
          {
            destination: {
              id: "dest-2",
              name: "Sigiriya",
              routeOrderIndex: 20,
              lat: 7.957,
              lng: 80.7603,
            },
            packages: [{ packageId: "pkg-1", durationHours: 3.5 }],
            roomQty: 1,
            mealPlan: "bb",
            vehicleQty: 1,
          },
        ],
        paymentPlan: "DEPOSIT_30",
        paymentMethod: "CARD",
        currency: "USD",
        consentAccepted: true,
      }),
    });

    const res = await checkoutPost(req);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.bookingRef).toMatch(/^PEARL-2026-/);
    expect(data.pricing.attractionAndPermitTotal).toBe(150); // (40 + 35) * 2 adults
    expect(data.pricing.finalTourTotal).toBeGreaterThan(300);
    expect(data.payhereCheckout.hash).toHaveLength(32);
  });

  it("verifies PayHere IPN webhook in constant time and enforces idempotency (SEC-06, G14)", async () => {
    serverBookingsStore.set("PEARL-2026-TEST", {
      bookingRef: "PEARL-2026-TEST",
      status: "SOFT_HOLD",
      currency: "USD",
      pricing: {
        amountDueNow: 485,
        finalTourTotal: 1600,
        balanceDueLater: 1115,
      } as any,
      paymentPlan: "DEPOSIT_30",
      paymentMethod: "CARD",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    serverPaymentsStore.set("PEARL-2026-TEST", {
      orderId: "PEARL-2026-TEST",
      bookingRef: "PEARL-2026-TEST",
      gateway: "PAYHERE",
      merchantId: "1211149",
      expectedCurrency: "USD",
      expectedAmountCents: 48500,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    const fixture = createSignedPayHereSandboxFixture("PEARL-2026-TEST", 485, "USD", "2");

    // 1. Tampered signature must return 401
    const badReq = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...fixture, md5sig: "00000000000000000000000000000000" }),
    });
    const badRes = await webhookPost(badReq);
    expect(badRes.status).toBe(401);

    // 2. First valid delivery succeeds
    const validReq1 = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(fixture),
    });
    const validRes1 = await webhookPost(validReq1);
    expect(validRes1.status).toBe(200);
    const body1 = await validRes1.json();
    expect(body1.status).toBe("CONFIRMED");
    expect(body1.idempotent).toBe(false);

    // 3. Duplicate delivery is idempotent (Golden Vector G14)
    const validReq2 = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(fixture),
    });
    const validRes2 = await webhookPost(validReq2);
    expect(validRes2.status).toBe(200);
    const body2 = await validRes2.json();
    expect(body2.status).toBe("ALREADY_PROCESSED");
    expect(body2.idempotent).toBe(true);
  });

  it("encrypts passport PII and signs QR voucher on the server via /api/account/manifest (SEC-03)", async () => {
    const getReq = new NextRequest(
      "http://localhost:3000/api/account/manifest?bookingRef=PL-2026-8812"
    );
    const getRes = await manifestGet(getReq);
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.signature).toHaveLength(64);

    const manifestToken = await signSessionToken({
      userId: "usr-customer-001",
      email: "c@pearlians.com",
      name: "Marcus Vance",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
    const postReq = new NextRequest("http://localhost:3000/api/account/manifest", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${manifestToken}`,
      },
      body: JSON.stringify({
        bookingRef: "PL-2026-8812",
        arrivalFlight: "UL 504",
        pagingName: "Mr. Marcus Vance",
        passengers: [
          {
            fullName: "Marcus Vance",
            nationality: "British",
            passportNumber: "P123456789",
          },
        ],
        emergencyContact: {
          name: "Eleanor Vance",
          relationship: "Mother",
          phone: "+447700900123",
        },
      }),
    });

    const postRes = await manifestPost(postReq);
    expect(postRes.status).toBe(200);
    const postJson = await postRes.json();
    expect(postJson.status).toBe("ENCRYPTED_AND_SAVED");
    expect(postJson.passengers[0].maskedPassport).toBe("******6789");
    expect(postJson.passengers[0].encryptedLength).toBeGreaterThan(32);
  });
});

