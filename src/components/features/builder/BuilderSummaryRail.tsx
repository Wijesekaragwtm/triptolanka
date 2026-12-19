"use client";

import React from "react";
import { MapPin, Users, Calendar, ShieldCheck, AlertTriangle } from "lucide-react";
import { formatMoney } from "@/lib/money";

interface BuilderSummaryRailProps {
  adults: number;
  childrenCount: number;
  infants: number;
  startDate: string;
  stops: Array<{ destination: { id: string; name: string }; calculatedDays: number }>;
  activeCurrency: string;
  convertedTotal: number;
  decimals: number;
  finalTourTotalUsd: number;
  hasBlockers: boolean;
}

export function BuilderSummaryRail({
  adults,
  childrenCount,
  infants,
  startDate,
  stops,
  activeCurrency,
  convertedTotal,
  decimals,
  finalTourTotalUsd,
  hasBlockers,
}: BuilderSummaryRailProps) {
  const totalDays = stops.reduce((sum, s) => sum + s.calculatedDays, 0);

  return (
    <aside className="rounded-card bg-surface border border-subtle p-5 space-y-5 lg:sticky lg:top-20">
      <div className="space-y-1 border-b border-subtle pb-4">
        <span className="text-[11px] font-medium uppercase tracking-wider text-brand-link">
          Live Journey Summary
        </span>
        <div className="font-display text-2xl font-bold text-primary-ink">
          {stops.length > 0
            ? formatMoney(convertedTotal, activeCurrency, "en-US", decimals)
            : "$0 USD"}
        </div>
        {stops.length > 0 && activeCurrency !== "USD" && (
          <p className="text-xs text-muted-ink">
            Contract total: ${finalTourTotalUsd.toLocaleString()} USD
          </p>
        )}
      </div>

      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between text-secondary-ink">
          <span className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-brand-link" />
            <span>Travelers</span>
          </span>
          <span className="font-medium text-primary-ink">
            {adults}A{childrenCount > 0 ? ` · ${childrenCount}C` : ""}
            {infants > 0 ? ` · ${infants}I` : ""}
          </span>
        </div>

        <div className="flex items-center justify-between text-secondary-ink">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-brand-link" />
            <span>Start Date</span>
          </span>
          <span className="font-mono text-primary-ink">{startDate}</span>
        </div>

        <div className="flex items-center justify-between text-secondary-ink">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-brand-link" />
            <span>Route Duration</span>
          </span>
          <span className="font-medium text-primary-ink">
            {stops.length} Stops · {totalDays || 0} Days
          </span>
        </div>
      </div>

      {stops.length > 0 && (
        <div className="space-y-1.5 pt-3 border-t border-subtle">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-ink block">
            Ordered Route
          </span>
          <div className="flex flex-wrap gap-1.5">
            {stops.map((s) => (
              <span
                key={s.destination.id}
                className="px-2 py-0.5 rounded-tag bg-surface-alt border border-subtle text-[11px] text-secondary-ink"
              >
                {s.destination.name} ({s.calculatedDays}d)
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className={`p-3 rounded-panel border text-xs flex items-center gap-2 ${
          hasBlockers
            ? "bg-status-warning-bg border-status-warning text-status-warning-text"
            : "bg-status-success-bg border-status-success/40 text-status-success-text"
        }`}
      >
        {hasBlockers ? (
          <>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Capacity blocker active — resolve in Stay &amp; Ride.</span>
          </>
        ) : (
          <>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>All capacity &amp; route checks clear.</span>
          </>
        )}
      </div>
    </aside>
  );
}
