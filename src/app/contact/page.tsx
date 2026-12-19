import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";
import { Phone, Mail, MessageCircle, MapPin, ArrowRight } from "lucide-react";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Contact TripToLanka | 24/7 Sri Lanka Concierge",
  description:
    "Reach the TripToLanka 24/7 concierge team via WhatsApp, phone, or email for custom itineraries, airport pickups, and partner inquiries.",
};

export default function ContactPage() {
  const digits = BRAND.supportPhone.replace(/[^0-9]/g, "");
  const whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(
    `Hello ${BRAND.displayName} Concierge, I have a question about a Sri Lanka tour.`
  )}`;

  return (
    <div className="min-h-screen bg-canvas dark-atmosphere text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-5xl mx-auto w-full px-6 py-14 space-y-10 flex-1">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill glass-pill text-xs font-medium text-brand-link">
            <span>24/7 Island Operations</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary-ink">
            Contact {BRAND.shortName}
          </h1>
          <p className="text-sm sm:text-base text-secondary-ink leading-relaxed">
            Speak directly with our Sri Lanka operations desk for custom route advice, group
            bookings, or partner onboarding.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-card glass-card space-y-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <MessageCircle className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-primary-ink">WhatsApp Concierge</h2>
            <p className="text-sm text-secondary-ink">
              Fastest response for live flight updates, custom stops, and chauffeur coordination.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-link hover:underline"
            >
              <span>Message on WhatsApp</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-6 rounded-card glass-card space-y-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <Phone className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-primary-ink">Operations Hotline</h2>
            <p className="text-sm text-secondary-ink">
              Direct phone support for arrivals at Bandaranaike International Airport (BIA).
            </p>
            <p className="text-sm font-mono font-medium text-primary-ink">{BRAND.supportPhone}</p>
          </div>

          <div className="p-6 rounded-card glass-card space-y-3">
            <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
              <Mail className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-primary-ink">Email Desk</h2>
            <p className="text-sm text-secondary-ink">
              For corporate travel, travel agent partnerships, and formal invoices.
            </p>
            <p className="text-sm font-mono font-medium text-primary-ink">{BRAND.supportEmail}</p>
          </div>
        </div>

        <section className="rounded-card glass-panel p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-brand-link shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-primary-ink">
                Ready to price your own route?
              </h2>
              <p className="text-xs text-secondary-ink">
                Use the interactive Route Builder to get an instant itemized USD/LKR/EUR quote.
              </p>
            </div>
          </div>
          <Link
            href="/plan"
            className="px-5 py-2.5 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-xs font-medium transition-colors shrink-0 min-h-[44px] flex items-center gap-1.5"
          >
            <span>Open Route Builder</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
