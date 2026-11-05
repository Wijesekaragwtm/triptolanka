import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";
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

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`checkout:${clientIp}`, 20, 60);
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

  const merchantId = process.env.PAYHERE_MERCHANT_ID || "1211149";
  const merchantSecret =
    process.env.PAYHERE_MERCHANT_SECRET || "sandbox_merchant_secret_dev_only";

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

