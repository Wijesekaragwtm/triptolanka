"use client";

import React, { useState } from "react";
import {
  Building2,
  ShieldCheck,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bed,
  Plus,
  Utensils,
  Moon,
} from "lucide-react";
import { HotelPartnerArrival } from "@/lib/dispatch/types";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StatusChip } from "@/components/ui/StatusChip";
import { KPICard } from "@/components/ui/KPICard";

const INITIAL_ARRIVALS: HotelPartnerArrival[] = [
  {
    tourStopId: "stop-101",
    hotelId: "h-sigiriya-01",
    hotelOwnerId: "owner-h1",
    bookingRef: "PL-2026-8812",
    leadGuestFirstName: "Marcus",
    adults: 2,
    children: 1,
    infants: 0,
    checkInDate: "2026-11-15",
    checkOutDate: "2026-11-17",
    eta: "15:00",
    roomTypeId: "rt-deluxe-01",
    roomTypeName: "Deluxe Forest Pavilion",
    roomQty: 1,
    beddingPref: "KING",
    mealPlan: "HB",
    dietaryFlags: ["Vegetarian (1 pax)", "Nut Allergy (severe)"],
    specialOccasion: "10th Wedding Anniversary",
    providesDriverQuarters: true,
    status: "PENDING",
  },
  {
    tourStopId: "stop-102",
    hotelId: "h-sigiriya-01",
    hotelOwnerId: "owner-h1",
    bookingRef: "PL-2026-9041",
    leadGuestFirstName: "Elena",
    adults: 4,
    children: 0,
    infants: 0,
    checkInDate: "2026-11-20",
    checkOutDate: "2026-11-22",
    eta: "14:30",
    roomTypeId: "rt-family-02",
    roomTypeName: "Family Suite Water View",
    roomQty: 2,
    beddingPref: "TWIN",
    mealPlan: "BB",
    dietaryFlags: ["No Pork"],
    providesDriverQuarters: true,
    status: "CONFIRMED",
  },
];

export function PartnerHotelView() {
  const isProduction = process.env.NODE_ENV === "production";
  const [arrivals, setArrivals] = useState<HotelPartnerArrival[]>(
    isProduction ? [] : INITIAL_ARRIVALS
  );
  const [activeTab, setActiveTab] = useState<"arrivals" | "allotment" | "rooms">("arrivals");
  const [rejectingStopId, setRejectingStopId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>("Full Capacity / Overbooked");
  const [blackouts, setBlackouts] = useState<number[]>([14, 15]);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Sync hash links with active tab (PR-G1, Item 5)
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.location.hash === "#rooms") {
        setActiveTab("rooms");
      } else if (window.location.hash === "#allotment") {
        setActiveTab("allotment");
      }
    }
  }, []);

  // Room types, capacities & rates state (OSC-5, WS2, WS8)
  const [roomTypes, setRoomTypes] = useState([
    {
      id: "rt-deluxe-01",
      name: "Deluxe Forest Pavilion",
      bedConfig: "1 King Bed",
      maxAdults: 2,
      maxChildren: 1,
      maxExtraBeds: 1,
      singleRateUsd: 140,
      doubleRateUsd: 175,
      extraBedRateUsd: 35,
    },
    {
      id: "rt-suite-02",
      name: "Water Pavilion Suite",
      bedConfig: "1 King Bed + 1 Queen Bed",
      maxAdults: 3,
      maxChildren: 2,
      maxExtraBeds: 1,
      singleRateUsd: 220,
      doubleRateUsd: 260,
      extraBedRateUsd: 45,
    },
  ]);
  const [mealPlanBB, setMealPlanBB] = useState(20);
  const [mealPlanHB, setMealPlanHB] = useState(35);
  const [mealPlanFB, setMealPlanFB] = useState(50);
  const [christmasGalaFeeUsd, setChristmasGalaFeeUsd] = useState(95);
  const [nyeGalaFeeUsd, setNyeGalaFeeUsd] = useState(120);
  const [providesDriverQuarters, setProvidesDriverQuarters] = useState(true);

  // Form for new room type
  const [newRoomName, setNewRoomName] = useState("");
  const [newBedConfig, setNewBedConfig] = useState("1 King Bed");
  const [newMaxAdults, setNewMaxAdults] = useState(2);
  const [newMaxChildren, setNewMaxChildren] = useState(1);
  const [newMaxExtraBeds, setNewMaxExtraBeds] = useState(1);
  const [newSingleRate, setNewSingleRate] = useState(150);
  const [newDoubleRate, setNewDoubleRate] = useState(185);
  const [newExtraBedRate, setNewExtraBedRate] = useState(40);

  const handleConfirm = (stopId: string) => {
    setArrivals((prev) =>
      prev.map((a) => (a.tourStopId === stopId ? { ...a, status: "CONFIRMED" } : a))
    );
    setActionNotice("✓ Room reservation confirmed! Guest welcome voucher updated.");
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleExecuteReject = () => {
    if (!rejectingStopId) return;
    setArrivals((prev) =>
      prev.map((a) => (a.tourStopId === rejectingStopId ? { ...a, status: "REJECTED" } : a))
    );
    setActionNotice(`Decline logged (${rejectionReason}). Alternative luxury boutique hotel dispatched.`);
    setTimeout(() => setActionNotice(null), 3500);
    setRejectingStopId(null);
  };

  const toggleBlackout = (dayIndex: number) => {
    setBlackouts((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex]
    );
  };

  const navItems = [
    { label: "Arrivals & Requests", href: "#", icon: <Building2 className="w-4 h-4" /> },
    { label: "Room Allotment", href: "#allotment", icon: <Calendar className="w-4 h-4" /> },
    { label: "Room Types & Rates", href: "#rooms", icon: <Bed className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="HOTEL_OWNER"
      userName={isProduction ? "Authorized Hotel Partner" : "Heritance Kandalama Reservations"}
      userEmail="hotel.partner@example.com"
      navItems={navItems}
      title={isProduction ? "Boutique Hotel Partner Portal" : "Heritance Kandalama — Partner Portal"}
      subtitle={isProduction ? "SLTDA Certified Luxury Eco-Resort Partner" : "Hotel ID: H-SIG-01 • SLTDA Certified 5-Star Luxury Eco-Resort"}
      actions={
        <div className="flex items-center gap-1.5 rounded-full bg-success/15 text-success px-3.5 py-1 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4" />
          <span>Customer PII Masked (RBAC-11)</span>
        </div>
      }
    >
      <div className="space-y-6">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Hotel Partner Portal Demo (Simulated Partner Allotment)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}
        {/* Navigation Tabs */}
        <div className="flex border-b border-muted/20 text-sm font-semibold gap-6">
          <button
            type="button"
            onClick={() => setActiveTab("arrivals")}
            className={`pb-3 border-b-2 transition-all ${
              activeTab === "arrivals"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            Upcoming Arrivals & Requests ({arrivals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("allotment")}
            className={`pb-3 border-b-2 transition-all ${
              activeTab === "allotment"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            Room Allotments & Blackouts
          </button>
          <button
            id="rooms"
            type="button"
            onClick={() => setActiveTab("rooms")}
            className={`pb-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === "rooms"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>Room Types, Beds & Rates ({roomTypes.length})</span>
            <span className="px-2 py-0.5 rounded-full bg-gold/20 text-ink text-[10px] font-bold">
              Contract Net
            </span>
          </button>
        </div>

        {actionNotice && (
          <div className="p-4 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Tab 1: Arrivals */}
        {activeTab === "arrivals" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <KPICard
                title="Action Required"
                value={isProduction ? "0 Arrivals" : "1 Arrival"}
                subtext={isProduction ? "No pending reservation requests" : "Pending 1-tap confirmation"}
                icon={<Clock className="w-5 h-5 text-gold" />}
              />
              <KPICard
                title="Confirmed Stays"
                value={isProduction ? "0 Bookings" : "1 Booking"}
                subtext={isProduction ? "Confirmed guest stays appear here" : "Ready for guest check-in"}
                icon={<CheckCircle2 className="w-5 h-5 text-success" />}
              />
              <KPICard
                title="Driver Quarters"
                value="100% Provided"
                subtext="Complimentary chauffeur quarters included"
                icon={<Bed className="w-5 h-5 text-ocean" />}
              />
            </div>

            {/* Rejection reason modal / inline card */}
            {rejectingStopId && (
              <div className="p-5 rounded-3xl bg-surface border-2 border-danger/40 shadow-md space-y-4">
                <div className="flex items-center justify-between border-b border-muted/15 pb-3">
                  <div className="flex items-center gap-2 text-danger font-bold text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Decline Booking Request & Trigger Alternative Hotel</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRejectingStopId(null)}
                    className="text-xs text-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted block">
                    Select Reason for Declining (Sent to TripToLanka Ops Dispatch):
                  </label>
                  <select
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full rounded-xl border border-muted/30 bg-pearl px-3 py-2 text-sm text-ink"
                  >
                    <option value="Full Capacity / Overbooked">Full Capacity / Overbooked</option>
                    <option value="Maintenance or Renovation in Wing">
                      Maintenance or Renovation in Wing
                    </option>
                    <option value="Minimum Stay Requirement Not Met">
                      Minimum Stay Requirement Not Met
                    </option>
                    <option value="Private Event Buyout">Private Event Buyout</option>
                  </select>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRejectingStopId(null)}
                    className="px-4 py-2 rounded-full border border-muted/30 text-ink text-xs font-semibold hover:bg-pearl"
                  >
                    Abort
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteReject}
                    className="px-5 py-2 rounded-full bg-danger text-white text-xs font-semibold hover:opacity-95 shadow-sm"
                  >
                    Confirm Decline
                  </button>
                </div>
              </div>
            )}

            {arrivals.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-surface border border-muted/20 space-y-3">
                <Building2 className="w-10 h-10 text-muted mx-auto" />
                <p className="font-serif font-bold text-lg text-ink">No Pending Guest Arrivals</p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  When travelers book tours with accommodations at your hotel, room allotment requests and guest check-in details will appear here for 1-tap confirmation.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {arrivals.map((arr) => (
                  <div
                    key={arr.tourStopId}
                    className="rounded-3xl border border-muted/20 bg-surface p-6 shadow-sm hover:shadow-md transition-shadow space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-muted/15 pb-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-pearl border border-muted/20 text-muted font-bold">
                            {arr.bookingRef}
                          </span>
                          <StatusChip
                            label={
                              arr.status === "CONFIRMED"
                                ? "Confirmed"
                                : arr.status === "REJECTED"
                                ? "Declined"
                                : "Action Required"
                            }
                            variant={
                              arr.status === "CONFIRMED"
                                ? "success"
                                : arr.status === "REJECTED"
                                ? "danger"
                                : "warning"
                            }
                            size="sm"
                          />
                        </div>
                        <h3 className="font-serif font-bold text-xl text-ink">
                          Lead Guest: {arr.leadGuestFirstName} & Party ({arr.adults} Adults
                          {arr.children > 0 ? `, ${arr.children} Child` : ""})
                        </h3>
                      </div>

                      {arr.status === "PENDING" && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setRejectingStopId(arr.tourStopId)}
                            className="px-4 py-2 rounded-full border border-danger/30 text-danger hover:bg-danger/10 text-xs font-semibold transition-colors"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirm(arr.tourStopId)}
                            className="px-5 py-2 rounded-full bg-ocean hover:opacity-95 text-white text-xs font-semibold shadow-sm transition-opacity"
                          >
                            Confirm Room Allocation
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                      <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                        <p className="text-[11px] text-muted uppercase font-semibold">Stay Dates & ETA</p>
                        <p className="font-bold text-ink">
                          {arr.checkInDate} to {arr.checkOutDate}
                        </p>
                        <p className="text-muted">Estimated Arrival: {arr.eta}</p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                        <p className="text-[11px] text-muted uppercase font-semibold">Room & Bedding</p>
                        <p className="font-bold text-ink">
                          {arr.roomQty}× {arr.roomTypeName}
                        </p>
                        <p className="text-muted">Bedding: {arr.beddingPref}</p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                        <p className="text-[11px] text-muted uppercase font-semibold">Meal & Chauffeur</p>
                        <p className="font-bold text-ink">Meal Plan: {arr.mealPlan}</p>
                        <p className="text-muted">
                          Driver Room: {arr.providesDriverQuarters ? "Provided" : "Not Required"}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                        <p className="text-[11px] text-muted uppercase font-semibold">Special Notes</p>
                        {arr.specialOccasion && (
                          <p className="font-bold text-ocean">🎉 {arr.specialOccasion}</p>
                        )}
                        {arr.dietaryFlags.length > 0 ? (
                          <p className="text-gold font-bold">
                            ⚠️ {arr.dietaryFlags.join(", ")}
                          </p>
                        ) : (
                          <p className="text-muted">Standard diet</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Allotments & Blackouts */}
        {activeTab === "allotment" && (
          <div className="p-6 rounded-3xl border border-muted/20 bg-surface space-y-6 shadow-sm">
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-xl text-ink">
                Allotment Calendar & Blackout Manager
              </h3>
              <p className="text-xs text-muted max-w-xl">
                Manage room allotments for TripToLanka guests. Click any date to toggle a blackout (e.g. for private resort buyouts or severe weather).
              </p>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="font-bold text-muted py-2 uppercase tracking-wider">
                  {d}
                </div>
              ))}
              {Array.from({ length: 28 }).map((_, i) => {
                const dayNum = i + 1;
                const isBlackedOut = blackouts.includes(dayNum);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleBlackout(dayNum)}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      isBlackedOut
                        ? "bg-danger/10 border-danger/40 text-danger"
                        : "bg-pearl border-muted/20 text-ink hover:border-ocean"
                    }`}
                  >
                    <p className="font-mono text-xs font-bold">{dayNum} Nov</p>
                    <p className="text-[10px] mt-1 font-semibold">
                      {isBlackedOut ? "Blackout (Locked)" : "4 Rooms Avail"}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Room Types, Bed Capacities & Contract Rates (OSC-5, WS2, WS8) */}
        {activeTab === "rooms" && (
          <div className="space-y-6">
            {/* Driver Quarters & Gala Dinner Policy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Driver Quarters & Meals */}
              <div className="p-6 rounded-3xl border border-muted/20 bg-surface space-y-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <Moon className="w-5 h-5 text-ocean" />
                  <h3 className="font-serif font-bold text-base text-ink">
                    Chauffeur Quarters & Staff Meals
                  </h3>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Specifies whether your resort provides complimentary driver lodging and meals.
                </p>

                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-pearl border border-muted/15 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={providesDriverQuarters}
                    onChange={(e) => {
                      setProvidesDriverQuarters(e.target.checked);
                      setActionNotice(
                        e.target.checked
                          ? "✓ Complimentary driver quarters enabled. No tourist batta charged."
                          : "⚠️ Driver quarters disabled. Platform will allocate $15/night driver batta."
                      );
                      setTimeout(() => setActionNotice(null), 3000);
                    }}
                    className="mt-0.5 w-4 h-4 rounded text-ocean focus:ring-ocean"
                  />
                  <div className="text-xs space-y-0.5">
                    <span className="font-bold text-ink block">
                      Complimentary Driver Quarters Provided
                    </span>
                    <span className="text-[11px] text-muted block">
                      When checked, tourists are not billed the $15/night batta fee.
                    </span>
                  </div>
                </label>
              </div>

              {/* Compulsory Gala Dinners & Meal Rates */}
              <div className="p-6 rounded-3xl border border-muted/20 bg-surface space-y-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <Utensils className="w-5 h-5 text-gold" />
                  <h3 className="font-serif font-bold text-base text-ink">
                    Compulsory Holiday Gala Dinners (USD)
                  </h3>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      Christmas Eve Gala (24 Dec)
                    </label>
                    <input
                      type="number"
                      value={christmasGalaFeeUsd}
                      onChange={(e) => setChristmasGalaFeeUsd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-pearl border border-muted/20 text-ink focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      New Year&apos;s Eve Gala (31 Dec)
                    </label>
                    <input
                      type="number"
                      value={nyeGalaFeeUsd}
                      onChange={(e) => setNyeGalaFeeUsd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-pearl border border-muted/20 text-ink focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-muted/15">
                  <span className="block text-[11px] font-bold text-ink mb-2">
                    Daily Meal Plan Rates (USD/pax/night)
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[10px] text-muted block">BB Supplement</span>
                      <input
                        type="number"
                        value={mealPlanBB}
                        onChange={(e) => setMealPlanBB(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-pearl border border-muted/20 text-ink"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-muted block">HB Supplement</span>
                      <input
                        type="number"
                        value={mealPlanHB}
                        onChange={(e) => setMealPlanHB(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-pearl border border-muted/20 text-ink"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-muted block">FB Supplement</span>
                      <input
                        type="number"
                        value={mealPlanFB}
                        onChange={(e) => setMealPlanFB(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-pearl border border-muted/20 text-ink"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Room Types & Bed Capacities Table */}
            <div className="p-6 rounded-3xl border border-muted/20 bg-surface space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif font-bold text-base text-ink">
                    Contracted Room Types & Bed Capacities
                  </h3>
                  <p className="text-xs text-muted">
                    Defines exact bed configurations for automated room allocation without manual
                    tourist bedding selection.
                  </p>
                </div>
              </div>

              {/* Add New Room Type Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newRoomName) return;
                  setRoomTypes((prev) => [
                    ...prev,
                    {
                      id: `rt-${Date.now()}`,
                      name: newRoomName,
                      bedConfig: newBedConfig,
                      maxAdults: newMaxAdults,
                      maxChildren: newMaxChildren,
                      maxExtraBeds: newMaxExtraBeds,
                      singleRateUsd: newSingleRate,
                      doubleRateUsd: newDoubleRate,
                      extraBedRateUsd: newExtraBedRate,
                    },
                  ]);
                  setNewRoomName("");
                  setActionNotice(`✓ Room type "${newRoomName}" added to contract rates.`);
                  setTimeout(() => setActionNotice(null), 3000);
                }}
                className="p-4 rounded-2xl bg-pearl/60 border border-muted/15 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Room Type Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Royal Lake Chalet"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Bed Configuration</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1 King Bed"
                    value={newBedConfig}
                    onChange={(e) => setNewBedConfig(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Single Net (USD)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newSingleRate}
                    onChange={(e) => setNewSingleRate(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Double Net (USD)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newDoubleRate}
                    onChange={(e) => setNewDoubleRate(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Extra Bed Net (USD)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newExtraBedRate}
                    onChange={(e) => setNewExtraBedRate(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Max Capacity (Adults / Children)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={newMaxAdults}
                      onChange={(e) => setNewMaxAdults(Number(e.target.value))}
                      className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink"
                      title="Max Adults"
                    />
                    <input
                      type="number"
                      min={0}
                      max={4}
                      value={newMaxChildren}
                      onChange={(e) => setNewMaxChildren(Number(e.target.value))}
                      className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink"
                      title="Max Children"
                    />
                    <input
                      type="number"
                      min={0}
                      max={2}
                      value={newMaxExtraBeds}
                      onChange={(e) => setNewMaxExtraBeds(Number(e.target.value))}
                      className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink"
                      title="Max Extra Beds"
                    />
                  </div>
                </div>
                <div className="md:col-span-4 flex justify-end">
                  <button
                    type="submit"
                    className="py-2 px-5 rounded-lg bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Room Type</span>
                  </button>
                </div>
              </form>

              {/* Room Types Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-muted/15 text-muted uppercase text-[10px] tracking-wider">
                      <th className="py-2.5 px-3">Room Type Name</th>
                      <th className="py-2.5 px-3">Bedding Layout</th>
                      <th className="py-2.5 px-3">Max Occupancy</th>
                      <th className="py-2.5 px-3">Single Net</th>
                      <th className="py-2.5 px-3">Double Net</th>
                      <th className="py-2.5 px-3">Extra Bed</th>
                      <th className="py-2.5 px-3">Contract Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-muted/10">
                    {roomTypes.map((rt) => (
                      <tr key={rt.id} className="hover:bg-pearl/40">
                        <td className="py-3 px-3 font-semibold text-ink">{rt.name}</td>
                        <td className="py-3 px-3 text-muted">{rt.bedConfig}</td>
                        <td className="py-3 px-3 text-muted">
                          {rt.maxAdults} Adults + {rt.maxChildren} Child ({rt.maxExtraBeds} Extra Bed)
                        </td>
                        <td className="py-3 px-3 font-medium text-ink">${rt.singleRateUsd}</td>
                        <td className="py-3 px-3 font-bold text-success">${rt.doubleRateUsd}</td>
                        <td className="py-3 px-3 text-muted">+${rt.extraBedRateUsd}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-success/15 text-success font-semibold text-[10px]">
                            Approved Contract
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
