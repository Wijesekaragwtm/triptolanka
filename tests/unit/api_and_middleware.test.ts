import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  signSessionToken,
  verifySessionToken,
  signGuestCheckoutToken,
  verifyGuestCheckoutToken,
  SESSION_COOKIE_NAME,
  DEFAULT_GUEST_CHECKOUT_TTL_SECONDS,
} from "@/lib/auth/session";
import { middleware, isRouteAllowed } from "@/middleware";
import { POST as checkoutPost, GET as checkoutGet } from "@/app/api/checkout/route";
import { POST as webhookPost } from "@/app/api/webhooks/payhere/route";
import { POST as manifestPost, GET as manifestGet } from "@/app/api/account/manifest/route";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as vehiclesGet, POST as vehiclesPost } from "@/app/api/vehicles/route";
import { createSignedPayHereSandboxFixture } from "@/lib/payments/payhere";
import {
  serverBookingsStore,
  serverPaymentsStore,
  guestTokenBookingsMap,
} from "@/lib/payments/store";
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

describe("Session HMAC, Middleware RBAC & Server API Routes (SEC-01, SEC-02, SEC-03, SEC-06, SEC-10, Hotfix-3 Items 2 & 7)", () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.GUEST_CHECKOUT_HMAC_SECRET;
    serverBookingsStore.clear();
    serverPaymentsStore.clear();
    guestTokenBookingsMap.clear();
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
    const { guestCheckoutToken, expiresInSeconds } = await tokenRes.json();
    expect(guestCheckoutToken).toBeTruthy();
    expect(expiresInSeconds).toBe(DEFAULT_GUEST_CHECKOUT_TTL_SECONDS); // 900 seconds (15 minutes)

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

  // HOTFIX-3 ITEM 7: Guest Checkout Token domain-separated signing key, 15-min lifetime, single-use creation, and strict ownership isolation
  it("Hotfix-3 Item 7: guest checkout token uses domain-separated HMAC key, is single-use for draft creation, and can only read its own booking", async () => {
    // 1. Domain separation: a guest checkout token cannot be verified as a session token, and vice versa
    const guestTokA = await signGuestCheckoutToken("guest-actor-A");
    expect(await verifySessionToken(guestTokA)).toBeNull();
    const sessionTok = await signSessionToken({
      userId: "usr-customer-001",
      email: "test.traveler@example.com",
      name: "Traveler",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
    expect(await verifyGuestCheckoutToken(sessionTok)).toBeNull();

    const verifiedGuestA = await verifyGuestCheckoutToken(guestTokA);
    expect(verifiedGuestA).not.toBeNull();
    expect(verifiedGuestA?.guestId).toBe("guest-actor-A");
    expect(verifiedGuestA?.singleUseCreation).toBe(true);
    expect(verifiedGuestA!.exp - verifiedGuestA!.issuedAt).toBe(900); // 15 minutes

    // 2. Guest A creates Booking A -> 201 Created
    const createReqA1 = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guest-checkout-token": guestTokA,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const createResA1 = await checkoutPost(createReqA1);
    expect(createResA1.status).toBe(201);
    const { bookingRef: bookingRefA } = await createResA1.json();

    // 3. Single-use creation: Guest A attempting to create a SECOND booking with the same guest token -> 403 GUEST_TOKEN_ALREADY_USED
    const createReqA2 = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guest-checkout-token": guestTokA,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const createResA2 = await checkoutPost(createReqA2);
    expect(createResA2.status).toBe(403);
    const errA2 = await createResA2.json();
    expect(errA2.error).toBe("GUEST_TOKEN_ALREADY_USED");
    expect(errA2.boundBookingRef).toBe(bookingRefA);

    // 4. Guest A can read its OWN booking (bookingRefA) -> 200 OK
    const readOwnReq = new NextRequest(`http://localhost:3000/api/checkout?bookingRef=${bookingRefA}`, {
      headers: { "x-guest-checkout-token": guestTokA },
    });
    const readOwnRes = await checkoutGet(readOwnReq);
    expect(readOwnRes.status).toBe(200);
    const readOwnData = await readOwnRes.json();
    expect(readOwnData.booking.bookingRef).toBe(bookingRefA);

    // 5. Guest B (different guest token) CANNOT read Guest A's booking -> 403 FORBIDDEN
    const guestTokB = await signGuestCheckoutToken("guest-actor-B");
    const readOtherReq = new NextRequest(`http://localhost:3000/api/checkout?bookingRef=${bookingRefA}`, {
      headers: { "x-guest-checkout-token": guestTokB },
    });
    const readOtherRes = await checkoutGet(readOtherReq);
    expect(readOtherRes.status).toBe(403);
    const readOtherErr = await readOtherRes.json();
    expect(readOtherErr.error).toBe("FORBIDDEN");

    // 6. Hotfix-4 Item 4: Parallel race test — two concurrent POST /api/checkout calls with the SAME guest token:
    //    exactly one succeeds (201) and one gets 403 GUEST_TOKEN_ALREADY_USED!
    const guestTokRace = await signGuestCheckoutToken("guest-actor-race");
    const raceReq1 = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guest-checkout-token": guestTokRace,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });
    const raceReq2 = new NextRequest("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guest-checkout-token": guestTokRace,
      },
      body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
    });

    const [raceRes1, raceRes2] = await Promise.all([checkoutPost(raceReq1), checkoutPost(raceReq2)]);
    const raceStatuses = [raceRes1.status, raceRes2.status].sort();
    expect(raceStatuses).toEqual([201, 403]);

    // 7. Hotfix-4 Item 4: When guest_checkout_claims DB RPC/table is unreachable (HTTP 500), both POST and GET fail closed with 503 SERVICE_UNAVAILABLE!
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    vi.spyOn(global, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/rest/v1/rpc/check_and_increment_rate_limit")) {
        return new Response(JSON.stringify({ allowed: true, remaining: 19, reset_seconds: 60 }), { status: 200 });
      }
      // Simulate guest_checkout_claims RPC or table unreachable (HTTP 500)
      return new Response("Database Table Unreachable", { status: 500 });
    });

    try {
      const guestTokDbDown = await signGuestCheckoutToken("guest-actor-db-down");
      const dbDownPostReq = new NextRequest("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-guest-checkout-token": guestTokDbDown,
        },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      });
      const dbDownPostRes = await checkoutPost(dbDownPostReq);
      expect(dbDownPostRes.status).toBe(503);
      const dbDownPostBody = await dbDownPostRes.json();
      expect(dbDownPostBody.error).toBe("SERVICE_UNAVAILABLE");

      const dbDownGetReq = new NextRequest(`http://localhost:3000/api/checkout?bookingRef=${bookingRefA}`, {
        headers: { "x-guest-checkout-token": guestTokA },
      });
      const dbDownGetRes = await checkoutGet(dbDownGetReq);
      expect(dbDownGetRes.status).toBe(503);
      const dbDownGetBody = await dbDownGetRes.json();
      expect(dbDownGetBody.error).toBe("SERVICE_UNAVAILABLE");
    } finally {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      vi.restoreAllMocks();
    }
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

  // HOTFIX-3 ITEM 2, HOTFIX-4 ITEM 3/7 & HOTFIX-5 ITEM 4:
  // - Normal GET /api/health returns ONLY { status, commitSha, buildTime }
  // - GET /api/health?inspectHeaders=1 is gated in production by HEALTH_INSPECT_SECRET + x-health-inspect-token and returns header NAMES only (never values)
  // - Public routes never fail with 401 or 503 on a bad/expired/deleted/lookup-failed session; authenticated routes keep fail-closed rules.
  it("Hotfix-3 Item 2, Hotfix-4 Item 3/7 & Hotfix-5 Item 4: GET /api/health exposes only { status, commitSha, buildTime }; ?inspectHeaders=1 is token-gated in production and never returns header values; public routes treat bad sessions as guest (200 OK)", async () => {
    const healthRes = await healthGet(new NextRequest("http://localhost:3000/api/health"));
    expect(healthRes.status).toBe(200);
    const healthBody = await healthRes.json();
    expect(Object.keys(healthBody).sort()).toEqual(["buildTime", "commitSha", "status"]);
    expect(healthBody.status).toBe("ok");
    expect(typeof healthBody.commitSha).toBe("string");
    expect(healthBody.commitSha.length).toBeGreaterThan(0);
    expect(typeof healthBody.buildTime).toBe("string");

    // Verify GET /api/health?inspectHeaders=1 in non-production returns header NAMES only and never header values
    const inspectRes = await healthGet(
      new NextRequest("http://localhost:3000/api/health?inspectHeaders=1", {
        headers: {
          "x-nf-client-connection-ip": "198.51.100.77",
          authorization: "Bearer top-secret-token-value",
        },
      })
    );
    expect(inspectRes.status).toBe(200);
    const inspectBody = await inspectRes.json();
    expect(inspectBody.observedHeaderNames).toContain("x-nf-client-connection-ip");
    expect(inspectBody.observedHeaderNames).toContain("authorization");
    expect(inspectBody.hasNetlifyClientIpHeader).toBe(true);
    expect(JSON.stringify(inspectBody)).not.toContain("198.51.100.77");
    expect(JSON.stringify(inspectBody)).not.toContain("top-secret-token-value");

    // Hotfix-5 Item 4: In NODE_ENV=production, ?inspectHeaders=1 is disabled (403) unless HEALTH_INSPECT_SECRET is set and matched via x-health-inspect-token
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.HEALTH_INSPECT_SECRET;

      // 1) Production without HEALTH_INSPECT_SECRET -> 403 FORBIDDEN
      const prodDisabledRes = await healthGet(
        new NextRequest("http://localhost:3000/api/health?inspectHeaders=1", {
          headers: { "x-nf-client-connection-ip": "198.51.100.77" },
        })
      );
      expect(prodDisabledRes.status).toBe(403);

      // 2) Production with HEALTH_INSPECT_SECRET set, but missing or wrong x-health-inspect-token -> 403 FORBIDDEN
      process.env.HEALTH_INSPECT_SECRET = "staging-inspect-secret-16chars!";
      const prodWrongTokenRes = await healthGet(
        new NextRequest("http://localhost:3000/api/health?inspectHeaders=1", {
          headers: {
            "x-nf-client-connection-ip": "198.51.100.77",
            "x-health-inspect-token": "wrong-token-value-16chars!",
          },
        })
      );
      expect(prodWrongTokenRes.status).toBe(403);

      // 3) Production with matching x-health-inspect-token -> 200 OK (header names only, never values, including token value)
      const prodValidTokenRes = await healthGet(
        new NextRequest("http://localhost:3000/api/health?inspectHeaders=1", {
          headers: {
            "x-nf-client-connection-ip": "198.51.100.77",
            "x-health-inspect-token": "staging-inspect-secret-16chars!",
            authorization: "Bearer top-secret-token-value",
          },
        })
      );
      expect(prodValidTokenRes.status).toBe(200);
      const prodInspectBody = await prodValidTokenRes.json();
      expect(prodInspectBody.observedHeaderNames).toContain("x-nf-client-connection-ip");
      expect(prodInspectBody.observedHeaderNames).toContain("x-health-inspect-token");
      expect(JSON.stringify(prodInspectBody)).not.toContain("198.51.100.77");
      expect(JSON.stringify(prodInspectBody)).not.toContain("staging-inspect-secret-16chars!");
      expect(JSON.stringify(prodInspectBody)).not.toContain("top-secret-token-value");
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      delete process.env.HEALTH_INSPECT_SECRET;
    }

    // 1. Public route with invalid/forged session cookie -> 200 OK & clears cookie
    const invalidCookieReq = new NextRequest("http://localhost:3000/api/vehicles", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=forged.invalid.signature` },
    });
    const invalidCookieRes = await vehiclesGet(invalidCookieReq);
    expect(invalidCookieRes.status).toBe(200);
    const invalidBody = await invalidCookieRes.json();
    expect(invalidBody.success).toBe(true);
    expect(invalidCookieRes.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);

    // Middleware on public page `/packages` with invalid cookie -> 200 (next) & clears cookie
    const mwPublicInvalidRes = await middleware(
      new NextRequest("http://localhost:3000/packages", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=forged.invalid.signature` },
      })
    );
    expect(mwPublicInvalidRes.status).toBe(200);
    expect(mwPublicInvalidRes.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);

    // 2. Public route with deleted-user session (NOT_FOUND in DB) -> 200 OK & clears cookie (never 401)
    const deletedUserToken = await signSessionToken({
      userId: "usr-deleted-ghost-999",
      email: "deleted.ghost@example.com",
      name: "Deleted User",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
    const deletedUserPublicRes = await vehiclesGet(
      new NextRequest("http://localhost:3000/api/vehicles", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${deletedUserToken}` },
      })
    );
    expect(deletedUserPublicRes.status).toBe(200);
    expect((await deletedUserPublicRes.json()).success).toBe(true);
    expect(deletedUserPublicRes.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);

    // 3. Public route when DB lookup fails (HTTP 500) -> 200 OK normal public response (NEVER 503!)
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    vi.spyOn(global, "fetch").mockResolvedValue(new Response("Database Outage", { status: 500 }));

    const dbOutagePublicRes = await vehiclesGet(
      new NextRequest("http://localhost:3000/api/vehicles", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${deletedUserToken}` },
      })
    );
    expect(dbOutagePublicRes.status).toBe(200);
    expect((await dbOutagePublicRes.json()).success).toBe(true);

    // 4. Authenticated mutation route (POST /api/vehicles) under the same DB outage -> fails closed with 503!
    const adminToken = await signSessionToken({
      userId: "usr-admin-outage-503",
      email: "admin@pearlians.com",
      name: "Admin",
      role: "ADMIN",
      status: "ACTIVE",
    });
    const dbOutageAuthMutationRes = await vehiclesPost(
      new NextRequest("http://localhost:3000/api/vehicles", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        },
        body: JSON.stringify({ name: "Test Van", vehicle_type: "van", max_passengers: 6 }),
      })
    );
    expect(dbOutageAuthMutationRes.status).toBe(503);

    // 5. Authenticated route with CUSTOMER role on POST /api/vehicles -> fails closed with 403
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.restoreAllMocks();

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
