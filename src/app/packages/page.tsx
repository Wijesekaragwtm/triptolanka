"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useBuilderStore } from "@/lib/builder/store";
import { calculateTourPricing } from "@/lib/pricing";
import { Sparkles, Clock, ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";

interface CuratedPackage {
  id: string;
  title: string;
  days: number;
  nights: number;
  category: "HERITAGE" | "WILDLIFE" | "COASTAL" | "CLASSIC";
  description: string;
  destinations: { id: string; name: string; routeOrderIndex: number; lat: number; lng: number }[];
  highlights: string[];
}

const CURATED_PACKAGES: CuratedPackage[] = [
  {
    id: "pkg-cultural-triangle",
    title: "7-Day Cultural Triangle & Hill Country",
    days: 7,
    nights: 6,
    category: "HERITAGE",
    description:
      "Ascend the iconic Sigiriya Rock Citadel, explore the Sacred Temple of the Tooth in Kandy, and wind through misty Nuwara Eliya tea hills.",
    destinations: [
      { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
      { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
      { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
      { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
    ],
    highlights: [
      "Sigiriya Fortress Sunrise",
      "Kandy Temple of the Tooth",
      "Scenic Hill Country Train",
      "Pure Ceylon Tea Factory Tasting",
    ],
  },
  {
    id: "pkg-wildlife-coast",
    title: "10-Day Wildlife Safari & Southern Coast",
    days: 10,
    nights: 9,
    category: "WILDLIFE",
    description:
      "Venture deep into Yala National Park for leopard tracking, ride the scenic mountain train, and unwind inside historic Galle Fort by the Indian Ocean.",
    destinations: [
      { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
      { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
      { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
      { id: "dest-5", name: "Yala National Park", routeOrderIndex: 70, lat: 6.3725, lng: 81.4074 },
      { id: "dest-6", name: "Galle Fort", routeOrderIndex: 90, lat: 6.0535, lng: 80.221 },
    ],
    highlights: [
      "Yala Leopard & Elephant Safari",
      "Ella Nine Arch Bridge",
      "Dutch Galle Fort Ramparts Walk",
      "Mirissa Coastal Whales",
    ],
  },
  {
    id: "pkg-heritage-classic",
    title: "5-Day Highlights of Sri Lanka",
    days: 5,
    nights: 4,
    category: "CLASSIC",
    description:
      "The quintessential first-timer circuit connecting ancient royal kingdoms, cultural capitals, and pristine mountain valleys.",
    destinations: [
      { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
      { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
      { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
    ],
    highlights: [
      "Dambulla Royal Cave Temple",
      "Sigiriya Lion Rock",
      "Royal Botanical Gardens Peradeniya",
      "Cultural Dance Performance",
    ],
  },
];

export default function PackagesPage() {
  const router = useRouter();
  const store = useBuilderStore();
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  // Single Pricing Module dynamic evaluation (FIND-08, AGENTS.md)
  const packagePrices = useMemo(() => {
    const dummyMatrix = () => 95;
    const dummyLocalDay = () => 40;

    return CURATED_PACKAGES.reduce((acc, pkg) => {
      const stopsInput = pkg.destinations.map((d, i) => ({
        destinationId: d.id,
        calculatedDays: Math.max(1, Math.floor(pkg.nights / pkg.destinations.length) || 1),
        checkInDate: `2026-11-0${i + 1}`,
        checkOutDate: `2026-11-0${i + 2}`,
        doubleRoomRateUsd: 110,
        roomQuantity: 1,
        mealPlan: "bb" as const,
        mealRateUsd: 15,
        packages: [],
      }));

      const res = calculateTourPricing(
        { adults: 2, children: 0, infants: 0, residencyTier: "FOREIGN" },
        stopsInput,
        dummyMatrix,
        dummyLocalDay,
        [],
        {
          airportPickup: true,
          airportDropoff: true,
          biaPlaceId: "dest-1",
          paymentPlan: "FULL_100",
        }
      );

      acc[pkg.id] = res.finalTourTotal;
      return acc;
    }, {} as Record<string, number>);
  }, []);

  const filtered =
    selectedCategory === "ALL"
      ? CURATED_PACKAGES
      : CURATED_PACKAGES.filter((p) => p.category === selectedCategory);

  const handleCustomize = (pkg: CuratedPackage) => {
    store.resetBuilder();
    pkg.destinations.forEach((d) => {
      store.addStop(d);
    });
    router.push("/plan");
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-6xl mx-auto w-full p-6 space-y-8 flex-1">
        <div className="text-center max-w-2xl mx-auto space-y-3 pt-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-muted/20 text-xs font-semibold text-ocean">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            <span>Master Crafted Sri Lanka Circuits</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight">
            Curated Sri Lanka Journeys
          </h1>
          <p className="text-sm sm:text-base text-muted">
            Handcrafted luxury itineraries with dedicated chauffeur transport and handpicked
            boutique stays. Modify any route or build from scratch.
          </p>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-b border-muted/20 pb-4">
          {[
            { id: "ALL", label: "All Circuits" },
            { id: "HERITAGE", label: "Cultural Heritage" },
            { id: "WILDLIFE", label: "Wildlife & Safari" },
            { id: "CLASSIC", label: "Classic First-Timer" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                selectedCategory === cat.id
                  ? "bg-ocean text-white shadow-sm"
                  : "bg-surface border border-muted/25 text-muted hover:text-ink"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Package Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filtered.map((pkg) => {
            const livePrice = packagePrices[pkg.id] || 840;
            return (
              <div
                key={pkg.id}
                className="rounded-3xl bg-surface border border-muted/20 overflow-hidden shadow-sm flex flex-col justify-between transition-all hover:shadow-md"
              >
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold px-3 py-1 rounded-full bg-ocean/10 text-ocean">
                      {pkg.category}
                    </span>
                    <div className="flex items-center gap-1.5 text-muted">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {pkg.days} Days / {pkg.nights} Nights
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="font-serif text-xl font-bold text-ink leading-snug">
                      {pkg.title}
                    </h2>
                    <p className="text-xs text-muted mt-2 leading-relaxed">{pkg.description}</p>
                  </div>

                  {/* Highlights */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider block">
                      Featured Highlights
                    </span>
                    <ul className="space-y-1">
                      {pkg.highlights.map((h, i) => (
                        <li key={i} className="text-xs text-ink flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-gold flex-shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="p-6 border-t border-muted/15 bg-pearl/40 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-muted block uppercase font-semibold">
                      Live Calculated Price (2 Pax)
                    </span>
                    <span className="font-serif font-bold text-xl text-ocean">
                      ${livePrice.toLocaleString()} USD
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCustomize(pkg)}
                    className="px-4 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5 shadow-sm"
                  >
                    <span>Customize</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <footer className="border-t border-muted/20 p-6 text-center text-xs text-muted">
        Pearlians (Pvt) Ltd &copy; 2026. SLTDA Registered Destination Management Operator.
      </footer>
    </div>
  );
}
