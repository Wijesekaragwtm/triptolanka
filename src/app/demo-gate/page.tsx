"use client";

import React, { useState } from "react";
import { ShieldCheck, Lock, AlertCircle, ArrowRight } from "lucide-react";

export default function DemoGatePage() {
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim()) {
      setError("Please enter the demo passphrase.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/demo-gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passphrase }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Incorrect passphrase. Please try again.");
        setIsSubmitting(false);
        return;
      }

      // Success: redirect to origin or root
      const params = new URLSearchParams(window.location.search);
      const returnUrl = params.get("returnUrl") || "/";
      window.location.href = returnUrl;
    } catch {
      setError("Network error. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex items-center justify-center p-6 selection:bg-gold">
      <div className="w-full max-w-md bg-surface border border-muted/20 rounded-3xl p-8 shadow-sm space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-ocean/10 text-ocean flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-ink">Demo Environment Gate</h1>
          <p className="text-xs text-muted max-w-xs leading-relaxed">
            This deployment runs in mock demo mode. Please enter the authorized demo passphrase to access simulated itineraries and testing tools.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              Passphrase
            </label>
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter shared demo passphrase..."
              className="w-full px-4 py-3 rounded-2xl bg-pearl border border-muted/20 text-ink text-sm placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-ocean"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-full bg-ocean text-white font-medium text-xs tracking-wider uppercase shadow hover:bg-ocean/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{isSubmitting ? "Verifying..." : "Enter Demo"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 text-center border-t border-muted/10">
          <span className="text-[11px] text-muted flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-gold" />
            <span>TripToLanka Sandbox Access Control</span>
          </span>
        </div>
      </div>
    </div>
  );
}
