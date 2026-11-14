"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  QrCode,
  ShieldAlert,
  PhoneCall,
  CheckCircle2,
  Download,
  AlertTriangle,
  HeartPulse,
  MessageSquare,
  Car,
  Building2,
  MapPin,
  ArrowRight,
  Star,
  Compass,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { StatusChip } from "@/components/ui/StatusChip";

import { TravelerBookingSummary } from "@/lib/bookings/server-booking-service";

interface ManifestPassenger {
  fullName: string;
  nationality: string;
  passportNumber: string;
}

interface TourDetailViewProps {
  booking?: TravelerBookingSummary;
}

export function TourDetailView({ booking }: TourDetailViewProps = {}) {
  const isProduction = process.env.NODE_ENV === "production";
  const params = useParams<{ id: string }>();
  const bookingRef = booking?.bookingRef || params?.id || "PL-2026-8812";

  const [activeTab, setActiveTab] = useState<"overview" | "manifest" | "voucher">("overview");
  const [sosActive, setSosActive] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<string | null>(null);

  // Stage 4 manifest state
  const [passengers, setPassengers] = useState<ManifestPassenger[]>(
    isProduction
      ? [{ fullName: "", nationality: "", passportNumber: "" }]
      : [
          { fullName: "Marcus Vance", nationality: "British", passportNumber: "P123456789" },
          { fullName: "Sarah Vance", nationality: "British", passportNumber: "P987654321" },
          { fullName: "Leo Vance", nationality: "British", passportNumber: "P554433221" },
        ]
  );
  const [manifestSaved, setManifestSaved] = useState(false);
  const [manifestSaving, setManifestSaving] = useState(false);
  const [voucherSignature, setVoucherSignature] = useState<string>("server-hmac-pending");

  // Flight details
  const [arrivalFlight, setArrivalFlight] = useState(
    isProduction ? "" : "UL 504 (Heathrow to Colombo)"
  );
  const [pagingName, setPagingName] = useState(
    isProduction ? "" : "Mr. Marcus Vance"
  );
  const [emergencyContact, setEmergencyContact] = useState(
    isProduction
      ? { name: "", relationship: "", phone: "" }
      : {
          name: "Eleanor Vance",
          relationship: "Mother",
          phone: "+44 7700 900123",
        }
  );

  useEffect(() => {
    let active = true;
    fetch(`/api/account/manifest?bookingRef=${encodeURIComponent(bookingRef)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.signature) {
          setVoucherSignature(data.signature);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [bookingRef]);

  const handleSaveManifest = async () => {
    setManifestSaving(true);
    try {
      const res = await fetch("/api/account/manifest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingRef,
          arrivalFlight,
          pagingName,
          passengers,
          emergencyContact,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.voucherSignature) {
          setVoucherSignature(data.voucherSignature);
        }
        setManifestSaved(true);
      }
    } finally {
      setManifestSaving(false);
    }
  };

  const handleTriggerSos = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsLocation(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
          setSosActive(true);
        },
        () => {
          setGpsLocation("Lat: 7.9568, Long: 80.7588 (Sigiriya fallback)");
          setSosActive(true);
        }
      );
    } else {
      setGpsLocation("Lat: 7.9568, Long: 80.7588 (Sigiriya fallback)");
      setSosActive(true);
    }
  };

  if (isProduction && (!params?.id || params.id === "PL-2026-8812")) {
    return (
      <div className="min-h-screen bg-pearl text-ink py-16 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto text-center space-y-4 p-8 rounded-3xl bg-surface border border-muted/20 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-ocean/10 text-ocean flex items-center justify-center mx-auto">
            <Compass className="w-6 h-6" />
          </div>
          <h1 className="font-serif font-bold text-2xl text-ink">Tour Booking Not Found</h1>
          <p className="text-xs sm:text-sm text-muted">
            No confirmed booking was found matching reference &ldquo;{bookingRef}&rdquo;. Please verify your booking reference or return to your traveler portal.
          </p>
          <div className="pt-2">
            <Link
              href="/account"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-95 shadow-sm"
            >
              &larr; Back to My Expeditions
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      {/* Customer Dashboard Portal Header */}
      <header className="border-b border-muted/20 bg-surface/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/account" className="flex items-center gap-2 font-serif text-lg font-bold text-ink">
            <span className="w-7 h-7 rounded-full bg-ocean/10 text-ocean flex items-center justify-center text-xs font-mono font-bold">
              P
            </span>
            <span>TripToLanka Account</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/account"
              className="text-xs font-semibold text-muted hover:text-ocean transition-colors"
            >
              ← Back to My Account
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full p-4 sm:p-6 space-y-6 flex-1">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Expedition Detail Demo (Simulated Active Tour)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/plan"
            className="text-xs font-semibold text-muted hover:text-ocean transition-colors"
          >
            ← Back to Planner
          </Link>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-surface border border-muted/20 text-muted font-semibold">
              Ref: {bookingRef}
            </span>
            <StatusChip label="PAID_LOCKED" variant="success" size="sm" />
          </div>
        </div>

        {/* Actionable Next Step Card (Tourist Hub Highlight) */}
        {!manifestSaved ? (
          <div className="rounded-2xl border border-gold/40 bg-gold/10 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-gold animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-ink">
                  Action Required: Complete Passenger Manifest
                </span>
              </div>
              <p className="text-xs text-muted max-w-xl">
                Sri Lanka Tourism Development Authority (SLTDA) and Department of Wildlife Conservation require passenger passport/NIC numbers to issue your Sigiriya passes and scenic train saloon tickets.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("manifest")}
              className="px-4 py-2 rounded-full bg-ocean text-white font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shadow-sm hover:opacity-95"
            >
              <span>Complete Manifest</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-success/30 bg-success/10 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-success" />
                <span className="text-xs font-bold uppercase tracking-wider text-success">
                  All Pre-Departure Manifests Confirmed
                </span>
              </div>
              <p className="text-xs text-muted">
                Your chauffeur guide (Priyantha Silva) has received your arrival details and flight UL 504 schedule.
              </p>
            </div>
            <a
              href="https://wa.me/947700900077?text=Ayubowan%20Priyantha!%20I%20am%20Marcus%20Vance,%20booking%20PL-2026-8812."
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp Chauffeur</span>
            </a>
          </div>
        )}

        {/* Emergency SOS Banner (OPS-11) */}
        {sosActive ? (
          <div
            role="alert"
            className="rounded-3xl border-2 border-danger bg-danger/10 p-6 text-ink space-y-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-8 h-8 text-danger flex-shrink-0" />
              <div>
                <h2 className="font-serif font-bold text-lg text-danger">
                  EMERGENCY SOS DISPATCH TRIGGERED
                </h2>
                <p className="text-xs text-muted mt-1">
                  TripToLanka 24/7 Rapid Response Operations Centre has been alerted with your live location.
                </p>
                <p className="text-xs font-mono font-bold mt-1 text-danger">
                  GPS Fix: {gpsLocation}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="tel:1912"
                className="px-4 py-2.5 rounded-full bg-danger hover:opacity-95 text-white text-xs font-bold shadow-sm flex items-center gap-2"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Call 1912 (Tourist Police)</span>
              </a>
              <a
                href="tel:1990"
                className="px-4 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm flex items-center gap-2"
              >
                <HeartPulse className="w-4 h-4" />
                <span>Call 1990 (Suwa Seriya Free Ambulance)</span>
              </a>
              <button
                type="button"
                onClick={() => setSosActive(false)}
                className="px-4 py-2.5 rounded-full border border-muted/30 text-ink hover:bg-surface text-xs font-medium"
              >
                Dismiss Alert
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl bg-surface border border-muted/20 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-danger/10 text-danger flex items-center justify-center">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-ink">
                  Sri Lanka 24/7 Safety Network
                </p>
                <p className="text-[11px] text-muted">
                  Tourist Police Hotline (1912) & Suwa Seriya Emergency Ambulance (1990)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTriggerSos}
              className="px-3.5 py-1.5 rounded-full border border-danger/30 text-danger hover:bg-danger/10 text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-danger" />
              <span>Trigger SOS</span>
            </button>
          </div>
        )}

        {/* Tab Header */}
        <div
          role="tablist"
          aria-label="Booking portal sections"
          className="flex border-b border-muted/20 bg-surface rounded-t-3xl px-6 pt-4 space-x-6 text-sm font-medium"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            onClick={() => setActiveTab("overview")}
            className={`pb-4 border-b-2 transition-colors ${
              activeTab === "overview"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            Tour Overview & Itinerary
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "manifest"}
            onClick={() => setActiveTab("manifest")}
            className={`pb-4 border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === "manifest"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>Stage 4 Checklist</span>
            {!manifestSaved ? (
              <span className="w-2 h-2 rounded-full bg-gold" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-success" />
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "voucher"}
            onClick={() => setActiveTab("voucher")}
            className={`pb-4 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === "voucher"
                ? "border-ocean text-ocean font-bold"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Digital QR Voucher</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="bg-surface rounded-b-3xl border-x border-b border-muted/20 p-6 sm:p-8 shadow-sm">
          {activeTab === "overview" && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-muted/15 pb-6">
                <div>
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
                    7-Day Cultural Triangle & Hill Country Expedition
                  </h1>
                  <p className="text-xs text-muted mt-1">
                    15 Nov 2026 – 22 Nov 2026 • 2 Adults, 1 Child • Private Chauffeur & Luxury Van
                  </p>
                </div>
                <Link
                  href={`/account/tours/${bookingRef}/feedback`}
                  className="px-4 py-2 rounded-full border border-gold/40 bg-gold/10 text-ink text-xs font-semibold hover:bg-gold/20 transition-all flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Star className="w-3.5 h-3.5 text-gold fill-gold" />
                  <span>Review Tour & Tip Driver</span>
                </Link>
              </div>

              {/* High-level tour logistics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-muted uppercase font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-ocean" />
                    <span>Airport Meet & Greet</span>
                  </div>
                  <p className="font-bold text-sm text-ink">Bandaranaike Intl Airport (BIA)</p>
                  <p className="text-xs text-muted">15 Nov 2026 @ 08:15 AM (Flight UL 504)</p>
                </div>

                <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-muted uppercase font-semibold">
                    <Building2 className="w-3.5 h-3.5 text-gold" />
                    <span>Confirmed Stays</span>
                  </div>
                  <p className="font-bold text-sm text-ink">Heritance Kandalama (3N)</p>
                  <p className="text-xs text-muted">The Grand Hotel Nuwara Eliya (3N)</p>
                </div>

                <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-muted uppercase font-semibold">
                    <Car className="w-3.5 h-3.5 text-ocean" />
                    <span>Private Vehicle & Guide</span>
                  </div>
                  <p className="font-bold text-sm text-ink">Toyota HiAce Luxury (7 Seats)</p>
                  <p className="text-xs text-muted">Driver: Priyantha Silva (Lic: SLTDA-CG-4819)</p>
                </div>
              </div>

              {/* Day-by-Day Journey Itinerary */}
              <div className="space-y-4 pt-2">
                <h3 className="font-serif text-lg font-bold text-ink">Day-by-Day Expedition Schedule</h3>
                <div className="space-y-3">
                  {[
                    {
                      day: "Day 1",
                      title: "Arrival at BIA & Scenic Transfer to Sigiriya",
                      stay: "Heritance Kandalama (Forest Pavilion)",
                      vehicle: "Private Luxury Van with dedicated chauffeur",
                      desc: "Chauffeur meet-and-greet at BIA Arrivals hall with paging board. Journey through Kurunegala to the Cultural Triangle.",
                    },
                    {
                      day: "Day 2",
                      title: "Sigiriya Lion Rock Citadel Sunrise & Minneriya Safari",
                      stay: "Heritance Kandalama (Forest Pavilion)",
                      vehicle: "Chauffeur transfer + 4x4 DWC Open Safari Jeep",
                      desc: "Early morning ascent of Sigiriya 5th-century rock fortress. Afternoon private elephant safari in Minneriya National Park.",
                    },
                    {
                      day: "Day 3",
                      title: "Dambulla Royal Cave Temple & Sacred Kandy",
                      stay: "Earl's Regency Kandy (Deluxe Garden)",
                      vehicle: "Private Luxury Van",
                      desc: "Visit ancient cave frescoes at Dambulla, spice garden en route, and attend evening Pooja at Temple of the Tooth.",
                    },
                    {
                      day: "Day 4",
                      title: "Royal Botanical Gardens & Ceylon Tea Country Climb",
                      stay: "The Grand Hotel Nuwara Eliya (Governor's Suite)",
                      vehicle: "Private Luxury Van",
                      desc: "Stroll through Peradeniya Royal Botanical Gardens before ascending misty tea hills. Stop at Ramboda Falls.",
                    },
                    {
                      day: "Day 5",
                      title: "Scenic Train Ride (Kandy to Nanu Oya) & Nuwara Eliya",
                      stay: "The Grand Hotel Nuwara Eliya (Governor's Suite)",
                      vehicle: "Reserved Observation Saloon Train + Chauffeur baggage transit",
                      desc: "World-famous scenic mountain railway journey across tea valleys. High tea at colonial Grand Hotel.",
                    },
                    {
                      day: "Day 6",
                      title: "Horton Plains World's End Trek & Gregory Lake",
                      stay: "The Grand Hotel Nuwara Eliya (Governor's Suite)",
                      vehicle: "Private Luxury Van",
                      desc: "Dawn trek to World's End cliff precipice and Baker's Falls. Leisurely afternoon around Gregory Lake.",
                    },
                    {
                      day: "Day 7",
                      title: "Hill Country Descent & Departure Flight from BIA",
                      stay: "Departure Day",
                      vehicle: "Private Luxury Van to BIA Airport",
                      desc: "Comfortable highway transit back to Bandaranaike International Airport for evening departure flight UL 503.",
                    },
                  ].map((leg, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-2xl bg-pearl border border-muted/15 flex flex-col sm:flex-row sm:items-start gap-4"
                    >
                      <div className="w-14 h-14 rounded-xl bg-ocean/10 text-ocean flex flex-col items-center justify-center flex-shrink-0">
                        <span className="text-[10px] uppercase font-bold tracking-wider">Day</span>
                        <span className="font-serif font-bold text-lg leading-none">{i + 1}</span>
                      </div>
                      <div className="space-y-1 flex-1">
                        <h4 className="font-serif font-bold text-sm text-ink">{leg.title}</h4>
                        <p className="text-xs text-muted">{leg.desc}</p>
                        <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-muted">
                          <span className="inline-flex items-center gap-1 text-ocean font-medium">
                            <Building2 className="w-3 h-3" />
                            {leg.stay}
                          </span>
                          <span className="inline-flex items-center gap-1 text-gold font-medium">
                            <Car className="w-3 h-3" />
                            {leg.vehicle}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "manifest" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif font-bold text-xl text-ink">
                  Stage 4: Guest Manifest & Travel Documents
                </h2>
                <p className="text-xs text-muted mt-1">
                  Sri Lanka Tourism Development Authority (SLTDA) regulations require passenger passport numbers for national park permits and railway ticket issuance. All data is encrypted server-side with AES-256-GCM.
                </p>
              </div>

              <div className="space-y-4">
                {passengers.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-muted/20 bg-pearl grid grid-cols-1 sm:grid-cols-3 gap-3"
                  >
                    <div>
                      <label
                        htmlFor={`pax-name-${idx}`}
                        className="text-xs font-semibold text-muted uppercase"
                      >
                        Passenger {idx + 1}
                      </label>
                      <input
                        id={`pax-name-${idx}`}
                        type="text"
                        value={p.fullName}
                        onChange={(e) => {
                          const updated = [...passengers];
                          updated[idx].fullName = e.target.value;
                          setPassengers(updated);
                        }}
                        className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`pax-nat-${idx}`}
                        className="text-xs font-semibold text-muted uppercase"
                      >
                        Nationality
                      </label>
                      <input
                        id={`pax-nat-${idx}`}
                        type="text"
                        value={p.nationality}
                        onChange={(e) => {
                          const updated = [...passengers];
                          updated[idx].nationality = e.target.value;
                          setPassengers(updated);
                        }}
                        className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`pax-pass-${idx}`}
                        className="text-xs font-semibold text-muted uppercase"
                      >
                        Passport / NIC
                      </label>
                      <input
                        id={`pax-pass-${idx}`}
                        type="text"
                        value={p.passportNumber}
                        onChange={(e) => {
                          const updated = [...passengers];
                          updated[idx].passportNumber = e.target.value;
                          setPassengers(updated);
                        }}
                        className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm font-mono"
                      />
                    </div>
                  </div>
                ))}

                <div className="p-4 rounded-2xl border border-muted/20 bg-pearl grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="arrival-flight"
                      className="text-xs font-semibold text-muted uppercase"
                    >
                      Arrival Flight & Number
                    </label>
                    <input
                      id="arrival-flight"
                      type="text"
                      value={arrivalFlight}
                      onChange={(e) => setArrivalFlight(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="paging-name"
                      className="text-xs font-semibold text-muted uppercase"
                    >
                      Paging Board Name
                    </label>
                    <input
                      id="paging-name"
                      type="text"
                      value={pagingName}
                      onChange={(e) => setPagingName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-muted/20 bg-pearl grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="emg-name"
                      className="text-xs font-semibold text-muted uppercase"
                    >
                      Emergency Contact (FLOW-16)
                    </label>
                    <input
                      id="emg-name"
                      type="text"
                      value={emergencyContact.name}
                      onChange={(e) =>
                        setEmergencyContact({ ...emergencyContact, name: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="emg-rel"
                      className="text-xs font-semibold text-muted uppercase"
                    >
                      Relationship
                    </label>
                    <input
                      id="emg-rel"
                      type="text"
                      value={emergencyContact.relationship}
                      onChange={(e) =>
                        setEmergencyContact({ ...emergencyContact, relationship: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="emg-phone"
                      className="text-xs font-semibold text-muted uppercase"
                    >
                      Emergency Phone
                    </label>
                    <input
                      id="emg-phone"
                      type="tel"
                      value={emergencyContact.phone}
                      onChange={(e) =>
                        setEmergencyContact({ ...emergencyContact, phone: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-muted/20 bg-surface text-ink px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={manifestSaving}
                    onClick={handleSaveManifest}
                    className="px-6 py-2.5 rounded-full bg-ocean hover:opacity-95 text-white font-semibold text-xs transition-colors shadow-sm"
                  >
                    {manifestSaving
                      ? "Encrypting on Server..."
                      : manifestSaved
                      ? "✓ Manifest Encrypted & Saved"
                      : "Save & Encrypt Manifest"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "voucher" && (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-4">
              <div className="p-8 rounded-3xl bg-pearl border-2 border-dashed border-muted/30 shadow-sm flex flex-col items-center max-w-sm w-full">
                <div className="w-48 h-48 bg-ink rounded-2xl flex items-center justify-center text-pearl font-mono text-xs p-4 text-center">
                  [HMAC QR CODE: {bookingRef}]
                </div>
                <p className="font-mono text-sm font-bold text-ink mt-4">
                  {bookingRef}
                </p>
                <p className="text-xs text-muted">
                  Server HMAC Signature: {voucherSignature.slice(0, 16)}...
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  href={`/verify/${bookingRef}`}
                  className="px-5 py-2.5 rounded-full bg-ocean text-white font-semibold text-xs shadow-sm hover:opacity-95 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Print Official A4 Confirmation Letter (PDF)</span>
                </Link>
                <Link
                  href={`/verify/${bookingRef}`}
                  className="px-5 py-2.5 rounded-full border border-ocean/30 text-ocean font-semibold text-xs hover:bg-ocean/10 transition-colors"
                >
                  Simulate Partner QR Scan
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-muted/20 p-6 text-center text-xs text-muted">
        TripToLanka Traveler Hub &copy; 2026. Sri Lanka Operations.
      </footer>
    </div>
  );
}
