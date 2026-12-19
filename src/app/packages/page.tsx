"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useBuilderStore } from "@/lib/builder/store";
import { calculateTourPricing } from "@/lib/pricing";
import { Sparkles, Clock, ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";
import { CURATED_PACKAGES, CuratedPackage } from "@/lib/packages/data";

export default function PackagesPage() {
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
  };

  return (
    <div className="min-h-screen bg-canvas dark-atmosphere text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-7xl mx-auto w-full px-6 py-12 space-y-10 flex-1">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill bg-surface border border-subtle text-xs font-medium text-brand-link">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Master Crafted Sri Lanka Circuits</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary-ink">
            Curated Sri Lanka Journeys
          </h1>
          <p className="text-sm sm:text-base text-secondary-ink leading-relaxed">
            Handcrafted luxury itineraries with dedicated chauffeur transport and vetted boutique
            stays. Modify any route or build from scratch.
          </p>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-b border-subtle pb-5">
          {[
            { id: "ALL", label: "All Circuits" },
            { id: "HERITAGE", label: "Cultural Heritage" },
            { id: "WILDLIFE", label: "Wildlife & Safari" },
            { id: "CLASSIC", label: "Classic Highlights" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-pill text-xs font-medium transition-colors min-h-[44px] ${
                selectedCategory === cat.id
                  ? "bg-brand-primary text-white"
                  : "bg-surface border border-controls text-secondary-ink hover:text-primary-ink hover:bg-surface-alt"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Package Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filtered.map((pkg) => {
            const livePrice = packagePrices[pkg.id] || 0;

            return (
              <article
                key={pkg.id}
                className="group rounded-card glass-card overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-52 w-full overflow-hidden">
                    <Image
                      src={pkg.imageUrl}
                      alt={pkg.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-canvas/80 via-transparent to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-xs">
                      <span className="font-medium px-3 py-1 rounded-pill glass-pill text-primary-ink">
                        {pkg.category}
                      </span>
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-pill glass-pill text-primary-ink font-medium">
                        <Clock className="w-3.5 h-3.5 text-brand-link" />
                        <span>
                          {pkg.days} Days / {pkg.nights} Nights
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 space-y-4">

                  <div>
                    <h2 className="font-display text-xl font-bold text-primary-ink leading-snug">
                      {pkg.title}
                    </h2>
                    <p className="text-sm text-secondary-ink mt-2 leading-relaxed">
                      {pkg.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {pkg.destinations.map((dest) => (
                      <span
                        key={dest.id}
                        className="px-2 py-0.5 rounded-tag bg-surface-alt text-[11px] text-secondary-ink border border-subtle"
                      >
                        {dest.name}
                      </span>
                    ))}
                  </div>

                  {/* Highlights */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-medium text-muted-ink uppercase tracking-wider block">
                      Featured Highlights
                    </span>
                    <ul className="space-y-1.5">
                      {pkg.highlights.map((h, i) => (
                        <li key={i} className="text-xs text-primary-ink flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-status-success flex-shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                </div>

                <div className="p-6 border-t border-subtle bg-surface-alt/40 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] text-muted-ink block uppercase font-medium">
                      Live Calculated (2 Pax)
                    </span>
                    <span className="font-display font-bold text-xl text-primary-ink">
                      ${livePrice.toLocaleString()} USD
                    </span>
                  </div>

                  {/* Progressive Enhancement Real Link for Customize (OI-A) */}
                  <Link
                    href={`/plan?package=${pkg.id}`}
                    onClick={() => handleCustomize(pkg)}
                    className="px-4 py-2.5 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-xs font-medium transition-colors flex items-center gap-1.5 min-h-[44px]"
                  >
                    <span>Customize</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
