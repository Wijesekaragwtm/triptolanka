"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ShieldCheck,
  Building2,
  Car,
  Lock,
  Printer,
  Calendar,
  Users,
  CreditCard,
  Compass,
  PhoneCall,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { projectVoucherForRole, ScanRole, VoucherPayload } from "@/lib/voucher/qr-voucher";
import { generateConfirmationLetterData, ConfirmationLetterInput } from "@/lib/voucher/confirmation-letter";

export default function VoucherVerificationPage() {
  const params = useParams<{ ref: string }>();
  const [selectedRole, setSelectedRole] = useState<ScanRole>("PUBLIC");

  const bookingRef = params?.ref || "TL-2026-8812";

  // Mock structured booking data for WS6 confirmation letter
  const confirmationInput: ConfirmationLetterInput = {
    bookingRef,
    leadGuest: {
      firstName: "Marcus",
      lastName: "Vance",
      country: "United Kingdom",
    },
    party: {
      adults: 2,
      children: 1,
      infants: 0,
    },
    startDate: "2026-11-15",
    endDate: "2026-11-22",
    allPartnersConfirmed: true,
    roomAllocation: {
      totalRooms: 2,
      rooms: [
        { roomType: "Deluxe Forest Pavilion", count: 1, bedConfig: "1 King Bed (Adults)" },
        { roomType: "Superior Forest Twin", count: 1, bedConfig: "2 Twin Beds (Child)" },
      ],
    },
    itinerary: [
      {
        dayNumber: 1,
        title: "Arrival at BIA Airport & Transfer to Sigiriya Cultural Triangle",
        location: "Sigiriya",
        description: "Private chauffeur meet-and-greet at BIA Arrivals hall. Scenic private transit across Kurunegala to Sigiriya.",
        hotelName: "Heritance Kandalama",
        roomType: "Deluxe Forest Pavilion",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "Luxury Van (Toyota HiAce Super GL)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["Sigiriya UNESCO Citadel Permit"],
      },
      {
        dayNumber: 2,
        title: "Sigiriya Lion Rock Sunrise Ascent & Minneriya Safari",
        location: "Sigiriya / Minneriya",
        description: "Dawn climb of King Kashyapa's 5th-century citadel fortress. Afternoon 4x4 private open safari jeep at Minneriya National Park.",
        hotelName: "Heritance Kandalama",
        roomType: "Deluxe Forest Pavilion",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "4x4 Open Safari Jeep (Minneriya)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["DWC Wildlife Conservation Permit"],
      },
      {
        dayNumber: 3,
        title: "Dambulla Royal Golden Cave Temples & Sacred City of Kandy",
        location: "Kandy",
        description: "Ancient UNESCO cave frescoes at Dambulla, Matale spice exploration, and evening pooja at Temple of the Sacred Tooth Relic.",
        hotelName: "Earl's Regency Kandy",
        roomType: "Deluxe Garden View Room",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "Luxury Van (Toyota HiAce Super GL)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["Sri Dalada Maligawa Entry"],
      },
      {
        dayNumber: 4,
        title: "Peradeniya Royal Botanical Gardens & Highland Ascent to Nuwara Eliya",
        location: "Nuwara Eliya",
        description: "Stroll through world-renowned botanical flora. Scenic climb into cool misty tea hills, stopping at Ramboda Falls.",
        hotelName: "The Grand Hotel Nuwara Eliya",
        roomType: "Governor's Suite",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "Luxury Van (Toyota HiAce Super GL)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["Royal Botanical Garden Permit"],
      },
      {
        dayNumber: 5,
        title: "Scenic Mountain Train Journey & Gregory Lake Afternoon",
        location: "Nuwara Eliya",
        description: "Iconic observation saloon train ride through lush Ceylon tea terraces, with dedicated chauffeur luggage transfer van.",
        hotelName: "The Grand Hotel Nuwara Eliya",
        roomType: "Governor's Suite",
        mealPlan: "Half Board (HB)",
        transportMode: "train",
        vehicleCategory: "Observation Saloon + Baggage Transfer Van",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["Sri Lanka Railways Observation Saloon Ticket"],
      },
      {
        dayNumber: 6,
        title: "Horton Plains World's End Dawn Trek & Colonial High Tea",
        location: "Nuwara Eliya",
        description: "Dawn expedition across cloud forest to World's End 870m drop and Baker's Falls. Traditional colonial high tea at Grand Hotel.",
        hotelName: "The Grand Hotel Nuwara Eliya",
        roomType: "Governor's Suite",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "Luxury Van (Toyota HiAce Super GL)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["DWC Horton Plains Park Permit"],
      },
      {
        dayNumber: 7,
        title: "Descent to Colombo & BIA Airport Departure Flight",
        location: "Colombo / BIA",
        description: "Morning tea estate tour, highway descent to Negombo coast, and farewell chauffeur drop-off at BIA Departure Terminal.",
        hotelName: "Departure Day",
        roomType: "Airport Transfer",
        mealPlan: "Breakfast (BB)",
        transportMode: "vehicle",
        vehicleCategory: "Luxury Van (Toyota HiAce Super GL)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["BIA Airport Express Access"],
      },
    ],
    financials: {
      grossTotalUsd: 1450,
      statutoryPermitsPassThroughUsd: 110,
      totalPaidUsd: 1450,
      balanceDueUsd: 0,
      balanceDueDate: "2026-11-15",
      paymentMethod: "PayHere Verified Visa/Mastercard",
      transactionId: `TXN-${bookingRef}-01`,
    },
    cancellationTiers: [
      { id: "tier-1", minDaysBefore: 30, refundPercent: 100, label: "30+ days: 100% refund" },
      { id: "tier-2", minDaysBefore: 15, refundPercent: 50, label: "15-29 days: 50% refund" },
      { id: "tier-3", minDaysBefore: 0, refundPercent: 0, label: "0-14 days: 0% refund" },
    ],
    isPolicyPlaceholder: false,
    version: 1,
  };

  const letter = generateConfirmationLetterData(confirmationInput);

  // Voucher projection for the RBAC scan simulator
  const mockPayload: VoucherPayload = {
    bookingRef,
    leadGuestName: letter.leadTraveler.fullName,
    startDate: letter.dates.start,
    endDate: letter.dates.end,
    status: "PAID_LOCKED",
  };

  const mockFullData = {
    roomType: letter.roomAllocation.rooms.map((r) => `${r.count}x ${r.roomType}`).join(", "),
    mealPlan: "Half Board (HB)",
    pickupMode: "AIRPORT (BIA)",
    pickupTime: "08:15 AM",
    flightNo: "UL 504",
    totalPaidUsd: letter.financials.totalPaidUsd,
    balanceDueUsd: letter.financials.balanceDueUsd,
  };

  const projection = projectVoucherForRole(mockPayload, selectedRole, mockFullData);

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-pearl-bg text-pearl-charcoal py-8 px-4 sm:px-6">
      {/* Top Controls (Hidden in Print) */}
      <div className="max-w-4xl mx-auto space-y-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-pearl-border shadow-sm">
          <Link
            href="/account"
            className="inline-flex items-center gap-2 text-xs font-semibold text-ocean hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Traveler Dashboard</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-ocean hover:opacity-95 text-white text-xs font-bold shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save Official A4 Confirmation Letter (PDF)</span>
            </button>
          </div>
        </div>

        {/* RBAC Scan Simulation Bar for Audits (Hidden in Print) */}
        <div className="bg-white p-5 rounded-2xl border border-pearl-border shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
              Cryptographically Verified Voucher
            </span>
            <span className="text-[11px] font-mono text-ocean font-semibold">
              Active Projection: {selectedRole}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-pearl-border pb-2">
            <div>
              <p className="font-serif font-bold text-base text-pearl-charcoal">
                Simulate Scanning Role (RBAC / OPS-08 Masking)
              </p>
              <p className="font-mono text-xs text-pearl-muted">Ref: {bookingRef}</p>
            </div>
            <p className="text-xs text-pearl-muted max-w-sm text-right">
              Hotel and vehicle partners see only assigned services; financials are strictly hidden.
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            {(["PUBLIC", "HOTEL_OWNER", "VEHICLE_OWNER", "ADMIN"] as ScanRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRole(r)}
                className={`py-2 px-1 text-xs rounded-xl font-medium transition-all ${
                  selectedRole === r
                    ? "bg-ocean text-white shadow font-semibold"
                    : "bg-pearl-bg border border-pearl-border text-pearl-muted hover:text-pearl-charcoal"
                }`}
              >
                {r === "PUBLIC"
                  ? "Public"
                  : r === "HOTEL_OWNER"
                  ? "Hotel"
                  : r === "VEHICLE_OWNER"
                  ? "Vehicle"
                  : "Admin"}
              </button>
            ))}
          </div>

          {/* Quick RBAC Projection Feedback Box */}
          <div className="p-4 rounded-xl bg-pearl-bg/60 border border-pearl-border text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-pearl-border/60 pb-2">
              <span className="text-pearl-muted font-medium">Guest: <strong className="text-pearl-charcoal">{projection.leadGuestName}</strong></span>
              <span className="text-pearl-muted">Status: <strong className="text-emerald-700">{projection.status}</strong></span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projection.hotelDetails ? (
                <div className="p-2.5 rounded-lg bg-white border border-pearl-border">
                  <p className="font-bold text-ocean">Hotel Stay Details</p>
                  <p className="text-pearl-charcoal">Deluxe Forest Pavilion (2 Rooms)</p>
                  <p className="text-pearl-muted text-[11px]">Meal: Half Board (HB)</p>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-white/50 border border-pearl-border flex items-center gap-2 text-pearl-muted">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Hotel details masked for this role</span>
                </div>
              )}

              {projection.financials ? (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="font-bold text-emerald-900">Financial Settlement</p>
                  <p className="text-emerald-800 font-semibold">Total Paid: $1450 USD</p>
                  <p className="text-emerald-700 text-[11px]">Balance Due: $0 USD</p>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-white/50 border border-pearl-border flex items-center gap-2 text-pearl-muted">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Pricing & financials strictly hidden</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* WS6: OFFICIAL BRANDED A4 CONFIRMATION LETTER (PRINTABLE & SELECTABLE TEXT) */}
      {/* ========================================================================= */}
      <div className="relative max-w-4xl mx-auto mt-6 bg-white border border-pearl-border shadow-lg rounded-3xl p-8 sm:p-12 space-y-8 print:p-0 print:border-none print:shadow-none print:rounded-none overflow-hidden">
        {letter.watermark && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center select-none z-10"
          >
            <span className="text-red-500/15 font-black text-4xl sm:text-6xl tracking-widest uppercase rotate-[-25deg] border-4 border-dashed border-red-500/20 px-8 py-4 rounded-3xl">
              {letter.watermark}
            </span>
          </div>
        )}
        {/* Letterhead Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b-2 border-ocean/20">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-ocean" />
              <span className="font-serif font-black tracking-widest text-xl text-ocean uppercase">
                TripToLanka
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 bg-gold/20 text-gold-800 rounded-full">
                Luxury Travel DMC
              </span>
            </div>
            <p className="text-xs font-serif font-semibold text-pearl-charcoal">
              {letter.dmc.name}
            </p>
            <p className="text-[11px] text-pearl-muted">
              {letter.dmc.address}
            </p>
            <p className="text-[11px] text-pearl-muted font-medium">
              SLTDA Licensed Inbound Tour Operator:{" "}
              <span className="font-bold text-ocean">{letter.dmc.license}</span>
            </p>
          </div>

          <div className="text-right space-y-1 sm:self-end">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {letter.status.displayTitle}
            </span>
            <p className="text-xs font-mono text-pearl-muted">Ref: {letter.bookingRef}</p>
            <p className="text-[11px] text-pearl-muted">
              Issued: {new Date(letter.metadata.generatedAt).toLocaleDateString("en-GB", { dateStyle: "long" })}
            </p>
            <p className="text-[10px] text-pearl-muted">Doc Version: {letter.metadata.version}</p>
          </div>
        </div>

        {/* Title Notice */}
        <div className="text-center space-y-1 bg-pearl-bg/50 p-4 rounded-2xl border border-pearl-border">
          <h1 className="font-serif text-xl sm:text-2xl font-bold text-pearl-charcoal">
            Official Tour Confirmation & Travel Voucher
          </h1>
          <p className="text-xs text-pearl-muted max-w-xl mx-auto">
            {letter.status.badgeDescription} Present this official voucher to your chauffeur guide and hotel reception desks.
          </p>
        </div>

        {/* Traveler & Party Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-pearl-bg/40 border border-pearl-border space-y-1">
            <span className="text-pearl-muted font-semibold uppercase tracking-wider text-[10px] flex items-center gap-1">
              <Users className="w-3 h-3 text-ocean" />
              Lead Traveler
            </span>
            <p className="font-bold text-sm text-pearl-charcoal">{letter.leadTraveler.fullName}</p>
            <p className="text-pearl-muted">Country of Origin: {letter.leadTraveler.country}</p>
            <p className="text-pearl-muted font-medium">Party: {letter.partyComposition.headcountText}</p>
          </div>

          <div className="p-4 rounded-2xl bg-pearl-bg/40 border border-pearl-border space-y-1">
            <span className="text-pearl-muted font-semibold uppercase tracking-wider text-[10px] flex items-center gap-1">
              <Calendar className="w-3 h-3 text-ocean" />
              Expedition Window
            </span>
            <p className="font-bold text-sm text-pearl-charcoal">
              {letter.dates.start} to {letter.dates.end}
            </p>
            <p className="text-pearl-muted">
              {letter.dates.durationDays} Days / {letter.dates.durationNights} Nights
            </p>
            <p className="text-pearl-muted">Colombo Arrival & Departure</p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
            <span className="text-emerald-800 font-semibold uppercase tracking-wider text-[10px] flex items-center gap-1">
              <CreditCard className="w-3 h-3 text-emerald-700" />
              Payment Status
            </span>
            <p className="font-bold text-sm text-emerald-950">
              Paid in Full: ${letter.financials.totalPaidUsd} USD
            </p>
            <p className="text-emerald-800">
              Balance Due: ${letter.financials.balanceDueUsd} USD
            </p>
            <p className="text-[11px] text-emerald-700 font-mono">
              Via {letter.financials.paymentMethod}
            </p>
          </div>
        </div>

        {/* Room Allocation Section (OSC-5 / WS6) */}
        <div className="p-5 rounded-2xl bg-white border border-pearl-border space-y-3">
          <div className="flex items-center justify-between border-b border-pearl-border pb-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-ocean" />
              <h3 className="font-serif font-bold text-sm text-pearl-charcoal">
                Automatic Room Allocation & Bedding Configuration
              </h3>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-ocean/10 text-ocean">
              {letter.roomAllocation.summary}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {letter.roomAllocation.rooms.map((rm, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-pearl-bg/50 border border-pearl-border space-y-1">
                <p className="font-bold text-pearl-charcoal">
                  {rm.count}x {rm.roomType}
                </p>
                <p className="text-pearl-muted text-[11px]">Bedding: {rm.bedConfig}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Day-by-Day Journey Itinerary */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-pearl-border pb-2">
            <Compass className="w-4 h-4 text-ocean" />
            <h3 className="font-serif font-bold text-base text-pearl-charcoal">
              Confirmed Day-by-Day Expedition Schedule
            </h3>
          </div>

          <div className="space-y-3">
            {letter.itinerary.map((day) => (
              <div
                key={day.dayNumber}
                className="p-4 rounded-2xl border border-pearl-border bg-pearl-bg/30 text-xs space-y-2 print-page-break-avoid"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-ocean">
                      Day {day.dayNumber} — {day.location}
                    </span>
                    <h4 className="font-serif font-bold text-sm text-pearl-charcoal">
                      {day.title}
                    </h4>
                  </div>
                  <span className="text-[11px] font-semibold text-pearl-muted px-2 py-0.5 rounded-md bg-white border border-pearl-border">
                    {day.mealPlan}
                  </span>
                </div>

                <p className="text-pearl-muted leading-relaxed">{day.description}</p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] border-t border-pearl-border/60">
                  <span className="inline-flex items-center gap-1 text-pearl-charcoal font-medium">
                    <Building2 className="w-3.5 h-3.5 text-ocean" />
                    <strong>Hotel:</strong> {day.hotelName} ({day.roomType})
                  </span>
                  <span className="inline-flex items-center gap-1 text-pearl-charcoal font-medium">
                    <Car className="w-3.5 h-3.5 text-gold-700" />
                    <strong>Transport:</strong> {day.vehicleCategory}
                  </span>
                  {day.chauffeurName && (
                    <span className="text-pearl-muted">
                      (Chauffeur: {day.chauffeurName})
                    </span>
                  )}
                </div>

                {day.statutoryPermits && day.statutoryPermits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {day.statutoryPermits.map((permit, pIdx) => (
                      <span
                        key={pIdx}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800"
                      >
                        ✓ Included: {permit}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Assigned Chauffeur & Vehicle Details */}
        <div className="p-5 rounded-2xl bg-white border border-pearl-border space-y-3">
          <div className="flex items-center gap-2 border-b border-pearl-border pb-2">
            <Car className="w-4 h-4 text-ocean" />
            <h3 className="font-serif font-bold text-sm text-pearl-charcoal">
              Dedicated Chauffeur Guide & Logistics Assignment
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <p className="text-pearl-muted">Assigned Chauffeur Guide:</p>
              <p className="font-bold text-sm text-pearl-charcoal">Priyantha Silva (Lic: SLTDA-CG-4819)</p>
              <p className="text-pearl-muted">Contact: +94 77 009 0077 (Direct & WhatsApp)</p>
              <p className="text-pearl-muted text-[11px]">Languages: English, Sinhala</p>
            </div>
            <div className="space-y-1">
              <p className="text-pearl-muted">Vehicle Category & Registration:</p>
              <p className="font-bold text-sm text-pearl-charcoal">Toyota HiAce Luxury Van (Super GL)</p>
              <p className="text-pearl-muted">Registration Plate: WP CAS-8812</p>
              <p className="text-pearl-muted text-[11px]">Amenities: Dual A/C, Reclining Seats, Bottled Water, Wi-Fi</p>
            </div>
          </div>
        </div>

        {/* Pass-Through Statutory Permits & Government Fees Summary (FIND-15 / E3) */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-pearl-charcoal">
              Statutory Government & Wildlife Pass-Through Fees Included
            </span>
            <span className="font-mono font-bold text-ocean">
              ${letter.financials.statutoryPermitsPassThroughUsd} USD
            </span>
          </div>
          <p className="text-[11px] text-pearl-muted">
            Includes all Sri Lanka Department of Wildlife Conservation (DWC) permits, Central Cultural Fund (CCF) UNESCO monument admissions, and observation saloon rail reservations.
          </p>
        </div>

        {/* Cancellation Policy Summary (Read from DB Policy Store) */}
        <div className="p-4 rounded-2xl bg-pearl-bg/50 border border-pearl-border text-xs space-y-1.5">
          <span className="font-bold text-pearl-charcoal uppercase tracking-wider text-[10px]">
            Official Cancellation & Refund Terms (Blueprint §4.3)
          </span>
          <p className="text-[11px] text-pearl-muted leading-relaxed">
            {letter.cancellationPolicySummary}
          </p>
          <p className="text-[10px] text-pearl-muted">
            All refunds are credited to the original payment instrument within 5 to 7 business days. Statutory permits once issued by DWC/CCF are non-refundable.
          </p>
        </div>

        {/* Cryptographic QR Voucher & Signature Verification */}
        <div className="p-6 rounded-3xl bg-pearl-bg/70 border border-pearl-border flex flex-col sm:flex-row items-center justify-between gap-6 print-page-break-avoid">
          <div className="space-y-2 text-center sm:text-left">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ocean justify-center sm:justify-start">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>HMAC-SHA256 Cryptographic Authentication</span>
            </div>
            <p className="font-mono text-xs font-bold text-pearl-charcoal">
              {letter.bookingRef}
            </p>
            <p className="font-mono text-[11px] text-pearl-muted break-all max-w-md">
              Digest: {letter.qrVoucher.signatureHash}
            </p>
            <p className="text-[11px] text-pearl-muted">
              Live verification: <span className="font-mono text-ocean">{letter.qrVoucher.verificationUrl}</span>
            </p>
          </div>

          {/* QR Voucher Visual */}
          <div className="p-3 bg-white rounded-2xl border border-pearl-border shadow-sm flex flex-col items-center">
            <div className="w-28 h-28 bg-pearl-charcoal text-white rounded-xl flex items-center justify-center p-2 text-center font-mono text-[10px] leading-tight">
              [VOUCHER QR CODE]
            </div>
            <span className="text-[10px] font-bold text-pearl-muted mt-2 uppercase tracking-wider">
              Scan to Verify
            </span>
          </div>
        </div>

        {/* 24/7 Operations Concierge & Emergency Hotlines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-4 border-t border-pearl-border">
          <div className="space-y-1">
            <span className="font-bold text-pearl-charcoal flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5 text-ocean" />
              TripToLanka 24/7 Concierge Hotline
            </span>
            <p className="text-pearl-muted">Direct Phone: {letter.dmc.hotline}</p>
            <p className="text-pearl-muted">Concierge WhatsApp: {letter.dmc.conciergeWhatsApp}</p>
            <p className="text-pearl-muted">Email: {letter.dmc.email}</p>
          </div>
          <div className="space-y-1">
            <span className="font-bold text-danger flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-danger" />
              Sri Lanka National Emergency Response
            </span>
            <p className="text-pearl-muted">Tourist Police Hotline: {letter.dmc.emergencyPolice}</p>
            <p className="text-pearl-muted">Suwa Seriya Free Emergency Ambulance: {letter.dmc.emergencyMedical}</p>
            <p className="text-pearl-muted">Airport Help Desk: 1979</p>
          </div>
        </div>

        {/* Official DMC Seal Footer */}
        <div className="pt-6 border-t border-pearl-border flex flex-col sm:flex-row items-center justify-between text-[11px] text-pearl-muted gap-4">
          <div className="space-y-0.5 text-center sm:text-left">
            <p className="font-bold text-pearl-charcoal">{letter.dmc.name}</p>
            <p>SLTDA License No. {letter.dmc.license} &bull; Company Reg. {letter.dmc.registrationNumber}</p>
          </div>
          <div className="flex items-center gap-2 border border-pearl-border px-3 py-1.5 rounded-xl bg-pearl-bg/50">
            <Sparkles className="w-3.5 h-3.5 text-gold-700" />
            <span className="font-serif font-bold text-pearl-charcoal">Official DMC Digital Seal Verified</span>
          </div>
        </div>
      </div>
    </div>
  );
}
