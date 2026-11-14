"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LogIn, Menu, X, Compass, MapPin, Sparkles, ShieldCheck } from "lucide-react";
import { PUBLIC_NAV_ITEMS } from "@/config/navigation";

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case "Compass":
        return <Compass className="w-4 h-4" />;
      case "MapPin":
        return <MapPin className="w-4 h-4" />;
      case "Sparkles":
        return <Sparkles className="w-4 h-4 text-gold" />;
      case "ShieldCheck":
        return <ShieldCheck className="w-4 h-4" />;
      default:
        return <Compass className="w-4 h-4" />;
    }
  };

  return (
    <header className="w-full max-w-5xl mx-auto py-4 px-6 sm:px-0 border-b border-muted/20 relative z-40">
      <div className="flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-ocean rounded-lg">
          <div className="w-4 h-4 rounded-full bg-ocean border-2 border-gold shadow-sm" />
          <span className="font-serif text-2xl font-bold tracking-tight text-ink">
            TRIPTOLANKA
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-medium text-muted"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`transition-colors py-1 ${
                  isActive ? "text-ocean font-semibold border-b-2 border-ocean" : "hover:text-ocean"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <ThemeToggle />

          <Link
            href="/auth/sign-in"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface border border-muted/25 text-ink text-xs font-semibold hover:border-ocean transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-ocean"
          >
            <LogIn className="w-3.5 h-3.5 text-ocean" />
            <span>Sign In / Portals</span>
          </Link>
        </nav>

        {/* Mobile Actions: ThemeToggle + Hamburger */}
        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl border border-muted/25 bg-surface text-ink hover:border-ocean transition-colors focus:outline-none focus:ring-2 focus:ring-ocean min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5 text-ink" /> : <Menu className="w-5 h-5 text-ink" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="md:hidden fixed inset-0 top-[65px] z-50 bg-surface/98 backdrop-blur-md border-b border-muted/20 p-6 flex flex-col justify-between overflow-y-auto animate-in fade-in duration-200"
        >
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-muted">Navigation</div>
            <nav className="flex flex-col space-y-2">
              {PUBLIC_NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all min-h-[44px] ${
                      isActive
                        ? "bg-ocean text-white font-semibold shadow-sm"
                        : "text-ink hover:bg-pearl border border-muted/15"
                    }`}
                  >
                    <span className={isActive ? "text-white" : "text-ocean"}>
                      {getIcon(item.iconName)}
                    </span>
                    <div className="flex flex-col">
                      <span>{item.label}</span>
                      {item.description && (
                        <span className={`text-[11px] ${isActive ? "text-white/80" : "text-muted"}`}>
                          {item.description}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-6 border-t border-muted/20 space-y-3">
            <Link
              href="/auth/sign-in"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-ocean text-white font-semibold text-sm shadow-md min-h-[44px]"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Portals</span>
            </Link>
            <p className="text-[11px] text-center text-muted">
              TripToLanka (Pvt) Ltd · SLTDA Registered DMC
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
