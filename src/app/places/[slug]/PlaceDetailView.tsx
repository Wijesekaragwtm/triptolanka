"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";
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

const PLACE_HERO_IMAGES: Record<string, string> = {
  sigiriya: "/images/destinations/sigiriya.jpg",
  kandy: "/images/destinations/kandy.jpg",
  "nuwara-eliya": "/images/destinations/ella.jpg",
  yala: "/images/destinations/yala.jpg",
  galle: "/images/destinations/galle.jpg",
};

export function PlaceDetailView({ slug }: { slug: string }) {
  const store = useBuilderStore();

  const place = PLACES_DATA[slug] || PLACES_DATA["sigiriya"];
  const isAlreadyAdded = store.stops.some((s) => s.destination.id === place.destinationStop.id);

  const handleAddStopAndBuild = () => {
    store.addStop(place.destinationStop);
  };

  return (
    <div className="min-h-screen bg-canvas dark-atmosphere text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-5xl mx-auto w-full px-6 py-10 space-y-8 flex-1">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-secondary-ink">
          <Link href="/gallery" className="hover:text-primary-ink flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Visual Guide</span>
          </Link>
          <span>/</span>
          <span className="text-primary-ink font-medium">{place.name}</span>
        </div>

        {/* Hero Header with Photography */}
        <div className="relative rounded-card overflow-hidden border border-subtle min-h-[280px] sm:min-h-[340px] flex items-end">
          <Image
            src={PLACE_HERO_IMAGES[slug] || "/images/destinations/sigiriya.jpg"}
            alt={place.name}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/70 to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 p-6 sm:p-8 space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill glass-pill text-xs font-medium text-brand-link">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{place.region}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary-ink">
              {place.name}
            </h1>

            <p className="text-sm sm:text-base text-secondary-ink leading-relaxed">
              {place.overview}
            </p>
          </div>
        </div>

        {/* Key Logistics Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-card glass-card text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-muted-ink block text-[11px]">Distance from Airport</span>
              <span className="font-bold text-primary-ink text-sm">
                {place.drivingDistanceBiaKm} km (~{place.drivingHoursBia}h Drive)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-muted-ink block text-[11px]">Recommended Duration</span>
              <span className="font-bold text-primary-ink text-sm">
                {place.recommendedStayDays} {place.recommendedStayDays === 1 ? "Day" : "Days"} /{" "}
                {place.recommendedStayDays - 1}{" "}
                {place.recommendedStayDays - 1 === 1 ? "Night" : "Nights"}
              </span>
            </div>
          </div>

          {/* Progressive Enhancement Real Link for Add to Tour (OI-A) */}
          <div className="flex items-center justify-end">
            {isAlreadyAdded ? (
              <span className="w-full sm:w-auto px-5 py-2.5 rounded-pill text-xs font-medium bg-status-success-bg text-status-success-text border border-status-success flex items-center justify-center gap-2 min-h-[44px]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Stop Added to Route</span>
              </span>
            ) : (
              <Link
                href={`/plan?addDestination=${place.destinationStop.id}`}
                onClick={handleAddStopAndBuild}
                className="w-full sm:w-auto px-5 py-2.5 rounded-btn text-xs font-medium bg-brand-primary hover:bg-brand-hover text-white transition-colors flex items-center justify-center gap-2 min-h-[44px]"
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
            <h2 className="font-display text-2xl font-bold text-primary-ink">
              Heritage &amp; Atmosphere
            </h2>
            <p className="text-sm text-secondary-ink leading-relaxed">
              {place.historyAndCulture}
            </p>

            <div className="space-y-2.5 pt-2">
              <span className="text-[11px] font-medium text-muted-ink uppercase tracking-wider block">
                Must-See Highlights
              </span>
              <ul className="space-y-2">
                {place.mustSeeHighlights.map((item, i) => (
                  <li key={i} className="text-sm text-primary-ink flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-status-success flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Concierge & Insider Tips */}
          <div className="p-6 rounded-card bg-surface border border-subtle space-y-4">
            <h2 className="font-display text-xl font-bold text-primary-ink">
              TripToLanka Concierge Tips
            </h2>
            <ul className="space-y-3">
              {place.insiderTips.map((tip, i) => (
                <li key={i} className="text-sm text-secondary-ink leading-relaxed flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-pill bg-surface-alt border border-subtle text-brand-link text-[11px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-subtle">
              <div className="p-4 rounded-panel bg-surface-alt border border-subtle space-y-1">
                <span className="text-xs font-medium text-brand-link block">
                  Private Chauffeur Included
                </span>
                <p className="text-xs text-secondary-ink">
                  All TripToLanka tours include door-to-door air-conditioned transport with an SLTDA
                  licensed tourist chauffeur guide.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
