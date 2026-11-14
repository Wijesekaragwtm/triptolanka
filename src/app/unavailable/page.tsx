import React from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, ArrowLeft } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Service Temporarily Unavailable | TripToLanka Sri Lanka",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ServiceUnavailablePage() {
  return (
    <div className="min-h-screen bg-pearl flex items-center justify-center p-6 text-ink">
      <div className="max-w-md w-full bg-surface border border-muted/20 rounded-3xl p-8 sm:p-10 shadow-sm text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-gold/15 text-gold flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8 text-ocean" />
        </div>

        <div className="space-y-2">
          <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">
            Temporarily Unavailable
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Our authentication service is momentarily undergoing brief maintenance or database reconnecting. Please refresh in a few moments.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-surface border border-muted/30 text-ink text-xs font-semibold hover:border-ocean transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Homepage</span>
          </Link>
          <a
            href="javascript:location.reload()"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-90 transition-all shadow-sm"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </a>
        </div>
      </div>
    </div>
  );
}
