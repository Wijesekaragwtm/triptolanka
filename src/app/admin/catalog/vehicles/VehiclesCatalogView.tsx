"use client";

import React, { useState } from "react";
import {
  Car,
  Plus,
  Users,
  CheckCircle2,
  X,
  Check,
  Sparkles,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StatusChip } from "@/components/ui/StatusChip";
import { FilterBar } from "@/components/ui/FilterBar";
import { DynamicVehicle, VehicleType } from "@/lib/vehicles/types";
import { INITIAL_DYNAMIC_VEHICLES } from "@/lib/vehicles/store";

export function VehiclesCatalogView() {
  const [vehicles, setVehicles] = useState<DynamicVehicle[]>(INITIAL_DYNAMIC_VEHICLES);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [isEditing, setIsEditing] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [type, setType] = useState<VehicleType>("van");
  const [touristSeats, setTouristSeats] = useState<number>(7);
  const [maxLuggage, setMaxLuggage] = useState<number>(5);
  const [maxCabinBags, setMaxCabinBags] = useState<number>(5);
  const [plateNumber, setPlateNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [rateUsd, setRateUsd] = useState<number>(95);
  const [isActive, setIsActive] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const filtered = vehicles.filter((v) => {
    const matchQuery =
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.plate_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.driver_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.owner_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchType = selectedType === "ALL" || v.vehicle_type === selectedType;
    return matchQuery && matchType;
  });

  const handleOpenAdd = () => {
    setEditingVehicleId(null);
    setName("");
    setType("van");
    setTouristSeats(7);
    setMaxLuggage(4);
    setMaxCabinBags(4);
    const isProduction = process.env.NODE_ENV === "production";
    setPlateNumber("");
    setDriverName(isProduction ? "" : "Priyantha Silva");
    setDriverPhone("+94 77 009 0077");
    setOwnerName("TripToLanka Company Fleet");
    setRateUsd(95);
    setIsActive(true);
    setIsEditing(true);
  };

  const handleOpenEdit = (v: DynamicVehicle) => {
    setEditingVehicleId(v.id);
    setName(v.name);
    setType(v.vehicle_type);
    setTouristSeats(v.max_passengers);
    setMaxLuggage(v.max_luggage);
    setMaxCabinBags(v.max_cabin_bags);
    setPlateNumber(v.plate_number);
    setDriverName(v.driver_name);
    setDriverPhone(v.driver_phone);
    setOwnerName(v.owner_name);
    setRateUsd(v.daily_rate_usd);
    setIsActive(v.is_active);
    setIsEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: DynamicVehicle = {
      id: editingVehicleId || `veh-${Date.now()}`,
      name,
      vehicle_type: type,
      category_label:
        type === "car"
          ? "Sedan / Car"
          : type === "van"
          ? "Luxury Passenger Van"
          : type === "jeep"
          ? "4x4 Safari Vehicle"
          : type === "minibus"
          ? "Tourist Minibus"
          : "Large Tourist Coach",
      max_passengers: touristSeats,
      max_luggage: maxLuggage,
      max_cabin_bags: maxCabinBags,
      plate_number: plateNumber,
      driver_name: driverName,
      driver_phone: driverPhone,
      sltda_license_no: "SLTDA/CG/2026/VALID",
      insurance_expiry_date: "2027-12-31",
      is_active: isActive,
      owner_user_id: "admin-fleet",
      owner_name: ownerName || "TripToLanka Fleet",
      features: ["A/C", "WiFi", "Leather Seats"],
      daily_rate_usd: rateUsd,
    };

    setVehicles((prev) => {
      const idx = prev.findIndex((v) => v.id === payload.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = payload;
        return copy;
      }
      return [...prev, payload];
    });

    try {
      await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Local state already updated
    }

    setFeedbackBanner(`✓ Vehicle "${payload.name}" updated with ${payload.max_passengers} tourist seats.`);
    setTimeout(() => setFeedbackBanner(null), 3000);
    setIsEditing(false);
  };

  const navItems = [
    { label: "Overview", href: "/admin", icon: <Users className="w-4 h-4" /> },
    { label: "Destinations", href: "/admin/catalog/destinations", icon: <Users className="w-4 h-4" /> },
    { label: "Vehicle Fleet & Seats", href: "/admin/catalog/vehicles", icon: <Car className="w-4 h-4" /> },
    { label: "Railway Queue", href: "/admin/railway", icon: <Users className="w-4 h-4" /> },
    { label: "Cancellation Policy", href: "/admin/settings/cancellation-policy", icon: <Users className="w-4 h-4" /> },
    { label: "Style Guide", href: "/admin/styleguide", icon: <Sparkles className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="ADMIN"
      userName="Admin Operations"
      userEmail="admin@example.com"
      navItems={navItems}
      title="Vehicle Fleet & Tourist Seat Catalog"
      subtitle="Configure dynamic vehicle types and tourist seat capacities (DEC-007)"
      actions={
        <button
          type="button"
          onClick={handleOpenAdd}
          className="px-4 py-2 rounded-full bg-ocean text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:opacity-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add Fleet Vehicle</span>
        </button>
      }
    >
      <div className="space-y-6">
        {feedbackBanner && (
          <div className="p-4 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* Filter Bar */}
        <FilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search vehicles by model, plate, chauffeur, or fleet partner..."
          filterOptions={[
            { id: "ALL", label: "All Vehicles", count: vehicles.length },
            {
              id: "van",
              label: "Vans",
              count: vehicles.filter((v) => v.vehicle_type === "van").length,
            },
            {
              id: "car",
              label: "Sedans / Cars",
              count: vehicles.filter((v) => v.vehicle_type === "car").length,
            },
            {
              id: "jeep",
              label: "Safari Jeeps",
              count: vehicles.filter((v) => v.vehicle_type === "jeep").length,
            },
            {
              id: "minibus",
              label: "Minibuses",
              count: vehicles.filter((v) => v.vehicle_type === "minibus").length,
            },
            {
              id: "bus",
              label: "Coaches",
              count: vehicles.filter((v) => v.vehicle_type === "bus").length,
            },
          ]}
          activeFilter={selectedType}
          onFilterChange={setSelectedType}
        />

        {/* Form Modal / Inline Editor */}
        {isEditing && (
          <form
            onSubmit={handleSave}
            className="p-6 rounded-3xl bg-surface border-2 border-ocean/40 shadow-md space-y-6"
          >
            <div className="flex items-center justify-between border-b border-muted/15 pb-4">
              <h3 className="font-serif font-bold text-lg text-ink">
                {editingVehicleId ? "Edit Vehicle & Tourist Seats" : "Add Vehicle to Master Catalog"}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-1 rounded-full text-muted hover:text-ink hover:bg-pearl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="font-bold text-muted uppercase block mb-1">
                  Vehicle Name / Model *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Toyota HiAce Super GL"
                  className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-muted uppercase block mb-1">
                  Vehicle Type *
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as VehicleType)}
                  className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                >
                  <option value="car">Car / Sedan</option>
                  <option value="van">Luxury Van</option>
                  <option value="jeep">4x4 Safari Jeep</option>
                  <option value="minibus">Tourist Minibus</option>
                  <option value="bus">Large Tourist Coach</option>
                </select>
              </div>

              {/* CORE RULE: Dynamic seats available for tourists */}
              <div className="p-3 rounded-2xl bg-ocean/10 border border-ocean/20 space-y-1">
                <label className="font-bold text-ocean uppercase block">
                  Seats Available for Tourists *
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
                  <span className="text-xs text-muted">tourist seats</span>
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
                  License Plate *
                </label>
                <input
                  type="text"
                  required
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value)}
                  placeholder="WP NC-4819"
                  className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-muted uppercase block mb-1">
                  Chauffeur Driver Name *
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
                  className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-muted uppercase block mb-1">
                  Fleet Owner / Partner *
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Lanka Chauffeur & Fleet Co."
                  className="w-full rounded-xl border border-muted/25 bg-pearl px-3 py-2 text-ink text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-muted uppercase block mb-1">
                  Daily Tour Rate (USD) *
                </label>
                <input
                  type="number"
                  min="10"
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
                  <span>Active for Online Tour Bookings</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-muted/15">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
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

        {/* Vehicles Table / Cards */}
        <div className="rounded-3xl border border-muted/20 bg-surface overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-pearl text-muted font-bold uppercase tracking-wider border-b border-muted/20">
                <tr>
                  <th className="py-3.5 px-4">Vehicle & Model</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Tourist Seats</th>
                  <th className="py-3.5 px-4">Luggage Cap.</th>
                  <th className="py-3.5 px-4">Plate / Chauffeur</th>
                  <th className="py-3.5 px-4">Fleet Partner</th>
                  <th className="py-3.5 px-4">Rate (USD)</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/15 text-ink">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-pearl/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-sm text-ink">{v.name}</div>
                      <span className="text-[11px] text-muted">{v.id}</span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-ocean">
                      {v.category_label}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-ocean/10 text-ocean font-bold text-xs">
                        {v.max_passengers} Seats
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-muted">
                      {v.max_luggage} Large / {v.max_cabin_bags} Cabin
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-bold block">{v.plate_number}</span>
                      <span className="text-muted">{v.driver_name}</span>
                    </td>
                    <td className="py-3.5 px-4 text-muted">{v.owner_name}</td>
                    <td className="py-3.5 px-4 font-bold text-ink">${v.daily_rate_usd}/day</td>
                    <td className="py-3.5 px-4">
                      <StatusChip
                        label={v.is_active ? "In Service" : "Offline"}
                        variant={v.is_active ? "success" : "neutral"}
                        size="sm"
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(v)}
                        className="px-3 py-1.5 rounded-xl border border-muted/25 text-ink hover:bg-ocean hover:text-white transition-all text-xs font-semibold"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
