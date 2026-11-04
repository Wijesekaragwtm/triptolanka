import React, { memo } from "react";

export type SafariPresetId = "big-cats" | "wildlife-coast" | "ceylon-loop";

export interface SafariPresetItem {
  id: SafariPresetId;
  label: string;
  badge: string;
  days: number;
  stops: string;
  priceEstimate: string;
}

export const CURATED_PRESETS: SafariPresetItem[] = [
  {
    id: "big-cats",
    label: "3-Day Big Cats",
    badge: "Most Popular",
    days: 3,
    stops: "Udawalawe + Yala",
    priceEstimate: "From $945",
  },
  {
    id: "wildlife-coast",
    label: "5-Day Wildlife & Coast",
    badge: "Signature",
    days: 5,
    stops: "Udawalawe + Yala + Mirissa",
    priceEstimate: "From $1,420",
  },
  {
    id: "ceylon-loop",
    label: "7-Day Ceylon Loop",
    badge: "All-Inclusive",
    days: 7,
    stops: "Sigiriya + Kandy + Yala + Mirissa",
    priceEstimate: "From $2,180",
  },
];

export interface HeroQuickStartProps {
  activePresetId?: SafariPresetId | null;
  onSelectPreset: (presetId: SafariPresetId) => void;
  onExplorePackages: () => void;
  onCustomizeSafari: () => void;
}

export const HeroQuickStart = memo(function HeroQuickStart({
  activePresetId = "big-cats",
  onSelectPreset,
  onExplorePackages,
  onCustomizeSafari,
}: HeroQuickStartProps) {
  return (
    <section className="relative z-10 flex flex-col items-center justify-center min-h-[72vh] px-4 pt-10 pb-8 text-center sm:px-6 lg:px-8 max-w-5xl mx-auto">
      {/* Top Location Pill */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-safari-card/80 border border-safari-gold/25 backdrop-blur-md mb-6 shadow-sm">
        <span className="w-2 h-2 rounded-full bg-safari-gold animate-pulse" />
        <span className="text-xs font-semibold tracking-wider uppercase text-safari-gold">
          Private Expeditions in Sri Lanka
        </span>
      </div>

      {/* Main 2-Line Headline in Modern Sans */}
      <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white max-w-4xl leading-[1.12]">
        Bespoke Wildlife Safaris &amp;
        <span className="block mt-1 sm:mt-2 text-transparent bg-clip-text bg-gradient-to-r from-safari-gold via-safari-goldLight to-safari-gold">
          Luxury Ceylon Expeditions
        </span>
      </h1>

      {/* Value Proposition Subtext */}
      <p className="mt-4 sm:mt-5 text-base sm:text-lg lg:text-xl text-safari-goldLight/90 max-w-2xl font-normal leading-relaxed">
        Private naturalist game drives, five-star boutique lodges, and dedicated chauffeured travel across Sri Lanka.
      </p>

      {/* Primary Action Buttons */}
      <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto">
        <button
          type="button"
          onClick={onCustomizeSafari}
          className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-safari-gold text-safari-dark font-bold text-sm tracking-wide uppercase transition-all duration-200 hover:bg-safari-goldLight hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-safari-gold/20 flex items-center justify-center gap-2"
        >
          <span>Customize Your Safari</span>
          <span aria-hidden="true">&rarr;</span>
        </button>

        <button
          type="button"
          onClick={onExplorePackages}
          className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-safari-card/70 hover:bg-safari-card text-white border border-safari-gold/30 hover:border-safari-gold/60 font-semibold text-sm tracking-wide uppercase transition-all duration-200 backdrop-blur-md"
        >
          Explore Curated Packages
        </button>
      </div>

      {/* 1-Tap Curated Route Pills: 10-Second Discovery Funnel */}
      <div className="mt-8 sm:mt-10 w-full max-w-3xl">
        <div className="text-xs font-medium uppercase tracking-wider text-safari-goldLight/70 mb-3 flex items-center justify-center gap-2">
          <span>Instant Start Curated Itineraries</span>
          <span className="text-[10px] bg-safari-gold/20 text-safari-gold px-2 py-0.5 rounded-full font-semibold">1-Tap</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {CURATED_PRESETS.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`relative group text-left p-3.5 rounded-xl border transition-all duration-200 backdrop-blur-md flex flex-col justify-between ${
                  isSelected
                    ? "bg-safari-card border-safari-gold shadow-md shadow-safari-gold/15 ring-1 ring-safari-gold"
                    : "bg-safari-card/60 hover:bg-safari-card/90 border-safari-border hover:border-safari-gold/40"
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`text-sm font-bold ${isSelected ? "text-safari-gold" : "text-white group-hover:text-safari-gold"}`}>
                    {preset.label}
                  </span>
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-safari-gold/15 text-safari-gold">
                    {preset.badge}
                  </span>
                </div>
                <div className="text-xs text-safari-goldLight/75 mb-2 truncate">
                  {preset.stops}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-safari-border/40 text-xs">
                  <span className="text-white/60">{preset.days} Days</span>
                  <span className="font-bold text-safari-gold tabular-nums">{preset.priceEstimate}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Department of Wildlife Conservation (DWC) Trust Metrics Strip */}
      <div className="mt-8 sm:mt-10 pt-5 border-t border-safari-border/30 w-full max-w-4xl">
        <div className="flex flex-wrap items-center justify-center gap-y-2 gap-x-5 sm:gap-x-8 text-xs text-safari-goldLight/80">
          <div className="flex items-center gap-1.5">
            <span className="text-safari-gold font-bold">★ 4.9/5</span>
            <span>Verified Guest Rating</span>
          </div>
          <span className="hidden sm:inline text-safari-border">•</span>
          <div className="flex items-center gap-1.5">
            <span className="text-safari-gold">✓</span>
            <span>100% Private Naturalist Game Drives</span>
          </div>
          <span className="hidden sm:inline text-safari-border">•</span>
          <div className="flex items-center gap-1.5">
            <span className="text-safari-gold">✓</span>
            <span>DWC Wildlife Sanctuary Permits</span>
          </div>
          <span className="hidden sm:inline text-safari-border">•</span>
          <div className="flex items-center gap-1.5">
            <span className="text-safari-gold">✓</span>
            <span>24/7 Dedicated Chauffeur Concierge</span>
          </div>
        </div>
      </div>
    </section>
  );
});
