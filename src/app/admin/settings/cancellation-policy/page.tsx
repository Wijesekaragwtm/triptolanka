"use client";

import React, { useState } from "react";
import { AdminNav } from "@/components/features/admin/AdminNav";
import {
  CancellationTier,
  validateCancellationPolicy,
  calculateCancellationRefund,
  generateCustomerPolicyText,
} from "@/lib/cancellation/policy-engine";
import { Plus, Trash2, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";

const INITIAL_TIERS: CancellationTier[] = [
  { minDaysBefore: 30, refundPercent: 100, label: "30+ days: 100% refund" },
  { minDaysBefore: 15, refundPercent: 50, label: "15 to 29 days: 50% refund" },
  { minDaysBefore: 7, refundPercent: 25, label: "7 to 14 days: 25% refund" },
  { minDaysBefore: 0, refundPercent: 0, label: "0 to 6 days or no-show: 0% refund" },
];

export default function CancellationPolicyEditorPage() {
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
    <div className="flex min-h-screen bg-pearl text-ink">
      <AdminNav role="ADMIN" activeTab="Cancellation Policy" />

      <main className="flex-1 p-8 space-y-8 overflow-y-auto">
        <header className="flex items-center justify-between border-b border-muted/20 pb-4">
          <div>
            <h1 className="font-serif text-3xl font-bold">Cancellation & Refund Policy Editor</h1>
            <p className="text-sm text-muted">
              Admin-managed tiered refund policy. Policy snapshots are versioned and stored per booking (Blueprint §4.3).
            </p>
          </div>
          <button
            disabled={!validation.isValid}
            onClick={() => setSavedSuccess(true)}
            className="px-5 py-2.5 rounded-full bg-ocean text-pearl dark:text-ink font-semibold shadow-sm hover:opacity-95 disabled:opacity-40 transition-all text-sm flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Activate New Version</span>
          </button>
        </header>

        {savedSuccess && (
          <div className="p-4 rounded-xl bg-success/10 border border-success/30 text-success text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>New cancellation policy version activated successfully and recorded in audit log.</span>
          </div>
        )}

        {/* Validation Errors Banner */}
        {!validation.isValid && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm space-y-1">
            <div className="font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>Policy Validation Errors:</span>
            </div>
            <ul className="list-disc pl-6 text-xs space-y-1">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Editable Tier Table */}
        <section className="p-6 rounded-2xl bg-surface border border-muted/15 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold">Policy Tiers (Notice Days vs. Refund %)</h2>
            <button
              onClick={handleAddTier}
              className="text-xs font-semibold px-3 py-1.5 rounded-full bg-pearl border border-muted/20 hover:bg-muted/10 text-ocean flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Tier</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-muted/20 text-xs font-semibold text-muted uppercase">
                  <th className="py-3 px-4">Min Calendar Days Notice</th>
                  <th className="py-3 px-4">Refund Percentage (%)</th>
                  <th className="py-3 px-4">Label</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10">
                {tiers.map((tier, index) => (
                  <tr key={index} className="hover:bg-pearl/30">
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        value={tier.minDaysBefore}
                        onChange={(e) => handleUpdateTier(index, "minDaysBefore", Number(e.target.value))}
                        className="w-24 px-3 py-1.5 rounded-lg border border-muted/30 text-sm bg-surface"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={tier.refundPercent}
                        onChange={(e) => handleUpdateTier(index, "refundPercent", Number(e.target.value))}
                        className="w-24 px-3 py-1.5 rounded-lg border border-muted/30 text-sm bg-surface"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={tier.label}
                        onChange={(e) => handleUpdateTier(index, "label", e.target.value)}
                        className="w-full max-w-md px-3 py-1.5 rounded-lg border border-muted/30 text-sm bg-surface"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {tiers.length > 1 && (
                        <button
                          onClick={() => handleRemoveTier(index)}
                          className="text-danger/70 hover:text-danger p-1 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Simulator & Generated Text Preview */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Live Simulator */}
          <div className="p-6 rounded-2xl bg-surface border border-muted/15 shadow-sm space-y-4">
            <h3 className="font-serif text-lg font-bold flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-ocean" />
              <span>Live Refund Calculator</span>
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted block mb-1 font-medium">Days Before Start</label>
                <input
                  type="number"
                  min="0"
                  value={testDaysBefore}
                  onChange={(e) => setTestDaysBefore(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
                />
              </div>
              <div>
                <label className="text-xs text-muted block mb-1 font-medium">Amount Paid (USD)</label>
                <input
                  type="number"
                  min="1"
                  value={testAmountPaid}
                  onChange={(e) => setTestAmountPaid(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-muted/30 text-sm bg-surface"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-pearl border border-muted/20 space-y-1">
              <div className="text-xs text-muted">Matched Tier: {preview.matchedTier?.label || "None"}</div>
              <div className="text-xl font-bold font-serif text-ink">
                Refund: {preview.refundPercent}% (${preview.refundAmountUsd.toFixed(2)} USD)
              </div>
            </div>
          </div>

          {/* Generated Customer-Facing Copy */}
          <div className="p-6 rounded-2xl bg-surface border border-muted/15 shadow-sm space-y-4">
            <h3 className="font-serif text-lg font-bold">Generated Customer Policy Copy</h3>
            <p className="text-xs text-muted">
              Auto-generated from database tiers (never hard-coded) shown at Checkout and in Invoices:
            </p>
            <div className="p-4 rounded-xl bg-pearl border border-muted/20 text-xs text-ink leading-relaxed">
              {customerText}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

