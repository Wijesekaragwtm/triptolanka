"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import {
  Users,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Share2,
  Calendar,
  Car,
  Train,
  Palette,
  ShieldCheck,
  Building,
} from "lucide-react";

interface InfluencerRecord {
  id: string;
  name: string;
  handle: string;
  email: string;
  referralCode: string;
  clicks: number;
  attributedBookings: number;
  totalEarnedUsd: number;
  pendingPayoutUsd: number;
  status: "ACTIVE" | "PENDING_APPROVAL";
}

const INITIAL_INFLUENCERS: InfluencerRecord[] = [
  {
    id: "inf-1",
    name: "Sarah Jenkins",
    handle: "@sarah.travels",
    email: "sarah.creator@example.com",
    referralCode: "SARAH2026",
    clicks: 1482,
    attributedBookings: 14,
    totalEarnedUsd: 1260,
    pendingPayoutUsd: 252,
    status: "ACTIVE",
  },
  {
    id: "inf-2",
    name: "Liam Chen",
    handle: "@liam_wanderlust",
    email: "liam@chenmedia.com",
    referralCode: "LIAMCEYLON",
    clicks: 890,
    attributedBookings: 8,
    totalEarnedUsd: 720,
    pendingPayoutUsd: 144,
    status: "ACTIVE",
  },
  {
    id: "inf-3",
    name: "Elena Rostova",
    handle: "@elena_wild",
    email: "elena@wildvoyage.eu",
    referralCode: "WILDLANKA",
    clicks: 654,
    attributedBookings: 6,
    totalEarnedUsd: 540,
    pendingPayoutUsd: 108,
    status: "ACTIVE",
  },
];

export function AdminInfluencersView() {
  const isProduction = process.env.NODE_ENV === "production";
  const [influencers, setInfluencers] = useState<InfluencerRecord[]>(
    isProduction ? [] : INITIAL_INFLUENCERS
  );
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const handleApprovePayout = (id: string, name: string, amount: number) => {
    setInfluencers((prev) =>
      prev.map((inf) =>
        inf.id === id ? { ...inf, pendingPayoutUsd: 0 } : inf
      )
    );
    setActionNotice(`✓ Payout of $${amount}.00 USD to ${name} marked as PAID. Bank wire batch reference dispatched.`);
    setTimeout(() => setActionNotice(null), 4000);
  };

  const navItems = [
    { label: "Dashboard Overview", href: "/admin", icon: <TrendingUp className="w-4 h-4" /> },
    { label: "Influencer Affiliates", href: "/admin/influencers", icon: <Share2 className="w-4 h-4" /> },
    { label: "Vehicle Catalog", href: "/admin/catalog/vehicles", icon: <Car className="w-4 h-4" /> },
    { label: "Railway Queues", href: "/admin/railway", icon: <Train className="w-4 h-4" /> },
    { label: "Cancellation Policy", href: "/admin/settings/cancellation-policy", icon: <Calendar className="w-4 h-4" /> },
    { label: "Brand Styleguide", href: "/admin/styleguide", icon: <Palette className="w-4 h-4" /> },
  ];

  const totalPending = influencers.reduce((sum, i) => sum + i.pendingPayoutUsd, 0);

  return (
    <DashboardShell
      role="ADMIN"
      userName="Nalin Perera (System Owner)"
      userEmail="admin@example.com"
      navItems={navItems}
      title="Influencer Affiliate Network (OSC-7)"
      subtitle="Commission Payout Queue • 30% Platform Realized Margin Share"
      actions={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-gold text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Audit-Logged Payout Processing</span>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Influencer Affiliates Simulator (Mock Creator Network)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}

        {actionNotice && (
          <div className="p-4 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center gap-2 shadow-sm">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Active Creators"
            value={influencers.length.toString()}
            subtext="Approved brand ambassadors"
            icon={<Users className="w-5 h-5 text-ocean" />}
          />
          <KPICard
            title="Attributed First Tours"
            value={isProduction ? "0" : "28"}
            subtext="100% Verified Guests"
            icon={<CheckCircle2 className="w-5 h-5 text-success" />}
          />
          <KPICard
            title="Total Commission Generated"
            value={isProduction ? "$0.00" : "$2,520.00"}
            subtext={isProduction ? "From completed tour margin" : "From $8,400 realized margin"}
            icon={<DollarSign className="w-5 h-5 text-gold" />}
          />
          <KPICard
            title="Pending Payout Queue"
            value={`$${totalPending}.00`}
            subtext="Awaiting SWIFT / Wise approval"
            icon={<Building className="w-5 h-5 text-danger" />}
          />
        </div>

        {/* Influencers Table */}
        <div className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif font-bold text-xl text-ink">Creator Roster &amp; Payout Approvals</h2>
              <p className="text-xs text-muted">
                Review influencer performance and approve earned commissions on completed tours.
              </p>
            </div>
          </div>

          {influencers.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Users className="w-10 h-10 text-muted mx-auto" />
              <p className="font-serif font-bold text-lg text-ink">No Creator Affiliates Registered Yet</p>
              <p className="text-xs text-muted max-w-md mx-auto">
                When content creators and brand ambassadors register through the partner program and share custom itineraries, their referral statistics and commission payout requests will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-muted/15 text-muted uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">Creator / Handle</th>
                  <th className="py-2.5 px-3">Referral Code</th>
                  <th className="py-2.5 px-3">Link Clicks</th>
                  <th className="py-2.5 px-3">Bookings</th>
                  <th className="py-2.5 px-3">Total Earned</th>
                  <th className="py-2.5 px-3">Pending Payout</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10">
                {influencers.map((inf) => (
                  <tr key={inf.id} className="hover:bg-pearl/40">
                    <td className="py-3 px-3">
                      <span className="font-bold text-ink block">{inf.name}</span>
                      <span className="text-[11px] text-muted">{inf.handle} • {inf.email}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-full bg-pearl border border-muted/20 text-ocean">
                        {inf.referralCode}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-ink font-mono">{inf.clicks.toLocaleString()}</td>
                    <td className="py-3 px-3 text-ink font-semibold">{inf.attributedBookings} tours</td>
                    <td className="py-3 px-3 font-medium text-ink">${inf.totalEarnedUsd}.00 USD</td>
                    <td className="py-3 px-3">
                      {inf.pendingPayoutUsd > 0 ? (
                        <span className="font-bold text-danger">${inf.pendingPayoutUsd}.00 USD</span>
                      ) : (
                        <span className="text-muted font-medium">$0.00 (All Paid)</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {inf.pendingPayoutUsd > 0 ? (
                        <button
                          type="button"
                          onClick={() => handleApprovePayout(inf.id, inf.name, inf.pendingPayoutUsd)}
                          className="px-3.5 py-1.5 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-opacity shadow-sm"
                        >
                          Approve Payout
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success font-semibold text-[10px]">
                          Settled
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
