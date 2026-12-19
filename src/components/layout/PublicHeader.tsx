"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  LogIn,
  Menu,
  X,
  Compass,
  MapPin,
  Sparkles,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import { PUBLIC_NAV_ITEMS } from "@/config/navigation";
import { BRAND } from "@/config/brand";

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const primaryItems = PUBLIC_NAV_ITEMS.filter((item) => !item.inMoreMenu);
  const moreItems = PUBLIC_NAV_ITEMS.filter((item) => item.inMoreMenu);

  const isPathActive = (href: string, exact?: boolean) => {
    if (exact || href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  const isMoreActive = moreItems.some((item) => isPathActive(item.href, item.exact));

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
      {/* Floating Liquid-Glass Pill Navbar */}
      <div className="sticky top-3 z-40 w-full px-4 sm:px-6 pointer-events-none">
        <header
          className={`pointer-events-auto max-w-7xl mx-auto rounded-pill glass-nav transition-all duration-200 ${
            scrolled ? "shadow-xl" : ""
          }`}
        >
          <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Left: Brand Logo */}
            <Link
              href="/"
              className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-brand-focus rounded-pill px-2 py-1 shrink-0"
            >
              <span
                className="w-3 h-3 rounded-pill bg-brand-primary ring-2 ring-brand-focus shrink-0"
                aria-hidden="true"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-primary-ink">
                {BRAND.shortName}
              </span>
            </Link>

            {/* Center: Standard Floating Pill Nav (Home, About, Tours, Plan Tour, Services, Contact, More) */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-0.5 p-1 rounded-pill bg-surface-alt/80 border border-subtle text-xs font-medium"
            >
              {primaryItems.map((item) => {
                const isActive = isPathActive(item.href, item.exact);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-pill transition-all whitespace-nowrap ${
                      isActive
                        ? "bg-brand-primary text-white shadow-sm"
                        : "text-secondary-ink hover:text-primary-ink hover:bg-surface"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              {/* More Dropdown */}
              {moreItems.length > 0 && (
                <div className="relative" ref={moreRef}>
                  <button
                    type="button"
                    onClick={() => setMoreOpen((prev) => !prev)}
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-pill transition-all whitespace-nowrap ${
                      isMoreActive || moreOpen
                        ? "bg-surface text-primary-ink border border-subtle"
                        : "text-secondary-ink hover:text-primary-ink hover:bg-surface"
                    }`}
                  >
                    <span>More</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        moreOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {moreOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-60 rounded-card glass-panel p-2 space-y-1 shadow-xl z-50"
                    >
                      {moreItems.map((item) => {
                        const isActive = isPathActive(item.href, item.exact);
                        return (
                          <Link
                            key={item.id}
                            href={item.href}
                            role="menuitem"
                            onClick={() => setMoreOpen(false)}
                            className={`flex items-start gap-2.5 p-2.5 rounded-panel transition-colors ${
                              isActive
                                ? "bg-brand-primary text-white"
                                : "hover:bg-surface-alt text-primary-ink"
                            }`}
                          >
                            <span className={`mt-0.5 ${isActive ? "text-white" : "text-brand-link"}`}>
                              {getIcon(item.iconName)}
                            </span>
                            <div>
                              <div className="text-xs font-medium">{item.label}</div>
                              {item.description && (
                                <div
                                  className={`text-[11px] leading-snug ${
                                    isActive ? "text-white/80" : "text-secondary-ink"
                                  }`}
                                >
                                  {item.description}
                                </div>
                              )}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </nav>

            {/* Right: ThemeToggle + Portals CTA */}
            <div className="hidden lg:flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <Link
                href="/auth/sign-in"
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-pill glass-pill text-primary-ink text-xs font-medium hover:bg-surface transition-colors focus:outline-none focus:ring-2 focus:ring-brand-focus"
              >
                <LogIn className="w-3.5 h-3.5 text-brand-link" />
                <span>Sign In</span>
              </Link>
            </div>

            {/* Mobile/Tablet Actions: ThemeToggle + Hamburger */}
            <div className="flex lg:hidden items-center gap-2">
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
          className="lg:hidden fixed inset-0 top-[76px] z-50 bg-surface border-t border-subtle p-6 flex flex-col justify-between overflow-y-auto animate-in fade-in duration-200"
        >
          <div className="space-y-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-ink">
              Explore {BRAND.shortName}
            </div>
            <nav className="flex flex-col space-y-2">
              {PUBLIC_NAV_ITEMS.map((item) => {
                const isActive = isPathActive(item.href, item.exact);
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
