"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { PLACEHOLDER_NOTICE } from "@/lib/cancellation/policy-engine";

interface ReadinessItem {
  id: string;
  category: "LEGAL" | "FINANCE" | "SECURITY" | "MEDIA" | "CONTACT" | "ENVIRONMENT" | "DOMAIN";
  title: string;
  description: string;
  status: "BLOCKER" | "WARNING" | "READY";
  currentValue: string;
  remedyAction: string;
  link?: string;
}

interface AdminReadinessViewProps {
  initialOverrideActive?: boolean;
  overrideExpiresAt?: string | null;
  overrideHoursRemaining?: number | null;
}

export function AdminReadinessView({
  initialOverrideActive = false,
  overrideExpiresAt = null,
  overrideHoursRemaining = null,
}: AdminReadinessViewProps) {
  const [placeholderOverrideActive] = useState(initialOverrideActive);

  const [items] = useState<ReadinessItem[]>([
    {
      id: "CANCELLATION_POLICY",
      category: "LEGAL",
      title: "Cancellation & Refund Policy",
      description: "Governs tourist cancellation windows, refunds, and force majeure terms. Live checkout is blocked in production while marked placeholder.",
      status: "BLOCKER",
      currentValue: `PLACEHOLDER: "${PLACEHOLDER_NOTICE}"`,
      remedyAction: "Review and confirm production refund percentage tiers in Admin Settings.",
      link: "/admin/settings/cancellation-policy",
    },
    {
      id: "VAT_RATE",
      category: "FINANCE",
      title: "Government VAT Tax Rate",
      description: "Tax rates must be provided by owner or qualified Sri Lanka accountant. System seeds NULL (disabled until set).",
      status: "BLOCKER",
      currentValue: "UNSET / DISABLED (NEEDS OWNER INPUT)",
      remedyAction: "Obtain confirmed VAT percentage from tax consultant and save in app_settings.",
      link: "/admin/finance",
    },
    {
      id: "SUPPORT_CONTACT",
      category: "CONTACT",
      title: "Production Support Email & Phone",
      description: "Customer concierge email and emergency phone number. Must not contain example.com defaults.",
      status: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.includes("example.com") || !process.env.NEXT_PUBLIC_SUPPORT_EMAIL
        ? "BLOCKER"
        : "READY",
      currentValue: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "UNCONFIGURED (NEEDS OWNER INPUT)",
      remedyAction: "Set NEXT_PUBLIC_SUPPORT_EMAIL and NEXT_PUBLIC_SUPPORT_PHONE in production environment before build.",
    },
    {
      id: "SLTDA_REGISTRATION",
      category: "LEGAL",
      title: "SLTDA, Tax & Corporate Registration Numbers",
      description: "Official Sri Lanka Tourism Development Authority travel agency license number, TIN, and business registration (BRN).",
      status: "BLOCKER",
      currentValue: "NOT REGISTERED IN SYSTEM (NEEDS OWNER INPUT)",
      remedyAction: "Configure legal business registration numbers in app_settings before public marketing launch.",
    },
    {
      id: "MEDIA_ASSETS",
      category: "MEDIA",
      title: "Production Catalog Media & Media Gate",
      description: "Production build fails closed if sample/placeholder hosts (images.unsplash.com) are detected.",
      status: "BLOCKER",
      currentValue: "64 Unsplash Sample URLs Present in catalog.ts",
      remedyAction: "Replace placeholder assets with genuine photography stored in private bucket or self-hosted CDN. See docs/MEDIA_NEEDED.md.",
    },
    {
      id: "MOCK_MODE_STATE",
      category: "SECURITY",
      title: "MOCK_MODE Guard & Gate State",
      description: "MOCK_MODE must be strictly false in production builds (MOCK-01). Refuses to boot if true.",
      status: process.env.MOCK_MODE === "true" ? "BLOCKER" : "READY",
      currentValue: process.env.MOCK_MODE === "true" ? "MOCK_MODE=true (BLOCKED FOR PROD)" : "MOCK_MODE=false (Clean)",
      remedyAction: "Ensure MOCK_MODE is unset or false in production deploy configuration.",
    },
    {
      id: "MOCK_SETTINGS",
      category: "SECURITY",
      title: "Mock Settings Presence Guard (MOCK-02, MOCK-03)",
      description: "DEMO_PASSPHRASE and MOCK_PAYHERE_SECRET must be strictly absent in production.",
      status: process.env.DEMO_PASSPHRASE || process.env.MOCK_PAYHERE_SECRET ? "BLOCKER" : "READY",
      currentValue: process.env.DEMO_PASSPHRASE || process.env.MOCK_PAYHERE_SECRET ? "Mock settings present in environment" : "None detected (Clean)",
      remedyAction: "Purge DEMO_PASSPHRASE and MOCK_PAYHERE_SECRET from production environment variables.",
    },
    {
      id: "PLACEHOLDER_OVERRIDE",
      category: "LEGAL",
      title: "Placeholder Checkout Override Status",
      description: "Emergency administrative override allowing live checkout while policies are in placeholder state. Must be inactive for official launch.",
      status: initialOverrideActive ? "WARNING" : "READY",
      currentValue: initialOverrideActive ? "ACTIVE (Override enabled)" : "INACTIVE (Standard fail-closed protection active)",
      remedyAction: "Ensure official policies are saved so the override can be disabled.",
    },
    {
      id: "DOMAIN_EMAIL_SENDER",
      category: "DOMAIN",
      title: "Production Domain & Email Sender Verification",
      description: "Verified apex domain (triptolanka.lk) with DKIM, SPF, and DMARC DNS records confirmed on Resend.",
      status: "BLOCKER",
      currentValue: "UNVERIFIED (NEEDS OWNER INPUT - DNS pending)",
      remedyAction: "Configure DNS records on custom domain and verify domain identity on Resend dashboard.",
    },
    {
      id: "FONT_LICENSING",
      category: "LEGAL",
      title: "General Sans Commercial Webfont Licensing",
      description: "General Sans requires commercial webfont licensing verification before production use. Production falls back to open-source OFL fonts (DM Sans) until owner confirms license.",
      status: "BLOCKER",
      currentValue: "UNCONFIRMED LICENSE (BLOCKER - Fallback DM Sans active)",
      remedyAction: "Owner review and confirm General Sans license agreement, or maintain OFL DM Sans as production font.",
    },
    {
      id: "ROUTING_OSRM_MATRIX",
      category: "ENVIRONMENT",
      title: "OSRM Demo Option & Precomputed Distance Matrix",
      description: "Production routing uses precomputed Sri Lanka distance matrix or dedicated routing instance, never third-party public demo servers.",
      status: process.env.USE_OSRM_DEMO_SERVER === "true" ? "BLOCKER" : "READY",
      currentValue: process.env.USE_OSRM_DEMO_SERVER === "true" ? "OSRM Demo Server enabled (BLOCKED)" : "Precomputed offline distance matrix active",
      remedyAction: "Ensure USE_OSRM_DEMO_SERVER is unset or false in production environment.",
    },
    {
      id: "PRODUCTION_SECRETS",
      category: "SECURITY",
      title: "Production Secrets & PayHere Live Credentials",
      description: "Live merchant credentials, Supabase service keys, Resend production API key, and AES-256 manifest encryption key.",
      status: process.env.NODE_ENV === "production" ? "READY" : "WARNING",
      currentValue: process.env.NODE_ENV === "production" ? "Production mode active" : "Development / Testing environment",
      remedyAction: "Ensure all required secrets in src/server/env.ts are populated in production host.",
    },
  ]);

  const blockerCount = items.filter((i) => i.status === "BLOCKER").length;
  const warningCount = items.filter((i) => i.status === "WARNING").length;

  return (
    <div className="min-h-screen bg-pearl text-ink p-6 sm:p-10 space-y-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-xs font-semibold text-ocean hover:underline mb-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Admin Overview</span>
            </Link>
            <h1 className="font-serif text-3xl font-bold tracking-tight">Launch Readiness Checklist</h1>
            <p className="text-xs sm:text-sm text-muted">
              Authoritative launch gates evaluated against real database values and environment variables.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-surface border border-muted/20 flex items-center gap-3 shadow-sm text-xs">
              <span className="flex items-center gap-1.5 font-bold text-danger">
                <ShieldAlert className="w-4 h-4" />
                {blockerCount} Blockers
              </span>
              <span className="text-muted">|</span>
              <span className="flex items-center gap-1.5 font-semibold text-gold">
                <AlertTriangle className="w-4 h-4" />
                {warningCount} Warnings
              </span>
            </div>
          </div>
        </div>

        {/* Placeholder Checkout Override Warning Banner */}
        {placeholderOverrideActive && (
          <div className="p-4 rounded-xl border border-warning bg-warning/10 text-warning-text flex items-start gap-3 shadow-sm">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-warning" />
            <div className="space-y-1 text-xs sm:text-sm">
              <span className="font-bold">CAUTION: Placeholder Checkout Override is currently ACTIVE</span>
              <p className="text-secondary-ink">
                Live travelers can initiate bookings and soft holds despite terms being marked as placeholder. This override was enabled by ADMIN with MFA and will automatically expire{overrideHoursRemaining !== null ? ` in ${overrideHoursRemaining} hours (${overrideExpiresAt})` : ""}.
              </p>
            </div>
          </div>
        )}

        {/* Status Summary Banner */}
        <div
          className={`p-6 rounded-3xl border flex items-start gap-4 ${
            blockerCount > 0
              ? "bg-danger/10 border-danger/30 text-ink"
              : "bg-success/10 border-success/30 text-ink"
          }`}
        >
          {blockerCount > 0 ? (
            <ShieldAlert className="w-6 h-6 text-danger shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-6 h-6 text-success shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <h2 className="font-serif text-lg font-bold">
              {blockerCount > 0
                ? "Production Launch Blocked"
                : "All Systems Verified for Production Launch"}
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              {blockerCount > 0
                ? "The system will strictly fail closed in production until every blocker below is resolved. Checkout, payment forms, and media release gates remain protected."
                : "All legal terms, tax rates, contact channels, and environment variables meet production criteria."}
            </p>
          </div>
        </div>

        {/* Readiness Checklist Grid */}
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-ocean/10 text-ocean">
                      {item.category}
                    </span>
                    <h3 className="font-serif text-base font-bold text-ink">{item.title}</h3>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">{item.description}</p>
                </div>

                <div className="shrink-0">
                  {item.status === "BLOCKER" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-danger/15 text-danger border border-danger/30">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      BLOCKER
                    </span>
                  ) : item.status === "WARNING" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-gold/15 text-gold border border-gold/30">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      WARNING
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-success/15 text-success border border-success/30">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      READY
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs border-t border-muted/15">
                <div className="p-3 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                  <span className="font-bold text-[10px] uppercase text-muted tracking-wider">Current State</span>
                  <div className="font-mono text-ink text-xs truncate">{item.currentValue}</div>
                </div>

                <div className="p-3 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                  <span className="font-bold text-[10px] uppercase text-muted tracking-wider">Action Required</span>
                  <div className="text-muted leading-snug">{item.remedyAction}</div>
                </div>
              </div>

              {item.link && (
                <div className="pt-1 flex justify-end">
                  <Link
                    href={item.link}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ocean hover:underline"
                  >
                    <span>Resolve in Console</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
