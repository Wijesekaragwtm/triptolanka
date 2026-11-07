import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  signSessionToken,
  verifySessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { middleware, isRouteAllowed } from "@/middleware";
import { POST as checkoutPost, GET as checkoutGet } from "@/app/api/checkout/route";
import { POST as webhookPost } from "@/app/api/webhooks/payhere/route";
import { POST as manifestPost, GET as manifestGet } from "@/app/api/account/manifest/route";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as vehiclesGet, POST as vehiclesPost } from "@/app/api/vehicles/route";
import { createSignedPayHereSandboxFixture } from "@/lib/payments/payhere";
import { serverBookingsStore, serverPaymentsStore } from "@/lib/payments/store";
import { resetRateLimitsForTesting } from "@/lib/security/rate-limit";
import { resetSeededUsersForTesting } from "@/lib/auth/user-resolver";

const VALID_CHECKOUT_PAYLOAD = {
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
};

describe("Session HMAC, Middleware RBAC & Server API Routes (SEC-01, SEC-02, SEC-03, SEC-06, SEC-10)", () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetRateLimitsForTesting();
    resetSeededUsersForTesting();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it("recomputes authoritative tour price including packages on POST /api/checkout with signed guest token or active session (SEC-02, Fix 2)", async () => {
    // 1. Without session or guest token -> 401 UNAUTHORIZED (fail closed)
    const unauthReq = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const unauthRes = await checkoutPost(unauthReq);
    expect(unauthRes.status).toBe(401);

    // 2. With forged guest token -> 401 UNAUTHORIZED
    const forgedGuestReq = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guest-checkout-token": "forged.token",
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const forgedGuestRes = await checkoutPost(forgedGuestReq);
    expect(forgedGuestRes.status).toBe(401);

    // 3. Issue valid signed guest token via GET /api/checkout and succeed on POST /api/checkout
    const tokenRes = await checkoutGet(new NextRequest("http://localhost:3000/api/checkout"));
    expect(tokenRes.status).toBe(200);
    const { guestCheckoutToken } = await tokenRes.json();
    expect(guestCheckoutToken).toBeTruthy();

    const guestReq = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guest-checkout-token": guestCheckoutToken,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });

    const res = await checkoutPost(guestReq);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.bookingRef).toMatch(/^PEARL-2026-/);
    expect(data.pricing.attractionAndPermitTotal).toBe(150);
    expect(data.pricing.finalTourTotal).toBeGreaterThan(300);
    expect(data.payhereCheckout.hash).toHaveLength(32);

    // 4. With authenticated session -> validates against database and succeeds (201)
    const activeToken = await signSessionToken({
      userId: "usr-customer-001",
      email: "test.traveler@example.com",
      name: "Test Traveler",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
    const sessionCheckoutReq = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${activeToken}`,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const sessionCheckoutRes = await checkoutPost(sessionCheckoutReq);
    expect(sessionCheckoutRes.status).toBe(201);

    // 5. When database lookup fails on authenticated checkout -> fails closed with HTTP 503
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    const uncachedToken = await signSessionToken({
      userId: "usr-customer-uncached-503",
      email: "uncached@pearlians.com",
      name: "Uncached Traveler",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/rest/v1/rpc/check_and_increment_rate_limit")) {
        return new Response(JSON.stringify({ allowed: true, remaining: 19, reset_seconds: 60 }), { status: 200 });
      }
      return new Response("Database Down", { status: 500 });
    });

    const dbFailCheckoutReq = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${uncachedToken}`,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const dbFailCheckoutRes = await checkoutPost(dbFailCheckoutReq);
    expect(dbFailCheckoutRes.status).toBe(503);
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

    const badReq = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...fixture, md5sig: "00000000000000000000000000000000" }),
    });
    const badRes = await webhookPost(badReq);
    expect(badRes.status).toBe(401);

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

  it("encrypts passport PII and signs QR voucher on the server via /api/account/manifest (SEC-03, Fix 2)", async () => {
    const getReq = new NextRequest(
      "http://localhost:3000/api/account/manifest?bookingRef=PL-2026-8812"
    );
    const getRes = await manifestGet(getReq);
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.signature).toHaveLength(64);

    // Unauthenticated POST -> 401
    const unauthPost = await manifestPost(
      new NextRequest("http://localhost:3000/api/account/manifest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      })
    );
    expect(unauthPost.status).toBe(401);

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

  it("verifies public and authenticated route handlers (/api/health, /api/vehicles) (Fix 2)", async () => {
    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);

    const vehGetRes = await vehiclesGet(new NextRequest("http://localhost:3000/api/vehicles"));
    expect(vehGetRes.status).toBe(200);

    // CUSTOMER role forbidden from POST /api/vehicles
    const custToken = await signSessionToken({
      userId: "usr-customer-001",
      email: "test.traveler@example.com",
      name: "Test Traveler",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
    const vehForbiddenRes = await vehiclesPost(
      new NextRequest("http://localhost:3000/api/vehicles", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${custToken}`,
        },
        body: JSON.stringify({ name: "Test Van", vehicle_type: "van", max_passengers: 6 }),
      })
    );
    expect(vehForbiddenRes.status).toBe(403);
  });
});
