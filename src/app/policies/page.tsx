"use client";

import React, { useState } from "react";
import { AlertCircle, FileText, Lock, RefreshCcw } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppConciergeFloat } from "@/components/layout/WhatsAppConciergeFloat";

export default function PoliciesPage() {
  const [activeTab, setActiveTab] = useState<"cancellation" | "terms" | "privacy">(
    "cancellation"
  );

  return (
    <div className="min-h-screen bg-canvas text-primary-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-4xl mx-auto w-full px-6 py-12 space-y-8 flex-1">
        <div className="text-center space-y-3">
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary-ink">
            Policies &amp; Legal Terms
          </h1>
          <p className="text-sm text-secondary-ink max-w-xl mx-auto leading-relaxed">
            Clear policies for custom Sri Lanka journeys. All cancellation rules are structured
            and managed under Sri Lanka Tourism Development Authority (SLTDA) standards.
          </p>
        </div>

        <div className="flex rounded-pill bg-surface p-1 border border-subtle text-xs font-medium max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab("cancellation")}
            className={`flex-1 py-2.5 rounded-pill transition-colors min-h-[44px] md:min-h-[36px] ${
              activeTab === "cancellation"
                ? "bg-brand-primary text-white"
                : "text-secondary-ink hover:text-primary-ink"
            }`}
          >
            Cancellation Tiers
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("terms")}
            className={`flex-1 py-2.5 rounded-pill transition-colors min-h-[44px] md:min-h-[36px] ${
              activeTab === "terms"
                ? "bg-brand-primary text-white"
                : "text-secondary-ink hover:text-primary-ink"
            }`}
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("privacy")}
            className={`flex-1 py-2.5 rounded-pill transition-colors min-h-[44px] md:min-h-[36px] ${
              activeTab === "privacy"
                ? "bg-brand-primary text-white"
                : "text-secondary-ink hover:text-primary-ink"
            }`}
          >
            Privacy &amp; Security
          </button>
        </div>

        <div className="rounded-card bg-surface border border-subtle p-6 sm:p-8 space-y-6">
          {activeTab === "cancellation" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-subtle pb-4">
                <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle text-brand-link flex items-center justify-center">
                  <RefreshCcw className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-primary-ink">
                    Cancellation &amp; Refund Policy
                  </h2>
                  <p className="text-xs text-secondary-ink">
                    Calendar Days evaluated in Asia/Colombo time
                  </p>
                </div>
              </div>

              {/* Policy Finalization Notice (User Review Item 2 & 9) */}
              <div className="p-4 rounded-panel bg-status-warning-bg border border-status-warning flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-status-warning-text shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-bold text-xs text-status-warning-text uppercase tracking-wider">
                    Notice: Terms Not Published Yet
                  </h3>
                  <p className="text-xs text-secondary-ink leading-relaxed">
                    Our cancellation terms are not published yet. Please contact us before booking.
                  </p>
                </div>
              </div>

              <p className="text-sm text-secondary-ink leading-relaxed">
                Because boutique hotels, safari track permits, and dedicated chauffeur allocations
                require advance booking, cancellation refunds are governed by calendar days prior to
                tour commencement evaluated in Asia/Colombo time.
              </p>
            </div>
          )}

          {activeTab === "terms" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-subtle pb-4">
                <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle text-brand-link flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-primary-ink">
                    Terms of Service
                  </h2>
                  <p className="text-xs text-secondary-ink">Last revised: November 2026</p>
                </div>
              </div>

              <div className="space-y-4 text-sm text-secondary-ink leading-relaxed">
                <section className="space-y-1">
                  <h3 className="font-display font-bold text-base text-primary-ink">
                    1. Authoritative Pricing
                  </h3>
                  <p>
                    All itineraries are priced in USD as the contract currency. While estimates can
                    be displayed in LKR, EUR, GBP, AUD, or INR, the binding checkout total is
                    computed authoritatively on TripToLanka servers.
                  </p>
                </section>
                <section className="space-y-1">
                  <h3 className="font-display font-bold text-base text-primary-ink">
                    2. Chauffeur Standards &amp; Fatigue Rules
                  </h3>
                  <p>
                    For your safety, private chauffeurs operate under maximum 8-hour daily driving
                    regulations. Route sequences are generated to maintain comfortable travel tempos
                    across Sri Lanka&apos;s terrain.
                  </p>
                </section>
                <section className="space-y-1">
                  <h3 className="font-display font-bold text-base text-primary-ink">
                    3. Force Majeure
                  </h3>
                  <p>
                    In the event of severe weather, train track closures, or government sanctuary
                    restrictions, TripToLanka reserves the right to reroute legs to equivalent
                    luxury boutique destinations.
                  </p>
                </section>
              </div>
            </div>
          )}

          {activeTab === "privacy" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-subtle pb-4">
                <div className="w-10 h-10 rounded-panel bg-surface-alt border border-subtle text-brand-link flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-primary-ink">
                    Privacy &amp; Data Protection
                  </h2>
                  <p className="text-xs text-secondary-ink">
                    Compliant with Sri Lanka PDPA and GDPR
                  </p>
                </div>
              </div>

              <div className="space-y-4 text-sm text-secondary-ink leading-relaxed">
                <section className="space-y-1">
                  <h3 className="font-display font-bold text-base text-primary-ink">
                    AES-256-GCM Passport Encryption
                  </h3>
                  <p>
                    Passenger passport and National Identity Card numbers submitted during Stage 4
                    manifest entry are immediately encrypted on our servers using authenticated
                    AES-256-GCM. Unencrypted documents are never exposed to browser bundles or
                    third-party trackers.
                  </p>
                </section>
                <section className="space-y-1">
                  <h3 className="font-display font-bold text-base text-primary-ink">
                    Role-Based Masking
                  </h3>
                  <p>
                    When hoteliers or vehicle partners scan your QR voucher, financial totals and
                    unneeded personal details are cryptographically masked. Partners see only the
                    logistical information required to welcome you.
                  </p>
                </section>
              </div>
            </div>
          )}
        </div>
      </main>

      <PublicFooter />
      <WhatsAppConciergeFloat />
    </div>
  );
}
