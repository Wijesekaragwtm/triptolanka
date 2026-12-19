"use client";

import React from "react";
import Link from "next/link";
import { Check, Share2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { formatMoney } from "@/lib/money";
import { BRAND } from "@/config/brand";

interface BuilderHeaderProps {
  currentStep: number;
  onSelectStep: (step: number) => void;
  activeCurrency: string;
  currencies: string[];
  onCurrencyChange: (currency: string) => void;
  hasStops: boolean;
  convertedTotal: number;
  decimals: number;
  shareCopied: boolean;
  onShareDraft: () => void;
}

const BUILDER_STEPS = [
  { step: 1, label: "Travelers" },
  { step: 2, label: "Places" },
  { step: 3, label: "Experiences" },
  { step: 4, label: "Stay & Ride" },
  { step: 5, label: "Review" },
];

export function BuilderHeader({
  currentStep,
  onSelectStep,
  activeCurrency,
  currencies,
  onCurrencyChange,
  hasStops,
  convertedTotal,
  decimals,
  shareCopied,
  onShareDraft,
}: BuilderHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="w-3 h-3 rounded-pill bg-brand-primary ring-2 ring-brand-focus" aria-hidden="true" />
          <span className="font-display font-bold text-base sm:text-lg text-primary-ink">
            {BRAND.shortName}
          </span>
        </Link>

        {/* Step Indicator */}
        <nav
          aria-label="Journey builder steps"
          className="hidden lg:flex items-center gap-1 p-1 rounded-pill bg-surface-alt border border-subtle text-xs font-medium"
        >
          {BUILDER_STEPS.map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => onSelectStep(item.step)}
              className={`px-3 py-1 rounded-pill transition-colors ${
                currentStep === item.step
                  ? "bg-brand-primary text-white"
                  : currentStep > item.step
                  ? "text-brand-link bg-surface"
                  : "text-secondary-ink hover:text-primary-ink"
              }`}
            >
              {item.step}. {item.label}
            </button>
          ))}
        </nav>

        {/* Live Price & Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <label htmlFor="builder-currency-select" className="sr-only">
            Display Currency
          </label>
          <select
            id="builder-currency-select"
            aria-label="Display Currency"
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

          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-muted-ink uppercase font-medium block">
              Estimated Total
            </span>
            <span className="font-display font-bold text-sm text-brand-link">
              {hasStops
                ? formatMoney(convertedTotal, activeCurrency, "en-US", decimals)
                : "Add places"}
            </span>
          </div>

          <ThemeToggle />

          <button
            type="button"
            aria-label="Copy shareable draft link"
            onClick={onShareDraft}
            className="p-2 rounded-pill border border-controls bg-surface text-secondary-ink hover:text-primary-ink hover:bg-surface-alt transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            {shareCopied ? (
              <Check className="w-4 h-4 text-status-success" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Step Strip */}
      <div className="lg:hidden border-t border-subtle px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-surface-alt/60">
        {BUILDER_STEPS.map((item) => (
          <button
            key={item.step}
            type="button"
            onClick={() => onSelectStep(item.step)}
            className={`px-2.5 py-1 rounded-pill text-[11px] font-medium whitespace-nowrap transition-colors ${
              currentStep === item.step
                ? "bg-brand-primary text-white"
                : currentStep > item.step
                ? "bg-surface border border-subtle text-brand-link"
                : "text-secondary-ink"
            }`}
          >
            {item.step}. {item.label}
          </button>
        ))}
      </div>
    </header>
  );
}
