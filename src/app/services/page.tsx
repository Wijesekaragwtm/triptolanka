import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";
import { Car, Building2, Train, Ticket, QrCode, Headphones, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Services | TripToLanka Private Fleet, Stays & Concierge",
  description:
    "Explore TripToLanka's end-to-end Sri Lanka travel services: private chauffeur vehicles, boutique stays, scenic railway saloon tickets, and park permits.",
};

const SERVICES = [
  {
    title: "Private Chauffeur Fleet",
    description:
      "Air-conditioned sedans, luxury vans, 4x4 safari jeeps, and coaches with SLTDA-verified chauffeur guides and dynamic seat/luggage validation.",
    icon: Car,
  },
  {
    title: "Curated Boutique Stays",
    description:
      "Handpicked heritage, eco-luxury, and coastal properties with automatic room allocation and meal plans (BB, HB, FB).",
    icon: Building2,
  },
  {
    title: "Scenic Highland Railway & Luggage Transfer",
    description:
      "30-day advance observation saloon ticketing for Kandy–Ella legs paired with seamless chauffeur baggage relocation to your arrival station.",
    icon: Train,
  },
  {
    title: "Wildlife & Heritage Permits",
    description:
      "Transparent pass-through DWC national park fees, 4x4 safari jeeps, and Central Cultural Fund tickets with zero hidden markups.",
    icon: Ticket,
  },
  {
    title: "Cryptographic QR Vouchers",
    description:
      "Tamper-proof HMAC-signed vouchers and offline-ready tour manifests for zero-signal national park checkpoints.",
    icon: QrCode,
  },
  {
    title: "24/7 Island Concierge & SOS",
    description:
      "Live WhatsApp concierge, mid-tour backup vehicle/hotel reassignment, and instant 1912 Tourist Police & 1990 Ambulance access.",
    icon: Headphones,
  },
];

export default function ServicesPage() {
  return (
    <div className="min-h-screen bg-canvas dark-atmosphere text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-6xl mx-auto w-full px-6 py-14 space-y-12 flex-1">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-pill glass-pill text-xs font-medium text-brand-link">
            <span>End-to-End DMC Operations</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary-ink">
            Our Sri Lanka Travel Services
          </h1>
          <p className="text-sm sm:text-base text-secondary-ink leading-relaxed">
            Every component of your Sri Lanka itinerary is coordinated, priced transparently, and
            dispatched directly to verified local partners.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <article key={svc.title} className="p-6 rounded-card glass-card space-y-3">
                <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle flex items-center justify-center text-brand-link">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-bold text-primary-ink">{svc.title}</h2>
                <p className="text-sm text-secondary-ink leading-relaxed">{svc.description}</p>
              </article>
            );
          })}
        </div>

        <div className="text-center flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/plan"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-sm font-medium transition-all min-h-[44px]"
          >
            <span>Build Custom Tour</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/packages"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-pill glass-pill text-primary-ink hover:bg-surface text-sm font-medium transition-all min-h-[44px]"
          >
            <span>Browse Tours</span>
          </Link>
        </div>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
