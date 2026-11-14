import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { HeroBackgroundVideo } from "@/components/media/HeroBackgroundVideo";
import { QuickVoucherLookup } from "@/components/voucher/QuickVoucherLookup";
import { Sparkles, MapPin, Compass, ShieldCheck, Award, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "TripToLanka | Bespoke Sri Lanka Tours & Private Chauffeur Journeys",
  description:
    "Craft your bespoke Sri Lanka journey with instant, transparent pricing. Book private chauffeur itineraries, boutique luxury stays, and curated island experiences.",
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-pearl text-ink selection:bg-gold selection:text-ink transition-colors flex flex-col justify-between">
      {/* Shared Public Header with Navigation & Theme Toggle */}
      <PublicHeader />

      {/* Hero Section with Ambient Background Video & Fallback */}
      <HeroBackgroundVideo
        videoSrc="/media/hero-video.mp4"
        className="w-full flex-1 flex flex-col items-center justify-center px-6 py-16 sm:py-24"
      >
        <div className="relative flex flex-col items-center text-center max-w-3xl space-y-6 mx-auto">
          {/* Official License & Luxury Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface/90 backdrop-blur-md shadow-sm border border-muted/20 text-xs font-semibold text-ocean">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            <span>Sri Lanka Tourism Development Authority (SLTDA) Licensed DMC</span>
          </div>

          {/* Luxury Fraunces Serif Heading */}
          <h1 className="font-serif text-3xl sm:text-5xl md:text-6xl font-normal tracking-tight text-ink leading-[1.15]">
            Craft your bespoke Sri Lanka journey with instant, honest pricing.
          </h1>

          {/* Refined Tourist-Centric Description */}
          <p className="text-sm sm:text-lg text-muted max-w-2xl leading-relaxed">
            From Bandaranaike Airport to mist-veiled highland tea estates, ancient UNESCO citadels,
            and golden southern shores. Choose your private chauffeur vehicle, handpicked boutique
            stays, and scenic excursions in minutes.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <Link
              href="/plan"
              className="px-7 py-3.5 rounded-full bg-ocean text-pearl dark:text-ink font-semibold hover:opacity-95 transition-all shadow-md focus:outline-none focus:ring-2 focus:ring-ocean focus:ring-offset-2 flex items-center gap-2"
            >
              <span>Build Custom Tour</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/packages"
              className="px-7 py-3.5 rounded-full bg-surface/90 backdrop-blur-sm text-ink border border-muted/30 font-semibold hover:bg-pearl transition-all shadow-sm"
            >
              Explore Signature Journeys
            </Link>
          </div>
        </div>
      </HeroBackgroundVideo>

      {/* Trust & Accreditations Banner */}
      <section className="w-full border-y border-muted/15 bg-surface/60 backdrop-blur-sm py-4 px-6">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-gold" />
            <span className="font-medium text-ink">SLTDA License No: SLTDA/SQA/PRO/01294</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-ocean" />
            <span>Verified Local Chauffeur Guides & Direct Contracted Hoteliers</span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gold" />
            <span>24/7 Island Concierge via WhatsApp</span>
          </div>
        </div>
      </section>

      {/* Feature Pillar Badges */}
      <section className="w-full max-w-5xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-surface border border-muted/15 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-ocean">
              <Compass className="w-5 h-5" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-ink">Bespoke Route Architect</h2>
            <p className="text-sm text-muted leading-relaxed">
              Curate multi-day itineraries designed around realistic driving distances, scenic
              mountain railways, and unhurried activity rhythms across Sri Lanka.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-surface border border-muted/15 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-gold">
              <ShieldCheck className="w-5 h-5 text-ocean" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-ink">Transparent Contract Pricing</h2>
            <p className="text-sm text-muted leading-relaxed">
              Real-time calculations for private vehicles, boutique rooms, and national park
              permits. No hidden surcharges, no surprise driver commissions.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-surface border border-muted/15 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-ocean">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-ink">Verified Fleet & Hoteliers</h2>
            <p className="text-sm text-muted leading-relaxed">
              Direct partner dispatch with cryptographic QR vouchers honored instantly at hotel
              check-ins, safari checkpoints, and mountain train stations.
            </p>
          </div>
        </div>
      </section>

      {/* Voucher Verification Quick Access & Footer */}
      <footer className="w-full border-t border-muted/20 bg-surface/40 pt-10 pb-8 px-6">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 p-6 rounded-2xl bg-pearl border border-muted/20 shadow-sm">
            <div className="space-y-1 text-center md:text-left">
              <h3 className="font-serif font-bold text-base text-ink">Already Booked with Us?</h3>
              <p className="text-xs text-muted">
                Verify your official cryptographic itinerary voucher and live driver assignment.
              </p>
            </div>
            <QuickVoucherLookup />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted pt-4 border-t border-muted/15">
            <span>
              TripToLanka (Pvt) Ltd &copy; 2026. Destination Management Company · Licensed by Sri Lanka
              Tourism Development Authority.
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/policies" className="hover:text-ink underline">
                Policies & Terms
              </Link>
              <Link href="/auth/sign-in" className="hover:text-ink underline">
                Partner & Staff Login
              </Link>
              <Link href="/auth/sign-up" className="hover:text-ink underline">
                Join as Partner
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
