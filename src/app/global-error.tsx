"use client";

import React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-pearl text-ink flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-3xl bg-surface border border-muted/20 shadow-sm text-center space-y-4">
          <h1 className="font-serif text-2xl font-bold">TripToLanka Service Recovery</h1>
          <p className="text-xs text-muted">
            An unexpected application error occurred. Please reload to resume your Sri Lanka tour planning.
          </p>
          <button
            onClick={() => reset()}
            className="px-6 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-95 transition-opacity"
          >
            Reload Application
          </button>
        </div>
      </body>
    </html>
  );
}

