"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import {
  Sparkles,
  Share2,
  DollarSign,
  QrCode,
  TrendingUp,
  Check,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  Building,
} from "lucide-react";

interface AttributedBooking {
  id: string;
  maskedRef: string;
  guestCountry: string;
  tourDays: number;
  tourCompletedDate: string;
  platformRealizedMarginUsd: number;
  commissionEarnedUsd: number;
  status: "AVAILABLE" | "PENDING_COMPLETION" | "PAID";
}

const INITIAL_BOOKINGS: AttributedBooking[] = [
  {
    id: "attr-101",
    maskedRef: "PL-2026-***9",
    guestCountry: "United Kingdom",
    tourDays: 7,
    tourCompletedDate: "2026-10-24",
    platformRealizedMarginUsd: 360,
    commissionEarnedUsd: 108,
    status: "AVAILABLE",
  },
  {
    id: "attr-102",
    maskedRef: "PL-2026-***4",
    guestCountry: "Australia",
    tourDays: 10,
    tourCompletedDate: "2026-10-18",
    platformRealizedMarginUsd: 480,
    commissionEarnedUsd: 144,
    status: "AVAILABLE",
  },
  {
    id: "attr-103",
    maskedRef: "PL-2026-***1",
    guestCountry: "Germany",
    tourDays: 5,
    tourCompletedDate: "2026-10-05",
    platformRealizedMarginUsd: 280,
    commissionEarnedUsd: 84,
    status: "PAID",
  },
  {
    id: "attr-104",
    maskedRef: "PL-2026-***8",
    guestCountry: "United States",
    tourDays: 8,
    tourCompletedDate: "2026-11-20",
    platformRealizedMarginUsd: 410,
    commissionEarnedUsd: 123,
    status: "PENDING_COMPLETION",
  },
];

export function InfluencerPortalView() {
  const isProduction = process.env.NODE_ENV === "production";
  const [bookings] = useState<AttributedBooking[]>(
    isProduction ? [] : INITIAL_BOOKINGS
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isRequestingPayout, setIsRequestingPayout] = useState(false);
  const [payoutRequested, setPayoutRequested] = useState(false);

  const referralCode = isProduction ? "CREATOR2026" : "SARAH2026";
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SITE_URL || "");
  const referralUrl = `${origin}/r/${referralCode}`;

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(referralUrl).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleRequestPayout = () => {
    setIsRequestingPayout(true);
    setTimeout(() => {
      setIsRequestingPayout(false);
      setPayoutRequested(true);
      setActionNotice("✓ Payout request of $252.00 USD submitted to TripToLanka Finance. Processed within 2 business days via SWIFT/Wise.");
      setTimeout(() => setActionNotice(null), 5000);
    }, 600);
  };

  const navItems = [
    { label: "Affiliate Overview", href: "/influencer", icon: <TrendingUp className="w-4 h-4" /> },
    { label: "My Share Link & QR", href: "#links", icon: <Share2 className="w-4 h-4" /> },
    { label: "Attributed Bookings & Payouts", href: "#payouts", icon: <DollarSign className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="INFLUENCER"
      userName={isProduction ? "Authorized Creator Partner" : "Sarah Jenkins"}
      userEmail="sarah.creator@example.com"
      navItems={navItems}
      title="Creator & Influencer Affiliate Portal"
      subtitle={isProduction ? "Partner Creator Program • 30% Margin Share" : "Partner ID: INF-SARAH-01 • 30% Platform Margin Share on First Completed Tours"}
      actions={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-gold text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>30% First-Tour Margin Share</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-success/15 text-success px-3 py-1 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>First-Party 30-Day Cookie (OSC-7)</span>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Creator & Influencer Simulator (Simulated Affiliates)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}

        {actionNotice && (
          <div className="p-4 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center gap-2 shadow-sm">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Total Link Clicks"
            value={isProduction ? "0" : "1,482"}
            trend={!isProduction ? { value: "+18% this month", isPositive: true } : undefined}
            icon={<TrendingUp className="w-5 h-5" />}
          />
          <KPICard
            title="Attributed Bookings"
            value={isProduction ? "0" : "14"}
            subtext={isProduction ? "Completed tours appear here" : "11 Completed, 3 Upcoming"}
            icon={<CheckCircle2 className="w-5 h-5 text-ocean" />}
          />
          <KPICard
            title="Total Commission Earned"
            value={isProduction ? "$0.00" : "$1,260.00"}
            subtext="30% of platform realized margin"
            icon={<DollarSign className="w-5 h-5 text-success" />}
          />
          <KPICard
            title="Available for Payout"
            value={isProduction || payoutRequested ? "$0.00" : "$252.00"}
            subtext="Ready for SWIFT / Wise transfer"
            icon={<Building className="w-5 h-5 text-gold" />}
          />
        </div>

        {/* Referral Link & Social Sharing Kit */}
        <section id="links" className="p-6 sm:p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif font-bold text-xl text-ink">Your Unique Referral Link & QR Code</h2>
              <p className="text-xs text-muted max-w-xl mt-1">
                Share this link in your Instagram bio, YouTube travel descriptions, or TikTok videos. When followers click, a 30-day first-party cookie attributes their first completed booking to your account.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-4 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5 shadow-sm"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? "Link Copied!" : "Copy Share Link"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="md:col-span-2 space-y-3">
              <label className="text-xs font-semibold text-muted uppercase block">
                Direct Referral URL
              </label>
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-pearl border border-muted/20">
                <span className="font-mono text-xs text-ink flex-1 truncate select-all">
                  {referralUrl}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold/20 text-ink">
                  Code: {referralCode}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-pearl/60 border border-muted/15 text-xs text-muted space-y-1.5">
                <p className="font-semibold text-ink">How Commission Attribution Works:</p>
                <ul className="list-disc list-inside space-y-1 text-[11px]">
                  <li>You earn strictly <strong>30% of the platform realized margin</strong> (partner driver and hotel payout is never reduced).</li>
                  <li>Attribution applies to the visitor&apos;s <strong>first completed Sri Lanka tour</strong> within 30 days of clicking.</li>
                  <li>Commissions become available for payout the day the traveler successfully completes their tour.</li>
                </ul>
              </div>
            </div>

            {/* QR Card */}
            <div className="p-6 rounded-2xl bg-pearl border border-muted/20 flex flex-col items-center text-center space-y-3">
              <div className="w-28 h-28 bg-white p-2 rounded-xl shadow-sm border border-muted/20 flex items-center justify-center">
                <QrCode className="w-24 h-24 text-ink" />
              </div>
              <div className="space-y-0.5">
                <span className="font-serif font-bold text-sm text-ink block">Social Story QR</span>
                <span className="text-[10px] text-muted block">Embed in Instagram stories or prints</span>
              </div>
            </div>
          </div>
        </section>

        {/* Attributed Bookings Ledger & Payouts */}
        <section id="payouts" className="p-6 sm:p-8 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif font-bold text-xl text-ink">Attributed Bookings & Commission Ledger</h2>
              <p className="text-xs text-muted">
                Transparent ledger showing visitor country, completed tour dates, and your earned margin share.
              </p>
            </div>

            <button
              type="button"
              disabled={isProduction || payoutRequested || isRequestingPayout}
              onClick={handleRequestPayout}
              className="px-5 py-2.5 rounded-full bg-success text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>
                {isProduction
                  ? "No Payout Available ($0.00)"
                  : payoutRequested
                  ? "Payout In Review ($252.00)"
                  : "Request Payout ($252.00)"}
              </span>
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-pearl border border-muted/15 space-y-3">
              <Share2 className="w-10 h-10 text-muted mx-auto" />
              <p className="font-serif font-bold text-lg text-ink">No Attributed Bookings Yet</p>
              <p className="text-xs text-muted max-w-md mx-auto">
                Share your referral link or custom itinerary with your audience. Once travelers book and complete their tour, your 30% margin share and payout details will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-muted/15 text-muted uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">Booking Ref</th>
                    <th className="py-2.5 px-3">Visitor Country</th>
                    <th className="py-2.5 px-3">Tour Duration</th>
                    <th className="py-2.5 px-3">Completion Date</th>
                    <th className="py-2.5 px-3">Platform Margin</th>
                    <th className="py-2.5 px-3">Your Commission (30%)</th>
                    <th className="py-2.5 px-3">Payout Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-muted/10">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-pearl/40">
                      <td className="py-3 px-3 font-mono font-bold text-ink">{b.maskedRef}</td>
                      <td className="py-3 px-3 text-muted">{b.guestCountry}</td>
                      <td className="py-3 px-3 text-ink">{b.tourDays} Days</td>
                      <td className="py-3 px-3 text-muted">{b.tourCompletedDate}</td>
                      <td className="py-3 px-3 font-medium text-ink">${b.platformRealizedMarginUsd}.00 USD</td>
                      <td className="py-3 px-3 font-bold text-success">${b.commissionEarnedUsd}.00 USD</td>
                      <td className="py-3 px-3">
                        {b.status === "AVAILABLE" ? (
                          <span className="px-2 py-0.5 rounded-full bg-success/15 text-success font-semibold text-[10px] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Ready for Payout</span>
                          </span>
                        ) : b.status === "PAID" ? (
                          <span className="px-2 py-0.5 rounded-full bg-muted/20 text-muted font-semibold text-[10px]">
                            Paid to Bank
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-gold/15 text-gold font-semibold text-[10px] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>Tour in Progress</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
