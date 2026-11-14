"use client";

import React, { useState } from "react";
import { AlertCircle, FileText, Lock, RefreshCcw } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function PoliciesPage() {
  const [activeTab, setActiveTab] = useState<"cancellation" | "terms" | "privacy">("cancellation");

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-4xl mx-auto w-full p-6 space-y-8 flex-1">
        <div className="text-center space-y-2 pt-4">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold">Policies & Legal Terms</h1>
          <p className="text-xs text-muted max-w-lg mx-auto">
            Transparent guarantees for custom Sri Lanka journeys. All cancellation rules are deterministic and managed under Sri Lanka Tourism Development Authority (SLTDA) standards.
          </p>
        </div>

        <div className="flex rounded-2xl bg-surface p-1 border border-muted/20 text-xs font-semibold max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab("cancellation")}
            className={`flex-1 py-2.5 rounded-xl transition-all ${
              activeTab === "cancellation" ? "bg-ocean text-white shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Cancellation Tiers
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("terms")}
            className={`flex-1 py-2.5 rounded-xl transition-all ${
              activeTab === "terms" ? "bg-ocean text-white shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("privacy")}
            className={`flex-1 py-2.5 rounded-xl transition-all ${
              activeTab === "privacy" ? "bg-ocean text-white shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Privacy & Security
          </button>
        </div>

        <div className="rounded-3xl bg-surface border border-muted/20 p-8 shadow-sm space-y-6">
          {activeTab === "cancellation" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-muted/15 pb-4">
                <div className="w-10 h-10 rounded-xl bg-ocean/10 text-ocean flex items-center justify-center">
                  <RefreshCcw className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold">Cancellation & Refund Policy</h2>
                  <p className="text-xs text-muted">Blueprint §4.3 & THE SPEC §6.5 (Calendar Days in Asia/Colombo)</p>
                </div>
              </div>

              {/* Policy Finalization Notice (User Review Item 2 & 9) */}
              <div className="p-4 rounded-2xl bg-gold/15 border border-gold/30 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-bold text-xs text-ink uppercase tracking-wider">Notice: Terms Not Published Yet</h3>
                  <p className="text-xs text-muted leading-relaxed">
                    Our cancellation terms are not published yet. Please contact us before booking.
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted leading-relaxed">
                Because boutique hotels, safari track permits, and dedicated chauffeur allocations require advance booking, cancellation refunds are governed by calendar days prior to tour commencement evaluated in Asia/Colombo time. For TripToLanka-initiated cancellations or force majeure events, 100% of all funds received are refunded.
              </p>
            </div>
          )}

          {activeTab === "terms" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-muted/15 pb-4">
                <div className="w-10 h-10 rounded-xl bg-ocean/10 text-ocean flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold">Terms of Service</h2>
                  <p className="text-xs text-muted">Last revised: November 2026</p>
                </div>
              </div>

              <div className="space-y-4 text-xs text-muted leading-relaxed">
                <section className="space-y-1">
                  <h3 className="font-bold text-sm text-ink">1. Authoritative Pricing</h3>
                  <p>
                    All itineraries are priced in USD as the contract currency. While estimates can be displayed in LKR, EUR, GBP, AUD, or INR, the binding checkout total is computed authoritatively on TripToLanka servers.
                  </p>
                </section>
                <section className="space-y-1">
                  <h3 className="font-bold text-sm text-ink">2. Chauffeur Standards & Fatigue Rules</h3>
                  <p>
                    For your safety, private chauffeurs operate under maximum 8-hour daily driving regulations. Route sequences are generated to maintain comfortable travel tempos across Sri Lanka&apos;s terrain.
                  </p>
                </section>
                <section className="space-y-1">
                  <h3 className="font-bold text-sm text-ink">3. Force Majeure</h3>
                  <p>
                    In the event of severe weather, train track closures, or government sanctuary restrictions, TripToLanka reserves the right to reroute legs to equivalent luxury boutique destinations.
                  </p>
                </section>
              </div>
            </div>
          )}

          {activeTab === "privacy" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-b border-muted/15 pb-4">
                <div className="w-10 h-10 rounded-xl bg-ocean/10 text-ocean flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold">Privacy & Data Protection</h2>
                  <p className="text-xs text-muted">Compliant with Sri Lanka PDPA and GDPR</p>
                </div>
              </div>

              <div className="space-y-4 text-xs text-muted leading-relaxed">
                <section className="space-y-1">
                  <h3 className="font-bold text-sm text-ink">AES-256-GCM Passport Encryption</h3>
                  <p>
                    Passenger passport and National Identity Card numbers submitted during Stage 4 manifest entry are immediately encrypted on our servers using authenticated AES-256-GCM. Unencrypted documents are never exposed to browser bundles or third-party trackers.
                  </p>
                </section>
                <section className="space-y-1">
                  <h3 className="font-bold text-sm text-ink">Role-Based Masking</h3>
                  <p>
                    When hoteliers or vehicle partners scan your QR voucher, financial totals and unneeded personal details are cryptographically masked. Partners see only the logistical information required to welcome you.
                  </p>
                </section>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-muted/20 p-6 text-center text-xs text-muted">
        TripToLanka Legal & Compliance &copy; 2026. Sri Lanka DMC Engine.
      </footer>
    </div>
  );
}
