import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";
import { HeroBackgroundVideo } from "@/components/media/HeroBackgroundVideo";
import { DotGrid } from "@/components/ui/DotGrid";
import { CURATED_PACKAGES } from "@/lib/packages/data";
import { PLACES_DATA } from "@/data/places";
import {
  Sparkles,
  MapPin,
  Compass,
  ShieldCheck,
  Award,
  ArrowRight,
  Clock,
  Route,
  CheckCircle2,
} from "lucide-react";

export const metadata: Metadata = {
  title: "TripToLanka | Bespoke Sri Lanka Tours & Private Chauffeur Journeys",
  description:
    "Craft your bespoke Sri Lanka journey with instant, transparent pricing. Book private chauffeur itineraries, boutique luxury stays, and curated island experiences.",
};

const FEATURED_SLUGS = ["sigiriya", "kandy", "nuwara-eliya", "yala", "galle"] as const;

const PLACE_IMAGES: Record<string, string> = {
  sigiriya: "/images/destinations/sigiriya.jpg",
  kandy: "/images/destinations/kandy.jpg",
  "nuwara-eliya": "/images/destinations/ella.jpg",
  yala: "/images/destinations/yala.jpg",
  galle: "/images/destinations/galle.jpg",
};

export default function HomePage() {
  const featuredPlaces = FEATURED_SLUGS.map((slug) => PLACES_DATA[slug]).filter(Boolean);

  return (
    <div className="min-h-screen bg-canvas dark-atmosphere text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="flex-1">
        {/* 1. Full-Bleed Sri Lanka Hero with Liquid Glass Editorial Panel */}
        <HeroBackgroundVideo
          imageSrc="/images/hero-sri-lanka.jpg"
          className="w-full relative border-b border-subtle"
        >
          <div
            className="hidden lg:block absolute inset-0 pointer-events-none opacity-30"
            aria-hidden="true"
          >
            <DotGrid />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-6 py-16 sm:py-24 lg:py-28">
            <div className="max-w-3xl mx-auto rounded-card glass-panel p-7 sm:p-11 text-center space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill glass-pill text-xs font-medium text-brand-link">
                <Award className="w-3.5 h-3.5" />
                <span>SLTDA Licensed Destination Management Company</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight text-primary-ink leading-[1.08]">
                Craft your bespoke{" "}
                <span className="text-brand-headline">Sri Lanka</span> journey with
                instant, honest pricing.
              </h1>

              <p className="text-sm sm:text-lg text-secondary-ink max-w-2xl mx-auto leading-relaxed">
                From Bandaranaike Airport to mist-veiled highland tea estates, ancient UNESCO
                citadels, and southern coastal forts. Configure your private chauffeur vehicle,
                vetted boutique stays, and park permits in minutes.
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/plan"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-sm font-medium transition-all hover:-translate-y-0.5 shadow-md focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
                >
                  <span>Build Custom Tour</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/packages"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-pill glass-pill text-primary-ink hover:bg-surface text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
                >
                  <span>Explore Signature Journeys</span>
                </Link>
              </div>
            </div>
          </div>
        </HeroBackgroundVideo>

        {/* 2. Verified Trust & Operational Standards Strip */}
        <section className="w-full border-b border-subtle bg-surface/80 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-secondary-ink">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-brand-link" />
              <span className="font-medium text-primary-ink">
                SLTDA License: SLTDA/SQA/PRO/01294
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand-link" />
              <span>Direct Contracted Hoteliers &amp; Verified Chauffeurs</span>
            </div>
            <div className="flex items-center gap-2">
              <Route className="w-4 h-4 text-brand-link" />
              <span>Real Road-Distance OSRM Routing &amp; Capacity Checks</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-link" />
              <span>24/7 Island Concierge Support</span>
            </div>
          </div>
        </section>

        {/* 3. Signature Circuits Preview with Photography + Liquid Glass Cards */}
        <section className="max-w-7xl mx-auto px-6 py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-brand-link">
                Curated Itineraries
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary-ink">
                Signature Sri Lanka Circuits
              </h2>
              <p className="text-sm text-secondary-ink max-w-2xl">
                Start with a proven island route and customize stops, hotel tiers, or chauffeur
                vehicles in the interactive builder.
              </p>
            </div>
            <Link
              href="/packages"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-link hover:underline shrink-0"
            >
              <span>View all circuits</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CURATED_PACKAGES.map((pkg) => (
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
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-pill glass-pill text-primary-ink font-medium">
                        {pkg.category}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill glass-pill text-primary-ink font-medium">
                        <Clock className="w-3.5 h-3.5 text-brand-link" />
                        {pkg.days}D / {pkg.nights}N
                      </span>
                    </div>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="space-y-2">
                      <h3 className="font-display text-xl font-bold text-primary-ink">
                        {pkg.title}
                      </h3>
                      <p className="text-sm text-secondary-ink leading-relaxed">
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

                    <ul className="space-y-1.5 pt-2 border-t border-subtle">
                      {pkg.highlights.slice(0, 3).map((hl) => (
                        <li
                          key={hl}
                          className="flex items-center gap-2 text-xs text-secondary-ink"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0" />
                          <span>{hl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-6 pb-6">
                  <Link
                    href="/packages"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-pill border border-controls bg-surface-alt hover:bg-surface text-primary-ink text-xs font-medium transition-colors min-h-[44px]"
                  >
                    <span>Inspect Pricing &amp; Customize</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Destination Visual Guides with Real Photography */}
        <section className="w-full border-y border-subtle bg-surface-alt/40 py-16">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="text-[11px] font-medium uppercase tracking-wider text-brand-link">
                  Destination Guides
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary-ink">
                  Explore Sri Lanka&apos;s Key Stops
                </h2>
                <p className="text-sm text-secondary-ink max-w-2xl">
                  Review real driving times from Bandaranaike Airport, recommended stay lengths,
                  and signature excursions before adding stops to your route.
                </p>
              </div>
              <Link
                href="/gallery"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-link hover:underline shrink-0"
              >
                <span>Open full visual guide</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {featuredPlaces.map((place) => (
                <Link
                  key={place.slug}
                  href={`/places/${place.slug}`}
                  className="group rounded-card glass-card overflow-hidden flex flex-col justify-between focus:outline-none focus:ring-2 focus:ring-brand-focus"
                >
                  <div>
                    <div className="relative h-36 w-full overflow-hidden">
                      <Image
                        src={PLACE_IMAGES[place.slug] || "/images/destinations/sigiriya.jpg"}
                        alt={place.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 20vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-pill glass-pill text-[10px] font-medium text-primary-ink">
                        {place.region}
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h3 className="font-display text-base font-bold text-primary-ink group-hover:text-brand-link transition-colors">
                        {place.name}
                      </h3>
                      <p className="text-xs text-secondary-ink line-clamp-3 leading-relaxed">
                        {place.overview}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-3 border-t border-subtle flex items-center justify-between text-[11px] text-muted-ink">
                    <span>
                      {place.drivingDistanceBiaKm} km &middot; ~{place.drivingHoursBia}h from BIA
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-brand-link group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Three Operational Pillars */}
        <section className="max-w-7xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-card glass-card space-y-3">
              <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
                <Compass className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-primary-ink">
                Place-First Route Architect
              </h3>
              <p className="text-sm text-secondary-ink leading-relaxed">
                Automatically orders stops along the island road network, computes realistic
                driving durations, and flags high-transit legs before you book.
              </p>
            </div>

            <div className="p-6 rounded-card glass-card space-y-3">
              <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-primary-ink">
                Transparent Contract Pricing
              </h3>
              <p className="text-sm text-secondary-ink leading-relaxed">
                Deterministic pricing for private vehicles, boutique rooms, seasonal rates, and
                government park permits. Zero hidden surcharges or surprise commissions.
              </p>
            </div>

            <div className="p-6 rounded-card glass-card space-y-3">
              <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
                <MapPin className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-primary-ink">
                Verified Fleet &amp; Hoteliers
              </h3>
              <p className="text-sm text-secondary-ink leading-relaxed">
                Direct partner dispatch with cryptographic QR vouchers honored at hotel
                check-ins, safari checkpoints, and Sri Lanka Railways stations.
              </p>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
