import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/client-ip";
import {
  SESSION_COOKIE_NAME,
  GUEST_CHECKOUT_COOKIE_NAME,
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
 * Issues a short-lived signed guest checkout token for unauthenticated travelers on the checkout page.
 */
export async function GET(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rateLimit = await checkRateLimitAsync(`checkout-token:${clientIp}`, 30, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", resetSeconds: rateLimit.resetSeconds },
      { status: 429 }
    );
  }

  const guestToken = await signGuestCheckoutToken(`guest-${crypto.randomUUID()}`, 3600);
  const response = NextResponse.json({ guestCheckoutToken: guestToken });
  response.cookies.set(GUEST_CHECKOUT_COOKIE_NAME, guestToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
  });
  return response;
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rateLimit = await checkRateLimitAsync(`checkout:${clientIp}`, 20, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", resetSeconds: rateLimit.resetSeconds },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = CheckoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;

  // Checkout authorization rule (Fix 2):
  // Requires EITHER an active session checked against the database OR a valid signed guest checkout token.
  // Fails closed with 401 (if invalid/missing) or 503 (if database lookup fails).
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const headerGuestToken =
    request.headers.get("x-guest-checkout-token") ||
    request.cookies.get(GUEST_CHECKOUT_COOKIE_NAME)?.value ||
    input.guestCheckoutToken;

  let isAuthorizedCheckout = false;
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

    const activeCheck = await validateActiveUserSession(session);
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
  } else if (headerGuestToken) {
    const guestVerified = await verifyGuestCheckoutToken(headerGuestToken);
    if (!guestVerified) {
      return NextResponse.json(
        { error: "UNAUTHORIZED", message: "Invalid or expired guest checkout token." },
        { status: 401 }
      );
    }
    isAuthorizedCheckout = true;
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

  const randomSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const bookingRef = `PEARL-2026-${randomSuffix}`;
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
  };

  if (serverBookingsStore.size >= 1000) {
    const oldest = serverBookingsStore.keys().next().value;
    if (oldest) serverBookingsStore.delete(oldest);
  }
  serverBookingsStore.set(bookingRef, record);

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
