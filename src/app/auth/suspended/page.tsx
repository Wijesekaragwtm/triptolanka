import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, Mail } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account Status | TripToLanka Sri Lanka",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountSuspendedPage() {
  return (
    <div className="min-h-screen bg-pearl flex items-center justify-center p-6 text-ink">
      <div className="max-w-md w-full bg-surface border border-muted/20 rounded-3xl p-8 sm:p-10 shadow-sm text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-danger/10 text-danger flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">
            Account Suspended
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Your account access is currently restricted by administration. To resolve this or inquire about your status, please reach out to our concierge team.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-pearl border border-muted/15 flex items-center justify-center gap-2 text-xs font-medium text-ink">
          <Mail className="w-4 h-4 text-ocean" />
          <span>{process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "concierge@example.com"}</span>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Homepage</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
