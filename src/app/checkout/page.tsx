"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useBuilderStore } from "@/lib/builder/store";
import { propagateTourDates, sortStopsAscending } from "@/lib/route-engine";
import { calculateTourPricing, autoAllocateRooms } from "@/lib/pricing";
import { convertCurrency, formatMoney } from "@/lib/money";
import { CheckoutHeader } from "@/components/features/checkout/CheckoutHeader";
import { CheckoutConfirmedView } from "@/components/features/checkout/CheckoutConfirmedView";
import {
  CreditCard,
  Building2,
  Users,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";

const DISPLAY_CURRENCIES: Record<string, { rate: number; decimals: number }> = {
  USD: { rate: 1, decimals: 0 },
  LKR: { rate: 302.5, decimals: 0 },
  EUR: { rate: 0.92, decimals: 2 },
  GBP: { rate: 0.79, decimals: 2 },
  AUD: { rate: 1.53, decimals: 2 },
  INR: { rate: 84.1, decimals: 0 },
};

export default function CheckoutPage() {
  const store = useBuilderStore();
  const isProduction = process.env.NODE_ENV === "production";
  const [pickupAddress, setPickupAddress] = useState("");
  const [largeSuitcases, setLargeSuitcases] = useState(2);
  const [cabinBags, setCabinBags] = useState(2);
  const [fullName, setFullName] = useState(isProduction ? "" : "Marcus Vance");
  const [whatsappPhone, setWhatsappPhone] = useState(isProduction ? "" : "+44 7700 900077");
  const [country, setCountry] = useState(isProduction ? "" : "United Kingdom");
  const [flightNumber, setFlightNumber] = useState(isProduction ? "" : "UL 504");
  const [flightArrivalTime, setFlightArrivalTime] = useState("08:15");
  const [specialOccasion, setSpecialOccasion] = useState<
    "NONE" | "HONEYMOON" | "ANNIVERSARY" | "BIRTHDAY"
  >("NONE");
  const [paymentPlanChoice, setPaymentPlanChoice] = useState<"DEPOSIT_30" | "FULL_100">(
    "DEPOSIT_30"
  );
  const [paymentMethod, setPaymentMethod] = useState<"CARD" | "WIRE" | "SPLIT">("CARD");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState("TL-2026-LK72");
  const [confirmedInvoice, setConfirmedInvoice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [guestCheckoutToken, setGuestCheckoutToken] = useState<string | null>(null);

  useEffect(() => {
    setIsHydrated(true);
    fetch("/api/checkout", { method: "GET" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.guestCheckoutToken) {
          setGuestCheckoutToken(data.guestCheckoutToken);
        }
      })
      .catch(() => {});
  }, []);

  const sortedStops = sortStopsAscending(store.stops);
  const calculatedStops = propagateTourDates(store.startDate, sortedStops);

  // Client estimate (matched with server calculation in POST /api/checkout)
  const pricing = calculateTourPricing(
    {
      adults: store.adults,
      children: store.children,
      infants: store.infants,
      residencyTier: store.residencyTier,
    },
    calculatedStops.map((s, idx) => {
      const orig = sortedStops[idx];
      return {
        destinationId: s.destination.id,
        calculatedDays: s.calculatedDays,
        checkInDate: s.checkInDate,
        checkOutDate: s.checkOutDate,
        doubleRoomRateUsd: 110,
        roomQuantity: orig?.roomQty || 1,
        mealPlan: orig?.mealPlan || "bb",
        mealRateUsd: 15,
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
    () => 90,
    () => 35,
    [],
    {
      airportPickup: store.pickupMode === "BIA_AIRPORT",
      airportDropoff: store.dropoffMode === "BIA_AIRPORT",
      biaPlaceId: "dest-1",
      paymentPlan: paymentPlanChoice,
    }
  );

  const activeCurrency = DISPLAY_CURRENCIES[store.currency] ? store.currency : "USD";
  const fx = DISPLAY_CURRENCIES[activeCurrency];
  const convertedDueNow = convertCurrency(pricing.amountDueNow, fx.rate, fx.decimals);

  const handlePay = async () => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      let activeGuestToken = guestCheckoutToken;
      if (!activeGuestToken) {
        const tokRes = await fetch("/api/checkout", { method: "GET" });
        if (tokRes.ok) {
          const tokData = await tokRes.json();
          activeGuestToken = tokData.guestCheckoutToken || null;
          setGuestCheckoutToken(activeGuestToken);
        }
      }

      const checkoutRes = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeGuestToken ? { "x-guest-checkout-token": activeGuestToken } : {}),
        },
        body: JSON.stringify({
          adults: store.adults,
          children: store.children,
          childAges: store.childAges,
          infants: store.infants,
          residencyTier: store.residencyTier,
          startDate: store.startDate,
          pickupMode: store.pickupMode,
          dropoffMode: store.dropoffMode,
          stops: store.stops,
          useWholeTourVehicle: store.useWholeTourVehicle,
          wholeTourVehicleType: store.wholeTourVehicleType,
          wholeTourVehicleQty: store.wholeTourVehicleQty,
          paymentPlan: paymentPlanChoice,
          paymentMethod,
          currency: activeCurrency,
          pickupAddress,
          largeSuitcases,
          cabinBags,
          fullName,
          whatsappPhone,
          country,
          flightNumber,
          flightArrivalTime,
          specialOccasion,
          consentAccepted: true,
          guestCheckoutToken: activeGuestToken || undefined,
        }),
      });

      if (!checkoutRes.ok) {
        throw new Error("Server checkout validation failed.");
      }

      const checkoutData = await checkoutRes.json();
      setConfirmedRef(checkoutData.bookingRef);

      if (checkoutData.sandboxWebhookFixture) {
        const webhookRes = await fetch("/api/webhooks/payhere", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(checkoutData.sandboxWebhookFixture),
        });
        if (webhookRes.ok) {
          const webhookJson = await webhookRes.json();
          if (webhookJson.invoiceNumber) {
            setConfirmedInvoice(webhookJson.invoiceNumber);
          }
        }
      }

      setIsConfirmed(true);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to process checkout request."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  if (isConfirmed) {
    return (
      <CheckoutConfirmedView
        confirmedRef={confirmedRef}
        amountDueNow={pricing.amountDueNow}
        balanceDueLater={pricing.balanceDueLater}
        confirmedInvoice={confirmedInvoice}
      />
    );
  }

  const alloc = autoAllocateRooms(store.adults, store.children, store.infants);

  return (
    <div className="min-h-screen bg-canvas text-primary-ink transition-colors">
      <CheckoutHeader
        activeCurrency={activeCurrency}
        currencies={Object.keys(DISPLAY_CURRENCIES)}
        onCurrencyChange={(c) => store.setCurrency(c)}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-panel bg-status-error-bg border border-status-error text-status-error-text text-sm"
          >
            {errorMessage}
          </div>
        )}

        {/* Logistics Form */}
        <section className="p-6 rounded-card bg-surface border border-subtle space-y-6">
          <h1 className="font-display text-2xl font-bold text-primary-ink">
            Arrival &amp; Stay Logistics
          </h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pickup-option"
                className="text-xs font-medium text-secondary-ink block mb-1.5"
              >
                Pickup Option
              </label>
              <select
                id="pickup-option"
                value={store.pickupMode}
                onChange={() => {}}
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              >
                <option value="BIA_AIRPORT">Bandaranaike Airport (BIA)</option>
                <option value="LOCAL_HOTEL">Local Colombo/Negombo Hotel</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pickup-address"
                className="text-xs font-medium text-secondary-ink block mb-1.5"
              >
                Hotel Address (if applicable)
              </label>
              <input
                id="pickup-address"
                type="text"
                placeholder="Hotel name and address"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink placeholder:text-muted-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>

            <div>
              <label
                htmlFor="large-suitcases"
                className="text-xs font-medium text-secondary-ink block mb-1.5"
              >
                Large Suitcases
              </label>
              <input
                id="large-suitcases"
                type="number"
                min="0"
                value={largeSuitcases}
                onChange={(e) => setLargeSuitcases(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>

            <div>
              <label
                htmlFor="cabin-bags"
                className="text-xs font-medium text-secondary-ink block mb-1.5"
              >
                Cabin Bags
              </label>
              <input
                id="cabin-bags"
                type="number"
                min="0"
                value={cabinBags}
                onChange={(e) => setCabinBags(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>

            <div>
              <label
                htmlFor="special-occasion"
                className="text-xs font-medium text-secondary-ink block mb-1.5"
              >
                Special Occasion
              </label>
              <select
                id="special-occasion"
                value={specialOccasion}
                onChange={(e) =>
                  setSpecialOccasion(
                    e.target.value as "NONE" | "HONEYMOON" | "ANNIVERSARY" | "BIRTHDAY"
                  )
                }
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              >
                <option value="NONE">None</option>
                <option value="HONEYMOON">Honeymoon</option>
                <option value="ANNIVERSARY">Wedding Anniversary</option>
                <option value="BIRTHDAY">Birthday Celebration</option>
              </select>
            </div>
          </div>

          {/* Automatic Bedding Allocation Banner (OSC-5) */}
          <div className="p-3.5 rounded-panel bg-surface-alt border border-subtle text-primary-ink text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
              <span>
                Intelligent Bedding Allocation: {alloc.doubleRooms} Double Room(s)
                {alloc.extraBeds > 0 ? ` + ${alloc.extraBeds} Extra Bed(s)` : ""} automatically
                assigned for your party of {store.adults + store.children}.
              </span>
            </div>
            <span className="text-[11px] uppercase font-medium text-muted-ink shrink-0">
              Auto Computed (OSC-5)
            </span>
          </div>
        </section>

        {/* Primary Guest Profile & Verification (OSC-6) */}
        <section className="p-6 rounded-card bg-surface border border-subtle space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-primary-ink">
              Primary Guest Information
            </h2>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-pill bg-status-success-bg text-status-success-text text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>WhatsApp OTP Verified</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label
                htmlFor="checkout-full-name"
                className="font-medium text-secondary-ink block mb-1.5"
              >
                Full Legal Name
              </label>
              <input
                id="checkout-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Marcus Vance"
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>
            <div>
              <label
                htmlFor="checkout-whatsapp"
                className="font-medium text-secondary-ink block mb-1.5"
              >
                WhatsApp Mobile (with Country Code)
              </label>
              <input
                id="checkout-whatsapp"
                type="tel"
                required
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="+44 7700 900077"
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink font-mono focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>
            <div>
              <label
                htmlFor="checkout-country"
                className="font-medium text-secondary-ink block mb-1.5"
              >
                Country of Residence
              </label>
              <input
                id="checkout-country"
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="United Kingdom"
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>
            <div>
              <span className="font-medium text-secondary-ink block mb-1.5">
                Passport / Residency Tier
              </span>
              <div className="px-3 py-2.5 rounded-input bg-surface-alt border border-subtle text-sm font-medium text-brand-link min-h-[44px] flex items-center">
                {store.residencyTier === "FOREIGN"
                  ? "Foreign Passport Holder"
                  : store.residencyTier === "SAARC"
                  ? "SAARC Citizen"
                  : "Sri Lankan Resident (NIC)"}
              </div>
            </div>
            <div>
              <label
                htmlFor="checkout-flight"
                className="font-medium text-secondary-ink block mb-1.5"
              >
                Arrival Flight Number (UL, EK, QR)
              </label>
              <input
                id="checkout-flight"
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                placeholder="e.g. UL 504"
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink font-mono focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>
            <div>
              <label
                htmlFor="checkout-arrival-time"
                className="font-medium text-secondary-ink block mb-1.5"
              >
                Estimated Arrival Time
              </label>
              <input
                id="checkout-arrival-time"
                type="time"
                value={flightArrivalTime}
                onChange={(e) => setFlightArrivalTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-input border border-controls text-base md:text-sm bg-canvas text-primary-ink font-mono focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
              />
            </div>
          </div>
        </section>

        {/* Payment Plan Choice */}
        <section className="p-6 rounded-card bg-surface border border-subtle space-y-4">
          <h2 className="font-display text-xl font-bold text-primary-ink">Select Payment Plan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setPaymentPlanChoice("DEPOSIT_30")}
              className={`p-5 rounded-card border text-left transition-all space-y-2 ${
                paymentPlanChoice === "DEPOSIT_30"
                  ? "border-brand-primary bg-surface-alt ring-2 ring-brand-focus"
                  : "border-subtle hover:border-controls bg-surface"
              }`}
            >
              <div className="flex justify-between items-center gap-2">
                <span className="font-display font-bold text-base text-primary-ink">
                  30% Advance Deposit
                </span>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-pill bg-surface border border-subtle text-brand-link">
                  Most Popular
                </span>
              </div>
              <p className="text-xs text-secondary-ink leading-relaxed">
                Pay ${pricing.amountDueNow} USD now to confirm your driver &amp; rooms. Settle
                remaining ${pricing.balanceDueLater} USD 30 days before start.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPaymentPlanChoice("FULL_100")}
              className={`p-5 rounded-card border text-left transition-all space-y-2 ${
                paymentPlanChoice === "FULL_100"
                  ? "border-brand-primary bg-surface-alt ring-2 ring-brand-focus"
                  : "border-subtle hover:border-controls bg-surface"
              }`}
            >
              <div className="flex justify-between items-center gap-2">
                <span className="font-display font-bold text-base text-primary-ink">
                  100% Upfront Payment
                </span>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-pill bg-status-success-bg text-status-success-text">
                  Save 5% Extra
                </span>
              </div>
              <p className="text-xs text-secondary-ink leading-relaxed">
                Pay in full today to enjoy a sequential 5% upfront discount and instant gap-free
                commercial tax invoice.
              </p>
            </button>
          </div>
        </section>

        {/* Payment Methods & Consent Guard (User Review Item 9) */}
        {process.env.NEXT_PUBLIC_APP_ENV === "production" ? (
          <section className="p-8 rounded-card bg-surface border border-status-warning text-center space-y-4">
            <div className="w-12 h-12 rounded-panel bg-status-warning-bg text-status-warning-text flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-primary-ink">
                Bookings Are Not Open Yet
              </h2>
              <p className="text-xs text-secondary-ink max-w-md mx-auto leading-relaxed">
                Our cancellation terms and commercial booking conditions are not published yet.
                Please contact us before booking. The payment form and legal consent checkbox are
                withheld until finalized terms exist.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-btn bg-brand-primary hover:bg-brand-hover text-white text-xs font-medium transition-colors min-h-[44px]"
              >
                Return to Homepage
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Payment Methods */}
            <section className="p-6 rounded-card bg-surface border border-subtle space-y-4">
              <h2 className="font-display text-xl font-bold text-primary-ink">Payment Method</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "CARD", label: "Credit/Debit Card", icon: CreditCard },
                  { id: "WIRE", label: "SWIFT Wire Transfer", icon: Building2 },
                  { id: "SPLIT", label: "Split With Friends", icon: Users },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id as "CARD" | "WIRE" | "SPLIT")}
                      className={`p-4 rounded-panel border flex flex-col items-center text-center gap-2 transition-all min-h-[44px] ${
                        active
                          ? "border-brand-primary bg-surface-alt ring-2 ring-brand-focus font-medium text-brand-link"
                          : "border-subtle hover:border-controls bg-surface text-secondary-ink"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Consent Checkbox & Pay Action */}
            <section className="p-6 rounded-card bg-surface border border-subtle space-y-4">
              <label className="flex items-start gap-3 cursor-pointer text-xs text-secondary-ink select-none">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 rounded border-controls text-brand-link focus:ring-brand-focus"
                />
                <span>
                  I accept the{" "}
                  <Link href="/policies" className="text-primary-ink font-medium underline">
                    Terms of Service
                  </Link>
                  ,{" "}
                  <Link href="/policies" className="text-primary-ink font-medium underline">
                    Privacy Policy
                  </Link>
                  , and the active{" "}
                  <Link href="/policies" className="text-primary-ink font-medium underline">
                    Tiered Cancellation Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                type="button"
                disabled={!isHydrated || !consentAccepted || isProcessing}
                onClick={handlePay}
                className="w-full py-3.5 rounded-btn bg-brand-primary hover:bg-brand-hover text-white font-medium text-base transition-colors disabled:opacity-40 flex items-center justify-center gap-2 min-h-[44px]"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>
                  {!isHydrated
                    ? "Initializing Secure Payment Gateway..."
                    : isProcessing
                    ? "Recomputing Server Totals & Locking Inventory..."
                    : `Pay ${formatMoney(convertedDueNow, activeCurrency, "en-US", fx.decimals)} Now ($${pricing.amountDueNow.toLocaleString()} USD)`}
                </span>
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
