"use client";

import React from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LogIn } from "lucide-react";

export function PublicHeader() {
  return (
    <header className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 py-4 px-6 sm:px-0 border-b border-muted/20">
      <Link href="/" className="flex items-center gap-2">
        <div className="w-4 h-4 rounded-full bg-ocean border-2 border-gold shadow-sm" />
        <span className="font-serif text-2xl font-bold tracking-tight text-ink">
          PEARLIANS
        </span>
      </Link>

      <nav
        aria-label="Primary navigation"
        className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-muted"
      >
        <Link href="/packages" className="hover:text-ocean transition-colors">
          Curated Journeys
        </Link>
        <Link href="/plan" className="hover:text-ocean transition-colors">
          Route Builder
        </Link>
        <Link href="/policies" className="hover:text-ocean transition-colors">
          Policies
        </Link>

        <ThemeToggle />

        <Link
          href="/auth/sign-in"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface border border-muted/25 text-ink text-xs font-semibold hover:border-ocean transition-all shadow-sm"
        >
          <LogIn className="w-3.5 h-3.5 text-ocean" />
          <span>Sign In / Portals</span>
        </Link>
      </nav>
    </header>
  );
}
