"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  MessageSquare,
  ArrowRight,
  AlertCircle,
  KeyRound,
  Lock,
  Mail,
  UserPlus,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

function SignInContent() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const errorParam = searchParams.get("error");

  const [authMode, setAuthMode] = useState<"EMAIL_PASSWORD" | "WHATSAPP_OTP">("EMAIL_PASSWORD");

  // Credentials state
  const [email, setEmail] = useState("admin@pearlians.com");
  const [password, setPassword] = useState("demo-password-123");

  // WhatsApp OTP state
  const [phoneNumber, setPhoneNumber] = useState("+94771234567");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === "forbidden"
      ? "You do not have permission to access that resource. Please sign in with an authorized account."
      : null
  );

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "EMAIL_PASSWORD",
          email,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Authentication failed");
      }

      const targetUrl = nextParam || data.redirectUrl || "/account";
      window.location.href = targetUrl;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Sign-in error");
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "SEND_OTP",
          phone: phoneNumber,
          channel: "WHATSAPP",
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to send OTP");
      }
      setOtpSent(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "OTP request error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode) return;
    setLoading(true);
    setErrorMsg(null);
    const targetUrl = nextParam || "/account";
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "VERIFY_OTP",
          phone: phoneNumber,
          code: otpCode,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Invalid OTP code");
      }
      window.location.href = targetUrl;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "OTP verification error");
      setLoading(false);
    }
  };

  // Mock OAuth Handler for Dev / Sandbox (WS1)
  const handleOAuthSignIn = async (provider: "google" | "apple") => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "EMAIL_PASSWORD",
          email: `${provider}.traveler@pearlians.com`,
          password: "demo-password-123",
          name: `${provider === "google" ? "Google" : "Apple"} Traveler`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "OAuth failed");
      window.location.href = nextParam || data.redirectUrl || "/account";
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "OAuth error");
      setLoading(false);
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
          <span className="font-serif text-xl tracking-wide font-normal">Pearlians</span>
        </Link>
        <div className="flex items-center gap-4">
          <ThemeToggle />
          <Link
            href="/auth/sign-up"
            className="text-xs font-semibold text-ocean hover:underline flex items-center gap-1"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Account</span>
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-md mx-auto w-full py-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ocean/10 text-ocean text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Secure Marketplace Sign-In</span>
          </div>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-ink">
            Welcome to Pearlians
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Sign in to access your itinerary, partner operations, or creator dashboard.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Auth Mode Tabs */}
        <div className="flex rounded-2xl bg-surface border border-muted/20 p-1">
          <button
            type="button"
            onClick={() => setAuthMode("EMAIL_PASSWORD")}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
              authMode === "EMAIL_PASSWORD"
                ? "bg-ocean text-pearl shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => setAuthMode("WHATSAPP_OTP")}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
              authMode === "WHATSAPP_OTP"
                ? "bg-ocean text-pearl shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            WhatsApp OTP
          </button>
        </div>

        {/* Tab 1: Email & Password */}
        {authMode === "EMAIL_PASSWORD" && (
          <div className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-muted" />
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-muted" />
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-ocean text-pearl font-semibold text-xs sm:text-sm hover:opacity-95 transition-all shadow-md flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-ocean focus:ring-offset-2 disabled:opacity-50"
              >
                {loading ? (
                  <span>Signing in...</span>
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-muted/20" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-surface px-2 text-muted font-bold text-[10px]">
                  Or continue with
                </span>
              </div>
            </div>

            {/* Social OAuth Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleOAuthSignIn("google")}
                className="py-2.5 px-3 rounded-xl border border-muted/20 bg-pearl text-xs font-semibold text-ink hover:bg-surface flex items-center justify-center gap-2 transition-all"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Google</span>
              </button>
              <button
                type="button"
                onClick={() => handleOAuthSignIn("apple")}
                className="py-2.5 px-3 rounded-xl border border-muted/20 bg-pearl text-xs font-semibold text-ink hover:bg-surface flex items-center justify-center gap-2 transition-all"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.38c.62-.75 1.04-1.8 1.01-2.88-.96.04-2.12.64-2.8 1.44-.59.69-1.11 1.76-1.01 2.82 1.07.08 2.18-.54 2.8-1.38z" />
                </svg>
                <span>Apple</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: WhatsApp OTP */}
        {authMode === "WHATSAPP_OTP" && (
          <div className="p-6 rounded-3xl bg-surface border border-muted/15 shadow-sm space-y-4">
            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-ocean" />
                    WhatsApp Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+94 77 123 4567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl text-xs sm:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                  />
                  <span className="text-[10px] text-muted block">
                    We will send a 6-digit verification code to your WhatsApp.
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-ocean text-pearl font-semibold text-xs sm:text-sm hover:opacity-95 transition-all shadow-md flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-ocean focus:ring-offset-2 disabled:opacity-50"
                >
                  {loading ? <span>Sending Code...</span> : <span>Send WhatsApp Code</span>}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-gold" />
                    Enter 6-Digit Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-muted/20 bg-pearl font-mono text-center text-lg tracking-widest text-ink focus:outline-none focus:ring-2 focus:ring-ocean"
                  />
                  <div className="flex items-center justify-between text-[10px] text-muted pt-1">
                    <span>Sent to {phoneNumber}</span>
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="text-ocean underline"
                    >
                      Change Number
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-ocean text-pearl font-semibold text-xs sm:text-sm hover:opacity-95 transition-all shadow-md flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-ocean focus:ring-offset-2 disabled:opacity-50"
                >
                  {loading ? <span>Verifying...</span> : <span>Confirm &amp; Sign In</span>}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Links to Sign Up & Booking Lookup */}
        <div className="text-center space-y-2 text-xs text-muted">
          <p>
            Don&apos;t have an account?{" "}
            <Link href="/auth/sign-up" className="text-ocean font-bold underline">
              Enroll as Traveler, Partner, or Creator
            </Link>
          </p>
          <p>
            Have a booking reference?{" "}
            <Link href="/policies" className="hover:text-ink underline">
              Find my itinerary
            </Link>
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full py-4 text-center text-xs text-muted border-t border-muted/15">
        <span>Pearlians Sri Lanka DMC ERP &copy; 2026. Official Luxury Tourism Engine.</span>
      </footer>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-pearl flex items-center justify-center font-serif text-ink">
          Loading Pearlians Portal...
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
