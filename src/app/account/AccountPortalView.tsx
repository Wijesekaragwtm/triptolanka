"use client";

import React from "react";
import Link from "next/link";
import {
  Compass,
  Calendar,
  Building2,
  FileText,
  Printer,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  MapPin,
  Image as ImageIcon,
  Search,
  RotateCcw,
  CreditCard,
  MessageSquare,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";
import { BookingListResult, TravelerBookingSummary } from "@/lib/bookings/server-booking-service";

interface AccountPortalViewProps {
  session?: {
    userId: string;
    email: string;
    name?: string;
    role: string;
  };
  bookingData?: BookingListResult;
  activeFilter?: "all" | "upcoming" | "completed" | "cancelled";
  activeSearch?: string;
  activeSort?: "date_asc" | "date_desc" | "created_desc";
  activePage?: number;
}

export function AccountPortalView({
  session,
  bookingData,
  activeFilter = "all",
  activeSearch = "",
  activeSort = "date_desc",
  activePage = 1,
}: AccountPortalViewProps) {
  const navItems = [
    { label: "My Expeditions", href: "/account", icon: <Compass className="w-4 h-4" /> },
    { label: "Custom Tour Builder", href: "/plan", icon: <MapPin className="w-4 h-4" /> },
    { label: "Curated Packages", href: "/packages", icon: <Sparkles className="w-4 h-4" /> },
    { label: "Destination Guides", href: "/places/sigiriya", icon: <Building2 className="w-4 h-4" /> },
    { label: "Photo Gallery", href: "/gallery", icon: <ImageIcon className="w-4 h-4" /> },
  ];

  const isProduction = process.env.NODE_ENV === "production";
  const isDevWithoutProps = !isProduction && !bookingData;

  if (isDevWithoutProps) {
    return (
      <DashboardShell
        role="CUSTOMER"
        userName={session?.name || "Verified Traveler"}
        userEmail={session?.email || "traveler@example.com"}
        navItems={navItems}
        title="My Sri Lanka Journeys"
        subtitle="Manage your confirmed expeditions, access official travel documents, and coordinate with your chauffeur guide."
      >
        <div className="space-y-6">
          <div className="p-3 bg-ocean/5 border border-ocean/20 rounded-2xl flex items-center justify-between text-xs text-ocean">
            <span className="font-semibold">Dev Mode: Showing seeded sample tour PL-2026-8812 for UI testing. Production renders honest empty state.</span>
            <span className="font-mono text-[11px] bg-ocean/10 px-2 py-0.5 rounded-full">DEV_ONLY</span>
          </div>
          <div id="bookings" className="rounded-3xl bg-surface border border-muted/20 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-ocean bg-ocean/10 px-2.5 py-0.5 rounded-full">
                PL-2026-8812
              </span>
              <StatusChip label="Confirmed" variant="success" size="md" />
            </div>
            <h3 className="font-serif font-bold text-xl text-ink">
              7-Day Cultural Triangle &amp; Tea Highlands Expedition
            </h3>
          </div>
        </div>
      </DashboardShell>
    );
  }

  const counts = bookingData?.counts || { all: 0, upcoming: 0, completed: 0, cancelled: 0 };
  const bookings = bookingData?.bookings || [];
  const totalCount = bookingData?.totalCount ?? 0;
  const totalPages = bookingData?.totalPages ?? 1;

  // Compute summary metrics if bookings exist
  const totalPaidUsd = bookings.reduce((sum, b) => sum + (b.amountPaidUsd || 0), 0);
  const nextUpcoming = bookings
    .filter((b) => b.status !== "COMPLETED" && b.status !== "CANCELLED" && b.status !== "REFUNDED")
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];

  const tabs: Array<{ id: "all" | "upcoming" | "completed" | "cancelled"; label: string; count: number }> = [
    { id: "all", label: "All Expeditions", count: counts.all },
    { id: "upcoming", label: "Upcoming & In-Progress", count: counts.upcoming },
    { id: "completed", label: "Completed Journeys", count: counts.completed },
    { id: "cancelled", label: "Cancelled & Refunded", count: counts.cancelled },
  ];

  function buildFilterUrl(newTab?: string, newSort?: string, newPage?: number) {
    const params = new URLSearchParams();
    const tabToUse = newTab !== undefined ? newTab : activeFilter;
    if (tabToUse && tabToUse !== "all") params.set("tab", tabToUse);
    if (activeSearch) params.set("search", activeSearch);
    const sortToUse = newSort !== undefined ? newSort : activeSort;
    if (sortToUse && sortToUse !== "date_desc") params.set("sort", sortToUse);
    const pageToUse = newPage !== undefined ? newPage : activePage;
    if (pageToUse && pageToUse > 1) params.set("page", pageToUse.toString());
    const qs = params.toString();
    return qs ? `/account?${qs}` : "/account";
  }

  return (
    <DashboardShell
      role="CUSTOMER"
      userName={session?.name || "Verified Traveler"}
      userEmail={session?.email || "traveler@example.com"}
      navItems={navItems}
      title="My Sri Lanka Journeys"
      subtitle="Manage your confirmed expeditions, access official travel documents, and coordinate with your chauffeur guide."
      actions={
        <Link
          href="/plan"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-ocean hover:opacity-95 text-white shadow-sm transition-all"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Plan Bespoke Tour</span>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* KPI Cards when bookings exist */}
        {counts.all > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard
              title="Total Expeditions"
              value={counts.all.toString()}
              subtext="Registered in account"
              icon={<Compass className="w-5 h-5 text-ocean" />}
            />
            <KPICard
              title="Upcoming Expeditions"
              value={counts.upcoming.toString()}
              subtext={nextUpcoming ? `Next: ${nextUpcoming.startDate}` : "None scheduled"}
              icon={<Calendar className="w-5 h-5 text-gold" />}
            />
            <KPICard
              title="Completed Journeys"
              value={counts.completed.toString()}
              subtext="Memories across Ceylon"
              icon={<Building2 className="w-5 h-5 text-ocean" />}
            />
            <KPICard
              title="Total Paid (USD)"
              value={`$${totalPaidUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              subtext="Verified payments"
              icon={<ShieldCheck className="w-5 h-5 text-success" />}
            />
          </div>
        )}

        {/* Filter Tabs, Search & Sort Bar */}
        {counts.all > 0 && (
          <div className="rounded-2xl bg-surface border border-muted/20 p-4 space-y-4 shadow-sm">
            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-muted/15 pb-3">
              {tabs.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <Link
                    key={tab.id}
                    href={buildFilterUrl(tab.id, undefined, 1)}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-ocean text-white shadow-xs"
                        : "bg-surface hover:bg-pearl text-muted hover:text-ink border border-muted/20"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isActive ? "bg-white/20 text-white" : "bg-muted/15 text-muted"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Search & Sort Controls (Pre-Hydration Form Anchor) */}
            <form method="GET" action="/account" className="flex flex-wrap items-center justify-between gap-3">
              {activeFilter !== "all" && <input type="hidden" name="tab" value={activeFilter} />}
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    name="search"
                    defaultValue={activeSearch}
                    placeholder="Search by booking ref, destination, date..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-muted/20 bg-pearl text-ink text-xs focus:outline-hidden focus:border-ocean transition-all"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-ocean hover:opacity-95 text-white text-xs font-semibold shadow-xs transition-all"
                >
                  Search
                </button>
                {activeSearch && (
                  <Link
                    href={buildFilterUrl(undefined, undefined, 1).replace(`search=${encodeURIComponent(activeSearch)}`, "")}
                    className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear</span>
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="sort-select" className="text-xs text-muted font-medium whitespace-nowrap">
                  Sort:
                </label>
                <select
                  id="sort-select"
                  name="sort"
                  defaultValue={activeSort}
                  onChange={(e) => {
                    const target = buildFilterUrl(undefined, e.target.value, 1);
                    window.location.href = target;
                  }}
                  className="rounded-xl border border-muted/20 bg-pearl text-ink text-xs px-3 py-1.5 focus:outline-hidden focus:border-ocean"
                >
                  <option value="date_desc">Latest Departure</option>
                  <option value="date_asc">Earliest Departure</option>
                  <option value="created_desc">Recently Booked</option>
                </select>
              </div>
            </form>
          </div>
        )}

        {/* Bookings List or Honest Empty State */}
        {bookings.length > 0 ? (
          <div className="space-y-4" id="bookings">
            {bookings.map((booking: TravelerBookingSummary) => (
              <div
                key={booking.bookingRef}
                className="rounded-3xl bg-surface border border-muted/20 shadow-sm p-6 space-y-5 transition-all hover:border-ocean/30"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-muted/15 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ocean bg-ocean/10 px-2.5 py-0.5 rounded-full">
                        {booking.bookingRef}
                      </span>
                      <StatusChip
                        label={booking.statusPlain}
                        variant={booking.statusBadgeVariant}
                        size="md"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted pt-1">
                      <Calendar className="w-3.5 h-3.5 text-muted" />
                      <span>
                        Departure: <strong>{booking.startDate}</strong>
                        {booking.endDate ? ` — ${booking.endDate}` : ""} ({booking.totalDays} Days)
                      </span>
                      <span>&bull;</span>
                      <Users className="w-3.5 h-3.5 text-muted" />
                      <span>
                        {booking.adults} Adults{booking.children > 0 ? `, ${booking.children} Children` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end space-y-0.5">
                    <div className="text-sm font-bold text-ink">
                      ${booking.grossTotalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                    </div>
                    <div className="text-xs text-muted">
                      Paid: ${booking.amountPaidUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      {booking.balanceDueUsd > 0 && (
                        <span className="text-warning font-semibold ml-1">
                          (Balance: ${booking.balanceDueUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Destinations tags */}
                {booking.destinations && booking.destinations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted font-medium mr-1">Route:</span>
                    {booking.destinations.map((dest, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold bg-pearl text-ink px-2.5 py-1 rounded-full border border-muted/15"
                      >
                        <MapPin className="w-3 h-3 text-ocean" />
                        <span>{dest}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Action Links (Primary Actions as Real Anchors) */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-muted/15">
                  <Link
                    href={`/account/tours/${booking.bookingRef}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ocean hover:opacity-95 text-white text-xs font-bold shadow-xs transition-all"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Full Journey & Manifest</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>

                  {booking.hasConfirmationLetter && (
                    <Link
                      href={`/verify/${booking.bookingRef}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-muted/20 hover:bg-pearl text-xs font-semibold text-ink transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5 text-ocean" />
                      <span>Print Official A4 Letter</span>
                    </Link>
                  )}

                  {booking.canPayBalance && (
                    <Link
                      href={`/checkout?bookingRef=${booking.bookingRef}&pay=balance`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gold hover:opacity-95 text-ink text-xs font-bold shadow-xs transition-all"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay Remaining Balance</span>
                    </Link>
                  )}

                  {booking.status === "COMPLETED" && (
                    <Link
                      href={`/account/tours/${booking.bookingRef}/feedback`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gold/30 hover:bg-gold/10 text-xs font-semibold text-ink transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-gold" />
                      <span>Review Journey & Tip Chauffeur</span>
                    </Link>
                  )}
                </div>
              </div>
            ))}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-muted/20">
                <div>
                  {activePage > 1 ? (
                    <Link
                      href={buildFilterUrl(undefined, undefined, activePage - 1)}
                      className="px-4 py-2 rounded-full border border-muted/20 hover:bg-pearl text-xs font-semibold text-ink transition-colors"
                    >
                      &larr; Previous Page
                    </Link>
                  ) : (
                    <span className="px-4 py-2 rounded-full border border-muted/10 text-xs text-muted/50 cursor-not-allowed">
                      &larr; Previous Page
                    </span>
                  )}
                </div>
                <span className="text-xs text-muted font-medium">
                  Page {activePage} of {totalPages} ({totalCount} total)
                </span>
                <div>
                  {activePage < totalPages ? (
                    <Link
                      href={buildFilterUrl(undefined, undefined, activePage + 1)}
                      className="px-4 py-2 rounded-full border border-muted/20 hover:bg-pearl text-xs font-semibold text-ink transition-colors"
                    >
                      Next Page &rarr;
                    </Link>
                  ) : (
                    <span className="px-4 py-2 rounded-full border border-muted/10 text-xs text-muted/50 cursor-not-allowed">
                      Next Page &rarr;
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : counts.all > 0 ? (
          /* Filtered empty state */
          <div className="rounded-3xl bg-surface border border-muted/20 p-8 text-center space-y-3">
            <h3 className="font-serif font-bold text-lg text-ink">No bookings found</h3>
            <p className="text-xs text-muted max-w-md mx-auto">
              No expeditions match your current search &ldquo;{activeSearch}&rdquo; or filter.
            </p>
            <div className="pt-2">
              <Link
                href="/account"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-95"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset all filters</span>
              </Link>
            </div>
          </div>
        ) : (
          /* Honest Empty State for Travelers with zero bookings (PR-G7 & Item 1) */
          <div id="bookings" className="rounded-3xl bg-surface border border-muted/20 shadow-sm p-8 sm:p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-ocean/10 text-ocean flex items-center justify-center mx-auto">
              <Compass className="w-7 h-7" />
            </div>
            <h2 className="font-serif font-bold text-2xl text-ink">You have no active tour bookings yet</h2>
            <p className="text-sm text-muted max-w-lg mx-auto">
              When you confirm an expedition with Pearlians, your live itinerary, chauffeur guide assignment, official vouchers, and passenger manifest will appear here.
            </p>
            <div className="pt-4 flex flex-wrap justify-center gap-3">
              <Link
                href="/plan"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold bg-ocean text-white hover:opacity-95 shadow-sm transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>Plan Your Bespoke Tour</span>
              </Link>
              <Link
                href="/packages"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold border border-muted/20 hover:bg-pearl text-ink transition-all"
              >
                <Compass className="w-4 h-4 text-ocean" />
                <span>Explore Signature Packages</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
