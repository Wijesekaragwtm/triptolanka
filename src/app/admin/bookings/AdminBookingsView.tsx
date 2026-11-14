"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AdminBookingRow, BookingMetricSummary } from "@/lib/bookings/admin-bookings-service";
import { Car, CreditCard, Filter, Hotel, Search, Train, UserCheck } from "lucide-react";

interface AdminBookingsViewProps {
  initialMetrics: BookingMetricSummary;
  initialBookings: AdminBookingRow[];
  userRole: "ADMIN" | "WEBSITE_MANAGER";
  userEmail: string;
}

export function AdminBookingsView({
  initialMetrics,
  initialBookings,
  userRole,
  userEmail,
}: AdminBookingsViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [quickView, setQuickView] = useState<string>("ALL");

  const filteredBookings = useMemo(() => {
    return initialBookings.filter((b) => {
      // 1. Text Search (Ref, Lead name, phone-last-4, or chauffeur)
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesRef = b.bookingRef.toLowerCase().includes(q);
        const matchesName = b.customerName.toLowerCase().includes(q);
        const matchesPhone = b.phoneLastFour?.includes(q);
        const matchesChauffeur = b.assignedChauffeurName?.toLowerCase().includes(q);
        if (!matchesRef && !matchesName && !matchesPhone && !matchesChauffeur) {
          return false;
        }
      }

      // 2. Status Filter
      if (statusFilter !== "ALL" && b.status !== statusFilter) {
        return false;
      }

      // 3. Quick Views
      if (quickView === "NEEDS_CHAUFFEUR" && b.assignedChauffeurName) {
        return false;
      }
      if (quickView === "AWAITING_WIRE" && b.status !== "DRAFT") {
        return false;
      }
      if (quickView === "OVERDUE_BALANCE" && b.balanceDueUsd <= 0) {
        return false;
      }

      return true;
    });
  }, [initialBookings, search, statusFilter, quickView]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 font-sans">
      {/* Top Console Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-subtle">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display font-bold text-2xl text-primary-ink tracking-tight">
              Bookings & Operations Console
            </h1>
            <span className="text-xs px-2 py-0.5 rounded-full font-mono font-medium bg-canvas border border-subtle text-secondary-ink">
              Migration 014
            </span>
          </div>
          <p className="text-sm text-secondary-ink mt-1">
            Dispatch logistics, partner verification, chauffeur allocation, and financial settlement.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-secondary-ink">
          <span>Signed in as:</span>
          <span className="font-semibold text-primary-ink font-mono">{userEmail}</span>
          <span className="px-2 py-0.5 rounded bg-surface border border-subtle font-mono text-[11px] font-bold text-brand-link">
            {userRole}
          </span>
        </div>
      </div>

      {/* Metrics Strip (4 KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Active Confirmed Tours"
          value={initialMetrics.activeBookingsCount}
          subtext="Deposit or fully paid"
          icon={<CreditCard className="w-5 h-5" />}
          trend={{ value: "+2 this week", isPositive: true }}
        />
        <KPICard
          title="Supplier Pending"
          value={initialMetrics.pendingSupplierConfirmations}
          subtext="Hotels / fleet unconfirmed"
          icon={<Hotel className="w-5 h-5" />}
        />
        <KPICard
          title="Train Legs in Window"
          value={initialMetrics.trainLegsInQueueWindow}
          subtext="Entering T-30d queue"
          icon={<Train className="w-5 h-5" />}
        />
        <KPICard
          title="On-Island Active"
          value={initialMetrics.activeOnIslandTours}
          subtext="In-transit today"
          icon={<Car className="w-5 h-5" />}
        />
      </div>

      {/* Filter and Quick View Controls */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted pointer-events-none" />
            <Input
              type="text"
              placeholder="Search by Booking Ref (PL-2026-...), traveler name, phone last-4, or chauffeur..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-secondary-ink font-medium">
              <Filter className="w-3.5 h-3.5" />
              <span>Status:</span>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs h-9 px-3 rounded-md bg-canvas border border-subtle text-primary-ink focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID_LOCKED">Confirmed (Paid Locked)</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DRAFT">Draft / Awaiting Wire</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Quick View Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-subtle text-xs">
          <span className="text-muted font-medium mr-1">Quick Views:</span>
          {[
            { id: "ALL", label: "All Bookings" },
            { id: "NEEDS_CHAUFFEUR", label: "Needs Chauffeur Assignment" },
            { id: "AWAITING_WIRE", label: "Awaiting Bank Transfer" },
            ...(process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_APP_ENV !== "production"
              ? [{ id: "OVERDUE_BALANCE", label: "Balance Follow-up (NEEDS OWNER INPUT - SPEC GAP)" }]
              : []),
          ].map((qv) => (
            <button
              key={qv.id}
              onClick={() => setQuickView(qv.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                quickView === qv.id
                  ? "bg-primary text-white shadow-sm"
                  : "bg-surface hover:bg-canvas text-secondary-ink border border-subtle"
              }`}
            >
              {qv.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Bookings Table */}
      <Card className="overflow-hidden">
        {filteredBookings.length === 0 ? (
          <EmptyState
            title="No Bookings Found"
            description={
              search || statusFilter !== "ALL" || quickView !== "ALL"
                ? "No bookings matched your active search query or filter criteria."
                : "Zero traveler bookings recorded. When travelers complete checkout, confirmed bookings will appear here."
            }
            actionText={search || statusFilter !== "ALL" ? "Clear Filters" : undefined}
            onAction={() => {
              setSearch("");
              setStatusFilter("ALL");
              setQuickView("ALL");
            }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-canvas border-b border-subtle text-secondary-ink font-semibold">
                  <th className="py-3 px-4">Booking Ref</th>
                  <th className="py-3 px-4">Lead Traveler</th>
                  <th className="py-3 px-4">Dates & Duration</th>
                  <th className="py-3 px-4">Route Waypoints</th>
                  <th className="py-3 px-4">Chauffeur</th>
                  <th className="py-3 px-4">Hotel Confirm</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle bg-surface">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-canvas/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-primary-ink">
                      <Link
                        href={`/admin/bookings/${b.id}`}
                        className="hover:text-primary transition-colors hover:underline focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        {b.bookingRef}
                      </Link>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-primary-ink">{b.customerName}</div>
                      <div className="text-[11px] text-muted">Tel: ***-***-{b.phoneLastFour || "9077"}</div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-primary-ink">{b.startDate}</div>
                      <div className="text-[11px] text-secondary-ink">{b.totalDays} days ({b.adults}A, {b.children}C)</div>
                    </td>

                    <td className="py-3.5 px-4 max-w-[180px] truncate" title={b.destinations.join(" → ")}>
                      <span className="text-secondary-ink font-medium">
                        {b.destinations.join(" → ")}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {b.assignedChauffeurName ? (
                        <div className="flex items-center gap-1.5 text-primary-ink">
                          <UserCheck className="w-3.5 h-3.5 text-status-success" />
                          <span className="font-medium">{b.assignedChauffeurName}</span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-status-warning-bg text-status-warning">
                          Needs Driver
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusChip
                        variant={
                          b.hotelConfirmationStatus === "CONFIRMED"
                            ? "success"
                            : b.hotelConfirmationStatus === "ACTION_REQUIRED"
                            ? "danger"
                            : "warning"
                        }
                        label={b.hotelConfirmationStatus}
                      />
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <div className="text-primary-ink font-bold">${b.amountPaidUsd.toLocaleString()} / ${b.grossTotalUsd.toLocaleString()}</div>
                      <div className="text-[11px] text-secondary-ink">
                        {b.balanceDueUsd > 0 ? (
                          <span className="text-status-warning font-semibold">Bal: ${b.balanceDueUsd.toLocaleString()}</span>
                        ) : (
                          <span className="text-status-success">Paid in Full</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <Link href={`/admin/bookings/${b.id}`}>
                        <Button variant="secondary" size="sm">
                          Manage
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
