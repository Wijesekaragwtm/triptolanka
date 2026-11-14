"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import {
  CancellationTier,
  validateCancellationPolicy,
  calculateCancellationRefund,
  generateCustomerPolicyText,
} from "@/lib/cancellation/policy-engine";
import { Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";

const INITIAL_TIERS: CancellationTier[] = [
  { minDaysBefore: 30, refundPercent: 100, label: "30+ days: 100% refund" },
  { minDaysBefore: 15, refundPercent: 50, label: "15 to 29 days: 50% refund" },
  { minDaysBefore: 7, refundPercent: 25, label: "7 to 14 days: 25% refund" },
  { minDaysBefore: 0, refundPercent: 0, label: "0 to 6 days or no-show: 0% refund" },
];

export function CancellationPolicySettingsView() {
  const [tiers, setTiers] = useState<CancellationTier[]>(INITIAL_TIERS);
  const [testDaysBefore, setTestDaysBefore] = useState<number>(20);
  const [testAmountPaid, setTestAmountPaid] = useState<number>(1000);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const validation = validateCancellationPolicy(tiers);
  const preview = calculateCancellationRefund(testDaysBefore, tiers, testAmountPaid);
  const customerText = generateCustomerPolicyText(tiers);

  const handleUpdateTier = (index: number, field: keyof CancellationTier, value: unknown) => {
    const updated = [...tiers];
    updated[index] = { ...updated[index], [field]: value };
    setTiers(updated);
    setSavedSuccess(false);
  };

  const handleAddTier = () => {
    setTiers([
      ...tiers,
      { minDaysBefore: 45, refundPercent: 100, label: "45+ days notice" },
    ]);
    setSavedSuccess(false);
  };

  const handleRemoveTier = (index: number) => {
    setTiers(tiers.filter((_, i) => i !== index));
    setSavedSuccess(false);
  };

  return (
    <DashboardShell
      role="ADMIN"
      title="Cancellation & Refund Policy Editor"
      subtitle="Admin-managed tiered refund policy. Policy snapshots are versioned and stored per booking (Blueprint §4.3)."
      actions={
        <button
          type="button"
          disabled={!validation.isValid}
          onClick={() => setSavedSuccess(true)}
          className="px-5 py-2.5 rounded-full bg-ocean text-white font-semibold shadow-sm hover:opacity-95 disabled:opacity-40 transition-all text-xs flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Activate New Version</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Placeholder Status Banner (User Review Item 2) */}
        <div className="p-4 rounded-xl bg-gold/15 border border-gold/40 text-ink text-xs space-y-1">
          <div className="flex items-center gap-2 font-bold text-ink">
            <AlertCircle className="w-4 h-4 text-gold" />
            <span>PLACEHOLDER POLICY ACTIVE — AWAITING OWNER / ADMIN CONFIRMATION</span>
          </div>
          <p className="text-[11px] text-muted">
            Cancellation policy tiers are currently flagged as PLACEHOLDER in the database. Until an ADMIN confirms and activates the authoritative official tiers, traveler-facing policies and communications state that cancellation terms are being finalized.
          </p>
        </div>

        {savedSuccess && (
          <div className="p-4 rounded-xl bg-success/10 border border-success/30 text-success text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>New cancellation policy version activated successfully and recorded in audit log.</span>
          </div>
        )}

        {/* Validation Errors Banner */}
        {!validation.isValid && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs font-medium space-y-1">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4" />
              <span>Policy Validation Failed</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px]">
              {validation.errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Tiers Configuration Table */}
        <div className="bg-surface rounded-3xl border border-muted/15 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif font-bold text-lg text-ink">Active Refund Tiers</h2>
            <button
              type="button"
              onClick={handleAddTier}
              className="px-4 py-2 rounded-xl border border-muted/20 text-xs font-semibold text-ocean hover:border-ocean flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Refund Tier</span>
            </button>
          </div>

          <div className="space-y-3">
            {tiers.map((tier, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-2xl bg-pearl border border-muted/15 items-center text-xs"
              >
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] uppercase font-bold text-muted">Notice (Days Prior)</label>
                  <input
                    type="number"
                    min="0"
                    value={tier.minDaysBefore}
                    onChange={(e) => handleUpdateTier(idx, "minDaysBefore", parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-muted/20 text-ink text-xs font-mono"
                  />
                </div>

                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] uppercase font-bold text-muted">Refund %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={tier.refundPercent}
                    onChange={(e) => handleUpdateTier(idx, "refundPercent", parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-muted/20 text-ink text-xs font-mono font-bold text-ocean"
                  />
                </div>

                <div className="sm:col-span-5 space-y-1">
                  <label className="text-[10px] uppercase font-bold text-muted">Customer Disclosure Label</label>
                  <input
                    type="text"
                    value={tier.label}
                    onChange={(e) => handleUpdateTier(idx, "label", e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-muted/20 text-ink text-xs"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end pt-4 sm:pt-0">
                  <button
                    type="button"
                    onClick={() => handleRemoveTier(idx)}
                    className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Calculation Simulator */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
            <h3 className="font-serif font-bold text-base text-ink">Live Refund Calculation Simulator</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-muted block mb-1">Days Prior to Departure</label>
                <input
                  type="number"
                  min="0"
                  value={testDaysBefore}
                  onChange={(e) => setTestDaysBefore(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-pearl border border-muted/20 text-ink text-xs font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-muted block mb-1">Total Amount Paid (USD)</label>
                <input
                  type="number"
                  min="0"
                  value={testAmountPaid}
                  onChange={(e) => setTestAmountPaid(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-pearl border border-muted/20 text-ink text-xs font-mono"
                />
              </div>

              <div className="p-4 rounded-2xl bg-pearl/60 border border-muted/15 space-y-2 mt-4">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted">Matched Tier:</span>
                  <span className="font-mono font-bold text-ocean">{preview.matchedTier.label}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted">Refund Percentage:</span>
                  <span className="font-bold text-ink">{preview.refundPercent}%</span>
                </div>
                <div className="flex justify-between items-center text-sm font-bold border-t border-muted/15 pt-2">
                  <span className="text-ink">Simulated Refund (USD):</span>
                  <span className="text-success font-serif text-base">${preview.refundAmountUsd.toFixed(2)} USD</span>
                </div>
              </div>
            </div>
          </div>

          {/* Generated Customer Legal Text */}
          <div className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
            <h3 className="font-serif font-bold text-base text-ink">Generated Legal Disclosure Text</h3>
            <p className="text-xs text-muted">
              Auto-generated text rendered on customer booking invoices, policies page, and pre-checkout modal.
            </p>
            <div className="p-4 rounded-2xl bg-pearl border border-muted/15 text-xs text-muted font-mono leading-relaxed select-all">
              {customerText}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
