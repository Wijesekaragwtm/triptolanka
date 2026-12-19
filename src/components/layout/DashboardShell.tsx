"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { StatusChip } from "@/components/ui/StatusChip";
import {
  LogOut,
  ChevronRight,
  Menu,
  X,
  MoreHorizontal,
  Compass,
  MapPin,
  Sparkles,
  ShieldCheck,
  Building2,
  Car,
  Train,
  Sliders,
  DollarSign,
  TrendingUp,
  Share2,
  Briefcase,
  Calendar,
  QrCode,
  AlertCircle,
} from "lucide-react";
import { UserRole } from "@/lib/auth/session";
import { getNavigationForRole } from "@/config/navigation";
import { useSession } from "@/components/auth/SessionProvider";
import { BRAND } from "@/config/brand";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string | number;
}

interface DashboardShellProps {
  role?: UserRole;
  userName?: string;
  userEmail?: string;
  navItems?: NavItem[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function renderNavIconByName(iconName: string): React.ReactNode {
  switch (iconName) {
    case "Compass":
      return <Compass className="w-4 h-4" />;
    case "MapPin":
      return <MapPin className="w-4 h-4" />;
    case "Sparkles":
      return <Sparkles className="w-4 h-4" />;
    case "ShieldCheck":
      return <ShieldCheck className="w-4 h-4" />;
    case "Building2":
      return <Building2 className="w-4 h-4" />;
    case "Car":
      return <Car className="w-4 h-4" />;
    case "Train":
      return <Train className="w-4 h-4" />;
    case "Sliders":
      return <Sliders className="w-4 h-4" />;
    case "DollarSign":
      return <DollarSign className="w-4 h-4" />;
    case "TrendingUp":
      return <TrendingUp className="w-4 h-4" />;
    case "Share2":
      return <Share2 className="w-4 h-4" />;
    case "Briefcase":
      return <Briefcase className="w-4 h-4" />;
    case "Calendar":
      return <Calendar className="w-4 h-4" />;
    case "QrCode":
      return <QrCode className="w-4 h-4" />;
    default:
      return <Compass className="w-4 h-4" />;
  }
}

export function buildNavItemsForRole(role: UserRole): NavItem[] {
  const configs = getNavigationForRole(role);
  return configs.map((c) => ({
    label: c.label,
    href: c.href,
    icon: renderNavIconByName(c.iconName),
    badge: c.badge,
  }));
}

function ForbiddenNoticeBanner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNotice = searchParams ? searchParams.get("notice") : null;
  // Item 6: Strictly allow-list the notice query flag to the exact value "forbidden"
  const isForbiddenNotice = rawNotice === "forbidden";
  const [dismissed, setDismissed] = useState(false);

  if (!isForbiddenNotice || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("notice");
      const nextSearch = url.searchParams.toString();
      const nextUrl = url.pathname + (nextSearch ? `?${nextSearch}` : "") + url.hash;
      window.history.replaceState({}, "", nextUrl);
      router.replace(nextUrl, { scroll: false });
    }
  };

  return (
    <div
      role="alert"
      className="p-4 rounded-panel bg-status-warning-bg border border-status-warning text-status-warning-text flex items-center justify-between gap-3 text-xs sm:text-sm mb-4"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="w-5 h-5 text-status-warning-text shrink-0" />
        <span className="font-medium">
          Access Restricted: You do not have permission to view that page. You have been redirected to your authorized portal.
        </span>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        className="p-1.5 rounded-btn hover:bg-surface text-status-warning-text min-w-[32px] min-h-[32px] flex items-center justify-center transition-colors"
        aria-label="Dismiss access notice"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function DashboardShell({
  role: fallbackRole,
  userName: fallbackUserName = "Operator",
  userEmail: fallbackUserEmail,
  navItems: _customNavItems,
  title,
  subtitle,
  actions,
  children,
}: DashboardShellProps) {
  const session = useSession();
  const effectiveRole: UserRole = session?.role ?? fallbackRole ?? "CUSTOMER";
  const effectiveUserName = session?.name ?? fallbackUserName;
  const effectiveUserEmail = session?.email ?? fallbackUserEmail;

  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  // Single central role-based navigation config (PR-G1, PR-G3)
  // Guarantees on first load every option the role is allowed to use is visible, flat, and identical across all pages.
  const navItems = buildNavItemsForRole(effectiveRole);

  const roleLabelMap: Record<UserRole, string> = {
    ADMIN: "Administrator",
    WEBSITE_MANAGER: "Website Manager",
    CUSTOMER: "Traveler Account",
    HOTEL_OWNER: "Hotel Partner",
    VEHICLE_OWNER: "Vehicle Chauffeur",
    INFLUENCER: "Creator & Affiliate Partner",
  };

  const isLinkActive = (href: string) => {
    const cleanHref = href.split("#")[0];
    if (cleanHref === "/admin" || cleanHref === "/account" || cleanHref === "/influencer") {
      return pathname === cleanHref;
    }
    return pathname === cleanHref || pathname.startsWith(cleanHref + "/");
  };

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } finally {
      router.push("/auth/sign-in");
    }
  };

  const mobilePrimaryItems = navItems.length > 4 ? navItems.slice(0, 3) : navItems;
  const hasMoreItems = navItems.length > 4;

  return (
    <div className="min-h-screen bg-canvas text-primary-ink flex flex-col lg:flex-row transition-colors">
      {/* Mobile Top Header */}
      <div className="lg:hidden flex items-center justify-between p-4 bg-surface border-b border-subtle sticky top-0 z-40">
        <Link href="/" className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-pill bg-brand-primary ring-2 ring-brand-focus" aria-hidden="true" />
          <span className="font-display font-bold text-lg text-primary-ink">{BRAND.shortName}</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-btn border border-controls text-primary-ink bg-surface-alt min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Toggle navigation drawer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Desktop Sidebar & Mobile Drawer */}
      <aside
        className={`fixed lg:sticky top-0 left-0 bottom-0 z-40 w-64 bg-surface border-r border-subtle flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 overflow-y-auto ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-pill bg-brand-primary ring-2 ring-brand-focus" aria-hidden="true" />
              <span className="font-display text-lg font-bold tracking-tight text-primary-ink">
                {BRAND.shortName}
              </span>
            </Link>
            <div className="hidden lg:block">
              <ThemeToggle />
            </div>
          </div>

          <div className="p-3.5 rounded-panel bg-surface-alt border border-subtle space-y-1">
            <span className="text-[11px] font-medium text-muted-ink uppercase tracking-wider block">
              Logged in as
            </span>
            <div className="font-medium text-sm text-primary-ink truncate">{effectiveUserName}</div>
            {effectiveUserEmail && (
              <div className="text-[11px] text-secondary-ink truncate">{effectiveUserEmail}</div>
            )}
            <StatusChip
              label={roleLabelMap[effectiveRole] || effectiveRole}
              variant="info"
              size="sm"
            />
          </div>

          {/* Navigation Items (Visible on first load in full, no collapse) */}
          <nav aria-label="Portal navigation" className="space-y-1">
            {navItems.map((item) => {
              const active = isLinkActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-btn text-xs sm:text-sm font-medium transition-colors min-h-[44px] ${
                    active
                      ? "bg-brand-primary text-white"
                      : "text-secondary-ink hover:text-primary-ink hover:bg-surface-alt"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={active ? "text-white" : "text-brand-link"}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-pill font-medium ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-surface border border-subtle text-brand-link"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-6 border-t border-subtle space-y-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-2.5 text-xs text-secondary-ink hover:text-status-error-text transition-colors w-full text-left py-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Switch Role / Sign Out</span>
          </button>
          <div className="text-[11px] text-muted-ink">
            {BRAND.displayName} DMC ERP · Protected with Supabase RLS
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="p-6 sm:p-8 border-b border-subtle bg-surface/60 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-secondary-ink">
              <span>Portals</span>
              <ChevronRight className="w-3 h-3 text-muted-ink" />
              <span>{roleLabelMap[effectiveRole] || effectiveRole}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary-ink">
              {title}
            </h1>
            {subtitle && <p className="text-xs sm:text-sm text-secondary-ink">{subtitle}</p>}
          </div>

          {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
        </header>

        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto space-y-8 pb-24 lg:pb-8">
          <React.Suspense fallback={null}>
            <ForbiddenNoticeBanner />
          </React.Suspense>
          {children}
        </main>

        {/* Mobile Bottom Tab Bar with "More" Sheet (PR-G3) */}
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-subtle px-2 py-1.5 flex items-center justify-around shadow-lg"
          aria-label="Mobile primary navigation"
        >
          {mobilePrimaryItems.map((item) => {
            const active = isLinkActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 py-1 px-3 rounded-btn text-[10px] font-medium transition-colors min-h-[44px] justify-center ${
                  active ? "text-brand-link font-bold" : "text-secondary-ink hover:text-primary-ink"
                }`}
              >
                <span className={active ? "text-brand-link" : "text-secondary-ink"}>
                  {item.icon}
                </span>
                <span className="truncate max-w-[70px]">{item.label}</span>
              </Link>
            );
          })}

          {hasMoreItems && (
            <button
              type="button"
              onClick={() => setMoreSheetOpen(true)}
              className="flex flex-col items-center gap-1 py-1 px-3 rounded-btn text-[10px] font-medium text-secondary-ink hover:text-primary-ink min-h-[44px] justify-center"
              aria-label="Open more menu options"
            >
              <MoreHorizontal className="w-4 h-4 text-secondary-ink" />
              <span>More</span>
            </button>
          )}
        </nav>

        {/* Mobile "More" Sheet Drawer (PR-G3) */}
        {moreSheetOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More navigation options"
            className="lg:hidden fixed inset-0 z-50 bg-canvas/80 backdrop-blur-sm flex flex-col justify-end animate-in fade-in duration-150"
            onClick={() => setMoreSheetOpen(false)}
          >
            <div
              className="bg-surface border-t border-subtle rounded-t-card p-6 space-y-4 max-h-[80vh] overflow-y-auto shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-subtle">
                <div>
                  <h3 className="font-display font-bold text-lg text-primary-ink">
                    All Menu Options
                  </h3>
                  <p className="text-xs text-secondary-ink">
                    Complete options for {roleLabelMap[effectiveRole]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(false)}
                  className="p-2 rounded-btn text-secondary-ink hover:text-primary-ink bg-surface-alt border border-controls min-w-[44px] min-h-[44px] flex items-center justify-center"
                  aria-label="Close more menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-2">
                {navItems.map((item) => {
                  const active = isLinkActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreSheetOpen(false)}
                      className={`flex items-center justify-between p-3.5 rounded-panel text-sm transition-colors min-h-[44px] ${
                        active
                          ? "bg-brand-primary text-white font-medium"
                          : "bg-surface-alt border border-subtle text-primary-ink hover:border-controls"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={active ? "text-white" : "text-brand-link"}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-pill bg-surface border border-subtle text-brand-link">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
