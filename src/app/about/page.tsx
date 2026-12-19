import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";
import { Award, ShieldCheck, Compass, MapPin, ArrowRight } from "lucide-react";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "About TripToLanka | Licensed Sri Lanka DMC",
  description:
    "Learn about TripToLanka, an SLTDA-licensed Destination Management Company delivering transparent pricing and bespoke chauffeur journeys across Sri Lanka.",
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-canvas dark-atmosphere text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-5xl mx-auto w-full px-6 py-14 space-y-12 flex-1">
        <section className="rounded-card glass-panel p-8 sm:p-10 space-y-5 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill glass-pill text-xs font-medium text-brand-link">
            <Award className="w-3.5 h-3.5" />
            <span>SLTDA Licensed DMC · SLTDA/SQA/PRO/01294</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary-ink">
            About {BRAND.displayName}
          </h1>
          <p className="text-sm sm:text-base text-secondary-ink max-w-2xl mx-auto leading-relaxed">
            {BRAND.taglinePlaceholder} We connect international and local travelers directly with
            vetted Sri Lankan chauffeur guides, boutique hoteliers, and statutory wildlife &amp;
            heritage access—without opaque markups.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-card glass-card space-y-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <Compass className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-primary-ink">
              Place-First Engineering
            </h2>
            <p className="text-sm text-secondary-ink leading-relaxed">
              Every itinerary is ordered along Sri Lanka&apos;s road network with real OSRM driving
              times and fatigue checks so you spend your days exploring, not backtracking.
            </p>
          </div>

          <div className="p-6 rounded-card glass-card space-y-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-primary-ink">
              Verified Direct Partners
            </h2>
            <p className="text-sm text-secondary-ink leading-relaxed">
              Hoteliers and fleet operators verify SLTDA credentials, configure exact tourist seat
              capacities, and confirm bookings directly with cryptographic QR vouchers.
            </p>
          </div>

          <div className="p-6 rounded-card glass-card space-y-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-primary-ink">
              24/7 Island Support
            </h2>
            <p className="text-sm text-secondary-ink leading-relaxed">
              From BIA airport arrival to scenic train observation saloons and national park
              checkpoints, our operations team monitors every leg live.
            </p>
          </div>
        </section>

        <div className="text-center">
          <Link
            href="/plan"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-sm font-medium transition-all min-h-[44px]"
          >
            <span>Start Planning Your Journey</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
