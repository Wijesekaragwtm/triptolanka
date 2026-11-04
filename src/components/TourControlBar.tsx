import React, { memo, useState, useCallback, useMemo, useRef } from "react";
import {
  CarouselStep,
  DayPlan,
  DestinationItem,
  FullTourState,
  MealPlanId,
  TransportOption,
} from "../types/tour";
import {
  DEST,
  G,
  MEAL_CATALOG,
  TRANSPORT_CATALOG,
  createRecommendedDay,
} from "../data/catalog";

export interface TourControlBarProps {
  tourState: FullTourState;
  setTourState?: React.Dispatch<React.SetStateAction<FullTourState>>;
  mob?: boolean;
  destinations?: DestinationItem[];
  transports?: TransportOption[];
  isTourPaidLocked?: boolean;
  onToggleAirportPickup: () => void;
  onToggleAirportDropoff?: () => void;
  onSelectDay: (dayIndex: number) => void;
  onAddDay: () => void;
  onRemoveDay: (dayIndex: number) => void;
  onAddDestination?: (dest: DestinationItem) => void;
  onUpdateDayPlan?: (dayIndex: number, updates: Partial<DayPlan>) => void;
  onChangeStep?: (step: CarouselStep) => void;
  onOpenVoucher?: () => void;
  onToggleWholeTourVehicle?: () => void;
  onOpenWholeTourVehicleModal?: () => void;
}

export const TourControlBar = memo(function TourControlBar({
  tourState,
  setTourState,
  mob = false,
  destinations = DEST,
  transports = TRANSPORT_CATALOG,
  isTourPaidLocked = false,
  onToggleAirportPickup,
  onToggleAirportDropoff,
  onSelectDay,
  onAddDay,
  onRemoveDay,
  onAddDestination,
  onUpdateDayPlan,
  onChangeStep,
  onToggleWholeTourVehicle,
  onOpenWholeTourVehicleModal,
}: TourControlBarProps) {
  const [viewMode, setViewMode] = useState<"CARDS" | "LIST">("CARDS");
  const [customizingDayIndex, setCustomizingDayIndex] = useState<number | null>(null);
  const [customizeTab, setCustomizeTab] = useState<"EXPERIENCES" | "STAY" | "VEHICLE">("EXPERIENCES");
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const activeDayIndex = tourState.activeDayIndex;
  const activeDay = tourState.days[activeDayIndex] || tourState.days[0];

  const updateDay = useCallback(
    (dayIndex: number, updates: Partial<DayPlan>) => {
      if (isTourPaidLocked) return;
      if (onUpdateDayPlan) {
        onUpdateDayPlan(dayIndex, updates);
      } else if (setTourState) {
        setTourState((prev) => {
          const nextDays = prev.days.map((d, i) =>
            i === dayIndex ? { ...d, ...updates } : d
          );
          return { ...prev, days: nextDays };
        });
      }
    },
    [isTourPaidLocked, onUpdateDayPlan, setTourState]
  );

  const handleAdjustNights = useCallback(
    (dayIndex: number, delta: number) => {
      if (isTourPaidLocked) return;
      const current = tourState.days[dayIndex]?.calculatedDays || 1;
      const nextVal = Math.max(1, Math.min(14, current + delta));
      updateDay(dayIndex, { calculatedDays: nextVal });
    },
    [isTourPaidLocked, tourState.days, updateDay]
  );

  const scrollHorizontally = useCallback((direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const offset = direction === "left" ? -340 : 340;
      scrollContainerRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  }, []);

  const totalNights = useMemo(() => {
    return tourState.days.reduce((acc, d) => acc + (d.calculatedDays || 1), 0);
  }, [tourState.days]);

  const nearbySuggestions = useMemo(() => {
    const selectedIds = new Set(tourState.days.map((d) => d.destinationId));
    return destinations.filter((d) => !selectedIds.has(d.id)).slice(0, 4);
  }, [destinations, tourState.days]);

  const handleAddDestinationDirectly = useCallback(
    (dest: DestinationItem) => {
      if (isTourPaidLocked) return;
      if (onAddDestination) {
        onAddDestination(dest);
        return;
      }
      if (setTourState) {
        setTourState((prev) => {
          const totalGuests = prev.adults + prev.kids;
          const nextDayNum = prev.days.length + 1;
          const newDay = createRecommendedDay(nextDayNum, dest.id);
          if (totalGuests >= 5) {
            newDay.transportId = "van";
          }
          return {
            ...prev,
            days: [...prev.days, newDay],
            activeDayIndex: prev.days.length,
          };
        });
      } else {
        onAddDay();
      }
    },
    [isTourPaidLocked, onAddDestination, setTourState, onAddDay]
  );

  const getTransitBetween = useCallback(
    (idxA: number, idxB: number) => {
      const dayA = tourState.days[idxA];
      const dayB = tourState.days[idxB];
      if (!dayA || !dayB) return { km: 120, hrs: "2.4" };

      const destA = destinations.find((d) => d.id === dayA.destinationId);
      const destB = destinations.find((d) => d.id === dayB.destinationId);

      if (!destA || !destB) return { km: 120, hrs: "2.4" };

      const R = 6371;
      const dLat = ((destB.lat - destA.lat) * Math.PI) / 180;
      const dLng = ((destB.lng - destA.lng) * Math.PI) / 180;
      const s =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((destA.lat * Math.PI) / 180) *
          Math.cos((destB.lat * Math.PI) / 180) *
          Math.sin(dLng / 2) ** 2;
      const km = Math.round(R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)) * 1.3);
      const hrs = (km / 50).toFixed(1);
      return { km: Math.max(25, km), hrs };
    },
    [destinations, tourState.days]
  );

  const targetDay =
    customizingDayIndex !== null && tourState.days[customizingDayIndex]
      ? tourState.days[customizingDayIndex]
      : null;
  const targetDest = targetDay
    ? destinations.find((d) => d.id === targetDay.destinationId) || destinations[0]
    : null;

  return (
    <section
      aria-label="Expedition Itinerary and Route Planner"
      className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-3"
    >
      <div className="bg-[#08150a]/95 backdrop-blur-xl border border-[#d4af37]/30 rounded-2xl p-3.5 sm:p-5 shadow-2xl shadow-black/60 transition-all">
        {/* ── TOP CONTROL BAR ── */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-white/10">
          {/* Title, Badge & View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase text-[#d4af37]">
                  Expedition Route
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#d4af37] text-[11px] font-semibold">
                  {tourState.days.length} {tourState.days.length === 1 ? "Stop" : "Stops"} · {totalNights} {totalNights === 1 ? "Night" : "Nights"}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-serif font-bold text-white tracking-wide mt-0.5">
                Journey Stops & Itinerary
              </h2>
            </div>

            {/* View Mode Switcher: Cards vs Structured List */}
            <div className="flex items-center bg-black/40 border border-white/10 rounded-full p-0.5 ml-auto sm:ml-4">
              <button
                type="button"
                onClick={() => setViewMode("CARDS")}
                title="View journey as horizontal interactive cards"
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  viewMode === "CARDS"
                    ? "bg-[#d4af37] text-[#07130a] shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <span>🗺️</span>
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("LIST")}
                title="View journey as a structured vertical list of data"
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  viewMode === "LIST"
                    ? "bg-[#d4af37] text-[#07130a] shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <span>📋</span>
                <span>List of Data</span>
              </button>
            </div>
          </div>

          {/* Quick Airport Transfers & Whole Tour Vehicle Logistical Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleAirportPickup}
              disabled={isTourPaidLocked}
              title="Toggle Colombo BIA Airport luxury meet and greet chauffeur pickup"
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                tourState.airportPickup
                  ? "bg-[#d4af37]/20 border-[#d4af37] text-[#d4af37]"
                  : "bg-white/5 border-white/10 text-gray-400 hover:text-gray-300 hover:bg-white/10"
              }`}
            >
              <span>✈️ BIA Pickup</span>
              {tourState.airportPickup && <span className="font-bold text-[11px] text-emerald-400">✓</span>}
            </button>

            {onToggleAirportDropoff && (
              <button
                type="button"
                onClick={onToggleAirportDropoff}
                disabled={isTourPaidLocked}
                title="Toggle Colombo BIA Airport departure transfer"
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  tourState.airportDropoff
                    ? "bg-[#d4af37]/20 border-[#d4af37] text-[#d4af37]"
                    : "bg-white/5 border-white/10 text-gray-400 hover:text-gray-300 hover:bg-white/10"
                }`}
              >
                <span>🛫 BIA Dropoff</span>
                {tourState.airportDropoff && <span className="font-bold text-[11px] text-emerald-400">✓</span>}
              </button>
            )}

            {onToggleWholeTourVehicle && (
              <button
                type="button"
                onClick={onToggleWholeTourVehicle}
                disabled={isTourPaidLocked}
                title="Retain dedicated luxury vehicle and chauffeur for entire expedition"
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  tourState.useWholeTourVehicle
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                    : "bg-white/5 border-white/10 text-gray-400 hover:text-gray-300 hover:bg-white/10"
                }`}
              >
                <span>🚐 Whole-Tour Vehicle</span>
                {tourState.useWholeTourVehicle && <span className="font-bold text-[11px]">✓</span>}
              </button>
            )}
          </div>
        </div>

        {/* ── STEP SELECTOR TABS (Destinations, Safaris, Vehicles, Lodges) ── */}
        <div className="flex items-center justify-between gap-2 py-2.5 overflow-x-auto no-scrollbar border-b border-white/5 mb-3.5">
          <div className="flex items-center gap-1.5 flex-nowrap">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 mr-1 hidden sm:inline">
              Customize Active Stop:
            </span>
            {[
              { id: "DESTINATION", label: "Destinations", icon: "📍" },
              { id: "ATTRACTIONS", label: "Safaris & Activities", icon: "🦁" },
              { id: "TRANSPORT", label: "Fleet & Jeeps", icon: "🚙" },
              { id: "HOTEL_FOOD", label: "Lodges & Dining", icon: "🏨" },
            ].map((step) => {
              const isCurrent = tourState.carouselStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onChangeStep && onChangeStep(step.id as CarouselStep)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    isCurrent
                      ? "bg-[#d4af37] text-[#07130a] font-bold shadow-md shadow-[#d4af37]/20"
                      : "text-gray-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <span>{step.icon}</span>
                  <span>{step.label}</span>
                </button>
              );
            })}
          </div>

          {/* Horizontal scroll helpers when in Cards view */}
          {viewMode === "CARDS" && (
            <div className="hidden sm:flex items-center gap-1.5 pl-2">
              <button
                type="button"
                onClick={() => scrollHorizontally("left")}
                aria-label="Scroll route left"
                className="w-7 h-7 rounded-full bg-black/40 hover:bg-[#d4af37]/20 border border-white/10 hover:border-[#d4af37]/40 text-gray-300 hover:text-white flex items-center justify-center text-xs transition-colors"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => scrollHorizontally("right")}
                aria-label="Scroll route right"
                className="w-7 h-7 rounded-full bg-black/40 hover:bg-[#d4af37]/20 border border-white/10 hover:border-[#d4af37]/40 text-gray-300 hover:text-white flex items-center justify-center text-xs transition-colors"
              >
                ›
              </button>
            </div>
          )}
        </div>

        {/* ── MODE A: HORIZONTAL JOURNEY CARDS (EASY ACCESS & SCROLL CONTROLS) ── */}
        {viewMode === "CARDS" && (
          <div className="relative">
            <div
              ref={scrollContainerRef}
              className="flex items-stretch gap-3 overflow-x-auto pb-3 pt-1 scroll-smooth snap-x snap-mandatory focus-visible:outline-none"
              tabIndex={0}
              aria-label="Journey stops carousel"
            >
              {tourState.days.map((day, idx) => {
                const dest = destinations.find((d) => d.id === day.destinationId) || destinations[0];
                const isActive = idx === tourState.activeDayIndex;
                const stopDays = day.calculatedDays || 1;

                // Resolved data for this day
                const hotel = dest.hotels.find((h) => h.id === day.hotelId) || dest.hotels[0];
                const transport = transports.find((t) => t.id === day.transportId) || transports[0];
                const meal = MEAL_CATALOG.find((m) => m.id === day.mealPlanId) || MEAL_CATALOG[0];
                const activityText =
                  day.selectedPlaces && day.selectedPlaces.length > 0
                    ? day.selectedPlaces[0]
                    : dest.recommendedPlaces[0] || "Wildlife Safari Game Drive";

                return (
                  <React.Fragment key={`${day.dayNumber}-${dest.id}`}>
                    <div
                      onClick={() => onSelectDay(idx)}
                      className={`group relative snap-start flex-shrink-0 w-[285px] sm:w-[325px] rounded-2xl border transition-all cursor-pointer flex flex-col justify-between overflow-hidden ${
                        isActive
                          ? "bg-gradient-to-b from-[#142918] to-[#0c180e] border-[#d4af37] shadow-xl shadow-[#d4af37]/15 ring-1 ring-[#d4af37]"
                          : "bg-black/35 hover:bg-black/55 border-white/10 hover:border-white/25 shadow-lg"
                      }`}
                    >
                      {/* Top Card Bar: Day Badge, Status & Delete */}
                      <div className="p-3 pb-2 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                              isActive
                                ? "bg-[#d4af37] text-[#07130a]"
                                : "bg-white/10 text-gray-300"
                            }`}
                          >
                            Day {idx + 1}
                          </span>
                          {isActive && (
                            <span className="text-[10px] text-[#d4af37] font-semibold tracking-wider uppercase">
                              Active Selection
                            </span>
                          )}
                        </div>

                        {/* Remove Day Button */}
                        {tourState.days.length > 1 && !isTourPaidLocked && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveDay(idx);
                            }}
                            title={`Remove Day ${idx + 1} (${dest.n})`}
                            className="w-6 h-6 rounded-full bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 border border-white/10 hover:border-red-500/30 flex items-center justify-center text-xs transition-colors"
                            aria-label={`Remove Day ${idx + 1}`}
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {/* Destination Mini Banner */}
                      <div className="relative h-28 mx-3 rounded-xl overflow-hidden border border-white/10 shadow-inner">
                        <img
                          src={dest.img}
                          alt={dest.n}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                        <div className="absolute top-2 right-2">
                          <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm border border-white/15 text-[10px] font-bold text-[#d4af37] tracking-wider uppercase">
                            {dest.tag}
                          </span>
                        </div>
                        <div className="absolute bottom-2 left-2.5 right-2.5">
                          <div className="text-white font-serif font-bold text-base sm:text-lg flex items-center gap-1.5 drop-shadow-md">
                            <span>{dest.e}</span>
                            <span className="truncate">{dest.n}</span>
                          </div>
                        </div>
                      </div>

                      {/* List of Data for this Stop */}
                      <div className="p-3 pt-2.5 space-y-2 text-xs">
                        {/* 1. Safari / Highlight Activity */}
                        <div className="flex items-start gap-2 text-gray-300 bg-white/5 rounded-lg p-2 border border-white/5">
                          <span className="text-sm mt-0.5">🦁</span>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] text-gray-400 uppercase tracking-wider block font-semibold">
                              Safari Activity
                            </span>
                            <span className="text-white font-medium truncate block">
                              {activityText}
                            </span>
                          </div>
                        </div>

                        {/* 2. Hotel & Meal Plan */}
                        <div className="flex items-start gap-2 text-gray-300 bg-white/5 rounded-lg p-2 border border-white/5">
                          <span className="text-sm mt-0.5">🏨</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] text-gray-400 uppercase tracking-wider block font-semibold">
                                Lodge & Dining
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#d4af37]/20 text-[#d4af37] font-semibold">
                                {meal.n.split(" ")[0]}
                              </span>
                            </div>
                            <span className="text-white font-medium truncate block">
                              {hotel.n}
                            </span>
                          </div>
                        </div>

                        {/* 3. Transport Vehicle */}
                        <div className="flex items-start gap-2 text-gray-300 bg-white/5 rounded-lg p-2 border border-white/5">
                          <span className="text-sm mt-0.5">🚙</span>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] text-gray-400 uppercase tracking-wider block font-semibold">
                              Transport
                            </span>
                            <span className="text-white font-medium truncate block">
                              {transport.n}
                            </span>
                          </div>
                        </div>

                        {/* 4. Stay Length (Nights) Stepper */}
                        <div className="flex items-center justify-between bg-black/40 rounded-lg p-2 border border-white/10">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs">⏱️</span>
                            <span className="text-gray-300 font-semibold">Stay Duration:</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAdjustNights(idx, -1);
                              }}
                              disabled={isTourPaidLocked || stopDays <= 1}
                              title="Decrease nights"
                              className="w-6 h-6 rounded bg-white/10 hover:bg-[#d4af37]/20 disabled:opacity-40 text-white font-bold flex items-center justify-center text-xs"
                            >
                              -
                            </button>
                            <span className="text-xs font-bold text-[#d4af37] min-w-[50px] text-center">
                              {stopDays} {stopDays > 1 ? "Nights" : "Night"}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAdjustNights(idx, 1);
                              }}
                              disabled={isTourPaidLocked || stopDays >= 14}
                              title="Increase nights"
                              className="w-6 h-6 rounded bg-white/10 hover:bg-[#d4af37]/20 disabled:opacity-40 text-white font-bold flex items-center justify-center text-xs"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Card Footer: Customize Action & Select State */}
                      <div className="p-3 pt-0 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDay(idx);
                            setCustomizingDayIndex(idx);
                          }}
                          className="flex-1 py-1.5 px-3 rounded-lg border border-[#d4af37]/50 hover:border-[#d4af37] bg-[#d4af37]/15 hover:bg-[#d4af37]/25 text-[#d4af37] font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
                        >
                          <span>⚙</span>
                          <span>Customize Stop</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDay(idx);
                          }}
                          className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors ${
                            isActive
                              ? "bg-[#d4af37] text-[#07130a] font-bold"
                              : "bg-white/10 hover:bg-white/20 text-gray-300"
                          }`}
                        >
                          {isActive ? "Selected" : "Select"}
                        </button>
                      </div>
                    </div>

                    {/* Connector Arrow between cards */}
                    {idx < tourState.days.length - 1 && (
                      <div className="flex flex-col items-center justify-center px-1 flex-shrink-0 text-gray-400">
                        <div className="w-6 h-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs">
                          →
                        </div>
                        <span className="text-[10px] text-gray-500 mt-1 whitespace-nowrap">
                          {getTransitBetween(idx, idx + 1).km} km
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {/* Add Next Stop Card at the end */}
              {!isTourPaidLocked && (
                <div
                  onClick={onAddDay}
                  className="flex-shrink-0 w-[240px] sm:w-[260px] rounded-2xl border-2 border-dashed border-[#d4af37]/40 hover:border-[#d4af37] bg-white/[0.02] hover:bg-[#d4af37]/5 transition-all cursor-pointer flex flex-col items-center justify-center p-6 text-center group"
                >
                  <div className="w-12 h-12 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#d4af37] flex items-center justify-center text-2xl font-bold mb-3 group-hover:scale-110 transition-transform">
                    +
                  </div>
                  <h3 className="font-serif font-bold text-white text-base mb-1">
                    Add Next Stop
                  </h3>
                  <p className="text-xs text-gray-400 mb-4 leading-relaxed">
                    Append a new national park, heritage site, or coastal retreat to your route.
                  </p>
                  <span className="px-3.5 py-1.5 rounded-full bg-[#d4af37] text-[#07130a] text-xs font-bold shadow-md shadow-[#d4af37]/20">
                    Select Destination
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── MODE B: STRUCTURED VERTICAL LIST OF DATA ── */}
        {viewMode === "LIST" && (
          <div className="space-y-3 pt-1">
            {tourState.days.map((day, idx) => {
              const dest = destinations.find((d) => d.id === day.destinationId) || destinations[0];
              const isActive = idx === tourState.activeDayIndex;
              const stopDays = day.calculatedDays || 1;

              const hotel = dest.hotels.find((h) => h.id === day.hotelId) || dest.hotels[0];
              const transport = transports.find((t) => t.id === day.transportId) || transports[0];
              const meal = MEAL_CATALOG.find((m) => m.id === day.mealPlanId) || MEAL_CATALOG[0];
              const activityText =
                day.selectedPlaces && day.selectedPlaces.length > 0
                  ? day.selectedPlaces[0]
                  : dest.recommendedPlaces[0] || "Wildlife Safari Game Drive";

              const transit = idx > 0 ? getTransitBetween(idx - 1, idx) : null;

              return (
                <div key={`${day.dayNumber}-${dest.id}`} className="space-y-2">
                  {/* Transit Indicator connecting stops */}
                  {transit && (
                    <div className="flex items-center gap-3 px-4 py-1 text-gray-400 text-xs">
                      <div className="w-5 h-5 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px]">
                        ↓
                      </div>
                      <span className="text-[11px] font-mono text-gray-400">
                        {transit.km} km drive (~{transit.hrs} hrs transfer)
                      </span>
                    </div>
                  )}

                  {/* Structured Day Item Row */}
                  <div
                    onClick={() => onSelectDay(idx)}
                    className={`p-3 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      isActive
                        ? "bg-[#142918] border-[#d4af37] shadow-lg shadow-[#d4af37]/10 ring-1 ring-[#d4af37]"
                        : "bg-black/30 hover:bg-black/50 border-white/10 hover:border-white/20"
                    }`}
                  >
                    {/* Left: Day & Destination Info */}
                    <div className="flex items-center gap-3.5 min-w-[220px]">
                      <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl overflow-hidden flex-shrink-0 border border-white/10 relative">
                        <img
                          src={dest.img}
                          alt={dest.n}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 text-base">{dest.e}</span>
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                              isActive
                                ? "bg-[#d4af37] text-[#07130a]"
                                : "bg-white/10 text-gray-300"
                            }`}
                          >
                            Day {idx + 1}
                          </span>
                          <span className="text-[10px] text-gray-400 uppercase tracking-wider">
                            {dest.tag}
                          </span>
                        </div>
                        <h3 className="text-white font-serif font-bold text-base sm:text-lg mt-0.5">
                          {dest.n}
                        </h3>
                        <div className="text-xs text-[#d4af37] font-semibold">
                          {stopDays} {stopDays > 1 ? "Nights Stay" : "Night Stay"}
                        </div>
                      </div>
                    </div>

                    {/* Middle: List of Data Badges (Activity, Lodge, Vehicle) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 max-w-xl text-xs">
                      <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider block font-semibold">
                          🦁 Safari Activity
                        </span>
                        <span className="text-white font-medium truncate block mt-0.5">
                          {activityText}
                        </span>
                      </div>

                      <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider block font-semibold">
                          🏨 Lodge & Meal
                        </span>
                        <span className="text-white font-medium truncate block mt-0.5">
                          {hotel.n} ({meal.n.split(" ")[0]})
                        </span>
                      </div>

                      <div className="bg-white/5 rounded-lg p-2 border border-white/5">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider block font-semibold">
                          🚙 Transport
                        </span>
                        <span className="text-white font-medium truncate block mt-0.5">
                          {transport.n}
                        </span>
                      </div>
                    </div>

                    {/* Right: Stay Stepper & Action Buttons */}
                    <div className="flex items-center justify-between md:justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-white/10">
                      <div className="flex items-center gap-1.5 bg-black/40 rounded-lg p-1.5 border border-white/10">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAdjustNights(idx, -1);
                          }}
                          disabled={isTourPaidLocked || stopDays <= 1}
                          className="w-6 h-6 rounded bg-white/10 hover:bg-[#d4af37]/20 disabled:opacity-40 text-white font-bold flex items-center justify-center text-xs"
                        >
                          -
                        </button>
                        <span className="text-xs font-bold text-[#d4af37] min-w-[44px] text-center">
                          {stopDays} {stopDays > 1 ? "Nts" : "Nt"}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAdjustNights(idx, 1);
                          }}
                          disabled={isTourPaidLocked || stopDays >= 14}
                          className="w-6 h-6 rounded bg-white/10 hover:bg-[#d4af37]/20 disabled:opacity-40 text-white font-bold flex items-center justify-center text-xs"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDay(idx);
                          setCustomizingDayIndex(idx);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#d4af37]/40 hover:border-[#d4af37] bg-[#d4af37]/15 text-[#d4af37] font-semibold text-xs transition-colors flex items-center gap-1"
                      >
                        <span>⚙</span>
                        <span>Edit</span>
                      </button>

                      {tourState.days.length > 1 && !isTourPaidLocked && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveDay(idx);
                          }}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 border border-white/10 hover:border-red-500/30 flex items-center justify-center text-xs transition-colors"
                          aria-label={`Remove Day ${idx + 1}`}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add Next Stop Button in List Mode */}
            {!isTourPaidLocked && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onAddDay}
                  className="w-full py-3 rounded-xl border-2 border-dashed border-[#d4af37]/40 hover:border-[#d4af37] bg-white/[0.02] hover:bg-[#d4af37]/5 text-gray-300 hover:text-white text-xs font-bold transition-all flex items-center justify-center gap-2"
                >
                  <span className="text-base text-[#d4af37] font-bold">+</span>
                  <span>Add Another Stop to Itinerary</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── RECOMMENDED NEXT STOPS ── */}
        {nearbySuggestions.length > 0 && !isTourPaidLocked && (
          <div className="mt-3.5 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold mr-1">
              Suggested Next Stops:
            </span>
            {nearbySuggestions.map((np) => (
              <button
                key={np.id}
                type="button"
                onClick={() => handleAddDestinationDirectly(np)}
                className="px-2.5 py-1 rounded-full border border-dashed border-[#d4af37]/40 hover:border-[#d4af37] text-gray-300 hover:text-white bg-white/5 hover:bg-[#d4af37]/10 text-xs font-medium transition-all flex items-center gap-1"
              >
                <span>{np.e}</span>
                <span>+ {np.n}</span>
                <span className="text-[10px] text-[#d4af37]">({np.tag})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── CUSTOMIZE DAY MODAL ── */}
      {targetDay && targetDest && (
        <div
          onClick={() => setCustomizingDayIndex(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0a180c] border border-[#d4af37]/30 rounded-2xl p-5 md:p-7 shadow-2xl text-white"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
              <div>
                <span className="text-xs uppercase tracking-wider text-[#d4af37] font-semibold">
                  Stop {customizingDayIndex! + 1} of {tourState.days.length}
                </span>
                <h3 className="font-serif text-2xl font-bold flex items-center gap-2 mt-1">
                  <span>{targetDest.e}</span>
                  <span>{targetDest.n}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingDayIndex(null)}
                className="w-8 h-8 rounded-full border border-white/20 hover:border-white/40 flex items-center justify-center text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="grid grid-cols-3 gap-2 p-1 bg-white/5 rounded-xl border border-white/10 mb-6">
              {[
                { id: "EXPERIENCES", icon: "🦁", label: "Activities" },
                { id: "STAY", icon: "🏨", label: "Lodge & Dining" },
                { id: "VEHICLE", icon: "🚙", label: "Transport" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCustomizeTab(tab.id as typeof customizeTab)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    customizeTab === tab.id
                      ? "bg-[#d4af37] text-[#07130a] font-bold shadow-sm"
                      : "text-gray-300 hover:text-white"
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1: ACTIVITIES & SAFARIS */}
            {customizeTab === "EXPERIENCES" && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#d4af37] uppercase tracking-wider mb-2">
                    Safari Game Drive Slot (Udawalawe / Yala)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      { id: "DAWN_PATROL", label: "Dawn Patrol", sub: "05:30 - 09:30" },
                      { id: "AFTERNOON", label: "Golden Hour", sub: "14:30 - 18:30" },
                      { id: "FULL_DAY", label: "Full-Day Pass", sub: "05:30 - 18:00" },
                    ].map((slot) => {
                      const isSel = (tourState.gameDriveSlot || "DAWN_PATROL") === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            if (setTourState) {
                              setTourState((prev) => ({
                                ...prev,
                                gameDriveSlot: slot.id as FullTourState["gameDriveSlot"],
                              }));
                            }
                          }}
                          className={`p-3 rounded-xl text-left border transition-all ${
                            isSel
                              ? "bg-[#d4af37]/20 border-[#d4af37] text-white"
                              : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                          }`}
                        >
                          <div className="text-xs font-bold">{slot.label}</div>
                          <div className="text-[11px] text-gray-400 mt-0.5">{slot.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#d4af37] uppercase tracking-wider mb-2">
                    Included Highlights ({targetDay.selectedPlaces.length} Selected)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {targetDest.recommendedPlaces.map((place) => {
                      const isIncluded = targetDay.selectedPlaces.includes(place);
                      return (
                        <button
                          key={place}
                          type="button"
                          onClick={() => {
                            const next = isIncluded
                              ? targetDay.selectedPlaces.filter((p) => p !== place)
                              : [...targetDay.selectedPlaces, place];
                            updateDay(customizingDayIndex!, {
                              selectedPlaces: next.length > 0 ? next : [place],
                              calculatedDays: Math.max(1, Math.ceil(next.length / 2)),
                            });
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5 ${
                            isIncluded
                              ? "bg-[#d4af37]/20 border-[#d4af37] text-[#d4af37] font-semibold"
                              : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                          }`}
                        >
                          <span>{isIncluded ? "✓" : "+"}</span>
                          <span>{place}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: STAY & MEAL PLAN */}
            {customizeTab === "STAY" && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#d4af37] uppercase tracking-wider mb-2">
                    Select Boutique Lodge or Resort
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {targetDest.hotels.map((hotel) => {
                      const isHotelSel = targetDay.hotelId === hotel.id;
                      return (
                        <div
                          key={hotel.id}
                          onClick={() => updateDay(customizingDayIndex!, { hotelId: hotel.id })}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                            isHotelSel
                              ? "bg-[#d4af37]/20 border-[#d4af37] shadow-md shadow-[#d4af37]/10"
                              : "bg-white/5 border-white/10 hover:border-white/30"
                          }`}
                        >
                          <span className="text-2xl">{hotel.e}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {hotel.n}
                            </div>
                            <div className="text-xs text-[#d4af37] font-semibold mt-0.5">
                              ${hotel.ratePerNight} / night
                            </div>
                          </div>
                          {isHotelSel && (
                            <span className="text-xs font-bold text-[#d4af37]">✓</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#d4af37] uppercase tracking-wider mb-2">
                    Meal Plan for this Stay
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "bb", label: "Bed & Breakfast", icon: "🍳" },
                      { id: "hb", label: "Half Board", icon: "🍽️", badge: "Popular" },
                      { id: "fb", label: "Full Board", icon: "🍷" },
                      { id: "own_food", label: "Room Only", icon: "🥗" },
                    ].map((mp) => {
                      const isMealSel = targetDay.mealPlanId === mp.id;
                      return (
                        <button
                          key={mp.id}
                          type="button"
                          onClick={() => updateDay(customizingDayIndex!, { mealPlanId: mp.id as MealPlanId })}
                          className={`p-2.5 rounded-xl text-center border transition-all ${
                            isMealSel
                              ? "bg-[#d4af37]/20 border-[#d4af37] text-white"
                              : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                          }`}
                        >
                          <div className="text-base mb-1">{mp.icon}</div>
                          <div className="text-xs font-bold">{mp.label}</div>
                          {mp.badge && (
                            <div className="text-[10px] text-[#d4af37] font-semibold mt-0.5">
                              {mp.badge}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: VEHICLE & FLEET */}
            {customizeTab === "VEHICLE" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#d4af37] uppercase tracking-wider">
                    Select Vehicle for this Stop
                  </label>
                  {onToggleWholeTourVehicle && (
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(tourState.useWholeTourVehicle)}
                        onChange={onToggleWholeTourVehicle}
                        className="rounded accent-[#d4af37]"
                      />
                      <span>Apply to all stops</span>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {transports.map((v) => {
                    const isVehSel =
                      (tourState.useWholeTourVehicle
                        ? tourState.wholeTourVehicleId
                        : targetDay.transportId) === v.id;
                    return (
                      <div
                        key={v.id}
                        onClick={() => {
                          if (tourState.useWholeTourVehicle && setTourState) {
                            setTourState((prev) => ({
                              ...prev,
                              wholeTourVehicleId: v.id,
                              days: prev.days.map((d) => ({ ...d, transportId: v.id })),
                            }));
                          } else {
                            updateDay(customizingDayIndex!, { transportId: v.id });
                          }
                        }}
                        className={`p-3.5 rounded-xl border cursor-pointer text-center transition-all ${
                          isVehSel
                            ? "bg-[#d4af37]/20 border-[#d4af37] shadow-md shadow-[#d4af37]/10"
                            : "bg-white/5 border-white/10 hover:border-white/30"
                        }`}
                      >
                        <div className="text-2xl mb-1">{v.e}</div>
                        <div className="text-xs font-bold text-white">{v.n}</div>
                        <div className="text-xs text-[#d4af37] font-semibold mt-0.5">
                          ${v.ratePerDay} / day
                        </div>
                        <div className="text-[11px] text-gray-400 mt-1">
                          Up to {v.maxPax || v.maxSeats} passengers
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="pt-5 border-t border-white/10 mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setCustomizingDayIndex(null)}
                className="px-6 py-2.5 rounded-full bg-[#d4af37] text-[#07130a] text-xs font-bold hover:bg-[#f3e5ab] transition-colors shadow-md shadow-[#d4af37]/20"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
});

export default TourControlBar;
