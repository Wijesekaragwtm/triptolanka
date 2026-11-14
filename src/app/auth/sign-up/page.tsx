"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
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

      // Hard redirect to ensure edge middleware receives freshly minted cookie
      window.location.href = data.redirectUrl || "/account";
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between p-4 sm:p-6 transition-colors selection:bg-gold selection:text-ink">
      {/* Top Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4 border-b border-muted/15">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-full bg-ocean flex items-center justify-center text-pearl font-serif font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
            P
          </div>
          <span className="font-serif text-xl tracking-wide font-normal">TripToLanka</span>
        </Link>
        <div className="flex items-center gap-4">
          <ThemeToggle />
          <Link
            href="/auth/sign-in"
            className="text-xs font-semibold text-ocean hover:underline"
          >
            Already have an account? Sign in &rarr;
          </Link>
        </div>
      </header>

      {/* Main Signup Form Container */}
      <main className="max-w-2xl mx-auto w-full py-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ocean/10 text-ocean text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>TripToLanka Marketplace Enrollment</span>
          </div>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-ink">
            Create Your TripToLanka Account
          </h1>
          <p className="text-xs sm:text-sm text-muted max-w-md mx-auto">
            Choose how you would like to participate in Sri Lanka&apos;s bespoke luxury tourism marketplace.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Account Type Selector Grid (OSC-1) */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted">
              1. Select Your Account Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACCOUNT_OPTIONS.map((opt) => {
                const isSelected = selectedType === opt.type;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setSelectedType(opt.type)}
                    className={`p-4 rounded-2xl border text-left transition-all relative space-y-1.5 ${
                      isSelected
                        ? "border-ocean bg-ocean/10 shadow-sm ring-1 ring-ocean"
                        : "border-muted/20 hover:border-muted/40 bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                            isSelected ? "bg-ocean text-pearl" : "bg-pearl text-muted"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="font-serif font-bold text-sm text-ink">
                          {opt.title}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="w-4 h-4 rounded-full bg-ocean text-pearl flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted leading-relaxed">{opt.subtitle}</p>
                    <span className="inline-block text-[10px] font-semibold text-ocean px-2 py-0.5 rounded-full bg-pearl border border-muted/15">
                      {opt.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account Details Form */}
          <div className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
            <label className="text-xs font-bold uppercase tracking-wider text-muted block">
              2. Your Contact &amp; Security Credentials
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink flex items-center gap-1">
                  <User className="w-3 h-3 text-muted" />
                  Full Legal Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kasun Silva"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink flex items-center gap-1">
                  <Mail className="w-3 h-3 text-muted" />
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kasun@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink flex items-center gap-1">
                  <Phone className="w-3 h-3 text-muted" />
                  WhatsApp Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                />
                <span className="text-[10px] text-muted block">
                  Used for verified chauffeur pickup updates and OTP codes.
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink flex items-center gap-1">
                  <Lock className="w-3 h-3 text-muted" />
                  Password (8+ characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                />
              </div>
            </div>

            {/* Terms & Privacy */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-muted leading-snug">
                <input
                  type="checkbox"
                  required
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="w-4 h-4 rounded text-ocean border-muted/30 mt-0.5 focus:ring-ocean"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/policies" className="text-ocean underline" target="_blank">
                    Terms of Service, Cancellation Tiers
                  </Link>{" "}
                  and{" "}
                  <Link href="/policies" className="text-ocean underline" target="_blank">
                    Privacy Policy
                  </Link>
                  . Partner and Creator accounts start in Pending Approval pending license verification.
                </span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-6 rounded-2xl bg-ocean text-pearl font-serif font-bold text-sm sm:text-base hover:opacity-95 transition-all shadow-md flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-ocean focus:ring-offset-2 disabled:opacity-50"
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
      <footer className="max-w-4xl mx-auto w-full py-4 text-center text-xs text-muted border-t border-muted/15">
        <span>TripToLanka Sri Lanka DMC ERP &copy; 2026. Zero tolerance for unauthorized role escalation.</span>
      </footer>
    </div>
  );
}
