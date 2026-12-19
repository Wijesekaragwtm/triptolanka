"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LogIn, Menu, X, Compass, MapPin, Sparkles, ShieldCheck } from "lucide-react";
import { PUBLIC_NAV_ITEMS } from "@/config/navigation";
import { BRAND } from "@/config/brand";

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case "Compass":
        return <Compass className="w-4 h-4" />;
      case "MapPin":
        return <MapPin className="w-4 h-4" />;
      case "Sparkles":
        return <Sparkles className="w-4 h-4" />;
      case "ShieldCheck":
        return <ShieldCheck className="w-4 h-4" />;
      default:
        return <Compass className="w-4 h-4" />;
    }
  };

  return (
    <>
      {/* Floating Pill Navbar (UWS-inspired, 100% Genesis tokens) */}
      <div className="sticky top-3 z-40 w-full px-4 sm:px-6 pointer-events-none">
        <header
          className={`pointer-events-auto max-w-7xl mx-auto rounded-pill border transition-all duration-200 ${
            scrolled
              ? "bg-surface/95 backdrop-blur-md border-controls shadow-lg"
              : "bg-surface/85 backdrop-blur-md border-subtle shadow-sm"
          }`}
        >
          <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Left: Brand Logo */}
            <Link
              href="/"
              className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-brand-focus rounded-pill px-2 py-1"
            >
              <span
                className="w-3 h-3 rounded-pill bg-brand-primary ring-2 ring-brand-focus shrink-0"
                aria-hidden="true"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-primary-ink">
                {BRAND.shortName}
              </span>
            </Link>

            {/* Center: Floating Pill Nav */}
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1 p-1 rounded-pill bg-surface-alt border border-subtle text-xs font-medium"
            >
              {PUBLIC_NAV_ITEMS.map((item) => {
                const isActive =
                  pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`px-3.5 py-1.5 rounded-pill transition-all ${
                      isActive
                        ? "bg-brand-primary text-white shadow-sm"
                        : "text-secondary-ink hover:text-primary-ink hover:bg-surface"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right: ThemeToggle + Portals CTA */}
            <div className="hidden md:flex items-center gap-2">
              <ThemeToggle />
              <Link
                href="/auth/sign-in"
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-pill bg-surface border border-controls text-primary-ink text-xs font-medium hover:bg-surface-alt transition-colors focus:outline-none focus:ring-2 focus:ring-brand-focus"
              >
                <LogIn className="w-3.5 h-3.5 text-brand-link" />
                <span>Sign In / Portals</span>
              </Link>
            </div>

            {/* Mobile Actions: ThemeToggle + Hamburger */}
            <div className="flex md:hidden items-center gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-pill border border-controls bg-surface text-primary-ink hover:bg-surface-alt transition-colors focus:outline-none focus:ring-2 focus:ring-brand-focus min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5 text-primary-ink" />
                ) : (
                  <Menu className="w-5 h-5 text-primary-ink" />
                )}
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* Mobile Drawer rendered outside backdrop-blur header so fixed inset-0 is viewport-relative */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="md:hidden fixed inset-0 top-[76px] z-50 bg-surface border-t border-subtle p-6 flex flex-col justify-between overflow-y-auto animate-in fade-in duration-200"
        >
          <div className="space-y-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-ink">
              Explore {BRAND.shortName}
            </div>
            <nav className="flex flex-col space-y-2">
              {PUBLIC_NAV_ITEMS.map((item) => {
                const isActive =
                  pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-card text-sm font-medium transition-colors min-h-[44px] ${
                      isActive
                        ? "bg-brand-primary text-white"
                        : "text-primary-ink bg-surface-alt border border-subtle hover:border-controls"
                    }`}
                  >
                    <span className={isActive ? "text-white" : "text-brand-link"}>
                      {getIcon(item.iconName)}
                    </span>
                    <div className="flex flex-col">
                      <span>{item.label}</span>
                      {item.description && (
                        <span
                          className={`text-xs ${
                            isActive ? "text-white/80" : "text-secondary-ink"
                          }`}
                        >
                          {item.description}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-6 border-t border-subtle space-y-3">
            <Link
              href="/auth/sign-in"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-sm font-medium transition-colors min-h-[44px]"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Partner Portals</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
