import React, {
  memo,
  useState,
  useMemo,
  useCallback,
  Dispatch,
  SetStateAction,
} from "react";
import {
  DestinationItem,
  FullTourState,
  MealPlanId,
  ResidencyTier,
  TransportId,
} from "../types/tour";
import {
  DEST,
  G,
  MEAL_CATALOG,
  NIGHT,
  TRANSPORT_CATALOG,
  WA,
} from "../data/catalog";
import { dbService, getDefaultStartDate } from "../services/dbService";
import {
  DayPriceBreakdown,
  TourPricingResult,
  calculateTourPricing,
} from "../lib/pricing";

export type { DayPriceBreakdown, TourPricingResult };
export { calculateTourPricing };

export interface CalculatorProps {
  tourState: FullTourState;
  setTourState: Dispatch<SetStateAction<FullTourState>>;
  isTourPaidLocked?: boolean;
  onEditDay?: (dayIndex: number) => void;
  onOpenFullMap?: () => void;
  onOpenCheckout?: () => void;
  onSaveDraft?: () => void;
  onOpenVoucher?: () => void;
  onClose?: () => void;
}

/**
 * Calm Luxury Itinerary Timeline & Transparent Pricing Calculator
 * Provides a clean 2-column layout: Visual Itinerary Timeline (Left) + Transparent Booking Card (Right)
 * Plus a responsive Sticky Summary Dock.
 */
export const Calculator = memo(function Calculator({
  tourState,
  setTourState,
  isTourPaidLocked = false,
  onEditDay,
  onOpenCheckout,
  onOpenVoucher,
  onClose,
}: CalculatorProps) {
  const { adults, kids, infants = 0, days } = tourState;
  const totalGuests = adults + kids + infants;

  const [showBreakdown, setShowBreakdown] = useState(false);
  const [draftCopied, setDraftCopied] = useState(false);
  const [showGuestPopover, setShowGuestPopover] = useState(false);

  const pricing = useMemo(() => calculateTourPricing(tourState), [tourState]);

  const handleShareDraft = useCallback(() => {
    const code = dbService.encodeDraftTour(tourState);
    const url = `${typeof window !== "undefined" ? window.location.origin : ""}/?draft=${code}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setDraftCopied(true);
        setTimeout(() => setDraftCopied(false), 3500);
      });
    }
  }, [tourState]);

  const totalTourDays = useMemo(
    () => days.reduce((sum, d) => sum + (d.calculatedDays || 1), 0),
    [days]
  );

  const currentVehicle = useMemo(() => {
    const vId = tourState.wholeTourVehicleId || days[0]?.transportId || "jeep";
    return TRANSPORT_CATALOG.find((t) => t.id === vId) || TRANSPORT_CATALOG[0];
  }, [tourState.wholeTourVehicleId, days]);

  const vehicleCapacityExceeded = useMemo(() => {
    const maxCapacity = currentVehicle.maxPax || currentVehicle.maxSeats || 4;
    return totalGuests > maxCapacity;
  }, [currentVehicle, totalGuests]);

  const handleAutoUpgradeVehicle = useCallback(() => {
    if (isTourPaidLocked) return;
    setTourState((prev) => ({
      ...prev,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "van",
      days: prev.days.map((d) => ({ ...d, transportId: "van" })),
    }));
  }, [isTourPaidLocked, setTourState]);

  const waMsg = useMemo(() => {
    const stopsStr = days
      .map((d, i) => {
        const dest = DEST.find((x) => x.id === d.destinationId) || DEST[0];
        return `Day ${i + 1}: ${dest.e} ${dest.n} (${d.calculatedDays || 1}d)`;
      })
      .join(", ");

    return encodeURIComponent(
      `Hello Pearlians! 👋🌿\n\nI would like to inquire about booking this custom Sri Lanka Safari:\n\n` +
        `🗺️ *Route:* ${stopsStr}\n` +
        `👥 *Guests:* ${adults} Adults, ${kids} Children\n` +
        `🚙 *Vehicle:* ${currentVehicle.n}\n` +
        `💰 *Estimated Total:* $${pricing.estimatedTotal}\n\n` +
        `Please confirm availability for our travel dates!`
    );
  }, [days, adults, kids, currentVehicle.n, pricing.estimatedTotal]);

  const routeSummary = useMemo(() => {
    return days
      .map((d) => {
        const dest = DEST.find((x) => x.id === d.destinationId);
        return dest?.n.split(" ")[0] || "Stop";
      })
      .join(" -> ");
  }, [days]);

  return (
    <div className="relative w-full">
      {onClose && (
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-white/20 text-[#d4af37] hover:border-white/40 flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: VISUAL ITINERARY TIMELINE (7 cols) */}
        <div className="lg:col-span-7 bg-[#0c1a0e]/90 backdrop-blur-xl border border-[#d4af37]/20 rounded-2xl p-5 md:p-6 shadow-xl text-white">
          {/* Header & Share Draft */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10 mb-5">
            <div>
              <span className="text-xs uppercase tracking-wider text-[#d4af37] font-semibold">
                Your Bespoke Itinerary
              </span>
              <h3 className="text-xl md:text-2xl font-bold mt-0.5">
                {totalTourDays} Days · {days.length} Wildlife Stops
              </h3>
            </div>

            <button
              type="button"
              onClick={handleShareDraft}
              title="Share this itinerary link"
              className="px-3.5 py-1.5 rounded-full bg-[#d4af37]/15 hover:bg-[#d4af37]/25 border border-[#d4af37]/40 text-[#d4af37] text-xs font-semibold transition-all flex items-center gap-1.5"
            >
              <span>{draftCopied ? "✓" : "🔗"}</span>
              <span>{draftCopied ? "Link Copied!" : "Share Trip"}</span>
            </button>
          </div>

          {/* Daily Stops List */}
          <div className="space-y-3">
            {days.map((day, idx) => {
              const dest = DEST.find((d) => d.id === day.destinationId) || DEST[0];
              const hotel = dest.hotels.find((h) => h.id === day.hotelId) || dest.hotels[0];
              const transport =
                TRANSPORT_CATALOG.find((t) => t.id === day.transportId) ||
                TRANSPORT_CATALOG[0];
              const mealPlan =
                MEAL_CATALOG.find((m) => m.id === day.mealPlanId) ||
                MEAL_CATALOG[1];
              const dayPricing = pricing.dayBreakdowns[idx] || { daySubtotal: 0 };

              return (
                <div
                  key={`${day.dayNumber}-${dest.id}`}
                  className="flex flex-col sm:flex-row sm:items-center gap-3.5 p-3.5 rounded-xl bg-white/5 border border-white/10 hover:border-[#d4af37]/30 transition-all"
                >
                  {/* Photo Thumbnail */}
                  <img
                    src={dest.img}
                    alt={dest.n}
                    className="w-16 h-16 rounded-xl object-cover border border-[#d4af37]/30 flex-shrink-0"
                  />

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h4 className="text-base font-bold text-white flex items-center gap-1.5 truncate">
                        <span>{dest.e}</span>
                        <span>Day {idx + 1}: {dest.n}</span>
                      </h4>
                      <span className="text-sm font-bold text-[#d4af37] tabular-nums">
                        ${dayPricing.daySubtotal}
                      </span>
                    </div>

                    {/* Inclusions Pills */}
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onEditDay && onEditDay(idx)}
                        className="px-2.5 py-1 rounded-full bg-[#d4af37]/10 border border-[#d4af37]/30 text-gray-200 hover:text-white"
                      >
                        🦁 {day.selectedPlaces.length} Experiences
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditDay && onEditDay(idx)}
                        className="px-2.5 py-1 rounded-full bg-[#d4af37]/10 border border-[#d4af37]/30 text-gray-200 hover:text-white"
                      >
                        🏨 {hotel.n.split(" ")[0]} ({mealPlan.tag})
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditDay && onEditDay(idx)}
                        className="px-2.5 py-1 rounded-full bg-[#d4af37]/10 border border-[#d4af37]/30 text-gray-200 hover:text-white"
                      >
                        {transport.e} {transport.n}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: BOOKING & PRICING CARD (5 cols) */}
        <div className="lg:col-span-5 bg-[#0D2214]/95 backdrop-blur-xl border border-[#d4af37]/30 rounded-2xl p-5 md:p-6 shadow-2xl text-white">
          <h3 className="text-xl font-bold text-white mb-4 pb-2 border-b border-white/10">
            Reservation Summary
          </h3>

          {/* Travel Start Date */}
          <div className="mb-4">
            <label className="block text-xs uppercase tracking-wider text-[#d4af37] font-semibold mb-1.5">
              Expedition Start Date
            </label>
            <input
              type="date"
              disabled={isTourPaidLocked}
              value={tourState.startDate || getDefaultStartDate()}
              onChange={(e) =>
                setTourState((prev) => ({
                  ...prev,
                  startDate: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-white text-sm focus:border-[#d4af37] outline-none"
            />
          </div>

          {/* Travelers Counter */}
          <div className="mb-4 relative">
            <label className="block text-xs uppercase tracking-wider text-[#d4af37] font-semibold mb-1.5">
              Guests & Travelers
            </label>
            <div
              onClick={() => setShowGuestPopover(!showGuestPopover)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-white text-sm cursor-pointer flex items-center justify-between"
            >
              <span>{adults} Adults · {kids} Children</span>
              <span className="text-xs text-[#d4af37]">{showGuestPopover ? "▲" : "▼"}</span>
            </div>

            {/* Popover */}
            {showGuestPopover && (
              <div className="absolute top-full left-0 right-0 z-30 mt-1 p-4 rounded-xl bg-[#08130a] border border-[#d4af37]/40 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Adults (18+ yrs)</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={adults <= 1 || isTourPaidLocked}
                      onClick={() => setTourState((prev) => ({ ...prev, adults: Math.max(1, prev.adults - 1) }))}
                      className="w-7 h-7 rounded-full border border-white/20 text-[#d4af37] flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-bold text-sm">{adults}</span>
                    <button
                      type="button"
                      disabled={isTourPaidLocked}
                      onClick={() => setTourState((prev) => ({ ...prev, adults: prev.adults + 1 }))}
                      className="w-7 h-7 rounded-full border border-white/20 text-[#d4af37] flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Children (0-17 yrs)</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={kids <= 0 || isTourPaidLocked}
                      onClick={() => setTourState((prev) => ({ ...prev, kids: Math.max(0, prev.kids - 1) }))}
                      className="w-7 h-7 rounded-full border border-white/20 text-[#d4af37] flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-bold text-sm">{kids}</span>
                    <button
                      type="button"
                      disabled={isTourPaidLocked}
                      onClick={() => setTourState((prev) => ({ ...prev, kids: prev.kids + 1 }))}
                      className="w-7 h-7 rounded-full border border-white/20 text-[#d4af37] flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Vehicle Mode Selector */}
          <div className="mb-4">
            <label className="block text-xs uppercase tracking-wider text-[#d4af37] font-semibold mb-1.5">
              Fleet Category
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "jeep", label: "4x4 Jeep", icon: "🚙" },
                { id: "van", label: "AC Van", icon: "🚐" },
                { id: "car", label: "Sedan", icon: "🚗" },
              ].map((v) => {
                const isSelected =
                  (tourState.wholeTourVehicleId || days[0]?.transportId) === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={isTourPaidLocked}
                    onClick={() => {
                      setTourState((prev) => ({
                        ...prev,
                        useWholeTourVehicle: true,
                        wholeTourVehicleId: v.id as TransportId,
                        days: prev.days.map((d) => ({ ...d, transportId: v.id as TransportId })),
                      }));
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      isSelected
                        ? "bg-[#d4af37]/20 border-[#d4af37] text-white"
                        : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    <span>{v.icon}</span>
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Capacity warning / Auto-Upgrade */}
          {vehicleCapacityExceeded && !isTourPaidLocked && (
            <div className="mb-4">
              <button
                type="button"
                onClick={handleAutoUpgradeVehicle}
                className="w-full py-2 px-3 rounded-xl bg-[#d4af37]/20 border border-[#d4af37] text-[#d4af37] text-xs font-bold flex items-center justify-center gap-2"
              >
                <span>✨ Upgrade to Van (Fits {totalGuests} guests)</span>
              </button>
            </div>
          )}

          {/* Price Overview */}
          <div className="pt-4 border-t border-white/10 mb-5">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-xs uppercase tracking-wider text-gray-400">Total Price</span>
              <div className="text-right">
                <span className="text-3xl font-bold text-white tabular-nums">
                  ${pricing.estimatedTotal.toLocaleString()}
                </span>
                <span className="text-xs text-[#d4af37] font-bold ml-1.5">USD</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-gray-400">
              <span className="tabular-nums">Approx. ${Math.round(pricing.estimatedTotal / Math.max(1, totalGuests))} per guest</span>
              <button
                type="button"
                onClick={() => setShowBreakdown(!showBreakdown)}
                className="text-[#d4af37] hover:underline font-semibold"
              >
                {showBreakdown ? "Hide Details ▲" : "Itemized Breakdown ▼"}
              </button>
            </div>

            {/* Itemized Accordion */}
            {showBreakdown && pricing.itemizedBreakdown && (
              <div className="mt-3 p-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-2 text-gray-300">
                <div className="flex justify-between">
                  <span>Lodges & Resorts:</span>
                  <span className="font-semibold text-white tabular-nums">${pricing.itemizedBreakdown.accommodationTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Private Fleet & Driver:</span>
                  <span className="font-semibold text-white tabular-nums">${pricing.itemizedBreakdown.transportTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Safari Permits & Tickets:</span>
                  <span className="font-semibold text-white tabular-nums">${pricing.itemizedBreakdown.attractionsTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Dining & Driver Batta:</span>
                  <span className="font-semibold text-white tabular-nums">
                    ${pricing.itemizedBreakdown.mealsTotal + pricing.itemizedBreakdown.driverBattaTotal}
                  </span>
                </div>
                <div className="pt-2 border-t border-dashed border-white/10 flex justify-between font-bold text-[#d4af37]">
                  <span>30% Deposit to Reserve:</span>
                  <span className="tabular-nums">${pricing.itemizedBreakdown.depositDue}</span>
                </div>
              </div>
            )}
          </div>

          {/* CTAs */}
          <div className="space-y-2.5">
            {isTourPaidLocked && onOpenVoucher ? (
              <button
                type="button"
                onClick={onOpenVoucher}
                className="w-full py-3 px-4 rounded-full bg-[#d4af37] text-[#07140B] font-bold text-sm shadow-lg shadow-[#d4af37]/20 hover:bg-[#f3e5ab] transition-all"
              >
                View Confirmed Digital Voucher
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCheckout}
                className="w-full py-3 px-4 rounded-full bg-[#d4af37] text-[#07140B] font-bold text-sm shadow-lg shadow-[#d4af37]/20 hover:bg-[#f3e5ab] transition-all"
              >
                Proceed to Checkout
              </button>
            )}

            <a
              href={`https://wa.me/${WA}?text=${waMsg}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <span>💬</span>
              <span>Ask a Safari Specialist on WhatsApp</span>
            </a>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 text-center text-[11px] text-gray-400">
            SLTDA Accredited · 100% Private Safari Game Drives · Flexible Free Cancellation
          </div>
        </div>
      </div>

      {/* STICKY BOTTOM TRIP SUMMARY DOCK */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-3xl bg-[#0D2214]/95 backdrop-blur-xl border border-[#d4af37]/40 rounded-full px-4 md:px-6 py-2.5 flex items-center justify-between shadow-2xl shadow-black/80 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xl">🗺️</span>
          <div className="min-w-0">
            <div className="text-xs md:text-sm font-bold text-white truncate">
              {days.length} Stops ({totalTourDays} Days)
            </div>
            <div className="text-[11px] text-gray-400 truncate">
              {routeSummary}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <div className="text-lg md:text-xl font-bold text-white tabular-nums">
              ${pricing.estimatedTotal}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCheckout}
            className="px-4 py-2 rounded-full bg-[#d4af37] text-[#07140B] text-xs font-bold hover:bg-[#f3e5ab] transition-all shadow-md shadow-[#d4af37]/20 whitespace-nowrap"
          >
            Book Now
          </button>
        </div>
      </div>
    </div>
  );
});

export interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  tourState: FullTourState;
  setTourState: Dispatch<SetStateAction<FullTourState>>;
  isTourPaidLocked?: boolean;
  dest?: DestinationItem;
  onEditDay?: (dayIndex: number) => void;
  onOpenFullMap?: () => void;
  onOpenCheckout?: () => void;
  onSaveDraft?: () => void;
  onOpenVoucher?: () => void;
}

export const MobileDrawer = memo(function MobileDrawer({
  open,
  onClose,
  tourState,
  setTourState,
  isTourPaidLocked = false,
  onEditDay,
  onOpenFullMap,
  onOpenCheckout,
  onSaveDraft,
  onOpenVoucher,
}: MobileDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end justify-center animate-in fade-in duration-200">
      <div className="w-full max-h-[90vh] overflow-y-auto bg-[#0D2214] border-t border-[#d4af37]/30 rounded-t-3xl p-5 shadow-2xl">
        <Calculator
          tourState={tourState}
          setTourState={setTourState}
          isTourPaidLocked={isTourPaidLocked}
          onEditDay={onEditDay}
          onOpenFullMap={onOpenFullMap}
          onOpenCheckout={onOpenCheckout}
          onSaveDraft={onSaveDraft}
          onOpenVoucher={onOpenVoucher}
          onClose={onClose}
        />
      </div>
    </div>
  );
});

export default Calculator;
