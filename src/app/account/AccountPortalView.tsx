"use client";

import React from "react";
import Link from "next/link";
import {
  Compass,
  Calendar,
  Building2,
  Car,
  FileText,
  Printer,
  ShieldCheck,
  PhoneCall,
  MessageSquare,
  Sparkles,
  ArrowRight,
  MapPin,
  HeartHandshake,
  Image as ImageIcon,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";

export function AccountPortalView() {
  const isProduction = process.env.NODE_ENV === "production";

  const navItems = [
    { label: "My Expeditions", href: "/account", icon: <Compass className="w-4 h-4" /> },
    { label: "Custom Tour Builder", href: "/plan", icon: <MapPin className="w-4 h-4" /> },
    { label: "Curated Packages", href: "/packages", icon: <Sparkles className="w-4 h-4" /> },
    { label: "Destination Guides", href: "/places/sigiriya", icon: <Building2 className="w-4 h-4" /> },
    { label: "Photo Gallery", href: "/gallery", icon: <ImageIcon className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="CUSTOMER"
      userName="Verified Traveler"
      userEmail="test.traveler@example.com"
      navItems={navItems}
      title="My Sri Lanka Journeys"
      subtitle="Manage your confirmed expedition, access official A4 travel documents, and contact your dedicated chauffeur guide"
      actions={
        <Link
          href="/plan"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-ocean hover:opacity-95 text-white shadow-sm transition-all"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Plan Another Tour</span>
        </Link>
      }
    >
      <div className="space-y-8">
        {isProduction ? (
          /* Honest Empty State for Production (Item 6 & PR-G7) */
          <div id="bookings" className="rounded-3xl bg-surface border border-muted/20 shadow-sm p-8 sm:p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-ocean/10 text-ocean flex items-center justify-center mx-auto">
              <Compass className="w-7 h-7" />
            </div>
            <h2 className="font-serif font-bold text-2xl text-ink">You have no active tour bookings yet</h2>
            <p className="text-sm text-muted max-w-lg mx-auto">
              When you confirm an expedition with Pearlians, your live itinerary, chauffeur guide assignment, official vouchers, and passenger manifest will appear here.
            </p>
            <div className="pt-4 flex flex-wrap justify-center gap-3">
              <Link
                href="/plan"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold bg-ocean text-white hover:opacity-95 shadow-sm transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>Plan Your Bespoke Tour</span>
              </Link>
              <Link
                href="/packages"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold border border-muted/20 hover:bg-pearl text-ink transition-all"
              >
                <Compass className="w-4 h-4 text-ocean" />
                <span>Explore Signature Packages</span>
              </Link>
            </div>
          </div>
        ) : (
          /* Non-production Seeded Demo Tour View (Dev/Test Only) */
          <>
            <div className="p-3 bg-ocean/5 border border-ocean/20 rounded-2xl flex items-center justify-between text-xs text-ocean">
              <span className="font-semibold">Dev Mode: Showing seeded sample tour PL-2026-8812 for UI testing. Production renders honest empty state.</span>
              <span className="font-mono text-[11px] bg-ocean/10 px-2 py-0.5 rounded-full">DEV_ONLY</span>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard
                title="Active Journey"
                value="PL-2026-8812"
                subtext="7 Days Cultural Triangle & Highlands"
                icon={<Compass className="w-5 h-5 text-ocean" />}
              />
              <KPICard
                title="Tour Start Date"
                value="15 Nov 2026"
                subtext="Bandaranaike Intl Airport (BIA)"
                icon={<Calendar className="w-5 h-5 text-gold" />}
                trend={{ value: "11 Days Away", isPositive: true }}
              />
              <KPICard
                title="Chauffeur Guide"
                value="Priyantha Silva"
                subtext="Assigned (Toyota HiAce GL)"
                icon={<Car className="w-5 h-5 text-ocean" />}
                trend={{ value: "SLTDA Licensed", isPositive: true }}
              />
              <KPICard
                title="Payment Status"
                value="$1,450.00 USD"
                subtext="Paid in Full ($0 Balance)"
                icon={<ShieldCheck className="w-5 h-5 text-success" />}
                trend={{ value: "Verified & Locked", isPositive: true }}
              />
            </div>

            {/* Featured Confirmed Tour Card */}
            <div id="bookings" className="rounded-3xl bg-surface border border-muted/20 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-muted/15 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusChip label="Confirmed & Locked" variant="success" size="md" />
                    <span className="font-mono text-xs font-bold text-ocean">PL-2026-8812</span>
                  </div>
                  <h2 className="font-serif font-bold text-xl text-ink">
                    7-Day Cultural Triangle & Tea Highlands Expedition
                  </h2>
                  <p className="text-xs text-muted">
                    Colombo &bull; Sigiriya &bull; Dambulla &bull; Kandy &bull; Nuwara Eliya &bull; Colombo
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/verify/PL-2026-8812"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ocean hover:opacity-95 text-white text-xs font-bold shadow-sm transition-all"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Official A4 Confirmation Letter</span>
                  </Link>
                  <Link
                    href="/account/tours/PL-2026-8812"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-muted/20 hover:bg-pearl text-xs font-semibold text-ink transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-ocean" />
                    <span>View Full Journey & Manifest</span>
                  </Link>
                </div>
              </div>

              {/* Expedition Highlights Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-pearl border border-muted/15 space-y-2">
                  <span className="font-bold text-ink uppercase tracking-wider text-[10px] flex items-center gap-1 text-ocean">
                    <Building2 className="w-3.5 h-3.5" />
                    Accommodation & Bedding
                  </span>
                  <p className="font-semibold text-ink text-sm">Heritance Kandalama & The Grand Hotel</p>
                  <p className="text-muted text-[11px]">
                    Auto-allocated: 2 Rooms (1 King Bed + 2 Twin Beds for Marcus, Sarah & Leo)
                  </p>
                  <p className="text-ocean text-[11px] font-medium">Meal Plan: Half Board (HB) included</p>
                </div>

                <div className="p-4 rounded-2xl bg-pearl border border-muted/15 space-y-2">
                  <span className="font-bold text-ink uppercase tracking-wider text-[10px] flex items-center gap-1 text-ocean">
                    <Car className="w-3.5 h-3.5" />
                    Dedicated Chauffeur & Vehicle
                  </span>
                  <p className="font-semibold text-ink text-sm">Priyantha Silva (Lic: SLTDA-CG-4819)</p>
                  <p className="text-muted text-[11px]">
                    Vehicle: Toyota HiAce Luxury Van (WP CAS-8812) with dual A/C & Wi-Fi
                  </p>
                  <a
                    href="https://wa.me/947700900077?text=Ayubowan%20Priyantha!%20I%20am%20Marcus%20Vance,%20booking%20PL-2026-8812."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>Chat with Priyantha on WhatsApp</span>
                  </a>
                </div>

                <div className="p-4 rounded-2xl bg-pearl border border-muted/15 space-y-2">
                  <span className="font-bold text-ink uppercase tracking-wider text-[10px] flex items-center gap-1 text-ocean">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Included Permits & Experiences
                  </span>
                  <p className="font-semibold text-ink text-sm">Statutory Government Permits Paid</p>
                  <p className="text-muted text-[11px]">
                    Sigiriya Lion Rock Citadel, Minneriya 4x4 Jeep Safari, Temple of the Tooth Relic, & Scenic Mountain Train.
                  </p>
                  <p className="text-success text-[11px] font-medium">Pass-through tax protected (FIND-15)</p>
                </div>
              </div>

              {/* Quick Route Progress Tracker */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-serif font-bold text-ink">Journey Route Milestones</span>
                  <span className="text-muted">7 Stages Confirmed</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
                  {[
                    { day: "D1", place: "BIA / Sigiriya", status: "Transfer" },
                    { day: "D2", place: "Sigiriya Citadel", status: "Excursion" },
                    { day: "D3", place: "Dambulla / Kandy", status: "Cultural" },
                    { day: "D4", place: "Peradeniya / Nuwara Eliya", status: "Highland" },
                    { day: "D5", place: "Scenic Train Ride", status: "Rail Saloon" },
                    { day: "D6", place: "Horton Plains", status: "Trek" },
                    { day: "D7", place: "Colombo / BIA", status: "Departure" },
                  ].map((step, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-pearl border border-muted/15 text-center space-y-0.5"
                    >
                      <span className="text-[10px] font-bold text-ocean uppercase">{step.day}</span>
                      <p className="font-bold text-ink text-xs truncate">{step.place}</p>
                      <span className="text-[10px] text-muted block">{step.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* 24/7 Concierge Support & Emergency Assistance */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-ocean/10 text-ocean flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-ink">Pearlians 24/7 Operations Concierge</h3>
                <p className="text-xs text-muted">Dedicated travel assistant assigned to your party</p>
              </div>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Have flight changes, dietary preferences, or timing adjustments? Your concierge is available 24/7 on WhatsApp and direct telephone.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="https://wa.me/947700900077"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Concierge WhatsApp (+94 77 009 0077)</span>
              </a>
              <a
                href="tel:+94112345678"
                className="px-4 py-2 rounded-full border border-muted/20 text-ink hover:bg-pearl text-xs font-semibold flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5 text-ocean" />
                <span>Call Hotline (+94 11 234 5678)</span>
              </a>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-danger/10 text-danger flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-ink">National Emergency Helplines</h3>
                <p className="text-xs text-muted">Sri Lanka emergency tourist protection network</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                <span className="font-bold text-danger text-[11px] block">Tourist Police Helpline</span>
                <p className="font-bold text-ink text-sm">Dial 1912</p>
                <p className="text-[10px] text-muted">24/7 Islandwide English assistance</p>
              </div>
              <div className="p-3 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                <span className="font-bold text-emerald-700 text-[11px] block">Suwa Seriya Ambulance</span>
                <p className="font-bold text-ink text-sm">Dial 1990</p>
                <p className="text-[10px] text-muted">Free nationwide emergency medical care</p>
              </div>
            </div>
            {!isProduction && (
              <div className="text-right">
                <Link
                  href="/account/tours/PL-2026-8812"
                  className="text-xs font-semibold text-danger hover:underline inline-flex items-center gap-1"
                >
                  <span>Open In-Tour SOS Dispatcher</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
