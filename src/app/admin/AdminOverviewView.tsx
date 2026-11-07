"use client";

import React from "react";
import Link from "next/link";
import {
  Compass,
  AlertCircle,
  Clock,
  CheckCircle2,
  TrendingUp,
  Building2,
  Car,
  Train,
  ArrowRight,
  Sparkles,
  Share2,
  BarChart3,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";

export function AdminOverviewView() {
  const isProduction = process.env.NODE_ENV === "production";
  const [alerts, setAlerts] = React.useState<
    Array<{
      id: string;
      orderId: string;
      reason: string;
      details: string;
      timestamp: string;
    }>
  >([]);
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);
  const [reasonInput, setReasonInput] = React.useState<string>("");

  React.useEffect(() => {
    fetch("/api/admin/alerts")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.alerts)) {
          setAlerts(data.alerts);
        }
      })
      .catch(() => {});
  }, []);

  const handleResolveAlert = async (
    alertId: string,
    action: "CONFIRM_MANUALLY" | "REFUND" | "DISMISS"
  ) => {
    if (!reasonInput || reasonInput.trim().length < 3) {
      alert("A valid resolution reason (at least 3 characters) is required for forensic audit logging.");
      return;
    }

    try {
      const resp = await fetch("/api/admin/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertId,
          action,
          reason: reasonInput.trim(),
        }),
      });

      if (resp.ok) {
        setAlerts((prev) => prev.filter((a) => a.id !== alertId));
        setResolvingId(null);
        setReasonInput("");
      } else {
        const data = await resp.json();
        alert(`Failed to resolve alert: ${data.message || data.error}`);
      }
    } catch {
      alert("Network error while resolving alert.");
    }
  };

  const navItems = [
    { label: "Overview", href: "/admin", icon: <Compass className="w-4 h-4" /> },
    { label: "Financial Intelligence", href: "/admin/statistics", icon: <BarChart3 className="w-4 h-4" /> },
    { label: "Influencer Affiliates", href: "/admin/influencers", icon: <Share2 className="w-4 h-4" /> },
    { label: "Style Guide", href: "/admin/styleguide", icon: <Sparkles className="w-4 h-4" /> },
    { label: "Destinations", href: "/admin/catalog/destinations", icon: <Building2 className="w-4 h-4" /> },
    { label: "Vehicle Fleet & Seats", href: "/admin/catalog/vehicles", icon: <Car className="w-4 h-4" /> },
    { label: "Railway Queue", href: "/admin/railway", icon: <Train className="w-4 h-4" /> },
    { label: "Cancellation Policy", href: "/admin/settings/cancellation-policy", icon: <Clock className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="ADMIN"
      userName="Admin Operations"
      userEmail="admin@example.com"
      navItems={navItems}
      title="Command Center"
      subtitle="Real-time Sri Lanka operations, arrivals, fleet dispatch, and railway allocations"
      actions={
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-success/15 text-success">
          <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
          Realtime Dispatch Active
        </span>
      }
    >
      <div className="space-y-8">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Executive Command Center (Simulated Fleet & Allotments)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}

        {/* Urgent Security & Operational Mismatch Alerts (FIND-05) */}
        {alerts.length > 0 && (
          <div className="p-4 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 space-y-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-500" />
              <h3 className="font-semibold text-sm">
                Urgent: {alerts.length} Payment Mismatch Alert{alerts.length > 1 ? "s" : ""} Requiring Operational Review
              </h3>
            </div>
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="p-3.5 rounded-2xl bg-surface/90 border border-rose-500/20 text-xs flex flex-col gap-2 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-ink">{alert.orderId}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold text-[10px]">
                        {alert.reason}
                      </span>
                      <span className="text-muted">{alert.details}</span>
                    </div>
                    {resolvingId !== alert.id && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-muted whitespace-nowrap">
                          {new Date(alert.timestamp).toLocaleTimeString()}
                        </span>
                        <button
                          onClick={() => { setResolvingId(alert.id); setReasonInput(""); }}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold text-xs hover:bg-rose-500/30 transition-colors"
                        >
                          Resolve
                        </button>
                      </div>
                    )}
                  </div>

                  {resolvingId === alert.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rose-500/20">
                      <input
                        type="text"
                        placeholder="Enter forensic resolution reason (e.g. Verified wire transfer receipt #8812)..."
                        value={reasonInput}
                        onChange={(e) => setReasonInput(e.target.value)}
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-surface border border-muted/30 text-xs text-ink"
                      />
                      <button
                        onClick={() => handleResolveAlert(alert.id, "CONFIRM_MANUALLY")}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-medium text-xs hover:bg-emerald-700"
                      >
                        Confirm Manually
                      </button>
                      <button
                        onClick={() => handleResolveAlert(alert.id, "REFUND")}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-medium text-xs hover:bg-amber-700"
                      >
                        Refund
                      </button>
                      <button
                        onClick={() => handleResolveAlert(alert.id, "DISMISS")}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-medium text-xs hover:bg-rose-700"
                      >
                        Dismiss
                      </button>
                      <button
                        onClick={() => { setResolvingId(null); setReasonInput(""); }}
                        className="px-2 py-1.5 rounded-lg bg-muted/20 text-muted text-xs hover:bg-muted/30"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Priority Operational KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Today's Arrivals"
            value={isProduction ? "0 Tours" : "8 Tours"}
            subtext="BIA Airport & Local Pickups"
            icon={<Clock className="w-5 h-5 text-ocean" />}
          />
          <KPICard
            title="Active Mid-Tour"
            value={isProduction ? "0 Tours" : "24 Tours"}
            subtext="Across 9 destinations"
            icon={<TrendingUp className="w-5 h-5 text-gold" />}
            trend={!isProduction ? { value: "+18% this week", isPositive: true } : undefined}
          />
          <KPICard
            title="Partner Confirmations"
            value={isProduction ? "100.0%" : "96.4%"}
            subtext="Within 4-hour SLA limit"
            icon={<CheckCircle2 className="w-5 h-5 text-success" />}
            trend={{ value: "SLA Compliant", isPositive: true }}
          />
          <KPICard
            title="Urgent Alerts"
            value={`${alerts.length} Alert${alerts.length === 1 ? "" : "s"}`}
            subtext={alerts.length > 0 ? "Payment mismatch review required" : "Zero open breakdowns or SOS"}
            icon={
              <AlertCircle
                className={`w-5 h-5 ${alerts.length > 0 ? "text-rose-500 animate-pulse" : "text-success"}`}
              />
            }
          />
        </div>

        {/* Quick Operations Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/admin/catalog/vehicles"
            className="p-5 rounded-3xl bg-surface border border-muted/20 hover:border-ocean/40 shadow-sm transition-all group flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-ocean/10 text-ocean flex items-center justify-center">
                <Car className="w-5 h-5" />
              </div>
              <h3 className="font-serif font-bold text-lg text-ink group-hover:text-ocean transition-colors">
                Vehicle Fleet & Seats (DEC-007)
              </h3>
              <p className="text-xs text-muted">
                Configure tourist seat capacities, vehicle types (Sedan, Luxury Van, Safari Jeep, Minibus, Coach), and partner fleets dynamically.
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-ocean">
              <span>Manage Dynamic Fleet</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/admin/railway"
            className="p-5 rounded-3xl bg-surface border border-muted/20 hover:border-ocean/40 shadow-sm transition-all group flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-gold/15 text-gold flex items-center justify-center">
                <Train className="w-5 h-5" />
              </div>
              <h3 className="font-serif font-bold text-lg text-ink group-hover:text-ocean transition-colors">
                30-Day Railway Saloon Queue
              </h3>
              <p className="text-xs text-muted">
                Process Sri Lanka Railways observation saloon bookings, view Stage 4 decrypted manifests, and issue PNR reservations.
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-ocean">
              <span>Open Railway Queue</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/admin/catalog/destinations"
            className="p-5 rounded-3xl bg-surface border border-muted/20 hover:border-ocean/40 shadow-sm transition-all group flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-success/15 text-success flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="font-serif font-bold text-lg text-ink group-hover:text-ocean transition-colors">
                Destinations & Geographic Hubs
              </h3>
              <p className="text-xs text-muted">
                Manage Sri Lanka destinations, geographic coordinates, and topological route sequence indexes for the route engine.
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-ocean">
              <span>Manage Destinations</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        {/* Live Operations Summaries */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-muted/15 pb-3">
              <div className="space-y-0.5">
                <h3 className="font-serif font-bold text-base text-ink">Recent Fleet Milestones</h3>
                <p className="text-xs text-muted">Live chauffeur tracking updates</p>
              </div>
              <StatusChip label="Chauffeur Portal Sync" variant="info" size="sm" />
            </div>
            {isProduction ? (
              <div className="p-8 text-center text-xs text-muted">
                No active fleet movements currently dispatched. Real-time chauffeur status updates appear here during active tour operations.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {[
                  {
                    ref: "PL-2026-8812",
                    driver: "Priyantha Silva (HiAce)",
                    event: "Arrived at BIA Arrivals Hall",
                    time: "10 mins ago",
                  },
                  {
                    ref: "PL-2026-9041",
                    driver: "Kasun Jayawardena (Prius)",
                    event: "En route to Heritance Kandalama",
                    time: "42 mins ago",
                  },
                  {
                    ref: "PL-2026-8902",
                    driver: "Sunil Wickramasinghe (Coaster)",
                    event: "Tour completed at BIA Airport",
                    time: "2 hours ago",
                  },
                ].map((log, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-pearl border border-muted/15 flex items-center justify-between"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono font-bold text-ocean">{log.ref}</span>
                      <p className="text-ink font-semibold">{log.event}</p>
                      <p className="text-muted text-[11px]">{log.driver}</p>
                    </div>
                    <span className="text-[11px] text-muted">{log.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-muted/15 pb-3">
              <div className="space-y-0.5">
                <h3 className="font-serif font-bold text-base text-ink">Boutique Hotel Network</h3>
                <p className="text-xs text-muted">SLTDA partner inventory health</p>
              </div>
              <StatusChip label="100% Online" variant="success" size="sm" />
            </div>
            {isProduction ? (
              <div className="p-8 text-center text-xs text-muted">
                No live hotel allotments pending confirmation. Partner hotel bookings will show here upon guest confirmation.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {[
                  {
                    hotel: "Heritance Kandalama (Sigiriya)",
                    status: "1 Pending Arrival Confirmation",
                    driverRoom: "Provided",
                  },
                  {
                    hotel: "The Grand Hotel (Nuwara Eliya)",
                    status: "Alloted & Confirmed",
                    driverRoom: "Provided",
                  },
                  {
                    hotel: "Earl's Regency (Kandy)",
                    status: "Alloted & Confirmed",
                    driverRoom: "Provided",
                  },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-pearl border border-muted/15 flex items-center justify-between"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-ink">{item.hotel}</p>
                      <p className="text-muted text-[11px]">{item.status}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-surface border border-muted/20 text-muted font-medium text-[10px]">
                      Chauffeur Qtrs: {item.driverRoom}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
