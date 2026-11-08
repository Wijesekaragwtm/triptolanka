import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { resolveRateLimitSubject } from "@/lib/security/client-ip";
import {
  SESSION_COOKIE_NAME,
  GUEST_CHECKOUT_COOKIE_NAME,
  DEFAULT_GUEST_CHECKOUT_TTL_SECONDS,
  verifySessionToken,
  signGuestCheckoutToken,
  verifyGuestCheckoutToken,
} from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";
import { calculateTourPricing } from "@/lib/pricing";
import { propagateTourDates, sortStopsAscending } from "@/lib/route-engine";
import {
  generatePayHereCheckoutHash,
  createSignedPayHereSandboxFixture,
} from "@/lib/payments/payhere";
import {
  serverBookingsStore,
  serverPaymentsStore,
  claimGuestTokenBookingAsync,
  getGuestTokenBookingAsync,
  type ServerBookingRecord,
} from "@/lib/payments/store";

const CheckoutStopSchema = z.object({
  destination: z.object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(120),
    routeOrderIndex: z.number().int().min(0).max(1000),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  packages: z
    .array(
      z.object({
        packageId: z.string().min(1).max(64),
        durationHours: z.number().min(0).max(72),
      })
    )
    .max(25)
    .default([]),
  hotelId: z.string().max(64).optional(),
  roomTypeId: z.string().max(64).optional(),
  roomQty: z.number().int().min(1).max(20).default(1),
  mealPlan: z.enum(["bb", "hb", "fb", "none"]).default("bb"),
  vehicleType: z
    .enum(["car", "van", "jeep", "bus", "minibus", "coach", "train", "own"])
    .optional(),
  vehicleQty: z.number().int().min(1).max(10).default(1),
});

const CheckoutRequestSchema = z.object({
  adults: z.number().int().min(1).max(30),
  children: z.number().int().min(0).max(20),
  childAges: z.array(z.number().int().min(0).max(17)).max(20).default([]),
  infants: z.number().int().min(0).max(10).default(0),
  residencyTier: z.enum(["FOREIGN", "SAARC", "LOCAL_NIC"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pickupMode: z.enum(["BIA_AIRPORT", "LOCAL_HOTEL"]).default("BIA_AIRPORT"),
  dropoffMode: z.enum(["BIA_AIRPORT", "LOCAL_HOTEL"]).default("BIA_AIRPORT"),
  stops: z.array(CheckoutStopSchema).min(0).max(20),
  useWholeTourVehicle: z.boolean().default(true),
  wholeTourVehicleType: z
    .enum(["car", "van", "jeep", "bus", "minibus", "coach", "train", "own"])
    .default("van"),
  wholeTourVehicleQty: z.number().int().min(1).max(10).default(1),
  paymentPlan: z.enum(["DEPOSIT_30", "FULL_100"]),
  paymentMethod: z.enum(["CARD", "WIRE", "SPLIT"]).default("CARD"),
  currency: z.enum(["USD", "LKR", "EUR", "GBP", "AUD", "INR"]).default("USD"),
  pickupAddress: z.string().max(250).optional(),
  largeSuitcases: z.number().int().min(0).max(40).default(2),
  cabinBags: z.number().int().min(0).max(40).default(2),
  beddingPref: z.enum(["KING", "TWIN", "TRIPLE", "INTERCONNECTING"]).default("KING"),
  specialOccasion: z.enum(["NONE", "HONEYMOON", "ANNIVERSARY", "BIRTHDAY"]).default("NONE"),
  fullName: z.string().min(1).max(100).default("Marcus Vance"),
  whatsappPhone: z.string().min(7).max(30).default("+44 7700 900077"),
  country: z.string().min(2).max(100).default("United Kingdom"),
  flightNumber: z.string().max(30).optional(),
  flightArrivalTime: z.string().max(20).optional(),
  consentAccepted: z.literal(true),
  guestCheckoutToken: z.string().optional(),
});

const PACKAGE_PRICING_CATALOG: Record<
  string,
  {
    priceAddonAdultUsd: number;
    priceAddonChildUsd?: number;
    foreignAdultFeeUsd: number;
    foreignChildFeeUsd: number;
    saarcAdultFeeUsd: number;
    saarcChildFeeUsd: number;
    localNicFeeUsd: number;
    jeepEntranceFeeUsd: number;
  }
> = {
  "pkg-1": {
    priceAddonAdultUsd: 40,
    foreignAdultFeeUsd: 35,
    foreignChildFeeUsd: 18,
    saarcAdultFeeUsd: 20,
    saarcChildFeeUsd: 10,
    localNicFeeUsd: 3,
    jeepEntranceFeeUsd: 0,
  },
  "pkg-2": {
    priceAddonAdultUsd: 40,
    foreignAdultFeeUsd: 35,
    foreignChildFeeUsd: 18,
    saarcAdultFeeUsd: 20,
    saarcChildFeeUsd: 10,
    localNicFeeUsd: 3,
    jeepEntranceFeeUsd: 0,
  },
};

/**
 * GET /api/checkout
 * - When `?bookingRef=...` is passed: reads the booking draft only if the caller's session or
 *   guestCheckoutToken owns that exact booking (Hotfix-3 Item 7 & Hotfix-4 Item 4).
 * - Otherwise: issues a short-lived (15-minute), single-use signed guest checkout token.
 */
export async function GET(request: NextRequest) {
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const headerGuestToken =
    request.headers.get("x-guest-checkout-token") ||
    request.cookies.get(GUEST_CHECKOUT_COOKIE_NAME)?.value;
  const bookingRef = request.nextUrl.searchParams.get("bookingRef");

  const rlSubject = resolveRateLimitSubject(request, "checkout-token", 30, {
    tokenValue: sessionToken || headerGuestToken || null,
    bookingRef: bookingRef || null,
    conservativeCap: 10,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", resetSeconds: rateLimit.resetSeconds },
      { status: 429 }
    );
  }

  if (bookingRef) {
    const booking = serverBookingsStore.get(bookingRef);
    if (!booking) {
      return NextResponse.json({ error: "BOOKING_NOT_FOUND" }, { status: 404 });
    }

    if (sessionToken) {
      const session = await verifySessionToken(sessionToken);
      if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
      }
      const activeCheck = await validateActiveUserSession(session, { bypassCache: true });
      if (!activeCheck.valid) {
        return NextResponse.json(
          { error: activeCheck.httpStatus === 503 ? "SERVICE_UNAVAILABLE" : "UNAUTHORIZED" },
          { status: activeCheck.httpStatus || 401 }
        );
      }
      const isStaff = session.role === "ADMIN" || session.role === "WEBSITE_MANAGER";
      if (!isStaff && booking.ownerUserId !== session.userId) {
        return NextResponse.json(
          { error: "FORBIDDEN", message: "Cannot access another user's booking." },
          { status: 403 }
        );
      }
      return NextResponse.json({ booking });
    }

    if (headerGuestToken) {
      const guestVerified = await verifyGuestCheckoutToken(headerGuestToken);
      if (!guestVerified) {
        return NextResponse.json(
          { error: "UNAUTHORIZED", message: "Invalid or expired guest checkout token." },
          { status: 401 }
        );
      }
      const lookup = await getGuestTokenBookingAsync(guestVerified.guestId);
      if (lookup.status === "DATABASE_UNAVAILABLE") {
        return NextResponse.json(
          {
            error: "SERVICE_UNAVAILABLE",
            message: "Guest checkout claim table is unreachable. Failing closed.",
          },
          { status: 503 }
        );
      }
      if (
        lookup.status !== "FOUND" ||
        !booking.guestId ||
        booking.guestId !== guestVerified.guestId ||
        lookup.boundBookingRef !== bookingRef
      ) {
        return NextResponse.json(
          {
            error: "FORBIDDEN",
            message: "Guest checkout token is bound to a different draft and cannot read this booking.",
          },
          { status: 403 }
        );
      }
      return NextResponse.json({ booking });
    }

    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Authentication or owning guest checkout token required." },
      { status: 401 }
    );
  }

  const guestId = `guest-${crypto.randomUUID()}`;
  const guestToken = await signGuestCheckoutToken(guestId, DEFAULT_GUEST_CHECKOUT_TTL_SECONDS);
  const response = NextResponse.json({
    guestCheckoutToken: guestToken,
    guestId,
    expiresInSeconds: DEFAULT_GUEST_CHECKOUT_TTL_SECONDS,
  });
  response.cookies.set(GUEST_CHECKOUT_COOKIE_NAME, guestToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: DEFAULT_GUEST_CHECKOUT_TTL_SECONDS,
  });
  return response;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const rawBodyToken =
    body &&
    typeof body === "object" &&
    "guestCheckoutToken" in body &&
    typeof (body as { guestCheckoutToken?: unknown }).guestCheckoutToken === "string"
      ? (body as { guestCheckoutToken: string }).guestCheckoutToken
      : null;
  const headerGuestToken =
    request.headers.get("x-guest-checkout-token") ||
    request.cookies.get(GUEST_CHECKOUT_COOKIE_NAME)?.value ||
    rawBodyToken;

  const rlSubject = resolveRateLimitSubject(request, "checkout", 20, {
    tokenValue: sessionToken || headerGuestToken || null,
    conservativeCap: 10,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", resetSeconds: rateLimit.resetSeconds },
      { status: 429 }
    );
  }

  const parsed = CheckoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // Checkout authorization rule (Fix 2, Hotfix-3 Item 7 & 8, Hotfix-4 Item 4):
  // Requires EITHER an active session checked against the database (with bypassCache: true)
  // OR a valid signed, single-use guest checkout token claimed atomically in `guest_checkout_claims`.
  // Fails closed with 401 (if invalid/missing), 403 (if token already used), or 503 (if database lookup/claim fails).
  let isAuthorizedCheckout = false;
  let ownerUserId: string | undefined;
  let verifiedGuestId: string | undefined;

  const randomSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const bookingRef = `PEARL-2026-${randomSuffix}`;

  if (sessionToken) {
    const session = await verifySessionToken(sessionToken);
    if (!session) {
      const unauthRes = NextResponse.json(
        { error: "UNAUTHORIZED", message: "Invalid or expired session token." },
        { status: 401 }
      );
      unauthRes.cookies.delete(SESSION_COOKIE_NAME);
      return unauthRes;
    }

    // Hotfix-3 Item 8: Money/checkout actions always bypass the 30s session cache
    const activeCheck = await validateActiveUserSession(session, { bypassCache: true });
    if (!activeCheck.valid) {
      if (activeCheck.httpStatus === 503) {
        return NextResponse.json(
          {
            error: "SERVICE_UNAVAILABLE",
            message: "Authentication database is temporarily unavailable. Failing closed.",
            reason: activeCheck.reason,
          },
          { status: 503 }
        );
      }
      const revokedRes = NextResponse.json(
        {
          error: activeCheck.httpStatus === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
          message: "Session is invalid or revoked.",
          reason: activeCheck.reason,
        },
        { status: activeCheck.httpStatus || 401 }
      );
      revokedRes.cookies.delete(SESSION_COOKIE_NAME);
      return revokedRes;
    }
    isAuthorizedCheckout = true;
    ownerUserId = session.userId;
  } else if (headerGuestToken) {
    const guestVerified = await verifyGuestCheckoutToken(headerGuestToken);
    if (!guestVerified) {
      return NextResponse.json(
        { error: "UNAUTHORIZED", message: "Invalid or expired guest checkout token." },
        { status: 401 }
      );
    }

    // Hotfix-4 Item 4: Atomic single-use claim in `public.guest_checkout_claims` (unique on guest_id).
    // Fails closed with 503 when the table/database is unreachable.
    const claimResult = await claimGuestTokenBookingAsync(
      guestVerified.guestId,
      bookingRef,
      DEFAULT_GUEST_CHECKOUT_TTL_SECONDS
    );

    if (!claimResult.claimed) {
      if (claimResult.reason === "DATABASE_UNAVAILABLE") {
        return NextResponse.json(
          {
            error: "SERVICE_UNAVAILABLE",
            message: "Guest checkout claim table is unreachable. Failing closed.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        {
          error: "GUEST_TOKEN_ALREADY_USED",
          message: "This guest checkout token has already been used to create a booking draft.",
          boundBookingRef: claimResult.boundBookingRef,
        },
        { status: 403 }
      );
    }

    isAuthorizedCheckout = true;
    verifiedGuestId = guestVerified.guestId;
  }

  if (!isAuthorizedCheckout) {
    return NextResponse.json(
      {
        error: "UNAUTHORIZED",
        message: "Active authenticated session or signed guest checkout token is required.",
      },
      { status: 401 }
    );
  }

  const sortedStops = sortStopsAscending(input.stops);
  const calculatedStops = propagateTourDates(input.startDate, sortedStops);

  // Authoritative server-side price calculation (PRICE-01, SEC-02)
  const serverPricing = calculateTourPricing(
    {
      adults: input.adults,
      children: input.children,
      childAges: input.childAges,
      infants: input.infants,
      residencyTier: input.residencyTier,
    },
    calculatedStops.map((s, idx) => {
      const orig = sortedStops[idx];
      return {
        destinationId: s.destination.id,
        calculatedDays: s.calculatedDays,
        checkInDate: s.checkInDate,
        checkOutDate: s.checkOutDate,
        doubleRoomRateUsd: 110,
        roomQuantity: orig?.roomQty ?? 1,
        mealPlan: orig?.mealPlan ?? "bb",
        mealRateUsd: orig?.mealPlan === "none" ? 0 : orig?.mealPlan === "fb" ? 35 : orig?.mealPlan === "hb" ? 25 : 15,
        vehicleType:
          orig?.vehicleType === "minibus" || orig?.vehicleType === "coach"
            ? "bus"
            : (orig?.vehicleType as "car" | "van" | "jeep" | "bus" | "train" | "own" | undefined),
        vehicleQuantity: orig?.vehicleQty ?? 1,
        packages: s.packages.map((p) => {
          const cat = PACKAGE_PRICING_CATALOG[p.packageId] || PACKAGE_PRICING_CATALOG["pkg-1"];
          return {
            packageId: p.packageId,
            ...cat,
          };
        }),
      };
    }),
    () => 90,
    () => 35,
    [],
    {
      airportPickup: input.pickupMode === "BIA_AIRPORT",
      airportDropoff: input.dropoffMode === "BIA_AIRPORT",
      biaPlaceId: "dest-1",
      useWholeTourVehicle: input.useWholeTourVehicle,
      wholeTourVehicleType:
        input.wholeTourVehicleType === "minibus" || input.wholeTourVehicleType === "coach"
          ? "bus"
          : input.wholeTourVehicleType,
      wholeTourVehicleQty: input.wholeTourVehicleQty,
      paymentPlan: input.paymentPlan,
    }
  );

  const holdExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const record: ServerBookingRecord = {
    bookingRef,
    status: "SOFT_HOLD",
    pricing: serverPricing,
    paymentPlan: input.paymentPlan,
    paymentMethod: input.paymentMethod,
    currency: input.currency,
    startDate: input.startDate,
    holdExpiresAt,
    createdAt: new Date().toISOString(),
    ownerUserId,
    guestId: verifiedGuestId,
  };

  if (serverBookingsStore.size >= 1000) {
    const oldest = serverBookingsStore.keys().next().value;
    if (oldest) serverBookingsStore.delete(oldest);
  }
  serverBookingsStore.set(bookingRef, record);
  // Wire to Supabase PostgreSQL (Item D)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      let resolvedCustomerId: string | null = null;
      if (ownerUserId && !ownerUserId.startsWith("usr-guest-")) {
        const userResp = await fetch(
          `${supabaseUrl}/rest/v1/users?id=eq.${encodeURIComponent(ownerUserId)}&select=id`,
          {
            headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
          }
        );
        if (userResp.ok) {
          const userRows = await userResp.json();
          if (Array.isArray(userRows) && userRows.length > 0) {
            resolvedCustomerId = userRows[0].id;
          }
        }
      }

      // Insert tour row into public.tours
      const tourResp = await fetch(`${supabaseUrl}/rest/v1/tours`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          booking_ref: bookingRef,
          customer_id: resolvedCustomerId,
          status: "DRAFT",
          payment_status: "UNPAID",
          payment_plan: input.paymentPlan,
          gross_total_usd: serverPricing.finalTourTotal,
          amount_paid_usd: 0,
          balance_due_usd: serverPricing.finalTourTotal,
          start_date: input.startDate,
          adults: input.adults,
          children: input.children,
          residency_tier: input.residencyTier,
          pricing_snapshot_json: serverPricing,
        }),
      });

      if (!tourResp.ok && process.env.NODE_ENV === "production") {
        throw new Error(`FAIL_CLOSED_CHECKOUT_TOUR_PERSIST_FAILED: ${tourResp.status}`);
      }

      // Insert payment row into public.payments
      const paymentResp = await fetch(`${supabaseUrl}/rest/v1/payments`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          gateway_ref: bookingRef,
          gateway: "PAYHERE",
          charge_amount: serverPricing.amountDueNow,
          charge_currency: input.currency || "USD",
          usd_amount: serverPricing.amountDueNow,
          status: "PENDING",
        }),
      });

      if (!paymentResp.ok && process.env.NODE_ENV === "production") {
        throw new Error(`FAIL_CLOSED_CHECKOUT_PAYMENT_PERSIST_FAILED: ${paymentResp.status}`);
      }
    } catch (err: unknown) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "SERVICE_UNAVAILABLE", message: "Database persistence failed during checkout. Failing closed." },
          { status: 503 }
        );
      }
      console.warn("Non-production DB insert error in checkout (using memory store):", err);
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "SERVICE_UNAVAILABLE", message: "Database is unavailable. Refusing checkout in production." },
      { status: 503 }
    );
  }

  const merchantId =
    process.env.PAYHERE_MERCHANT_ID ||
    (process.env.NODE_ENV !== "production" ? "1211149" : "");
  const merchantSecret =
    process.env.PAYHERE_MERCHANT_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? process.env.DEV_PAYHERE_SECRET || "dev-ephemeral-payhere-secret"
      : "");

  const expectedAmountCents = Math.round(serverPricing.amountDueNow * 100);
  serverPaymentsStore.set(bookingRef, {
    orderId: bookingRef,
    bookingRef,
    gateway: "PAYHERE",
    merchantId,
    expectedCurrency: input.currency || "USD",
    expectedAmountCents,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  });

  const checkoutHash = generatePayHereCheckoutHash({
    merchantId,
    orderId: bookingRef,
    amount: serverPricing.amountDueNow,
    currency: "USD",
    merchantSecret,
  });

  // In non-production, provide a signed sandbox IPN fixture so dev/E2E can simulate PayHere webhook
  const sandboxWebhookFixture =
    process.env.NODE_ENV !== "production"
      ? createSignedPayHereSandboxFixture(
          bookingRef,
          serverPricing.amountDueNow,
          "USD",
          "2",
          merchantId,
          merchantSecret
        )
      : undefined;

  return NextResponse.json(
    {
      bookingRef,
      status: record.status,
      holdExpiresAt,
      pricing: serverPricing,
      payhereCheckout: {
        merchantId,
        orderId: bookingRef,
        amount: serverPricing.amountDueNow,
        currency: "USD",
        hash: checkoutHash,
        mode: process.env.PAYHERE_MODE || "sandbox",
      },
      sandboxWebhookFixture,
    },
    { status: 201 }
  );
}
