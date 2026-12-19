"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BRAND } from "@/config/brand";
import {
  Compass,
  Building2,
  Car,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Check,
  AlertCircle,
  Lock,
  Mail,
  User,
  Phone,
} from "lucide-react";

type AccountType = "CUSTOMER" | "HOTEL_OWNER" | "VEHICLE_OWNER" | "INFLUENCER";

interface AccountOption {
  type: AccountType;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ElementType;
}

const ACCOUNT_OPTIONS: AccountOption[] = [
  {
    type: "CUSTOMER",
    title: "Traveler / Guest",
    subtitle: "Custom-build bespoke multi-stop Sri Lanka tours with instant, transparent pricing.",
    badge: "Instant Access",
    icon: Compass,
  },
  {
    type: "HOTEL_OWNER",
    title: "Hotel & Villa Partner",
    subtitle: "Set room rates, manage allotments, and receive verified guest bookings directly.",
    badge: "SLTDA Verified",
    icon: Building2,
  },
  {
    type: "VEHICLE_OWNER",
    title: "Chauffeur & Fleet Partner",
    subtitle: "Set your own route rates, select tourist seat capacities, and receive tour assignments.",
    badge: "Chauffeur Portal",
    icon: Car,
  },
  {
    type: "INFLUENCER",
    title: "Influencer & Creator",
    subtitle: "Share bespoke Sri Lanka itineraries and earn 30% platform margin commission.",
    badge: "Partner Program",
    icon: Sparkles,
  },
];

export default function SignUpPage() {
  const [selectedType, setSelectedType] = useState<AccountType>("CUSTOMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("+94");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!termsAccepted) {
      setError("Please accept the terms and privacy policy to continue.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "REGISTER",
          accountType: selectedType,
          name,
          email,
          password,
          phone,
          termsAccepted: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Registration failed.");
      }

      window.location.href = data.redirectUrl || "/account";
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-primary-ink flex flex-col justify-between p-4 sm:p-6 transition-colors">
      {/* Top Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-3 px-4 rounded-pill bg-surface border border-subtle shadow-sm">
        <Link href="/" className="flex items-center gap-2.5 group px-1">
          <span
            className="w-3 h-3 rounded-pill bg-brand-primary ring-2 ring-brand-focus"
            aria-hidden="true"
          />
          <span className="font-display text-lg font-bold tracking-tight text-primary-ink">
            {BRAND.shortName}
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/auth/sign-in"
            className="text-xs font-medium text-brand-link hover:underline"
          >
            Already have an account? Sign in &rarr;
          </Link>
        </div>
      </header>

      {/* Main Signup Form Container */}
      <main className="max-w-2xl mx-auto w-full py-10 space-y-6">
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-surface border border-subtle text-brand-link text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{BRAND.shortName} Marketplace Enrollment</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-primary-ink">
            Create Your {BRAND.shortName} Account
          </h1>
          <p className="text-sm text-secondary-ink max-w-md mx-auto">
            Choose how you would like to participate in Sri Lanka&apos;s bespoke luxury tourism
            marketplace.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-panel bg-status-error-bg border border-status-error text-status-error-text text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Account Type Selector Grid (OSC-1) */}
          <div className="space-y-2.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-ink block">
              1. Select Your Account Type
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACCOUNT_OPTIONS.map((opt) => {
                const isSelected = selectedType === opt.type;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setSelectedType(opt.type)}
                    className={`p-4 rounded-card border text-left transition-all relative space-y-2 ${
                      isSelected
                        ? "border-brand-primary bg-surface ring-2 ring-brand-focus shadow-sm"
                        : "border-subtle hover:border-controls bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-panel flex items-center justify-center ${
                            isSelected
                              ? "bg-brand-primary text-white"
                              : "bg-surface-alt text-brand-link"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="font-display font-bold text-sm text-primary-ink">
                          {opt.title}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="w-4 h-4 rounded-pill bg-brand-primary text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-secondary-ink leading-relaxed">{opt.subtitle}</p>
                    <span className="inline-block text-[11px] font-medium text-brand-link px-2.5 py-0.5 rounded-pill bg-surface-alt border border-subtle">
                      {opt.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account Details Form */}
          <div className="p-6 rounded-card bg-surface border border-subtle space-y-4">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-ink block">
              2. Your Contact &amp; Security Credentials
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-name"
                  className="text-xs font-medium text-primary-ink flex items-center gap-1"
                >
                  <User className="w-3 h-3 text-muted-ink" />
                  <span>Full Legal Name</span>
                </label>
                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kasun Silva"
                  className="w-full px-3.5 py-2.5 rounded-input border border-controls bg-canvas text-base md:text-sm text-primary-ink placeholder:text-muted-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="signup-email"
                  className="text-xs font-medium text-primary-ink flex items-center gap-1"
                >
                  <Mail className="w-3 h-3 text-muted-ink" />
                  <span>Email Address</span>
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kasun@example.com"
                  className="w-full px-3.5 py-2.5 rounded-input border border-controls bg-canvas text-base md:text-sm text-primary-ink placeholder:text-muted-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-phone"
                  className="text-xs font-medium text-primary-ink flex items-center gap-1"
                >
                  <Phone className="w-3 h-3 text-muted-ink" />
                  <span>WhatsApp Mobile Number</span>
                </label>
                <input
                  id="signup-phone"
                  name="phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className="w-full px-3.5 py-2.5 rounded-input border border-controls bg-canvas text-base md:text-sm text-primary-ink placeholder:text-muted-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
                />
                <span className="text-[11px] text-secondary-ink block">
                  Used for verified chauffeur pickup updates and OTP codes.
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="signup-password"
                  className="text-xs font-medium text-primary-ink flex items-center gap-1"
                >
                  <Lock className="w-3 h-3 text-muted-ink" />
                  <span>Password (8+ characters)</span>
                </label>
                <input
                  id="signup-password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2.5 rounded-input border border-controls bg-canvas text-base md:text-sm text-primary-ink placeholder:text-muted-ink focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
                />
              </div>
            </div>

            {/* Terms & Privacy */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-secondary-ink leading-snug">
                <input
                  type="checkbox"
                  required
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="w-4 h-4 rounded text-brand-link border-controls mt-0.5 focus:ring-brand-focus"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/policies" className="text-brand-link underline" target="_blank">
                    Terms of Service, Cancellation Tiers
                  </Link>{" "}
                  and{" "}
                  <Link href="/policies" className="text-brand-link underline" target="_blank">
                    Privacy Policy
                  </Link>
                  . Partner and Creator accounts start in Pending Approval pending license
                  verification.
                </span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-6 rounded-btn bg-brand-primary hover:bg-brand-hover text-white font-medium text-sm sm:text-base transition-colors flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-brand-focus disabled:opacity-50 min-h-[44px]"
          >
            {isLoading ? (
              <span>Creating your account...</span>
            ) : (
              <>
                <span>Complete Enrollment</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full py-4 text-center text-xs text-muted-ink border-t border-subtle">
        <span>
          {BRAND.displayName} Sri Lanka DMC ERP &copy; 2026. Zero tolerance for unauthorized role
          escalation.
        </span>
      </footer>
    </div>
  );
}
