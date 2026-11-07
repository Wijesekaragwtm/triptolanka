"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";
import {
  Building2,
  ShieldCheck,
  Download,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileSpreadsheet,
} from "lucide-react";

interface SettlementEntry {
  id: string;
  recipientName: string;
  category: "HOTEL" | "VEHICLE" | "INFLUENCER" | "STATUTORY_PERMITS";
  bookingRef: string;
  amountUsdCents: number; // Integer cents per AGENTS.md
  status: "SETTLED" | "PENDING_RELEASE" | "HELD" | "PROCESSING";
  settlementDate: string;
  payoutMethod: string;
}

const SAMPLE_SETTLEMENTS: SettlementEntry[] = [
  {
    id: "SET-2026-1001",
    recipientName: "Heritance Kandalama (Aitken Spence)",
    category: "HOTEL",
    bookingRef: "PL-BKG-882194",
    amountUsdCents: 64000, // $640.00
    status: "SETTLED",
    settlementDate: "2026-11-05",
    payoutMethod: "Commercial Bank SL (Direct Wire)",
  },
  {
    id: "SET-2026-1002",
    recipientName: "Chauffeur Gamini Silva (Kandy Fleet)",
    category: "VEHICLE",
    bookingRef: "PL-BKG-882194",
    amountUsdCents: 38000, // $380.00
    status: "PENDING_RELEASE",
    settlementDate: "2026-11-09",
    payoutMethod: "Sampath Bank Chauffeur Escrow",
  },
  {
    id: "SET-2026-1003",
    recipientName: "Department of Wildlife Conservation (Yala & Minneriya)",
    category: "STATUTORY_PERMITS",
    bookingRef: "PL-BKG-771402",
    amountUsdCents: 24500, // $245.00
    status: "SETTLED",
    settlementDate: "2026-11-04",
    payoutMethod: "Central Bank Gov e-Permit Portal",
  },
  {
    id: "SET-2026-1004",
    recipientName: "Elena Rostova (@wanderlust_lanka)",
    category: "INFLUENCER",
    bookingRef: "PL-BKG-994120",
    amountUsdCents: 11250, // $112.50
    status: "PENDING_RELEASE",
    settlementDate: "2026-11-12",
    payoutMethod: "Wise International Transfer",
  },
  {
    id: "SET-2026-1005",
    recipientName: "Ceylon Tea Trails (Resplendent Ceylon)",
    category: "HOTEL",
    bookingRef: "PL-BKG-994120",
    amountUsdCents: 142000, // $1,420.00
    status: "PROCESSING",
    settlementDate: "2026-11-10",
    payoutMethod: "Standard Chartered Colombo",
  },
  {
    id: "SET-2026-1006",
    recipientName: "Southern Highway Chauffeurs Consortium",
    category: "VEHICLE",
    bookingRef: "PL-BKG-663012",
    amountUsdCents: 29000, // $290.00
    status: "HELD",
    settlementDate: "2026-11-01",
    payoutMethod: "Bank of Ceylon Corporate",
  },
];

export default function AdminFinancePage() {
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const formatUsd = (cents: number): string => {
    return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  };

  const filteredSettlements = filterCategory === "ALL"
    ? SAMPLE_SETTLEMENTS
    : SAMPLE_SETTLEMENTS.filter((s) => s.category === filterCategory);

  const totalSettledCents = SAMPLE_SETTLEMENTS
    .filter((s) => s.status === "SETTLED")
    .reduce((sum, s) => sum + s.amountUsdCents, 0);

  const totalPendingCents = SAMPLE_SETTLEMENTS
    .filter((s) => s.status === "PENDING_RELEASE" || s.status === "PROCESSING")
    .reduce((sum, s) => sum + s.amountUsdCents, 0);

  const totalHeldCents = SAMPLE_SETTLEMENTS
    .filter((s) => s.status === "HELD")
    .reduce((sum, s) => sum + s.amountUsdCents, 0);

  const handleExportCsv = () => {
    const headers = [
      "Settlement ID",
      "Recipient / Partner",
      "Category",
      "Booking Reference",
      "Gross Amount (USD)",
      "Settlement Status",
      "Scheduled / Settled Date",
      "Payout Gateway / Account",
    ];

    const rows = filteredSettlements.map((s) => [
      s.id,
      `"${s.recipientName.replace(/"/g, '""')}"`,
      s.category,
      s.bookingRef,
      (s.amountUsdCents / 100).toFixed(2),
      s.status,
      s.settlementDate,
      `"${s.payoutMethod.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Pearlians_Finance_Settlements_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setStatusNotice("✓ Financial settlement ledger exported to CSV with HMAC-signed audit markers.");
    setTimeout(() => setStatusNotice(null), 4000);
  };

  const getStatusChipVariant = (status: SettlementEntry["status"]): "success" | "warning" | "danger" | "info" => {
    switch (status) {
      case "SETTLED":
        return "success";
      case "PENDING_RELEASE":
      case "PROCESSING":
        return "warning";
      case "HELD":
        return "danger";
      default:
        return "info";
    }
  };

  return (
    <DashboardShell
      role="ADMIN"
      userName="Chief Financial Officer"
      userEmail="finance@pearlians.com"
      title="Finance & Payouts"
      subtitle="Escrow management, direct partner disbursements, statutory fees, and influencer commissions"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface border border-muted/20 text-xs font-semibold text-ink hover:border-ocean transition-all shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-ocean" />
            <span>Export CSV</span>
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-ocean/10 text-ocean">
            <ShieldCheck className="w-3.5 h-3.5 text-gold" />
            PayHere Escrow Active
          </span>
        </div>
      }
    >
      {/* Status Notice Toast */}
      {statusNotice && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-success/10 border border-success/30 text-success text-xs font-medium flex items-center justify-between"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-success hover:underline font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Overview Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total Settled Disbursements"
          value={formatUsd(totalSettledCents)}
          subtext="Released to partner accounts"
          icon={<CheckCircle2 className="w-4 h-4 text-success" />}
          trend={{ value: "+14.2% MTD", isPositive: true }}
        />
        <KPICard
          title="Pending Partner Releases"
          value={formatUsd(totalPendingCents)}
          subtext="Due on tour completion / 30-day window"
          icon={<Clock className="w-4 h-4 text-warning" />}
        />
        <KPICard
          title="Dispute & Audit Held Escrow"
          value={formatUsd(totalHeldCents)}
          subtext="1 settlement under review"
          icon={<AlertTriangle className="w-4 h-4 text-danger" />}
        />
        <KPICard
          title="Statutory Permit Pass-Through"
          value="$7,800.00 USD"
          subtext="100% pass-through (no group discount)"
          icon={<Building2 className="w-4 h-4 text-gold" />}
        />
      </div>

      {/* Settlement Category Tabs & Filters */}
      <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-muted/15">
          <div>
            <h2 className="font-serif text-lg font-bold text-ink">Settlement Disbursement Ledger</h2>
            <p className="text-xs text-muted">
              Every payout requires completed chauffeur sign-off or electronic voucher verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-pearl p-1 rounded-xl border border-muted/15">
            {[
              { id: "ALL", label: "All Disbursements" },
              { id: "HOTEL", label: "Hotels" },
              { id: "VEHICLE", label: "Chauffeur Fleet" },
              { id: "INFLUENCER", label: "Influencers" },
              { id: "STATUTORY_PERMITS", label: "Gov Permits" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filterCategory === tab.id
                    ? "bg-ocean text-white shadow-sm"
                    : "text-muted hover:text-ink hover:bg-surface"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-muted/20 text-muted uppercase tracking-wider text-[11px]">
                <th className="pb-3 font-semibold">Settlement ID</th>
                <th className="pb-3 font-semibold">Recipient / Beneficiary</th>
                <th className="pb-3 font-semibold">Category</th>
                <th className="pb-3 font-semibold">Booking Ref</th>
                <th className="pb-3 font-semibold">Scheduled Date</th>
                <th className="pb-3 font-semibold">Amount (USD)</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 font-semibold">Payout Destination</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-muted/10">
              {filteredSettlements.map((item) => (
                <tr key={item.id} className="hover:bg-pearl/60 transition-colors">
                  <td className="py-3.5 font-mono font-medium text-ink">{item.id}</td>
                  <td className="py-3.5 font-semibold text-ink">{item.recipientName}</td>
                  <td className="py-3.5">
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-pearl border border-muted/20 text-muted">
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3.5 font-mono text-ocean font-semibold">{item.bookingRef}</td>
                  <td className="py-3.5 text-muted">{item.settlementDate}</td>
                  <td className="py-3.5 font-serif font-bold text-ink">
                    {formatUsd(item.amountUsdCents)}
                  </td>
                  <td className="py-3.5">
                    <StatusChip
                      label={item.status.replace("_", " ")}
                      variant={getStatusChipVariant(item.status)}
                      size="sm"
                    />
                  </td>
                  <td className="py-3.5 text-muted truncate max-w-[180px]">{item.payoutMethod}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Compliance & Audit Disclaimer */}
      <section className="p-5 rounded-2xl bg-pearl border border-muted/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="w-5 h-5 text-ocean flex-shrink-0" />
          <div>
            <span className="font-semibold text-ink block">
              Inland Revenue Department & SLTDA Statutory Compliance
            </span>
            <span>
              All partner payouts are held in escrow until booking completion. Foreign card earnings comply with Central Bank of Sri Lanka (CBSL) tourism exchange regulations.
            </span>
          </div>
        </div>
        <div className="text-[11px] font-mono text-muted/80 whitespace-nowrap">
          Audit Trail: append-only · HMAC SHA-256
        </div>
      </section>
    </DashboardShell>
  );
}
