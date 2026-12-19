"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

interface CheckoutConfirmedViewProps {
  confirmedRef: string;
  amountDueNow: number;
  balanceDueLater: number;
  confirmedInvoice: string | null;
}

export function CheckoutConfirmedView({
  confirmedRef,
  amountDueNow,
  balanceDueLater,
  confirmedInvoice,
}: CheckoutConfirmedViewProps) {
  return (
    <main className="min-h-screen bg-canvas text-primary-ink flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full rounded-card bg-surface border border-subtle p-8 shadow-sm space-y-6">
        <div className="w-16 h-16 rounded-pill bg-status-success-bg border border-status-success text-status-success-text flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold text-primary-ink">Booking Confirmed!</h1>
          <p className="text-secondary-ink text-sm">
            Your inventory hold has been locked and verified on the server. Booking Reference:{" "}
            <strong className="text-primary-ink font-mono">{confirmedRef}</strong>
          </p>
        </div>

        <div className="p-4 rounded-panel bg-surface-alt border border-subtle text-xs text-left space-y-2">
          <div className="flex justify-between font-medium text-primary-ink">
            <span>Amount Paid:</span>
            <span>${amountDueNow.toLocaleString()} USD</span>
          </div>
          <div className="flex justify-between text-secondary-ink">
            <span>Remaining Balance:</span>
            <span>${balanceDueLater.toLocaleString()} USD (Due 30 days before tour)</span>
          </div>
          {confirmedInvoice && (
            <div className="flex justify-between text-brand-link font-mono pt-2 border-t border-subtle">
              <span>Commercial Invoice:</span>
              <span>{confirmedInvoice}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`/verify/${confirmedRef}`}
            className="px-5 py-2.5 rounded-btn bg-brand-primary hover:bg-brand-hover text-white text-sm font-medium transition-colors min-h-[44px] flex items-center justify-center"
          >
            View Cryptographic QR Voucher
          </Link>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-btn border border-controls bg-surface hover:bg-surface-alt text-primary-ink text-sm font-medium transition-colors min-h-[44px] flex items-center justify-center"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
