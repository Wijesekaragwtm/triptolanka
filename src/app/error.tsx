"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-pearl text-ink flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full p-8 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-danger/10 text-danger mx-auto flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-bold">Something interrupted your journey</h1>
        <p className="text-xs text-muted">
          Our operations team has logged this event. Your draft itinerary remains safely preserved in your session.
        </p>
        {error?.digest && (
          <p className="font-mono text-[11px] text-muted">Reference ID: {error.digest}</p>
        )}
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-95"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-full border border-muted/30 text-ink text-xs font-semibold hover:bg-pearl"
          >
            Return Home
          </Link>
        </div>
      </div>
    </main>
  );
}

