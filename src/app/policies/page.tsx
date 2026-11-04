"use client";

import React, { useState } from "react";
import { FileText, Lock, RefreshCcw } from "lucide-react";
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
                  <h2 className="font-serif text-xl font-bold">Dynamic Tiered Cancellation Policy</h2>
                  <p className="text-xs text-muted">Blueprint §4.10 & SPEC §8.3</p>
                </div>
              </div>

              <p className="text-xs text-muted leading-relaxed">
                Because boutique hotels and private wildlife permits in Sri Lanka require advance, non-refundable deposits, our automated refund schedule is governed by calendar days prior to tour commencement in Asia/Colombo time:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-ink">60+ Days Prior</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-success/15 text-success font-bold text-xs">
                      95% Refund
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    Full tour refund minus a 5% administrative and card payment gateway processing fee.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-ink">30 to 59 Days Prior</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-ocean/15 text-ocean font-bold text-xs">
                      70% Refund
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    70% of total tour funds refunded. Accommodations are released back to boutique partner inventory.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-ink">15 to 29 Days Prior</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-gold/20 text-ink font-bold text-xs">
                      40% Refund
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    40% of total tour funds refunded. Chauffeur allocation retained.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-pearl border border-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-ink">0 to 14 Days Prior</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-danger/15 text-danger font-bold text-xs">
                      0% Refund
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    Non-refundable. All hotel nights, vehicle dispatches, and wildlife sanctuary permits are fully locked.
                  </p>
                </div>
              </div>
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
                    All itineraries are priced in USD as the contract currency. While estimates can be displayed in LKR, EUR, GBP, AUD, or INR, the binding checkout total is computed authoritatively on Pearlians servers.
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
                    In the event of severe weather, train track closures, or government sanctuary restrictions, Pearlians reserves the right to reroute legs to equivalent luxury boutique destinations.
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
        Pearlians Legal & Compliance &copy; 2026. Sri Lanka DMC Engine.
      </footer>
    </div>
  );
}
