"use client";

import React, { useState, useEffect } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";
import {
  ShieldCheck,
  Download,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";

interface RealLedgerEntry {
  id: string;
  partnerUserId: string;
  entityType: string;
  entityId: string;
  tourId: string | null;
  type: string;
  usdAmount: number;
  status: string;
  eligibleOn: string;
  createdAt: string;
}

interface SummaryData {
  totalSettledUsd: number;
  totalPendingUsd: number;
  totalHeldUsd: number;
  totalEntriesCount: number;
}

export default function AdminFinancePage() {
  const [entries, setEntries] = useState<RealLedgerEntry[]>([]);
  const [summary, setSummary] = useState<SummaryData>({
    totalSettledUsd: 0,
    totalPendingUsd: 0,
    totalHeldUsd: 0,
    totalEntriesCount: 0,
  });
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const fetchLedger = async () => {
    setIsLoading(true);
    setErrorNotice(null);
    try {
      const res = await fetch("/api/admin/finance/ledger");
      if (!res.ok) {
        throw new Error(`Failed to load ledger (HTTP ${res.status})`);
      }
      const data = await res.json();
      setEntries(data.entries ?? []);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : "Failed to load financial ledger.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, []);

  const formatUsd = (amount: number): string => {
    return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  };

  const filteredEntries = filterCategory === "ALL"
    ? entries
    : entries.filter((e) => e.entityType === filterCategory);

  const handleExportCsv = () => {
    const url = `/api/admin/finance/export?type=${encodeURIComponent(filterCategory)}`;
    window.location.href = url;
  };

  const getStatusChipVariant = (status: string): "success" | "warning" | "danger" | "info" => {
    switch (status.toUpperCase()) {
      case "SETTLED":
      case "PAID":
        return "success";
      case "PENDING":
      case "APPROVED":
        return "warning";
      case "HELD":
      case "DISPUTED":
        return "danger";
      default:
        return "info";
    }
  };

  return (
    <DashboardShell
      role="ADMIN"
      title="Financial & Profit Margin Ledger"
      subtitle="Partner settlements, statutory permit costs, and supplier payout tracking (THE SPEC Section 6.6)"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchLedger}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border border-muted/20 text-xs font-semibold text-ink hover:border-ocean transition-all shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-muted ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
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
            Server Verified
          </span>
        </div>
      }
    >
      {/* Error Notice */}
      {errorNotice && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-danger text-xs font-medium flex items-center justify-between"
        >
          <span>{errorNotice}</span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="text-danger hover:underline font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Overview Grid - Real Database Figures Only */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total Settled Disbursements"
          value={formatUsd(summary.totalSettledUsd)}
          subtext="Released to partner bank accounts"
          icon={<CheckCircle2 className="w-4 h-4 text-success" />}
        />
        <KPICard
          title="Pending Partner Releases"
          value={formatUsd(summary.totalPendingUsd)}
          subtext="Eligible upon tour completion"
          icon={<Clock className="w-4 h-4 text-warning" />}
        />
        <KPICard
          title="Dispute & Audit Held Entries"
          value={formatUsd(summary.totalHeldUsd)}
          subtext="Entries currently flagged or held"
          icon={<AlertTriangle className="w-4 h-4 text-danger" />}
        />
        <KPICard
          title="Total Ledger Entries"
          value={summary.totalEntriesCount.toString()}
          subtext="Recorded partner disbursements"
          icon={<FileSpreadsheet className="w-4 h-4 text-gold" />}
        />
      </div>

      {/* Settlement Category Tabs & Filters */}
      <section className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-muted/15">
          <div>
            <h2 className="font-serif text-lg font-bold text-ink">Partner Settlement Ledger</h2>
            <p className="text-xs text-muted">
              Live records from partner_ledger_entries. Disbursements follow Section 6.6 and 8.5 of THE SPEC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-pearl p-1 rounded-xl border border-muted/15">
            {[
              { id: "ALL", label: "All Types" },
              { id: "HOTEL", label: "Hotels" },
              { id: "VEHICLE", label: "Vehicles" },
              { id: "INFLUENCER", label: "Influencers" },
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

        {/* Ledger Table or Honest Empty State */}
        {isLoading ? (
          <div className="py-12 text-center text-xs text-muted">Loading financial ledger from database...</div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="font-serif text-base font-semibold text-ink">No settlements yet</p>
            <p className="text-xs text-muted max-w-md mx-auto">
              No partner settlements or ledger entries recorded yet. Entries are automatically created when tours are completed and verified.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-muted/20 text-muted uppercase tracking-wider text-[11px]">
                  <th className="pb-3 font-semibold">Entry ID</th>
                  <th className="pb-3 font-semibold">Partner ID</th>
                  <th className="pb-3 font-semibold">Category</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 font-semibold">Tour ID</th>
                  <th className="pb-3 font-semibold">Eligible Date</th>
                  <th className="pb-3 font-semibold">Amount (USD)</th>
                  <th className="pb-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10">
                {filteredEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-pearl/60 transition-colors">
                    <td className="py-3.5 font-mono font-medium text-ink truncate max-w-[120px]">{item.id}</td>
                    <td className="py-3.5 font-mono text-xs text-muted truncate max-w-[120px]">{item.partnerUserId}</td>
                    <td className="py-3.5">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-pearl border border-muted/20 text-muted">
                        {item.entityType}
                      </span>
                    </td>
                    <td className="py-3.5 font-mono text-xs text-ink">{item.type}</td>
                    <td className="py-3.5 font-mono text-ocean text-xs truncate max-w-[120px]">{item.tourId || "—"}</td>
                    <td className="py-3.5 text-muted">{item.eligibleOn}</td>
                    <td className="py-3.5 font-serif font-bold text-ink">
                      {formatUsd(item.usdAmount)}
                    </td>
                    <td className="py-3.5">
                      <StatusChip
                        label={item.status.replace("_", " ")}
                        variant={getStatusChipVariant(item.status)}
                        size="sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Compliance Disclaimer */}
      <section className="p-5 rounded-2xl bg-pearl border border-muted/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="w-5 h-5 text-ocean flex-shrink-0" />
          <div>
            <span className="font-semibold text-ink block">
              Inland Revenue Department & SLTDA Statutory Compliance
            </span>
            <span>
              Supplier disbursements are computed per THE SPEC Section 6.6 with 100% pass-through for statutory permit fees.
            </span>
          </div>
        </div>
        <div className="text-[11px] font-mono text-muted/80 whitespace-nowrap">
          Audit Trail: append-only
        </div>
      </section>
    </DashboardShell>
  );
}
