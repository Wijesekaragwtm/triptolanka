import React from "react";
import Link from "next/link";
import { ShieldCheck, Phone, Mail, ArrowRight } from "lucide-react";
import { QuickVoucherLookup } from "@/components/voucher/QuickVoucherLookup";
import { BRAND } from "@/config/brand";

export function PublicFooter() {
  return (
    <footer className="w-full border-t border-subtle bg-surface">
      <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
        {/* Voucher Verification & Concierge Band */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 p-6 rounded-card bg-surface-alt border border-subtle">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-brand-link">
              <ShieldCheck className="w-4 h-4" />
              <span>Cryptographic QR &amp; Dispatch Verification</span>
            </div>
            <h2 className="font-display font-bold text-lg text-primary-ink">
              Already Booked with {BRAND.shortName}?
            </h2>
            <p className="text-sm text-secondary-ink max-w-xl">
              Enter your booking reference to verify your live itinerary voucher, hotel
              confirmations, and assigned chauffeur details.
            </p>
          </div>
          <QuickVoucherLookup />
        </div>

        {/* Multi-column Editorial Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-pill bg-brand-primary" aria-hidden="true" />
              <span className="font-display font-bold text-base text-primary-ink">
                {BRAND.displayName}
              </span>
            </div>
            <p className="text-xs text-secondary-ink leading-relaxed">
              {BRAND.taglinePlaceholder} Licensed Sri Lanka Destination Management Company
              (SLTDA/SQA/PRO/01294).
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-ink">
              Plan &amp; Explore
            </div>
            <ul className="space-y-2 text-xs text-secondary-ink">
              <li>
                <Link href="/plan" className="hover:text-primary-ink transition-colors inline-flex items-center gap-1">
                  <span>Custom Route Builder</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </li>
              <li>
                <Link href="/packages" className="hover:text-primary-ink transition-colors">
                  Curated Journeys
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-primary-ink transition-colors">
                  Destination Visual Guide
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-ink">
              Portals &amp; Governance
            </div>
            <ul className="space-y-2 text-xs text-secondary-ink">
              <li>
                <Link href="/auth/sign-in" className="hover:text-primary-ink transition-colors">
                  Traveler &amp; Partner Sign In
                </Link>
              </li>
              <li>
                <Link href="/auth/sign-up" className="hover:text-primary-ink transition-colors">
                  Join as Hotel, Fleet, or Creator Partner
                </Link>
              </li>
              <li>
                <Link href="/policies" className="hover:text-primary-ink transition-colors">
                  Cancellation, Refunds &amp; Policies
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-ink">
              24/7 Island Concierge
            </div>
            <ul className="space-y-2 text-xs text-secondary-ink">
              <li className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-brand-link" />
                <span>{BRAND.supportPhone}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-brand-link" />
                <span>{BRAND.supportEmail}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Strip */}
        <div className="pt-6 border-t border-subtle flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-ink">
          <span>
            {BRAND.displayName} &copy; 2026 &middot; Sri Lanka DMC ERP &amp; Bespoke Journeys
          </span>
          <span>SLTDA License: SLTDA/SQA/PRO/01294</span>
        </div>
      </div>
    </footer>
  );
}
