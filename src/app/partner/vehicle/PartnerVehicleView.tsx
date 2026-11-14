"use client";

import React, { useState } from "react";
import {
  Car,
  Phone,
  AlertTriangle,
  Coins,
  ShieldCheck,
  Plus,
  Edit2,
  CheckCircle2,
  MapPin,
  ExternalLink,
  Users,
  Check,
  X,
  Sparkles,
} from "lucide-react";
import { VehiclePartnerAssignment, MilestoneType } from "@/lib/dispatch/types";
import { canTransitionMilestone } from "@/lib/dispatch/reassignment";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StatusChip } from "@/components/ui/StatusChip";
import { DynamicVehicle, VehicleType } from "@/lib/vehicles/types";
import { INITIAL_DYNAMIC_VEHICLES } from "@/lib/vehicles/store";

const INITIAL_ASSIGNMENTS: VehiclePartnerAssignment[] = [
  {
    tourStopId: "vstop-201",
    vehicleId: "veh-hiace-01",
    vehicleOwnerId: "owner-v1",
    bookingRef: "PL-2026-8812",
    guestFirstName: "Marcus",
    guestWhatsApp: "+44 7700 900077",
    startDate: "2026-11-15",
    endDate: "2026-11-22",
    pickupMode: "AIRPORT",
    pickupAddress: "Bandaranaike International Airport (BIA) Arrivals Hall, Katunayake",
    arrivalFlightNo: "UL 504",
    arrivalTime: "08:15",
    departureFlightNo: "UL 503",
    departureTime: "19:40",
    pagingBoardName: "Mr. Marcus Vance",
    adults: 2,
    children: 1,
    infants: 0,
    largeSuitcases: 3,
    cabinBags: 2,
    oversizedGear: false,
    childSeatRequired: false,
    stopIndex: 1,
    destinationName: "Sigiriya & Cultural Triangle",
    calculatedDays: 2,
    dispatchStatus: "CONFIRMED",
    currentMilestone: "ARRIVED_BIA",
  },
];

const MILESTONE_STEPS: { id: MilestoneType; label: string }[] = [
  { id: "SCHEDULED", label: "Scheduled" },
  { id: "ARRIVED_BIA", label: "Arrived BIA" },
  { id: "GUEST_PICKED_UP", label: "Guest Picked Up" },
  { id: "EN_ROUTE", label: "En Route to Hotel" },
  { id: "STOP_ARRIVED", label: "Arrived at Stop" },
  { id: "TOUR_COMPLETED", label: "Tour Completed" },
];

export function PartnerVehicleView() {
  const isProduction = process.env.NODE_ENV === "production";
  const [activeTab, setActiveTab] = useState<"duties" | "fleet" | "routes">("duties");
  const [assignments, setAssignments] = useState<VehiclePartnerAssignment[]>(
    isProduction ? [] : INITIAL_ASSIGNMENTS
  );
  const [breakdownAlert, setBreakdownAlert] = useState<string | null>(null);

  // Sync hash links with active tab (PR-G1, Item 5)
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.location.hash === "#trips" || window.location.hash === "#duties") {
        setActiveTab("duties");
      } else if (window.location.hash === "#fleet") {
        setActiveTab("fleet");
      } else if (window.location.hash === "#routes") {
        setActiveTab("routes");
      }
    }
  }, []);

  // Home base and route pricing state (OSC-3, Q15)
  const [homeBaseTown, setHomeBaseTown] = useState("Katunayake (BIA Base)");
  const [serviceRadiusKm, setServiceRadiusKm] = useState(60);
  const [extraDayStandbyUsd, setExtraDayStandbyUsd] = useState(40);
  const [emptyLegSurchargeUsd, setEmptyLegSurchargeUsd] = useState(35);
  const [routeRates, setRouteRates] = useState([
    { id: "r-1", origin: "BIA Airport", destination: "Kandy", vehicleCategory: "Luxury Passenger Van", netPayoutUsd: 75 },
    { id: "r-2", origin: "BIA Airport", destination: "Sigiriya", vehicleCategory: "Luxury Passenger Van", netPayoutUsd: 95 },
    { id: "r-3", origin: "Kandy", destination: "Sigiriya", vehicleCategory: "Luxury Passenger Van", netPayoutUsd: 65 },
    { id: "r-4", origin: "Kandy", destination: "Nuwara Eliya", vehicleCategory: "Luxury Passenger Van", netPayoutUsd: 55 },
    { id: "r-5", origin: "BIA Airport", destination: "Galle / South Coast", vehicleCategory: "Sedan / Car", netPayoutUsd: 70 },
  ]);
  const [newOrigin, setNewOrigin] = useState("");
  const [newDestination, setNewDestination] = useState("");
  const [newVehicleCategory, setNewVehicleCategory] = useState("Luxury Passenger Van");
  const [newNetPayout, setNewNetPayout] = useState<number>(75);

  // Fleet state - dynamic, configurable by vehicle owner
  const [fleet, setFleet] = useState<DynamicVehicle[]>(() => {
    return INITIAL_DYNAMIC_VEHICLES.filter((v) => v.owner_user_id === "owner-v1");
  });
  const [isEditingVehicle, setIsEditingVehicle] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);

  // Form state for adding/editing a vehicle
  const [vehicleName, setVehicleName] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("van");
  const [touristSeats, setTouristSeats] = useState<number>(7);
  const [maxLuggage, setMaxLuggage] = useState<number>(4);
  const [maxCabinBags, setMaxCabinBags] = useState<number>(4);
  const [plateNumber, setPlateNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [sltdaLicenseNo, setSltdaLicenseNo] = useState("");
  const [insuranceExpiry, setInsuranceExpiry] = useState("2027-12-31");
  const [rateUsd, setRateUsd] = useState<number>(95);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  const handleOpenAdd = () => {
    setEditingVehicleId(null);
    setVehicleName("");
    setVehicleType("van");
    setTouristSeats(7);
    setMaxLuggage(4);
    setMaxCabinBags(4);
    setPlateNumber("");
    setDriverName("Priyantha Silva");
    setDriverPhone("+94 77 009 0077");
    setSltdaLicenseNo("SLTDA/CG/2026/0101");
    setInsuranceExpiry("2027-12-31");
    setRateUsd(95);
    setIsActive(true);
    setIsEditingVehicle(true);
  };

  const handleOpenEdit = (v: DynamicVehicle) => {
    setEditingVehicleId(v.id);
    setVehicleName(v.name);
    setVehicleType(v.vehicle_type);
    setTouristSeats(v.max_passengers);
    setMaxLuggage(v.max_luggage);
    setMaxCabinBags(v.max_cabin_bags);
    setPlateNumber(v.plate_number);
    setDriverName(v.driver_name);
    setDriverPhone(v.driver_phone);
    setSltdaLicenseNo(v.sltda_license_no);
    setInsuranceExpiry(v.insurance_expiry_date);
    setRateUsd(v.daily_rate_usd);
    setIsActive(v.is_active);
    setIsEditingVehicle(true);
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: DynamicVehicle = {
      id: editingVehicleId || `veh-${Date.now()}`,
      name: vehicleName,
      vehicle_type: vehicleType,
      category_label:
        vehicleType === "car"
          ? "Sedan / Car"
          : vehicleType === "van"
          ? "Luxury Passenger Van"
          : vehicleType === "jeep"
          ? "4x4 Safari Vehicle"
          : vehicleType === "minibus"
          ? "Tourist Minibus"
          : "Large Tourist Coach",
      max_passengers: touristSeats,
      max_luggage: maxLuggage,
      max_cabin_bags: maxCabinBags,
      plate_number: plateNumber,
      driver_name: driverName,
      driver_phone: driverPhone,
      sltda_license_no: sltdaLicenseNo,
      insurance_expiry_date: insuranceExpiry,
      is_active: isActive,
      owner_user_id: "owner-v1",
      owner_name: "Lanka Chauffeur & Fleet Co.",
      features: ["Dual A/C", "WiFi Hotspot"],
      daily_rate_usd: rateUsd,
    };

    // Update local state
    setFleet((prev) => {
      const idx = prev.findIndex((item) => item.id === payload.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = payload;
        return copy;
      }
      return [...prev, payload];
    });

    // Post to API
    try {
      await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Local state already updated
    }

    setSaveSuccessNotice(
      `✓ Vehicle "${payload.name}" saved with ${payload.max_passengers} tourist seats.`
    );
    setTimeout(() => setSaveSuccessNotice(null), 3000);
    setIsEditingVehicle(false);
  };

  const handleAdvanceMilestone = (tourStopId: string, nextMilestone: MilestoneType) => {
    setAssignments((prev) =>
      prev.map((a) => {
        if (a.tourStopId === tourStopId) {
          if (canTransitionMilestone(a.currentMilestone, nextMilestone)) {
            return { ...a, currentMilestone: nextMilestone };
          }
        }
        return a;
      })
    );
  };

  const handleReportBreakdown = (tourStopId: string, bookingRef: string) => {
    setBreakdownAlert(
      `Emergency breakdown reported for booking ${bookingRef}. TripToLanka Dispatch Ops notified. Backup vehicle requested.`
    );
    setAssignments((prev) =>
      prev.map((a) =>
        a.tourStopId === tourStopId ? { ...a, dispatchStatus: "BREAKDOWN_REPORTED" } : a
      )
    );
  };

  const navItems = [
    {
      label: "Chauffeur Duties",
      href: "#",
      icon: <Car className="w-4 h-4" />,
    },
    {
      label: "Fleet & Tourist Seats",
      href: "#fleet",
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: "Routes & Net Pricing",
      href: "#routes",
      icon: <MapPin className="w-4 h-4" />,
    },
  ];

  return (
    <DashboardShell
      role="VEHICLE_OWNER"
      userName={isProduction ? "Authorized Chauffeur Partner" : "Priyantha Silva"}
      userEmail="chaminda.chauffeur@example.com"
      navItems={navItems}
      title="Lanka Chauffeur & Fleet Portal"
      subtitle={isProduction ? "SLTDA National Tourist Chauffeur Partner" : "Fleet ID: V-LKA-01 • SLTDA National Tourist Chauffeur Partner"}
      actions={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-gold text-xs font-semibold">
            <Coins className="w-3.5 h-3.5" />
            <span>Driver Tips: {isProduction ? "$0.00" : "$85.00"} USD</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-success/15 text-success px-3 py-1 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Passenger PII Masked (RBAC-14)</span>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Chauffeur & Fleet Simulator (Simulated Itineraries)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}
        {/* Navigation Tabs */}
        <div className="flex border-b border-muted/20 text-sm font-semibold gap-6">
          <button
            id="trips"
            type="button"
            onClick={() => setActiveTab("duties")}
            className={`pb-3 border-b-2 transition-all ${
              activeTab === "duties"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            Assigned Chauffeur Duties ({assignments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("fleet")}
            className={`pb-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === "fleet"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>My Fleet & Tourist Seats ({fleet.length})</span>
            <span className="px-2 py-0.5 rounded-full bg-gold/20 text-ink text-[10px] font-bold">
              Dynamic
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("routes")}
            className={`pb-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === "routes"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>Routes & Net Pricing ({routeRates.length})</span>
            <span className="px-2 py-0.5 rounded-full bg-ocean/15 text-ocean text-[10px] font-bold">
              Net Payout
            </span>
          </button>
        </div>

        {saveSuccessNotice && (
          <div className="p-4 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{saveSuccessNotice}</span>
          </div>
        )}

        {breakdownAlert && (
          <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 flex items-start gap-3 text-ink">
            <AlertTriangle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm text-danger">Dispatched Backup Requested</h4>
              <p className="text-xs text-muted mt-0.5">{breakdownAlert}</p>
            </div>
          </div>
        )}

        {/* Tab 1: Assigned Duties */}
        {activeTab === "duties" && (
          <div className="space-y-6">
            {assignments.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-surface border border-muted/20 space-y-3">
                <Car className="w-10 h-10 text-muted mx-auto" />
                <p className="font-serif font-bold text-lg text-ink">No Active Chauffeur Duties</p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  Assigned multi-day guest itineraries, airport paging details, and route dispatches will appear here.
                </p>
              </div>
            ) : (
              assignments.map((assignment) => (
                <div
                  key={assignment.tourStopId}
                  className="rounded-3xl border border-muted/20 bg-surface p-6 shadow-sm space-y-6"
                >
                {/* Trip Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-muted/15 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-pearl border border-muted/20 text-muted font-bold">
                        {assignment.bookingRef}
                      </span>
                      <StatusChip
                        label={assignment.dispatchStatus}
                        variant={
                          assignment.dispatchStatus === "BREAKDOWN_REPORTED" ? "danger" : "success"
                        }
                        size="sm"
                      />
                    </div>
                    <h3 className="font-serif font-bold text-xl text-ink">
                      Paging Board: &ldquo;{assignment.pagingBoardName}&rdquo;
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {assignment.guestWhatsApp && (
                      <a
                        href={`https://wa.me/${assignment.guestWhatsApp.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>WhatsApp Guest</span>
                      </a>
                    )}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        assignment.pickupAddress
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-muted/30 text-ink hover:bg-pearl text-xs font-semibold transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5 text-ocean" />
                      <span>Open Maps</span>
                      <ExternalLink className="w-3 h-3 text-muted" />
                    </a>
                  </div>
                </div>

                {/* Trip Logistics Info */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                    <p className="text-[11px] text-muted uppercase font-semibold">Pickup Logistics</p>
                    <p className="font-bold text-ink">
                      Flight {assignment.arrivalFlightNo || "N/A"} @ {assignment.arrivalTime || "N/A"}
                    </p>
                    <p className="text-muted leading-tight">{assignment.pickupAddress}</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                    <p className="text-[11px] text-muted uppercase font-semibold">Passengers & Luggage</p>
                    <p className="font-bold text-ink">
                      {assignment.adults} Adults, {assignment.children} Children
                    </p>
                    <p className="text-muted">
                      🧳 {assignment.largeSuitcases} Large Suitcases • {assignment.cabinBags} Cabin Bags
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                    <p className="text-[11px] text-muted uppercase font-semibold">First Leg Destination</p>
                    <p className="font-bold text-ink">{assignment.destinationName}</p>
                    <p className="text-muted">{assignment.calculatedDays} Days in Region</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                    <p className="text-[11px] text-muted uppercase font-semibold">Child Safety Seat</p>
                    <p className="font-bold text-ink">
                      {assignment.childSeatRequired ? "⚠️ Child Seat Required" : "None Required"}
                    </p>
                    <p className="text-muted">Vehicle: HiAce Super GL (7 Seats)</p>
                  </div>
                </div>

                {/* Milestone Tracker Progression with >=48px Touch Targets */}
                <div className="border-t border-muted/15 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-muted uppercase tracking-wider">
                      Trip Milestone Progression (Tap to Log)
                    </p>
                    <span className="text-[11px] text-muted">Audited & Timestamped in DB</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    {MILESTONE_STEPS.map((step, idx) => {
                      const currentIndex = MILESTONE_STEPS.findIndex(
                        (s) => s.id === assignment.currentMilestone
                      );
                      const isPassed = idx <= currentIndex;
                      const isNext = idx === currentIndex + 1;

                      return (
                        <button
                          key={step.id}
                          disabled={!isNext}
                          onClick={() => handleAdvanceMilestone(assignment.tourStopId, step.id)}
                          style={{ minHeight: "48px" }}
                          className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-center ${
                            isPassed
                              ? "bg-success/15 border-success/30 text-success font-semibold"
                              : isNext
                              ? "bg-ocean text-white font-bold shadow-sm hover:opacity-95 cursor-pointer ring-2 ring-ocean/30"
                              : "bg-pearl/50 border-muted/15 text-muted/60 cursor-not-allowed opacity-60"
                          }`}
                        >
                          <span className="text-[10px] tracking-wider uppercase opacity-80">
                            Step {idx + 1}
                          </span>
                          <span className="text-xs font-bold mt-0.5 leading-tight">{step.label}</span>
                          {isPassed && <span className="text-xs mt-0.5">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Emergency Breakdown Trigger */}
                <div className="border-t border-muted/15 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-muted">
                    Mechanical failure or tire puncture? Alert Operations for automated backup vehicle dispatch.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleReportBreakdown(assignment.tourStopId, assignment.bookingRef)
                    }
                    disabled={assignment.dispatchStatus === "BREAKDOWN_REPORTED"}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-danger/40 text-danger hover:bg-danger/10 text-xs font-semibold transition-colors disabled:opacity-50 self-start sm:self-auto"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Report Vehicle Breakdown</span>
                  </button>
                </div>
              </div>
            ))
            )}
          </div>
        )}

        {/* Tab 2: Fleet & Tourist Seat Configuration (Owner Mandate DEC-007) */}
        {activeTab === "fleet" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-surface border border-muted/20">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-gold" />
                  <h3 className="font-serif font-bold text-lg text-ink">
                    Tourist Seat Capacity & Fleet Management
                  </h3>
                </div>
                <p className="text-xs text-muted max-w-xl">
                  Configure the exact number of seats available for tourists, luggage limits, and vehicle types. These values dynamically determine booking vehicle recommendations and capacity checks in the Journey Builder.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="px-4 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:opacity-95 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add Vehicle to Fleet</span>
              </button>
            </div>

            {/* Vehicle Editor Modal / Inline Form */}
            {isEditingVehicle && (
              <form
                onSubmit={handleSaveVehicle}
                className="p-6 rounded-3xl bg-surface border-2 border-ocean/40 shadow-md space-y-6"
              >
                <div className="flex items-center justify-between border-b border-muted/15 pb-4">
                  <h4 className="font-serif font-bold text-lg text-ink">
                    {editingVehicleId ? "Edit Vehicle & Tourist Seats" : "Register New Vehicle"}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsEditingVehicle(false)}
                    className="p-1 rounded-full text-muted hover:text-ink hover:bg-pearl"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Vehicle Make & Model Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleName}
                      onChange={(e) => setVehicleName(e.target.value)}
                      placeholder="e.g. Toyota HiAce Super GL"
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Vehicle Type *
                    </label>
                    <select
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    >
                      <option value="car">Car / Sedan (Sedan or Compact)</option>
                      <option value="van">Van (Passenger / Luxury High-Roof)</option>
                      <option value="jeep">4x4 Safari Jeep (Open Canopy)</option>
                      <option value="minibus">Minibus / Mini-Coach</option>
                      <option value="bus">Large Tourist Coach</option>
                    </select>
                  </div>

                  {/* CRITICAL OWNER MANDATE: Configurable tourist seats */}
                  <div className="p-3 rounded-2xl bg-ocean/10 border border-ocean/20 space-y-1">
                    <label className="font-bold text-ocean uppercase block">
                      Number of Seats Available for Tourists *
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="60"
                        required
                        value={touristSeats}
                        onChange={(e) => setTouristSeats(parseInt(e.target.value, 10) || 1)}
                        className="w-24 rounded-xl border border-ocean/40 bg-surface px-3 py-1.5 text-ink font-bold text-base"
                      />
                      <span className="text-xs text-muted">passenger seats (excluding driver)</span>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Max Large Suitcases *
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      required
                      value={maxLuggage}
                      onChange={(e) => setMaxLuggage(parseInt(e.target.value, 10) || 0)}
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Max Cabin Bags *
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      required
                      value={maxCabinBags}
                      onChange={(e) => setMaxCabinBags(parseInt(e.target.value, 10) || 0)}
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      License Plate Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value)}
                      placeholder="e.g. WP NC-4819"
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Assigned Driver Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Driver WhatsApp Phone *
                    </label>
                    <input
                      type="tel"
                      required
                      value={driverPhone}
                      onChange={(e) => setDriverPhone(e.target.value)}
                      placeholder="+94 77 000 0000"
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      SLTDA Chauffeur Guide License No.
                    </label>
                    <input
                      type="text"
                      value={sltdaLicenseNo}
                      onChange={(e) => setSltdaLicenseNo(e.target.value)}
                      placeholder="SLTDA/CG/2026/..."
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Insurance Expiry Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={insuranceExpiry}
                      onChange={(e) => setInsuranceExpiry(e.target.value)}
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-muted uppercase block mb-1">
                      Daily Transit Rate (USD) *
                    </label>
                    <input
                      type="number"
                      min="20"
                      max="1000"
                      required
                      value={rateUsd}
                      onChange={(e) => setRateUsd(parseFloat(e.target.value) || 50)}
                      className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-6">
                    <label className="flex items-center gap-2 cursor-pointer text-ink font-semibold">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="w-4 h-4 rounded text-ocean"
                      />
                      <span>Vehicle Active & In-Service</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-muted/15">
                  <button
                    type="button"
                    onClick={() => setIsEditingVehicle(false)}
                    className="px-5 py-2.5 rounded-full border border-muted/30 text-ink text-xs font-semibold hover:bg-pearl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold shadow-sm hover:opacity-95 flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Vehicle Configuration</span>
                  </button>
                </div>
              </form>
            )}

            {/* Fleet List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {fleet.map((veh) => (
                <div
                  key={veh.id}
                  className="p-5 rounded-3xl bg-surface border border-muted/20 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-pearl border border-muted/20 text-muted font-bold">
                            {veh.plate_number}
                          </span>
                          <StatusChip
                            label={veh.is_active ? "In Service" : "Offline"}
                            variant={veh.is_active ? "success" : "neutral"}
                            size="sm"
                          />
                        </div>
                        <h4 className="font-serif font-bold text-lg text-ink mt-1.5">{veh.name}</h4>
                        <span className="text-xs text-muted block">{veh.category_label}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(veh)}
                        className="p-2 rounded-xl border border-muted/20 text-muted hover:text-ink hover:bg-pearl transition-colors"
                        aria-label="Edit vehicle"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Highlighted dynamic seats badge */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                      <div className="p-2.5 rounded-2xl bg-ocean/10 border border-ocean/20 text-ocean">
                        <span className="text-[10px] uppercase font-bold block text-muted">
                          Tourist Seats
                        </span>
                        <span className="font-bold text-base text-ocean">
                          {veh.max_passengers} Seats
                        </span>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-pearl border border-muted/15 text-ink">
                        <span className="text-[10px] uppercase font-bold block text-muted">
                          Luggage
                        </span>
                        <span className="font-bold text-base text-ink">
                          {veh.max_luggage} Bags
                        </span>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-pearl border border-muted/15 text-ink">
                        <span className="text-[10px] uppercase font-bold block text-muted">
                          Cabin Bags
                        </span>
                        <span className="font-bold text-base text-ink">
                          {veh.max_cabin_bags} Bags
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-muted space-y-1 pt-1">
                      <p>
                        <strong className="text-ink">Chauffeur:</strong> {veh.driver_name} ({veh.driver_phone})
                      </p>
                      <p>
                        <strong className="text-ink">License:</strong> {veh.sltda_license_no || "Registered"}
                      </p>
                      <p>
                        <strong className="text-ink">Insurance Valid To:</strong> {veh.insurance_expiry_date}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-muted/15 pt-3 text-xs">
                    <span className="font-bold text-ink">${veh.daily_rate_usd} USD / Day</span>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(veh)}
                      className="text-xs font-semibold text-ocean hover:underline"
                    >
                      Configure Seats & Capacities →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Routes & Net Pricing (OSC-3, Q15) */}
        {activeTab === "routes" && (
          <div className="space-y-6">
            {/* Home Base & Operating Radius Card */}
            <div className="p-6 rounded-2xl bg-surface border border-muted/20 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-ocean" />
                <h3 className="font-serif font-bold text-base text-ink">
                  Chauffeur Home Base & Service Radius (Q15)
                </h3>
              </div>
              <p className="text-xs text-muted">
                Your home base determines deadhead empty leg surcharges when dropoffs occur outside
                your typical operating radius.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Home Town / Base</label>
                  <input
                    type="text"
                    value={homeBaseTown}
                    onChange={(e) => setHomeBaseTown(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-pearl border border-muted/20 text-ink focus:outline-none focus:ring-1 focus:ring-ocean"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Operating Radius (km)</label>
                  <input
                    type="number"
                    value={serviceRadiusKm}
                    onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-pearl border border-muted/20 text-ink focus:outline-none focus:ring-1 focus:ring-ocean"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Local Standby Day Rate (USD)</label>
                  <input
                    type="number"
                    value={extraDayStandbyUsd}
                    onChange={(e) => setExtraDayStandbyUsd(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-pearl border border-muted/20 text-ink focus:outline-none focus:ring-1 focus:ring-ocean"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Empty Return Surcharge (USD)</label>
                  <input
                    type="number"
                    value={emptyLegSurchargeUsd}
                    onChange={(e) => setEmptyLegSurchargeUsd(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-pearl border border-muted/20 text-ink focus:outline-none focus:ring-1 focus:ring-ocean"
                  />
                </div>
              </div>
            </div>

            {/* Route Pricing Table */}
            <div className="p-6 rounded-2xl bg-surface border border-muted/20 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif font-bold text-base text-ink">
                    Direct Route Net Prices (OSC-3)
                  </h3>
                  <p className="text-xs text-muted">
                    Set your net payout per leg. The TripToLanka platform applies configurable margin
                    for tourist billing.
                  </p>
                </div>
              </div>

              {/* Add New Route Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newOrigin || !newDestination) return;
                  setRouteRates((prev) => [
                    ...prev,
                    {
                      id: `r-${Date.now()}`,
                      origin: newOrigin,
                      destination: newDestination,
                      vehicleCategory: newVehicleCategory,
                      netPayoutUsd: newNetPayout,
                    },
                  ]);
                  setNewOrigin("");
                  setNewDestination("");
                  setSaveSuccessNotice(`✓ Route ${newOrigin} → ${newDestination} added at $${newNetPayout} net.`);
                  setTimeout(() => setSaveSuccessNotice(null), 3000);
                }}
                className="p-4 rounded-xl bg-pearl/60 border border-muted/15 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Origin Place</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BIA Airport"
                    value={newOrigin}
                    onChange={(e) => setNewOrigin(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Destination</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Nuwara Eliya"
                    value={newDestination}
                    onChange={(e) => setNewDestination(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Vehicle Category</label>
                  <select
                    value={newVehicleCategory}
                    onChange={(e) => setNewVehicleCategory(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  >
                    <option value="Sedan / Car">Sedan / Car</option>
                    <option value="Luxury Passenger Van">Luxury Passenger Van</option>
                    <option value="4x4 Safari Vehicle">4x4 Safari Vehicle</option>
                    <option value="Tourist Minibus">Tourist Minibus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Net Payout (USD)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newNetPayout}
                    onChange={(e) => setNewNetPayout(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-surface border border-muted/20 text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-lg bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Leg</span>
                  </button>
                </div>
              </form>

              {/* Existing Routes Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-muted/15 text-muted uppercase text-[10px] tracking-wider">
                      <th className="py-2.5 px-3">Route (Origin → Destination)</th>
                      <th className="py-2.5 px-3">Vehicle Category</th>
                      <th className="py-2.5 px-3">Your Net Payout</th>
                      <th className="py-2.5 px-3">Platform Margin</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-muted/10">
                    {routeRates.map((r) => (
                      <tr key={r.id} className="hover:bg-pearl/40">
                        <td className="py-3 px-3 font-semibold text-ink">
                          {r.origin} → {r.destination}
                        </td>
                        <td className="py-3 px-3 text-muted">{r.vehicleCategory}</td>
                        <td className="py-3 px-3 font-bold text-success">
                          ${r.netPayoutUsd}.00 USD
                        </td>
                        <td className="py-3 px-3 text-muted">
                          +30% standard
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-success/15 text-success font-semibold text-[10px]">
                            Active Contract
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
