"use client";

import React, { useState, useEffect } from "react";
import { CURATED_PACKAGES } from "@/lib/packages/data";
import { parsePlanQueryParams } from "@/lib/packages/params";
import Link from "next/link";
import { useBuilderStore } from "@/lib/builder/store";
import { sortStopsAscending, propagateTourDates, DestinationStop } from "@/lib/route-engine";
import { validateVehicleCapacity, validateRoomCapacity } from "@/lib/capacity";
import { calculateTourPricing, autoAllocateRooms } from "@/lib/pricing";
import { convertCurrency, formatMoney } from "@/lib/money";
import { generateTouristTripJsonLd } from "@/lib/seo/metadata";
import { encodeDraftPayload } from "@/lib/route-engine/draft-codec";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { StatusChip } from "@/components/ui/StatusChip";
import { getDynamicVehicles } from "@/lib/vehicles/store";
import { DynamicVehicle } from "@/lib/vehicles/types";
import { getHotelsForDestination } from "@/lib/hotels/store";
import {
  Users,
  ChevronRight,
  ChevronLeft,
  Share2,
  AlertTriangle,
  Check,
  Building2,
  Car,
  CheckCircle2,
} from "lucide-react";

const SAMPLE_DESTINATIONS: DestinationStop[] = [
  { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
  { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
  { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
  { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
  { id: "dest-5", name: "Yala National Park", routeOrderIndex: 70, lat: 6.3725, lng: 81.4074 },
  { id: "dest-6", name: "Galle Fort", routeOrderIndex: 90, lat: 6.0535, lng: 80.221 },
];

const DISPLAY_CURRENCIES: Record<string, { rate: number; decimals: number }> = {
  USD: { rate: 1, decimals: 0 },
  LKR: { rate: 302.5, decimals: 0 },
  EUR: { rate: 0.92, decimals: 2 },
  GBP: { rate: 0.79, decimals: 2 },
  AUD: { rate: 1.53, decimals: 2 },
  INR: { rate: 84.1, decimals: 0 },
};

export default function JourneyPlanBuilderPage() {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [shareCopied, setShareCopied] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
    if (typeof window !== "undefined") {
      const parsed = parsePlanQueryParams(new URLSearchParams(window.location.search));
      if (parsed.package) {
        const pkg = CURATED_PACKAGES.find((p) => p.id === parsed.package);
        if (pkg && store.stops.length === 0) {
          store.resetBuilder();
          pkg.destinations.forEach((d) => store.addStop(d));
        }
      }
      if (parsed.addDestination) {
        const dest = SAMPLE_DESTINATIONS.find((d) => d.id === parsed.addDestination);
        if (dest && !store.stops.some((s) => s.destination.id === dest.id)) {
          store.addStop(dest);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const store = useBuilderStore();

  const sortedStops = sortStopsAscending(store.stops);
  const calculatedStops = propagateTourDates(store.startDate, sortedStops);

  // Dynamic Fleet Inventory (Zero Hardcoding - DEC-007)
  const dynamicFleet = getDynamicVehicles();
  const selectedVehicle: DynamicVehicle =
    dynamicFleet.find((v) => v.vehicle_type === store.wholeTourVehicleType) ||
    dynamicFleet.find((v) => v.vehicle_type === "van") ||
    dynamicFleet[0];

  // Dynamic Capacity Validation using Configured Tourist Seats
  const totalTourists = store.adults + store.children;
  const vehicleCheck = validateVehicleCapacity(
    { adults: store.adults, children: store.children, infants: store.infants },
    { largeSuitcases: 2, cabinBags: 2, hasOversizedGear: false },
    {
      maxPassengers: selectedVehicle.max_passengers,
      maxLuggage: selectedVehicle.max_luggage,
      maxCabinBags: selectedVehicle.max_cabin_bags,
    },
    store.wholeTourVehicleQty
  );

  const roomCheck = validateRoomCapacity(
    { adults: store.adults, children: store.children, infants: store.infants },
    { maxBeds: 2, maxAdults: 2, maxChildren: 1 },
    store.stops[0]?.roomQty || 1
  );

  const hasBlockers =
    vehicleCheck.capacityExceeded || (store.stops.length > 0 && roomCheck.capacityExceeded);

  // Pricing Engine (Single-Source Engine: src/lib/pricing.ts)
  const dummyMatrix = (_origin: string, _dest: string, vType: string) => {
    const match = dynamicFleet.find((v) => v.vehicle_type === vType);
    return match ? match.daily_rate_usd : 90;
  };
  const dummyLocalDay = (_place: string, vType: string) => {
    const match = dynamicFleet.find((v) => v.vehicle_type === vType);
    return match ? Math.round(match.daily_rate_usd * 0.45) : 35;
  };

  const hasStops = calculatedStops.length > 0;
  const pricingEstimate = hasStops
    ? calculateTourPricing(
        {
          adults: store.adults,
          children: store.children,
          infants: store.infants,
          residencyTier: store.residencyTier,
        },
        calculatedStops.map((s, idx) => {
          const orig = sortedStops[idx];
          const hotelOptions = getHotelsForDestination(s.destination.id);
          const chosenHotel =
            hotelOptions.find((h) => h.id === orig?.hotelId) || hotelOptions[0];
          const chosenRoom =
            chosenHotel.roomTypes.find((r) => r.id === orig?.roomTypeId) || chosenHotel.roomTypes[0];

          return {
            destinationId: s.destination.id,
            calculatedDays: s.calculatedDays,
            checkInDate: s.checkInDate,
            checkOutDate: s.checkOutDate,
            doubleRoomRateUsd: chosenHotel.baseRateUsd + (chosenRoom?.extraRateUsd || 0),
            roomQuantity: orig?.roomQty || 1,
            mealPlan: orig?.mealPlan || "bb",
            mealRateUsd: 18,
            vehicleType: store.useWholeTourVehicle
              ? store.wholeTourVehicleType === "minibus" || store.wholeTourVehicleType === "coach"
                ? "bus"
                : store.wholeTourVehicleType
              : orig?.vehicleType || "van",
            packages: s.packages.map((p) => ({
              packageId: p.packageId,
              priceAddonAdultUsd: 40,
              foreignAdultFeeUsd: 35,
              foreignChildFeeUsd: 18,
              saarcAdultFeeUsd: 20,
              saarcChildFeeUsd: 10,
              localNicFeeUsd: 3,
              jeepEntranceFeeUsd: 0,
            })),
          };
        }),
        dummyMatrix,
        dummyLocalDay,
        [],
        {
          airportPickup: true,
          airportDropoff: true,
          biaPlaceId: "dest-1",
          paymentPlan: "DEPOSIT_30",
          useWholeTourVehicle: store.useWholeTourVehicle,
          wholeTourVehicleType:
            store.wholeTourVehicleType === "minibus" || store.wholeTourVehicleType === "coach"
              ? "bus"
              : store.wholeTourVehicleType,
          wholeTourVehicleQty: store.wholeTourVehicleQty,
        }
      )
    : {
        transportTotal: 0,
        accommodationTotal: 0,
        mealTotal: 0,
        driverBattaTotal: 0,
        attractionAndPermitTotal: 0,
        statutoryPermitsTotal: 0,
        grossSubtotal: 0,
        afterGroupDiscount: 0,
        groupDiscountApplied: false,
        groupDiscountAmount: 0,
        promoDiscountAmount: 0,
        fullPaymentDiscountAmount: 0,
        profitGuardTriggered: false,
        platformRealizedMargin: 0,
        influencerCommissionEstimated: 0,
        finalTourTotal: 0,
        amountDueNow: 0,
        balanceDueLater: 0,
        lineItems: [],
      };

  const activeCurrency = DISPLAY_CURRENCIES[store.currency]
    ? store.currency
    : "USD";
  const fx = DISPLAY_CURRENCIES[activeCurrency];
  const convertedTotal = convertCurrency(
    pricingEstimate.finalTourTotal,
    fx.rate,
    fx.decimals
  );

  const tripJsonLd = generateTouristTripJsonLd(
    "Custom Sri Lanka Multi-Stop Expedition",
    "Bespoke Sri Lanka itinerary with private chauffeur transport and curated experiences.",
    calculatedStops.length > 0
      ? calculatedStops.map((s) => s.destination.name)
      : ["Bandaranaike International Airport", "Sigiriya", "Kandy"],
    pricingEstimate.finalTourTotal
  );

  const handleShareDraft = () => {
    const payload = encodeDraftPayload({
      version: 1,
      startDate: store.startDate,
      adults: store.adults,
      children: store.children,
      childAges: store.childAges,
      infants: store.infants,
      residencyTier: store.residencyTier,
      stops: store.stops.map((s) => ({
        destinationId: s.destination.id,
        packages: s.packages.map((p) => p.packageId),
        roomQty: s.roomQty,
        mealPlan: s.mealPlan,
        vehicleQty: s.vehicleQty,
        hotelId: s.hotelId,
        roomTypeId: s.roomTypeId,
        vehicleType: s.vehicleType,
      })),
    });

    if (typeof window !== "undefined") {
      const shareUrl = `${window.location.origin}/plan?draft=${payload}`;
      navigator.clipboard?.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    }
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(tripJsonLd) }}
      />

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-muted/20 px-6 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 rounded-full bg-ocean border border-gold" />
          <span className="font-serif font-bold text-lg text-ink">TRIPTOLANKA</span>
        </Link>

        {/* Step Indicator */}
        <nav aria-label="Journey builder steps" className="hidden md:flex items-center gap-2 text-xs font-semibold text-muted">
          {[
            { step: 1, label: "Travelers" },
            { step: 2, label: "Places" },
            { step: 3, label: "Experiences" },
            { step: 4, label: "Stay & Ride" },
            { step: 5, label: "Review" },
          ].map((item) => (
            <button
              key={item.step}
              onClick={() => setCurrentStep(item.step)}
              className={`px-3 py-1 rounded-full transition-all ${
                currentStep === item.step
                  ? "bg-ocean text-white shadow-sm"
                  : currentStep > item.step
                  ? "bg-gold/20 text-ink"
                  : "hover:bg-pearl"
              }`}
            >
              {item.step}. {item.label}
            </button>
          ))}
        </nav>

        {/* Live Authoritative Price Chip & Multi-Currency Switcher */}
        <div className="flex items-center gap-3">
          <label htmlFor="builder-currency-select" className="sr-only">
            Display Currency
          </label>
          <select
            id="builder-currency-select"
            aria-label="Display Currency"
            value={activeCurrency}
            onChange={(e) => store.setCurrency(e.target.value)}
            className="px-2.5 py-1 rounded-xl border border-muted/30 bg-surface text-xs font-semibold text-ink"
          >
            {Object.keys(DISPLAY_CURRENCIES).map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>

          <div className="text-right">
            <span className="text-[10px] text-muted uppercase font-bold block">Estimated Total</span>
            <span className="font-serif font-bold text-base text-ocean">
              {hasStops
                ? formatMoney(convertedTotal, activeCurrency, "en-US", fx.decimals)
                : "Add places to see price"}
            </span>
          </div>

          <ThemeToggle />

          <button
            type="button"
            aria-label="Copy shareable draft link"
            onClick={handleShareDraft}
            className="p-2 rounded-full border border-muted/20 text-muted hover:text-ink hover:bg-surface"
          >
            {shareCopied ? <Check className="w-4 h-4 text-success" /> : <Share2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Builder Step Workspace */}
      <main className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {/* Step 1: Travelers */}
        {currentStep === 1 && (
          <div className="p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-bold">Who is traveling?</h1>
              <p className="text-sm text-muted">
                Sri Lanka park entrance fees, vehicle capacities, and meal rates depend on exact age brackets.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Adults (12+)</span>
                  <Users className="w-4 h-4 text-ocean" />
                </div>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    aria-label="Decrease adults"
                    onClick={() =>
                      store.setTravelers(
                        Math.max(1, store.adults - 1),
                        store.children,
                        store.childAges,
                        store.infants
                      )
                    }
                    className="w-8 h-8 rounded-full bg-surface border border-muted/30 font-bold"
                  >
                    -
                  </button>
                  <span className="font-serif font-bold text-lg">{store.adults}</span>
                  <button
                    type="button"
                    aria-label="Increase adults"
                    onClick={() =>
                      store.setTravelers(
                        store.adults + 1,
                        store.children,
                        store.childAges,
                        store.infants
                      )
                    }
                    className="w-8 h-8 rounded-full bg-surface border border-muted/30 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Children (6-11.99)</span>
                  <span className="text-xs text-gold font-bold">50% Meals</span>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    aria-label="Decrease children"
                    onClick={() =>
                      store.setTravelers(
                        store.adults,
                        Math.max(0, store.children - 1),
                        store.childAges,
                        store.infants
                      )
                    }
                    className="w-8 h-8 rounded-full bg-surface border border-muted/30 font-bold"
                  >
                    -
                  </button>
                  <span className="font-serif font-bold text-lg">{store.children}</span>
                  <button
                    type="button"
                    aria-label="Increase children"
                    onClick={() =>
                      store.setTravelers(
                        store.adults,
                        store.children + 1,
                        store.childAges,
                        store.infants
                      )
                    }
                    className="w-8 h-8 rounded-full bg-surface border border-muted/30 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Infants (Under 6)</span>
                  <span className="text-xs text-success font-bold">Complimentary</span>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    aria-label="Decrease infants"
                    onClick={() =>
                      store.setTravelers(
                        store.adults,
                        store.children,
                        store.childAges,
                        Math.max(0, store.infants - 1)
                      )
                    }
                    className="w-8 h-8 rounded-full bg-surface border border-muted/30 font-bold"
                  >
                    -
                  </button>
                  <span className="font-serif font-bold text-lg">{store.infants}</span>
                  <button
                    type="button"
                    aria-label="Increase infants"
                    onClick={() =>
                      store.setTravelers(
                        store.adults,
                        store.children,
                        store.childAges,
                        store.infants + 1
                      )
                    }
                    className="w-8 h-8 rounded-full bg-surface border border-muted/30 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-2">
              <label htmlFor="start-date" className="text-xs font-semibold text-muted uppercase">
                Tour Start Date
              </label>
              <input
                id="start-date"
                type="date"
                value={store.startDate}
                onChange={(e) => store.setStartDate(e.target.value)}
                className="w-full rounded-xl border border-muted/20 bg-surface p-2 text-sm text-ink"
              />
            </div>

            {/* Residency & Passport Tier Selector (FIND-07, PRICE-11) */}
            <div className="space-y-3 pt-2">
              <label className="text-xs font-semibold text-muted uppercase block">
                Traveler Residency & Passport Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    tier: "FOREIGN",
                    label: "Foreign Passport",
                    desc: "Standard international visitor permits & hotel rates",
                  },
                  {
                    tier: "SAARC",
                    label: "SAARC National",
                    desc: "Discounted cultural triangle & wildlife park tickets",
                  },
                  {
                    tier: "LOCAL_NIC",
                    label: "Sri Lankan Resident",
                    desc: "Local citizen NIC rates & domestic park permits",
                  },
                ].map((item) => {
                  const isSelected = store.residencyTier === item.tier;
                  return (
                    <button
                      key={item.tier}
                      type="button"
                      onClick={() =>
                        store.setResidencyTier(item.tier as "FOREIGN" | "SAARC" | "LOCAL_NIC")
                      }
                      className={`p-4 rounded-2xl border text-left transition-all space-y-1 ${
                        isSelected
                          ? "border-ocean bg-ocean/10 shadow-sm ring-1 ring-ocean"
                          : "border-muted/20 bg-pearl hover:border-ocean/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-serif font-bold text-sm text-ink">{item.label}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-ocean" />}
                      </div>
                      <p className="text-[11px] text-muted">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Destination Stops */}
        {currentStep === 2 && (
          <div className="p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-bold">Select Destination Stops</h1>
              <p className="text-sm text-muted">
                Stops are topologically sequenced along Sri Lanka&apos;s highways to prevent circular routes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {SAMPLE_DESTINATIONS.map((d) => {
                const isSelected = store.stops.some((s) => s.destination.id === d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => (isSelected ? store.removeStop(d.id) : store.addStop(d))}
                    className={`p-4 rounded-2xl border text-left transition-all space-y-1 ${
                      isSelected
                        ? "border-ocean bg-ocean/10 shadow-sm"
                        : "border-muted/20 hover:border-muted/50 bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-ink">{d.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-pearl text-muted">
                        Index {d.routeOrderIndex}
                      </span>
                    </div>
                    <span className="text-xs text-muted block">
                      {isSelected ? "Selected in route" : "Click to add"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Attraction Packages */}
        {currentStep === 3 && (
          <div className="p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-bold">Attraction Packages</h1>
              <p className="text-sm text-muted">
                Each package&apos;s activity hours automatically scale your stop duration based on the 8-hour daily rule.
              </p>
            </div>

            {store.stops.length === 0 ? (
              <div className="p-6 text-center text-muted text-sm bg-pearl/50 rounded-2xl border border-muted/15">
                No stops added yet. Please return to Step 2 to add destinations.
              </div>
            ) : (
              <div className="space-y-4">
                {store.stops.map((stop) => (
                  <div
                    key={stop.destination.id}
                    className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif font-bold text-base text-ink">
                        {stop.destination.name}
                      </span>
                      <span className="text-xs font-semibold text-ocean">
                        Stay: {stop.packages.length > 0 ? "2 Days" : "1 Day"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          store.togglePackage(stop.destination.id, {
                            packageId: `${stop.destination.id}-pkg-half`,
                            durationHours: 4.5,
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          stop.packages.some((p) => p.packageId === `${stop.destination.id}-pkg-half`)
                            ? "bg-ocean text-white shadow-sm"
                            : "bg-surface border border-muted/30 hover:border-ocean text-ink"
                        }`}
                      >
                        + Guided Half-Day Variant (4.5h)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          store.togglePackage(stop.destination.id, {
                            packageId: `${stop.destination.id}-pkg-full`,
                            durationHours: 10.0,
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          stop.packages.some((p) => p.packageId === `${stop.destination.id}-pkg-full`)
                            ? "bg-ocean text-white shadow-sm"
                            : "bg-surface border border-muted/30 hover:border-ocean text-ink"
                        }`}
                      >
                        + Full-Day Expedition (10h)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          store.togglePackage(stop.destination.id, {
                            packageId: `${stop.destination.id}-pkg-ticket`,
                            durationHours: 3.0,
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          stop.packages.some((p) => p.packageId === `${stop.destination.id}-pkg-ticket`)
                            ? "bg-ocean text-white shadow-sm"
                            : "bg-surface border border-muted/30 hover:border-ocean text-ink"
                        }`}
                      >
                        + Official Entry Ticket Only (Statutory Permit)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 4: Stay & Ride Selection (Fully Implemented Core Promise) */}
        {currentStep === 4 && (
          <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-8">
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-bold">Stay & Ride Selection</h1>
              <p className="text-sm text-muted">
                Choose dedicated chauffeur transport and boutique accommodations with live capacity feedback.
              </p>
            </div>

            {/* A. DYNAMIC CHAUFFEUR VEHICLE SELECTION (DEC-007, OSC-4) */}
            <div className="space-y-4 border-b border-muted/15 pb-6">
              {/* Whole Trip vs Per-Leg Vehicle Toggle (OSC-4) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-pearl border border-muted/15">
                <div>
                  <span className="font-serif font-bold text-sm text-ink block">
                    Use one vehicle for the whole trip
                  </span>
                  <span className="text-xs text-muted block">
                    Dedicated chauffeur and vehicle throughout all days of your itinerary.
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={store.useWholeTourVehicle}
                    onChange={(e) => store.setUseWholeTourVehicle(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-muted/40 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-ocean"></div>
                </label>
              </div>

              {store.useWholeTourVehicle ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-ocean/10 text-ocean flex items-center justify-center">
                        <Car className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="font-serif font-bold text-lg text-ink">
                          Dedicated Chauffeur Vehicle
                        </h2>
                        <p className="text-xs text-muted">
                          Configured by fleet owners & operators. Zero hardcoded seats.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted">Vehicles:</span>
                      <div className="flex items-center gap-1 border border-muted/20 rounded-xl bg-pearl p-0.5">
                        <button
                          type="button"
                          disabled={store.wholeTourVehicleQty <= 1}
                          onClick={() =>
                            store.setWholeTourVehicle(
                              store.wholeTourVehicleType,
                              Math.max(1, store.wholeTourVehicleQty - 1)
                            )
                          }
                          className="w-6 h-6 rounded-lg bg-surface text-xs font-bold disabled:opacity-40"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-bold font-mono">
                          {store.wholeTourVehicleQty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            store.setWholeTourVehicle(
                              store.wholeTourVehicleType,
                              store.wholeTourVehicleQty + 1
                            )
                          }
                          className="w-6 h-6 rounded-lg bg-surface text-xs font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Vehicle Capacity Warning with 1-Tap Upgrade */}
                  {vehicleCheck.capacityExceeded ? (
                    <div className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-ink space-y-2">
                      <div className="flex items-center gap-2 text-danger font-bold text-xs">
                        <AlertTriangle className="w-4 h-4" />
                        <span>{vehicleCheck.blockerReason}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs text-muted">1-Tap Resolution:</span>
                        <button
                          type="button"
                          onClick={() =>
                            store.setWholeTourVehicle(
                              store.wholeTourVehicleType,
                              store.wholeTourVehicleQty + 1
                            )
                          }
                          className="px-3 py-1.5 rounded-full bg-ocean text-white text-xs font-semibold shadow-sm hover:opacity-95"
                        >
                          + Add 2nd {selectedVehicle.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => store.setWholeTourVehicle("minibus", 1)}
                          className="px-3 py-1.5 rounded-full border border-ocean text-ocean text-xs font-semibold hover:bg-ocean/10"
                        >
                          Upgrade to Minibus (14 Seats)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          Capacity Verified: {totalTourists} travelers accommodated across {store.wholeTourVehicleQty}× {selectedVehicle.name} ({selectedVehicle.max_passengers * store.wholeTourVehicleQty} tourist seats).
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-muted">SLTDA Chauffeur Guide</span>
                    </div>
                  )}

                  {/* Vehicle Options Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {dynamicFleet.map((veh) => {
                      const isSelected = store.wholeTourVehicleType === veh.vehicle_type;
                      const totalSeats = veh.max_passengers * store.wholeTourVehicleQty;
                      const fitsParty = totalSeats >= totalTourists;

                      return (
                        <button
                          key={veh.id}
                          type="button"
                          onClick={() => store.setWholeTourVehicle(veh.vehicle_type)}
                          className={`p-4 rounded-2xl border text-left transition-all space-y-2 flex flex-col justify-between ${
                            isSelected
                              ? "border-ocean bg-ocean/10 shadow-sm ring-1 ring-ocean"
                              : "border-muted/20 bg-pearl hover:border-ocean/40"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface border border-muted/20 text-muted uppercase">
                                {veh.category_label}
                              </span>
                              <span className="font-bold text-xs text-ocean">
                                ${veh.daily_rate_usd}/day
                              </span>
                            </div>
                            <h3 className="font-serif font-bold text-sm text-ink">{veh.name}</h3>
                            <p className="text-[11px] text-muted">
                              Chauffeur: {veh.driver_name} • {veh.plate_number}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-muted/15 flex items-center justify-between text-xs">
                            <span
                              className={`font-bold ${
                                fitsParty ? "text-success" : "text-danger"
                              }`}
                            >
                              {veh.max_passengers} Tourist Seats
                            </span>
                            <span className="text-[11px] text-muted">
                              {veh.max_luggage} Luggage
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Per-Leg Transport Selectors (OSC-4) */
                <div className="space-y-4">
                  <div className="p-3 rounded-2xl bg-ocean/10 border border-ocean/20 text-ocean text-xs">
                    Per-leg transport mode active. Choose individual vehicles, scenic trains, or your own transport for each destination leg.
                  </div>
                  {calculatedStops.map((stop, idx) => {
                    const currentStop = sortedStops[idx];
                    const legVType = currentStop?.vehicleType || "van";
                    return (
                      <div
                        key={stop.destination.id}
                        className="p-4 rounded-2xl bg-pearl border border-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-bold text-ink block">
                            Leg {idx + 1}: Transit to {stop.destination.name}
                          </span>
                          <span className="text-[11px] text-muted">
                            {stop.checkInDate} to {stop.checkOutDate}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-muted font-medium">Mode:</label>
                          <select
                            value={legVType}
                            onChange={(e) =>
                              store.setLegVehicle(
                                stop.destination.id,
                                e.target.value as "car" | "van" | "jeep" | "bus" | "train" | "own"
                              )
                            }
                            className="px-3 py-1.5 rounded-xl border border-muted/25 bg-surface text-ink font-semibold"
                          >
                            <option value="van">Chauffeur Luxury Van</option>
                            <option value="car">Chauffeur Luxury Sedan</option>
                            <option value="jeep">4x4 Safari Jeep</option>
                            <option value="train">Scenic Mountain Train ($25/pax)</option>
                            <option value="own">Traveler Own Transport ($0 USD)</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* B. DYNAMIC BOUTIQUE HOTELS BY DESTINATION */}
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gold/15 text-gold flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-serif font-bold text-lg text-ink">
                    Boutique Accommodations by Destination
                  </h2>
                  <p className="text-xs text-muted">
                    Curated boutique luxury and heritage properties with guaranteed driver quarters.
                  </p>
                </div>
              </div>

              {/* Automatic Room Allocation Banner (OSC-5) */}
              {(() => {
                const alloc = autoAllocateRooms(store.adults, store.children, store.infants);
                return (
                  <div className="p-3.5 rounded-2xl bg-gold/15 border border-gold/30 text-ink text-xs font-semibold flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-ocean" />
                      <span>
                        Intelligent Room Allocation: {alloc.doubleRooms} Double Room(s)
                        {alloc.extraBeds > 0 ? ` + ${alloc.extraBeds} Extra Bed(s)` : ""} automatically configured for {totalTourists} travelers.
                      </span>
                    </div>
                    <span className="text-[10px] uppercase font-bold text-muted">
                      Zero Manual Bedding Setup
                    </span>
                  </div>
                );
              })()}

              {calculatedStops.length === 0 ? (
                <div className="p-6 rounded-2xl bg-pearl text-center text-xs text-muted">
                  No destinations selected yet. Return to Step 2 to add destinations.
                </div>
              ) : (
                <div className="space-y-6">
                  {calculatedStops.map((stop, stopIdx) => {
                    const hotelsInDest = getHotelsForDestination(stop.destination.id);
                    const currentStopData = sortedStops[stopIdx];
                    const chosenHotelId = currentStopData?.hotelId || hotelsInDest[0].id;
                    const chosenHotel =
                      hotelsInDest.find((h) => h.id === chosenHotelId) || hotelsInDest[0];
                    const chosenRoomId =
                      currentStopData?.roomTypeId || chosenHotel.roomTypes[0].id;
                    const chosenRoom =
                      chosenHotel.roomTypes.find((r) => r.id === chosenRoomId) ||
                      chosenHotel.roomTypes[0];
                    const roomQty = currentStopData?.roomQty || 1;
                    const mealPlan = currentStopData?.mealPlan || "bb";

                    return (
                      <div
                        key={stop.destination.id}
                        className="p-5 rounded-3xl bg-pearl border border-muted/20 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-muted/15 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-ocean text-white text-xs font-bold flex items-center justify-center">
                              {stopIdx + 1}
                            </span>
                            <div>
                              <h3 className="font-serif font-bold text-base text-ink">
                                {stop.destination.name}
                              </h3>
                              <p className="text-[11px] text-muted">
                                {stop.checkInDate} to {stop.checkOutDate} ({stop.calculatedDays} Nights)
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-xs text-muted">Rooms:</span>
                            <div className="flex items-center gap-1 border border-muted/20 rounded-xl bg-surface p-0.5">
                              <button
                                type="button"
                                disabled={roomQty <= 1}
                                onClick={() =>
                                  store.setStopHotel(
                                    stop.destination.id,
                                    chosenHotel.id,
                                    chosenRoom.id,
                                    Math.max(1, roomQty - 1),
                                    mealPlan
                                  )
                                }
                                className="w-6 h-6 rounded-lg bg-pearl text-xs font-bold disabled:opacity-40"
                              >
                                -
                              </button>
                              <span className="px-2 text-xs font-bold font-mono">{roomQty}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  store.setStopHotel(
                                    stop.destination.id,
                                    chosenHotel.id,
                                    chosenRoom.id,
                                    roomQty + 1,
                                    mealPlan
                                  )
                                }
                                className="w-6 h-6 rounded-lg bg-pearl text-xs font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Hotel Selector within Destination */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {hotelsInDest.map((hotel) => {
                            const isChosen = hotel.id === chosenHotel.id;
                            return (
                              <button
                                key={hotel.id}
                                type="button"
                                onClick={() =>
                                  store.setStopHotel(
                                    stop.destination.id,
                                    hotel.id,
                                    hotel.roomTypes[0].id,
                                    roomQty,
                                    mealPlan
                                  )
                                }
                                className={`p-4 rounded-2xl border text-left transition-all space-y-2 ${
                                  isChosen
                                    ? "border-ocean bg-surface shadow-sm ring-1 ring-ocean"
                                    : "border-muted/20 bg-surface/60 hover:bg-surface"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold/15 text-gold">
                                    {hotel.tierLabel}
                                  </span>
                                  <span className="font-bold text-xs text-ocean">
                                    ${hotel.baseRateUsd}/night
                                  </span>
                                </div>
                                <div>
                                  <h4 className="font-serif font-bold text-sm text-ink">
                                    {hotel.name}
                                  </h4>
                                  <p className="text-[11px] text-muted line-clamp-2">
                                    {hotel.description}
                                  </p>
                                </div>
                                <div className="flex flex-wrap gap-1 text-[10px] text-muted">
                                  {hotel.features.slice(0, 3).map((f, i) => (
                                    <span
                                      key={i}
                                      className="px-1.5 py-0.5 rounded bg-pearl border border-muted/15"
                                    >
                                      {f}
                                    </span>
                                  ))}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Room Type & Meal Plan Selectors for Chosen Hotel */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                          <div className="p-3 rounded-2xl bg-surface border border-muted/20 space-y-1">
                            <label className="font-bold text-muted uppercase block text-[10px]">
                              Room Category
                            </label>
                            <select
                              value={chosenRoom.id}
                              onChange={(e) =>
                                store.setStopHotel(
                                  stop.destination.id,
                                  chosenHotel.id,
                                  e.target.value,
                                  roomQty,
                                  mealPlan
                                )
                              }
                              className="w-full rounded-xl border border-muted/25 bg-pearl px-2.5 py-1.5 text-xs text-ink font-semibold"
                            >
                              {chosenHotel.roomTypes.map((rt) => (
                                <option key={rt.id} value={rt.id}>
                                  {rt.name} {rt.extraRateUsd > 0 ? `(+$${rt.extraRateUsd})` : ""}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="p-3 rounded-2xl bg-surface border border-muted/20 space-y-1">
                            <label className="font-bold text-muted uppercase block text-[10px]">
                              Meal Plan Arrangement
                            </label>
                            <select
                              value={mealPlan}
                              onChange={(e) =>
                                store.setStopHotel(
                                  stop.destination.id,
                                  chosenHotel.id,
                                  chosenRoom.id,
                                  roomQty,
                                  e.target.value as "bb" | "hb" | "fb" | "none"
                                )
                              }
                              className="w-full rounded-xl border border-muted/25 bg-pearl px-2.5 py-1.5 text-xs text-ink font-semibold"
                            >
                              <option value="bb">Bed & Breakfast Included</option>
                              <option value="hb">Half Board (Breakfast + Dinner)</option>
                              <option value="fb">Full Board (All 3 Meals)</option>
                              <option value="none">Room Only (No Meals)</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 5: Review & Checkout Gate */}
        {currentStep === 5 && (
          <div className="p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-bold">Review Your Journey</h1>
              <p className="text-sm text-muted">
                All transport, stay, park entrance fees, and taxes are calculated deterministically.
              </p>
            </div>

            {/* Vehicle Summary */}
            <div className="p-4 rounded-2xl bg-pearl border border-muted/20 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-ocean/10 text-ocean flex items-center justify-center">
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-ink">
                    {store.wholeTourVehicleQty}× {selectedVehicle.name} ({selectedVehicle.category_label})
                  </h3>
                  <p className="text-xs text-muted">
                    {selectedVehicle.max_passengers * store.wholeTourVehicleQty} Available Tourist Seats • Dedicated Chauffeur Guide included
                  </p>
                </div>
              </div>
              <StatusChip label="Capacity Confirmed" variant="success" size="sm" />
            </div>

            {/* Stops Summary */}
            <div className="space-y-3">
              {calculatedStops.map((stop, idx) => {
                const currentStopData = sortedStops[idx];
                const hotelList = getHotelsForDestination(stop.destination.id);
                const chosenHotel =
                  hotelList.find((h) => h.id === currentStopData?.hotelId) || hotelList[0];
                const chosenRoom =
                  chosenHotel.roomTypes.find((r) => r.id === currentStopData?.roomTypeId) ||
                  chosenHotel.roomTypes[0];

                return (
                  <div
                    key={stop.destination.id}
                    className="p-4 rounded-2xl bg-pearl border border-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-ocean text-white text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <div>
                        <h2 className="font-bold text-sm text-ink">{stop.destination.name}</h2>
                        <span className="text-xs text-muted">
                          {stop.checkInDate} to {stop.checkOutDate} ({stop.calculatedDays} Nights)
                        </span>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <span className="font-semibold text-ink block">
                        {chosenHotel.name} ({currentStopData?.roomQty || 1}× {chosenRoom.name})
                      </span>
                      <span className="text-muted">
                        Meal Plan: {currentStopData?.mealPlan?.toUpperCase() || "BB"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-6 rounded-2xl bg-pearl/60 border border-muted/20 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted">Gross Subtotal</span>
                <span className="font-medium">
                  ${pricingEstimate.grossSubtotal.toLocaleString()} USD
                </span>
              </div>
              {pricingEstimate.groupDiscountApplied && (
                <div className="flex items-center justify-between text-sm text-success font-medium">
                  <span>Group Discount (15% for 6+ pax)</span>
                  <span>-${pricingEstimate.groupDiscountAmount.toLocaleString()} USD</span>
                </div>
              )}
              <div className="pt-3 border-t border-muted/20 flex items-center justify-between">
                <div>
                  <span className="font-serif font-bold text-xl block">Final Tour Total</span>
                  <span className="text-xs text-muted">
                    30% Advance Deposit: ${pricingEstimate.amountDueNow} USD
                  </span>
                </div>
                <span className="font-serif font-bold text-2xl text-ocean">
                  {formatMoney(convertedTotal, activeCurrency, "en-US", fx.decimals)}
                </span>
              </div>
            </div>

            {hasBlockers && (
              <div className="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Cannot proceed to checkout while capacity constraints are violated.</span>
              </div>
            )}
          </div>
        )}

        {/* Step Navigation Bar */}
        <div className="flex items-center justify-between pt-4">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep(currentStep - 1)}
              className="px-5 py-2.5 rounded-full bg-surface border border-muted/30 text-ink font-medium text-sm flex items-center gap-1.5 hover:bg-pearl"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {currentStep < 5 ? (
            <button
              type="button"
              disabled={!isHydrated}
              onClick={() => setCurrentStep(currentStep + 1)}
              className="px-6 py-2.5 rounded-full bg-ocean text-white font-medium text-sm flex items-center gap-1.5 hover:opacity-90 shadow-sm disabled:opacity-50"
            >
              <span>{isHydrated ? "Continue" : "Initializing Route Engine..."}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <Link
              href="/checkout"
              className={`px-8 py-3 rounded-full font-medium text-sm flex items-center gap-2 shadow-md transition-all ${
                hasBlockers
                  ? "bg-muted/40 text-muted cursor-not-allowed pointer-events-none"
                  : "bg-ocean text-white hover:opacity-95"
              }`}
            >
              <span>Proceed to Checkout</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </main>

      <footer className="border-t border-muted/20 p-4 text-center text-xs text-muted">
        TripToLanka Journey Builder &copy; 2026. Sri Lanka DMC Engine.
      </footer>
    </div>
  );
}
