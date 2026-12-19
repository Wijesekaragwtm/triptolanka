"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, Clock } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BRAND } from "@/config/brand";

interface CheckoutHeaderProps {
  activeCurrency: string;
  currencies: string[];
  onCurrencyChange: (currency: string) => void;
}

export function CheckoutHeader({
  activeCurrency,
  currencies,
  onCurrencyChange,
}: CheckoutHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-subtle bg-surface/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/plan"
            aria-label="Back to journey builder"
            className="p-2 rounded-pill border border-controls bg-surface-alt text-secondary-ink hover:text-primary-ink transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline-block w-2.5 h-2.5 rounded-pill bg-brand-primary" aria-hidden="true" />
            <span className="font-display font-bold text-sm sm:text-base text-primary-ink truncate">
              {BRAND.shortName} Checkout &amp; Logistics
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <select
            aria-label="Checkout Currency"
            value={activeCurrency}
            onChange={(e) => onCurrencyChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-input border border-controls bg-surface text-xs font-medium text-primary-ink focus:outline-none focus:ring-2 focus:ring-brand-focus"
          >
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-status-warning-text bg-status-warning-bg border border-status-warning/30 px-3 py-1 rounded-pill">
            <Clock className="w-3.5 h-3.5" />
            <span>Soft Hold: 15:00 active</span>
          </div>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
