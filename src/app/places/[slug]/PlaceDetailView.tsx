"use client";

import React from "react";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useBuilderStore } from "@/lib/builder/store";
import {
  Compass,
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

import { PLACES_DATA, PlaceDetail } from "@/data/places";
export { PLACES_DATA };
export type { PlaceDetail };

export function PlaceDetailView({ slug }: { slug: string }) {
  const store = useBuilderStore();

  const place = PLACES_DATA[slug] || PLACES_DATA["sigiriya"];
  const isAlreadyAdded = store.stops.some((s) => s.destination.id === place.destinationStop.id);

  const handleAddStopAndBuild = () => {
    store.addStop(place.destinationStop);
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-5xl mx-auto w-full p-6 space-y-8 flex-1">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted">
          <Link href="/gallery" className="hover:text-ink flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Visual Guide</span>
          </Link>
          <span>/</span>
          <span className="text-ink font-semibold">{place.name}</span>
        </div>

        {/* Hero Header */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-muted/20 text-xs font-semibold text-ocean">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            <span>{place.region}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-ink">
            {place.name}
          </h1>

          <p className="text-sm sm:text-lg text-muted max-w-3xl leading-relaxed">
            {place.overview}
          </p>
        </div>

        {/* Key Logistics Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-3xl bg-surface border border-muted/20 shadow-sm text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-ocean">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-muted block text-[11px]">Distance from Airport</span>
              <span className="font-bold text-ink text-sm">
                {place.drivingDistanceBiaKm} km (~{place.drivingHoursBia}h Drive)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-gold">
              <Clock className="w-5 h-5 text-ocean" />
            </div>
            <div>
              <span className="text-muted block text-[11px]">Recommended Duration</span>
              <span className="font-bold text-ink text-sm">
                {place.recommendedStayDays} Days / {place.recommendedStayDays - 1} Nights
              </span>
            </div>
          </div>

          {/* Progressive Enhancement Real Link for Add to Tour (OI-A) */}
          <div className="flex items-center justify-end">
            {isAlreadyAdded ? (
              <span className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-semibold bg-success/20 text-success border border-success/30 flex items-center justify-center gap-2 min-h-[44px]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Stop Added to Route</span>
              </span>
            ) : (
              <Link
                href={`/plan?addDestination=${place.destinationStop.id}`}
                onClick={handleAddStopAndBuild}
                className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-semibold bg-ocean text-white hover:opacity-90 transition-all shadow-sm flex items-center justify-center gap-2 min-h-[44px]"
              >
                <Compass className="w-4 h-4" />
                <span>Add to Custom Tour Route</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Content Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* History & Culture */}
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold text-ink">Heritage &amp; Atmosphere</h2>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              {place.historyAndCulture}
            </p>

            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold text-ink uppercase tracking-wider block">
                Must-See Highlights
              </span>
              <ul className="space-y-2">
                {place.mustSeeHighlights.map((item, i) => (
                  <li key={i} className="text-xs text-ink flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-ocean flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Concierge & Insider Tips */}
          <div className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
            <h2 className="font-serif text-xl font-bold text-ink">TripToLanka Concierge Tips</h2>
            <ul className="space-y-3">
              {place.insiderTips.map((tip, i) => (
                <li key={i} className="text-xs text-muted leading-relaxed flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-gold/20 text-ink text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-muted/15">
              <div className="p-4 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                <span className="text-[11px] font-semibold text-ocean block">
                  Private Chauffeur Included
                </span>
                <p className="text-[11px] text-muted">
                  All TripToLanka tours include door-to-door air-conditioned transport with an SLTDA
                  licensed tourist chauffeur guide.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-muted/20 p-6 text-center text-xs text-muted">
        TripToLanka (Pvt) Ltd &copy; 2026. Sri Lanka DMC Engine · SLTDA Registered Operator.
      </footer>
    </div>
  );
}
