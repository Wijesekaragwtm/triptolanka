/**
 * UNIFIED DETERMINISTIC PRICING ENGINE (src/lib/pricing.ts)
 * Spec §6, Blueprint §4.5, PRICE-01 to PRICE-17
 * Single authoritative source of truth for client estimates and server payment session creation.
 */

import { roundToWholeUsd, roundToCents } from "@/lib/money";
import { isDateWithinRange, addDays } from "@/lib/route-engine/date-utils";

export const DEFAULT_PLATFORM_MARKUP_PERCENT = 30;
export const DEFAULT_INFLUENCER_COMMISSION_PERCENT = 30;
export const DEFAULT_PROFIT_GUARD_MIN_MARGIN_PERCENT = 10;

/**
 * Calculates tourist price from partner net cost by applying platform markup (OSC-3)
 */
export function calculateTouristPriceFromNet(
  netCost: number,
  markupPercent: number = DEFAULT_PLATFORM_MARKUP_PERCENT
): number {
  return roundToCents(netCost * (1 + markupPercent / 100));
}

/**
 * Calculates platform realized margin from tourist price and partner net (OSC-3)
 */
export function calculatePlatformMargin(touristPrice: number, partnerNet: number): number {
  return roundToCents(Math.max(0, touristPrice - partnerNet));
}

/**
 * Calculates influencer affiliate commission strictly from platform realized margin (OSC-7)
 */
export function calculateInfluencerCommission(
  realizedMargin: number,
  commissionPercent: number = DEFAULT_INFLUENCER_COMMISSION_PERCENT
): number {
  return roundToCents(Math.max(0, realizedMargin) * (commissionPercent / 100));
}

/**
 * Adjusts influencer commission upon booking cancellation/refund (OSC-7, G22)
 */
export function calculateInfluencerCommissionOnCancellation(
  originalCommission: number,
  retainedPercent: number
): number {
  return roundToCents(originalCommission * (retainedPercent / 100));
}

/**
 * Automatic room allocation engine from guests and bed capacities (OSC-5, WS2)
 * Eliminates manual bedding preference selection at checkout.
 * Standard Sri Lankan boutique hotel rules:
 * - Infants (0-5) sleep with parents (0 beds needed)
 * - Maximum occupants per standard double room = 2 + 1 extra bed (total 3)
 */
export function autoAllocateRooms(
  adults: number,
  children: number,
  _infants: number = 0
): { roomCount: number; doubleRooms: number; extraBeds: number } {
  const totalOccupants = Math.max(1, adults + children);
  const roomCount = Math.ceil(totalOccupants / 3);
  const doubleRooms = roomCount;
  const extraBeds = Math.max(0, totalOccupants - 2 * doubleRooms);

  return {
    roomCount,
    doubleRooms,
    extraBeds,
  };
}

export interface PricingPassengerInput {
  adults: number;
  children: number;
  childAges?: number[];
  infants: number;
  residencyTier: "FOREIGN" | "SAARC" | "LOCAL_NIC";
}

export interface PricingPackageInput {
  packageId: string;
  priceAddonAdultUsd: number;
  priceAddonChildUsd?: number | null; // DEC-001: defaults to 50% of adult add-on if null/omitted
  foreignAdultFeeUsd: number;
  foreignChildFeeUsd: number;
  saarcAdultFeeUsd: number;
  saarcChildFeeUsd: number;
  localNicFeeUsd: number;
  jeepEntranceFeeUsd: number;
  safariJeepCount?: number;
  vatSsclPercent?: number;
}

export interface PricingStopInput {
  destinationId: string;
  calculatedDays: number;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD

  // Hotel
  hotelId?: string; // 'own' skips hotel pricing
  singleRoomRateUsd?: number;
  doubleRoomRateUsd?: number;
  extraBedRateUsd?: number;
  roomQuantity?: number;
  mealPlan?: "bb" | "hb" | "fb" | "none";
  mealRateUsd?: number;
  christmasGalaFeeUsd?: number;
  nyeGalaFeeUsd?: number;
  providesDriverQuarters?: boolean;

  // Transport (per-stop mode or whole-tour mode)
  vehicleType?: "car" | "van" | "jeep" | "bus" | "minibus" | "coach" | "train" | "own";
  vehicleQuantity?: number;
  isTrainLeg?: boolean;
  trainTicketRateUsd?: number;
  trainBaggageTransferRateUsd?: number;

  // Activities
  packages: PricingPackageInput[];
}

export interface SeasonalRule {
  startDate: string;
  endDate: string;
  multiplier: number;
  appliesTo: "HOTEL" | "VEHICLE" | "ALL";
}

export interface PricingMatrixLookup {
  (originPlaceId: string, destPlaceId: string, vehicleType: string): number | null;
}

export interface LocalDayRateLookup {
  (placeId: string, vehicleType: string): number | null;
}

export interface PricingOptions {
  airportPickup?: boolean;
  airportDropoff?: boolean;
  biaPlaceId?: string;
  useWholeTourVehicle?: boolean;
  wholeTourVehicleType?: "car" | "van" | "jeep" | "bus" | "train" | "own";
  wholeTourVehicleQty?: number;
  paymentPlan: "DEPOSIT_30" | "FULL_100";
  promoCodeDiscountUsd?: number;
  driverBattaUsdPerNight?: number; // default 15
  groupDiscountMinPax?: number; // default 5 (rule: > 5)
  groupDiscountPercent?: number; // default 15
  fullPaymentDiscountPercent?: number; // default 5
  depositPercent?: number; // default 30
  platformMarkupPercent?: number; // default 30% (OSC-3)
  exemptStatutoryTaxesFromDiscount?: boolean; // default true (FIND-15, E3)
  profitGuardMinMarginPercent?: number; // default 10% (E4)
  influencerCommissionPercent?: number; // default 30% (OSC-7)
}

export interface PricingResult {
  transportTotal: number;
  accommodationTotal: number;
  mealTotal: number;
  driverBattaTotal: number;
  attractionAndPermitTotal: number;
  statutoryPermitsTotal: number;
  grossSubtotal: number;
  afterGroupDiscount: number;
  groupDiscountApplied: boolean;
  groupDiscountAmount: number;
  promoDiscountAmount: number;
  fullPaymentDiscountAmount: number;
  profitGuardTriggered: boolean;
  platformRealizedMargin: number;
  influencerCommissionEstimated: number;
  finalTourTotal: number;
  amountDueNow: number;
  balanceDueLater: number;
  lineItems: {
    category: string;
    description: string;
    amountUsd: number;
  }[];
}

export function calculateTourPricing(
  pax: PricingPassengerInput,
  stops: PricingStopInput[],
  matrixLookup: PricingMatrixLookup,
  localDayLookup: LocalDayRateLookup,
  seasonalRules: SeasonalRule[] = [],
  options: PricingOptions
): PricingResult {
  const driverBattaRate = options.driverBattaUsdPerNight ?? 15;
  const lineItems: { category: string; description: string; amountUsd: number }[] = [];

  // ==========================================
  // 1. TRANSPORT PRICING (PRICE-02 to PRICE-05)
  // ==========================================
  let transportTotal = 0;
  const useWhole = options.useWholeTourVehicle ?? true;
  const globalVehicleType = options.wholeTourVehicleType ?? "van";
  const globalVehicleQty = options.wholeTourVehicleQty ?? 1;

  // Build full transit route: [BIA] -> Stop1 -> Stop2 ... -> [BIA]
  const transitPlaces: { placeId: string; vehicleType: string; vehicleQty: number; date: string }[] = [];

  if (options.airportPickup && options.biaPlaceId) {
    transitPlaces.push({
      placeId: options.biaPlaceId,
      vehicleType: useWhole ? globalVehicleType : stops[0]?.vehicleType || "van",
      vehicleQty: useWhole ? globalVehicleQty : stops[0]?.vehicleQuantity || 1,
      date: stops[0]?.checkInDate || "",
    });
  }

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    transitPlaces.push({
      placeId: s.destinationId,
      vehicleType: useWhole ? globalVehicleType : s.vehicleType || "van",
      vehicleQty: useWhole ? globalVehicleQty : s.vehicleQuantity || 1,
      date: s.checkInDate,
    });
  }

  if (options.airportDropoff && options.biaPlaceId) {
    const lastStop = stops[stops.length - 1];
    transitPlaces.push({
      placeId: options.biaPlaceId,
      vehicleType: useWhole ? globalVehicleType : lastStop?.vehicleType || "van",
      vehicleQty: useWhole ? globalVehicleQty : lastStop?.vehicleQuantity || 1,
      date: lastStop?.checkOutDate || "",
    });
  }

  // Calculate inter-destination legs
  for (let i = 0; i < transitPlaces.length - 1; i++) {
    const origin = transitPlaces[i];
    const dest = transitPlaces[i + 1];

    if (dest.vehicleType === "own") {
      continue;
    }

    if (dest.vehicleType === "train") {
      // PRICE-05: Train Leg = TrainTicketRate * (Adults + Children) + BaggageRelocationVehicleRate
      const currentStop = stops.find((s) => s.destinationId === dest.placeId);
      const ticketRate = currentStop?.trainTicketRateUsd || 0;
      const baggageRate = currentStop?.trainBaggageTransferRateUsd || 0;
      const trainCost = ticketRate * (pax.adults + pax.children) + baggageRate;

      transportTotal += trainCost;
      lineItems.push({
        category: "TRANSPORT",
        description: `Scenic Train Transfer (${origin.placeId} -> ${dest.placeId})`,
        amountUsd: roundToCents(trainCost),
      });
      continue;
    }

    // Road Matrix Lookup
    const mappedType =
      dest.vehicleType === "minibus" || dest.vehicleType === "coach" ? "bus" : dest.vehicleType;
    let baseLegRate = matrixLookup(origin.placeId, dest.placeId, dest.vehicleType);
    if (baseLegRate === null && mappedType !== dest.vehicleType) {
      baseLegRate = matrixLookup(origin.placeId, dest.placeId, mappedType);
    }
    if (baseLegRate === null) {
      throw new Error(
        `ROUTE_RATE_MISSING: Missing route pricing matrix rate for ${origin.placeId} -> ${dest.placeId} (${dest.vehicleType})`
      );
    }

    // Seasonal multiplier for vehicles
    let legMultiplier = 1.0;
    for (const rule of seasonalRules) {
      if ((rule.appliesTo === "VEHICLE" || rule.appliesTo === "ALL") && isDateWithinRange(dest.date, rule.startDate, rule.endDate)) {
        legMultiplier = rule.multiplier;
        break;
      }
    }

    const legCost = baseLegRate * legMultiplier * dest.vehicleQty;
    transportTotal += legCost;
    lineItems.push({
      category: "TRANSPORT",
      description: `Transit Leg (${origin.placeId} -> ${dest.placeId}) [x${dest.vehicleQty} ${dest.vehicleType}]`,
      amountUsd: roundToCents(legCost),
    });
  }

  // Extra local days transport cost (PRICE-04)
  for (const stop of stops) {
    const vType = useWhole ? globalVehicleType : stop.vehicleType || "van";
    const vQty = useWhole ? globalVehicleQty : stop.vehicleQuantity || 1;

    if (vType === "own" || vType === "train") continue;

    if (stop.calculatedDays > 1) {
      const extraDays = stop.calculatedDays - 1;
      const mappedVType = vType === "minibus" || vType === "coach" ? "bus" : vType;
      let localDayRate = localDayLookup(stop.destinationId, vType);
      if (localDayRate === null && mappedVType !== vType) {
        localDayRate = localDayLookup(stop.destinationId, mappedVType);
      }
      if (localDayRate === null) {
        throw new Error(
          `ROUTE_RATE_MISSING: Missing local extra day rate for place ${stop.destinationId} (${vType})`
        );
      }

      const extraCost = extraDays * localDayRate * vQty;
      transportTotal += extraCost;
      lineItems.push({
        category: "TRANSPORT",
        description: `Local Stay Transport (${extraDays} extra days at stop ${stop.destinationId})`,
        amountUsd: roundToCents(extraCost),
      });
    }
  }

  // ==========================================
  // 2. ACCOMMODATION, GALA & MEALS (PRICE-06 to PRICE-09)
  // ==========================================
  let accommodationTotal = 0;
  let mealTotal = 0;
  let driverBattaTotal = 0;

  for (const stop of stops) {
    if (stop.hotelId === "own") {
      continue; // Arranged by customer, priced at zero
    }

    const nights = stop.calculatedDays;
    const roomQty = stop.roomQuantity || 1;

    // Room Base Calculation (PRICE-06)
    // 1 adult 0 children uses single_room_rate_usd; otherwise double_room_rate_usd * rooms + extra_bed_supplement for each beyond 2*rooms
    let baseNightly = 0;
    if (pax.adults === 1 && pax.children === 0) {
      baseNightly = stop.singleRoomRateUsd || 0;
    } else {
      const doubleRate = (stop.doubleRoomRateUsd || 0) * roomQty;
      const totalGuests = pax.adults + pax.children;
      const extraGuests = Math.max(0, totalGuests - 2 * roomQty);
      const extraBedCost = extraGuests * (stop.extraBedRateUsd || 0);
      baseNightly = doubleRate + extraBedCost;
    }

    // Multiply by seasonal multiplier per night (PRICE-07)
    let stopRoomCost = 0;
    let currentDate = stop.checkInDate;

    for (let n = 0; n < nights; n++) {
      let nightMultiplier = 1.0;
      for (const rule of seasonalRules) {
        if ((rule.appliesTo === "HOTEL" || rule.appliesTo === "ALL") && isDateWithinRange(currentDate, rule.startDate, rule.endDate)) {
          nightMultiplier = rule.multiplier;
          break;
        }
      }
      stopRoomCost += baseNightly * nightMultiplier;

      // Compulsory Holiday Gala Dinners (PRICE-08, Golden Vector G8)
      // Check for Dec 24 or Dec 31
      const isChristmasEve = currentDate.endsWith("-12-24");
      const isNewYearsEve = currentDate.endsWith("-12-31");

      if (isChristmasEve && stop.christmasGalaFeeUsd) {
        const galaCost = stop.christmasGalaFeeUsd * (pax.adults + 0.5 * pax.children);
        accommodationTotal += galaCost;
        lineItems.push({
          category: "ACCOMMODATION",
          description: `Compulsory Christmas Eve Gala Dinner (${currentDate})`,
          amountUsd: roundToCents(galaCost),
        });
      }

      if (isNewYearsEve && stop.nyeGalaFeeUsd) {
        const galaCost = stop.nyeGalaFeeUsd * (pax.adults + 0.5 * pax.children);
        accommodationTotal += galaCost;
        lineItems.push({
          category: "ACCOMMODATION",
          description: `Compulsory New Year's Eve Gala Dinner (${currentDate})`,
          amountUsd: roundToCents(galaCost),
        });
      }

      currentDate = addDays(currentDate, 1);
    }

    accommodationTotal += stopRoomCost;
    lineItems.push({
      category: "ACCOMMODATION",
      description: `Accommodation (${nights} nights at stop ${stop.destinationId})`,
      amountUsd: roundToCents(stopRoomCost),
    });

    // Meal Plan Cost (PRICE-09, Golden Vector G9)
    // meal_rate * (Adults + 0.5 * Children) * nights
    if (stop.mealPlan && stop.mealPlan !== "none" && stop.mealRateUsd) {
      const mealCost = stop.mealRateUsd * (pax.adults + 0.5 * pax.children) * nights;
      mealTotal += mealCost;
      lineItems.push({
        category: "MEALS",
        description: `Meal Plan (${stop.mealPlan.toUpperCase()} for ${nights} nights)`,
        amountUsd: roundToCents(mealCost),
      });
    }

    // Driver Batta (PRICE-10, Golden Vector G10)
    // If hotel provides no driver quarters and vehicle is chauffeured: 15 USD * nights * vehicle_qty
    const vType = useWhole ? globalVehicleType : stop.vehicleType || "van";
    const vQty = useWhole ? globalVehicleQty : stop.vehicleQuantity || 1;

    if (!stop.providesDriverQuarters && vType !== "own") {
      const battaCost = driverBattaRate * nights * vQty;
      driverBattaTotal += battaCost;
      lineItems.push({
        category: "DRIVER_ALLOWANCE",
        description: `Driver Batta Allowance (${nights} nights x ${vQty} vehicle)`,
        amountUsd: roundToCents(battaCost),
      });
    }
  }

  // ==========================================
  // 3. ATTRACTIONS & PERMITS (PRICE-11, DEC-001)
  // ==========================================
  let attractionAndPermitTotal = 0;
  let statutoryPermitsTotal = 0;

  for (const stop of stops) {
    for (const pkg of stop.packages) {
      // Permit Cost by Residency Tier
      let adultPermit = pkg.foreignAdultFeeUsd;
      let childPermit = pkg.foreignChildFeeUsd;

      if (pax.residencyTier === "SAARC") {
        adultPermit = pkg.saarcAdultFeeUsd;
        childPermit = pkg.saarcChildFeeUsd;
      } else if (pax.residencyTier === "LOCAL_NIC") {
        adultPermit = pkg.localNicFeeUsd;
        childPermit = pkg.localNicFeeUsd * 0.5;
      }

      const safariJeeps = pkg.safariJeepCount || (pkg.jeepEntranceFeeUsd > 0 ? 1 : 0);
      const jeepParkCost = pkg.jeepEntranceFeeUsd * safariJeeps;

      const permitTotal = adultPermit * pax.adults + childPermit * pax.children + jeepParkCost;
      statutoryPermitsTotal += permitTotal;

      // Package Add-on Cost (DEC-001, G17–G19)
      // If child price is null/omitted, defaults to 50% of adult add-on
      const adultAddon = pkg.priceAddonAdultUsd || 0;
      const childAddon = pkg.priceAddonChildUsd !== undefined && pkg.priceAddonChildUsd !== null
        ? pkg.priceAddonChildUsd
        : adultAddon * 0.5;

      const addonTotal = adultAddon * pax.adults + childAddon * pax.children;

      // Government Tax percentage (VAT/SSCL) applied on activity add-on
      const taxPercent = pkg.vatSsclPercent || 0;
      const taxAmount = (addonTotal * taxPercent) / 100.0;

      const pkgTotal = permitTotal + addonTotal + taxAmount;
      attractionAndPermitTotal += pkgTotal;

      lineItems.push({
        category: "EXPERIENCES",
        description: `Attraction Package & Permits (${pkg.packageId})`,
        amountUsd: roundToCents(pkgTotal),
      });
    }
  }

  // ==========================================
  // 4. DISCOUNTS & TOTALS (PRICE-12 to PRICE-16, FIND-15, E4)
  // ==========================================
  const grossSubtotal = roundToCents(
    transportTotal + accommodationTotal + mealTotal + driverBattaTotal + attractionAndPermitTotal
  );

  // Group Discount: 15% when Adults + Children > 5 (PRICE-13, G11, G13)
  // E3 / FIND-15: Exempt statutory park permits/taxes from group discount by default
  const exemptStatutory = options.exemptStatutoryTaxesFromDiscount ?? true;
  const discountableSubtotal = exemptStatutory
    ? Math.max(0, roundToCents(grossSubtotal - statutoryPermitsTotal))
    : grossSubtotal;

  const minGroupPax = options.groupDiscountMinPax ?? 5;
  const isGroupEligible = (pax.adults + pax.children) > minGroupPax;
  const groupDiscountPercent = options.groupDiscountPercent ?? 15;

  let groupDiscountAmount = isGroupEligible
    ? roundToCents(discountableSubtotal * (groupDiscountPercent / 100))
    : 0;

  // Profit Guard Baseline (E4, OSC-3)
  const markupPercent = options.platformMarkupPercent ?? DEFAULT_PLATFORM_MARKUP_PERCENT;
  const grossMarkup = roundToCents(grossSubtotal * (markupPercent / (100 + markupPercent)));
  const minMarginPercent = options.profitGuardMinMarginPercent ?? DEFAULT_PROFIT_GUARD_MIN_MARGIN_PERCENT;
  const minSafeMargin = roundToCents(grossSubtotal * (minMarginPercent / 100));

  let profitGuardTriggered = false;
  let promoDiscount = options.promoCodeDiscountUsd || 0;
  const maxAllowableDiscount = Math.max(0, grossMarkup - minSafeMargin);

  if (maxAllowableDiscount > 0 && (groupDiscountAmount + promoDiscount) > maxAllowableDiscount) {
    profitGuardTriggered = true;
    promoDiscount = Math.max(0, maxAllowableDiscount - groupDiscountAmount);
    if (groupDiscountAmount > maxAllowableDiscount) {
      groupDiscountAmount = maxAllowableDiscount;
    }
  }

  const afterGroupDiscount = roundToCents(grossSubtotal - groupDiscountAmount);

  // Plan Calculations (PRICE-15 & PRICE-16, DEC-002, G11, G12, G16, G20)
  let finalTourTotal = 0;
  let amountDueNow = 0;
  let balanceDueLater = 0;
  let fullPaymentDiscountAmount = 0;

  if (options.paymentPlan === "FULL_100") {
    // 5% sequential full-payment discount
    const fullDiscountPercent = options.fullPaymentDiscountPercent ?? 5;
    const baseBeforePromo = afterGroupDiscount * (1 - fullDiscountPercent / 100);
    fullPaymentDiscountAmount = roundToCents(afterGroupDiscount - baseBeforePromo);

    finalTourTotal = roundToWholeUsd(baseBeforePromo - promoDiscount);
    amountDueNow = finalTourTotal;
    balanceDueLater = 0;
  } else {
    // 30% Deposit Plan
    const depositPercent = options.depositPercent ?? 30;
    finalTourTotal = roundToWholeUsd(afterGroupDiscount - promoDiscount);
    amountDueNow = roundToWholeUsd(finalTourTotal * (depositPercent / 100));
    balanceDueLater = finalTourTotal - amountDueNow;
  }

  const netPartnerCost = roundToCents(grossSubtotal - grossMarkup);
  const platformRealizedMargin = Math.max(0, roundToCents(finalTourTotal - netPartnerCost));
  const influencerRate = options.influencerCommissionPercent ?? DEFAULT_INFLUENCER_COMMISSION_PERCENT;
  const influencerCommissionEstimated = calculateInfluencerCommission(platformRealizedMargin, influencerRate);

  return {
    transportTotal: roundToCents(transportTotal),
    accommodationTotal: roundToCents(accommodationTotal),
    mealTotal: roundToCents(mealTotal),
    driverBattaTotal: roundToCents(driverBattaTotal),
    attractionAndPermitTotal: roundToCents(attractionAndPermitTotal),
    statutoryPermitsTotal: roundToCents(statutoryPermitsTotal),
    grossSubtotal,
    afterGroupDiscount,
    groupDiscountApplied: isGroupEligible,
    groupDiscountAmount,
    promoDiscountAmount: promoDiscount,
    fullPaymentDiscountAmount,
    profitGuardTriggered,
    platformRealizedMargin,
    influencerCommissionEstimated,
    finalTourTotal,
    amountDueNow,
    balanceDueLater,
    lineItems,
  };
}

/**
 * Authoritative Deposit Threshold & Locked FX Settlement Helper (SPEC §6.2 & §12)
 * Computes integer minor-unit (cents) threshold and converts foreign currency payment
 * using the locked exchange rate at checkout without floating-point drift.
 */
export function evaluateDepositThresholdCents(params: {
  finalTourTotalUsd: number;
  depositThresholdPercent?: number;
  receivedAmountCents: number;
  paymentCurrency: string;
  exchangeRateLocked?: number;
  contractAmountUsdCents?: number;
  previousPaidUsdCents?: number;
}): {
  totalTourUsdCents: number;
  depositThresholdUsdCents: number;
  paymentUsdCents: number;
  cumulativePaidUsdCents: number;
  meetsDepositThreshold: boolean;
} {
  const depositPct = params.depositThresholdPercent ?? 30;
  const totalTourUsdCents = Math.round(params.finalTourTotalUsd * 100);
  const depositThresholdUsdCents = Math.round(roundToWholeUsd(params.finalTourTotalUsd * (depositPct / 100)) * 100);

  let paymentUsdCents = params.receivedAmountCents;
  if (params.paymentCurrency !== "USD") {
    if (params.exchangeRateLocked && params.exchangeRateLocked > 0) {
      paymentUsdCents = Math.round(params.receivedAmountCents / params.exchangeRateLocked);
    } else if (params.contractAmountUsdCents !== undefined) {
      paymentUsdCents = params.contractAmountUsdCents;
    }
  } else if (params.contractAmountUsdCents !== undefined) {
    paymentUsdCents = params.contractAmountUsdCents;
  }

  const cumulativePaidUsdCents = (params.previousPaidUsdCents || 0) + paymentUsdCents;
  const meetsDepositThreshold = cumulativePaidUsdCents >= depositThresholdUsdCents;

  return {
    totalTourUsdCents,
    depositThresholdUsdCents,
    paymentUsdCents,
    cumulativePaidUsdCents,
    meetsDepositThreshold,
  };
}

/**
 * Converts a USD amount (dollars) into integer minor units (cents) in a target charge currency
 * using the locked exchange rate (SPEC §12).
 */
export function computeChargeAmountCentsFromUsd(
  usdAmount: number,
  exchangeRateLocked = 1
): number {
  const usdCents = Math.round(usdAmount * 100);
  return Math.round(usdCents * exchangeRateLocked);
}


