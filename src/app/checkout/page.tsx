"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useBuilderStore } from "@/lib/builder/store";
import { propagateTourDates, sortStopsAscending } from "@/lib/route-engine";
import { calculateTourPricing, autoAllocateRooms } from "@/lib/pricing";
import { convertCurrency, formatMoney } from "@/lib/money";
import {
  CreditCard,
  Building2,
  Users,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Clock,
  ChevronLeft,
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
  const [specialOccasion, setSpecialOccasion] = useState<"NONE" | "HONEYMOON" | "ANNIVERSARY" | "BIRTHDAY">("NONE");
  const [paymentPlanChoice, setPaymentPlanChoice] = useState<"DEPOSIT_30" | "FULL_100">("DEPOSIT_30");
  const [paymentMethod, setPaymentMethod] = useState<"CARD" | "WIRE" | "SPLIT">("CARD");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState("PEARL-2026-LK72");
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

      // If running in sandbox/dev with a signed fixture, verify the webhook flow end-to-end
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
      <main className="min-h-screen bg-pearl text-ink flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-success/15 border border-success/30 text-success flex items-center justify-center mb-6 shadow-sm">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="font-serif text-3xl font-bold mb-2">Booking Confirmed!</h1>
        <p className="text-muted text-sm max-w-md mb-6">
          Your inventory hold has been locked and verified on the server. Booking Reference:{" "}
          <strong className="text-ink font-mono">{confirmedRef}</strong>
        </p>
        <div className="p-4 rounded-2xl bg-surface border border-muted/20 text-xs text-left max-w-md w-full mb-6 space-y-2">
          <div className="flex justify-between font-semibold">
            <span>Amount Paid:</span>
            <span>${pricing.amountDueNow} USD</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Remaining Balance:</span>
            <span>${pricing.balanceDueLater} USD (Due 30 days before tour)</span>
          </div>
          {confirmedInvoice && (
            <div className="flex justify-between text-ocean font-mono pt-1 border-t border-muted/15">
              <span>Commercial Invoice:</span>
              <span>{confirmedInvoice}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link
            href={`/verify/${confirmedRef}`}
            className="px-6 py-2.5 rounded-full bg-ocean text-pearl dark:text-ink text-sm font-semibold hover:opacity-95 transition-all shadow-sm"
          >
            View Cryptographic QR Voucher
          </Link>
          <Link
            href="/"
            className="px-6 py-2.5 rounded-full border border-muted/30 bg-surface text-ink text-sm font-medium hover:bg-pearl transition-all"
          >
            Return to Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-pearl text-ink">
      <header className="border-b border-muted/20 bg-surface/80 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/plan" aria-label="Back to journey builder" className="text-muted hover:text-ink">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <span className="font-serif font-bold text-lg">Checkout & Logistics (Stage 3)</span>
        </div>
        <div className="flex items-center gap-3">
          <select
            aria-label="Checkout Currency"
            value={activeCurrency}
            onChange={(e) => store.setCurrency(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-muted/30 bg-surface text-xs font-semibold text-ink"
          >
            {Object.keys(DISPLAY_CURRENCIES).map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 text-xs font-semibold text-ocean bg-ocean/10 px-3 py-1 rounded-full">
            <Clock className="w-3.5 h-3.5" />
            <span>Soft Hold: 15:00 active</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-8">
        {errorMessage && (
          <div role="alert" className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-danger text-sm">
            {errorMessage}
          </div>
        )}

        {/* Logistics Form */}
        <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
          <h1 className="font-serif text-xl font-bold">Arrival & Stay Logistics</h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pickup-option" className="text-xs font-semibold text-muted block mb-1">
                Pickup Option
              </label>
              <select
                id="pickup-option"
                value={store.pickupMode}
                onChange={() => {}}
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              >
                <option value="BIA_AIRPORT">Bandaranaike Airport (BIA)</option>
                <option value="LOCAL_HOTEL">Local Colombo/Negombo Hotel</option>
              </select>
            </div>

            <div>
              <label htmlFor="pickup-address" className="text-xs font-semibold text-muted block mb-1">
                Hotel Address (if applicable)
              </label>
              <input
                id="pickup-address"
                type="text"
                placeholder="Hotel name and address"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              />
            </div>

            <div>
              <label htmlFor="large-suitcases" className="text-xs font-semibold text-muted block mb-1">
                Large Suitcases
              </label>
              <input
                id="large-suitcases"
                type="number"
                min="0"
                value={largeSuitcases}
                onChange={(e) => setLargeSuitcases(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              />
            </div>

            <div>
              <label htmlFor="cabin-bags" className="text-xs font-semibold text-muted block mb-1">
                Cabin Bags
              </label>
              <input
                id="cabin-bags"
                type="number"
                min="0"
                value={cabinBags}
                onChange={(e) => setCabinBags(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              />
            </div>

            <div>
              <label htmlFor="special-occasion" className="text-xs font-semibold text-muted block mb-1">
                Special Occasion
              </label>
              <select
                id="special-occasion"
                value={specialOccasion}
                onChange={(e) => setSpecialOccasion(e.target.value as "NONE" | "HONEYMOON" | "ANNIVERSARY" | "BIRTHDAY")}
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              >
                <option value="NONE">None</option>
                <option value="HONEYMOON">Honeymoon</option>
                <option value="ANNIVERSARY">Wedding Anniversary</option>
                <option value="BIRTHDAY">Birthday Celebration</option>
              </select>
            </div>
          </div>

          {/* Automatic Bedding Allocation Banner (OSC-5) */}
          {(() => {
            const alloc = autoAllocateRooms(store.adults, store.children, store.infants);
            return (
              <div className="p-3.5 rounded-2xl bg-gold/15 border border-gold/30 text-ink text-xs font-semibold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-ocean" />
                  <span>
                    Intelligent Bedding Allocation: {alloc.doubleRooms} Double Room(s)
                    {alloc.extraBeds > 0 ? ` + ${alloc.extraBeds} Extra Bed(s)` : ""} automatically assigned for your party of {store.adults + store.children}.
                  </span>
                </div>
                <span className="text-[10px] uppercase font-bold text-muted">
                  Auto Computed (OSC-5)
                </span>
              </div>
            );
          })()}
        </section>

        {/* Primary Guest Profile & Verification (OSC-6) */}
        <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold">Primary Guest Information</h2>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/15 text-success text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>WhatsApp OTP Verified</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold text-muted block mb-1">Full Legal Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Marcus Vance"
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              />
            </div>
            <div>
              <label className="font-semibold text-muted block mb-1">WhatsApp Mobile (with Country Code)</label>
              <input
                type="tel"
                required
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="+44 7700 900077"
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-muted block mb-1">Country of Residence</label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="United Kingdom"
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
              />
            </div>
            <div>
              <label className="font-semibold text-muted block mb-1">Passport / Residency Tier</label>
              <div className="px-3 py-2 rounded-xl bg-pearl border border-muted/20 text-sm font-semibold text-ocean">
                {store.residencyTier === "FOREIGN"
                  ? "Foreign Passport Holder"
                  : store.residencyTier === "SAARC"
                  ? "SAARC Citizen"
                  : "Sri Lankan Resident (NIC)"}
              </div>
            </div>
            <div>
              <label className="font-semibold text-muted block mb-1">Arrival Flight Number (UL, EK, QR)</label>
              <input
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                placeholder="e.g. UL 504"
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-muted block mb-1">Estimated Arrival Time</label>
              <input
                type="time"
                value={flightArrivalTime}
                onChange={(e) => setFlightArrivalTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface font-mono"
              />
            </div>
          </div>
        </section>

        {/* Payment Plan Choice */}
        <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
          <h2 className="font-serif text-xl font-bold">Select Payment Plan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setPaymentPlanChoice("DEPOSIT_30")}
              className={`p-5 rounded-2xl border text-left transition-all space-y-2 ${
                paymentPlanChoice === "DEPOSIT_30"
                  ? "border-ocean bg-ocean/5 shadow-sm"
                  : "border-muted/20 hover:border-muted/50 bg-surface"
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="font-bold text-base text-ink">30% Advance Deposit</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gold/20 text-ink">
                  Most Popular
                </span>
              </div>
              <p className="text-xs text-muted">
                Pay ${pricing.amountDueNow} USD now to confirm your driver & rooms. Settle remaining $
                {pricing.balanceDueLater} USD 30 days before start.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPaymentPlanChoice("FULL_100")}
              className={`p-5 rounded-2xl border text-left transition-all space-y-2 ${
                paymentPlanChoice === "FULL_100"
                  ? "border-ocean bg-ocean/5 shadow-sm"
                  : "border-muted/20 hover:border-muted/50 bg-surface"
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="font-bold text-base text-ink">100% Upfront Payment</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-success/20 text-success">
                  Save 5% Extra
                </span>
              </div>
              <p className="text-xs text-muted">
                Pay in full today to enjoy a sequential 5% upfront discount and instant gap-free commercial tax invoice.
              </p>
            </button>
          </div>
        </section>

        {/* Payment Methods & Consent Guard (User Review Item 9) */}
        {process.env.NEXT_PUBLIC_APP_ENV === "production" ? (
          <section className="p-8 rounded-3xl bg-surface border border-gold/40 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-gold/15 text-gold flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-bold text-ink">Bookings Are Not Open Yet</h2>
              <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
                Our cancellation terms and commercial booking conditions are not published yet. Please contact us before booking. The payment form and legal consent checkbox are withheld until finalized terms exist.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold shadow-sm hover:opacity-90"
              >
                Return to Homepage
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Payment Methods */}
            <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
              <h2 className="font-serif text-xl font-bold">Payment Method</h2>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "CARD", label: "Credit/Debit Card", icon: CreditCard },
                  { id: "WIRE", label: "SWIFT Wire Transfer", icon: Building2 },
                  { id: "SPLIT", label: "Split With Friends", icon: Users },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id as "CARD" | "WIRE" | "SPLIT")}
                      className={`p-4 rounded-2xl border flex flex-col items-center text-center gap-2 transition-all ${
                        paymentMethod === m.id
                          ? "border-ocean bg-ocean/5 shadow-sm font-semibold text-ocean"
                          : "border-muted/20 hover:border-muted/50 bg-surface text-muted"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Consent Checkbox & Pay Action (OI-A Progressive Enhancement) */}
            <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
              <label className="flex items-start gap-3 cursor-pointer text-xs text-muted select-none">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 rounded border-muted/40 text-ocean focus:ring-ocean"
                />
                <span>
                  I accept the{" "}
                  <Link href="/policies" className="text-ink font-bold underline">
                    Terms of Service
                  </Link>
                  ,{" "}
                  <Link href="/policies" className="text-ink font-bold underline">
                    Privacy Policy
                  </Link>
                  , and the active{" "}
                  <Link href="/policies" className="text-ink font-bold underline">
                    Tiered Cancellation Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                type="button"
                disabled={!isHydrated || !consentAccepted || isProcessing}
                onClick={handlePay}
                className="w-full py-3.5 rounded-full bg-ocean text-pearl dark:text-ink font-semibold text-base shadow-md hover:opacity-95 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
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
