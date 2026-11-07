"use client";

import React, { useState } from "react";
import {
  Train,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Compass,
  Building2,
  Car,
  Sparkles,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StatusChip } from "@/components/ui/StatusChip";
import { KPICard } from "@/components/ui/KPICard";

interface RailwayQueueItem {
  id: string;
  bookingRef: string;
  travelDate: string; // YYYY-MM-DD
  route: string;
  trainName: string;
  saloonClass: "OBSERVATION_SALOON" | "FIRST_CLASS_AIR_CONDITIONED" | "SECOND_CLASS_RESERVED";
  passengerCount: number;
  leadPassenger: string;
  passports: { name: string; passport: string; nationality: string }[];
  windowOpenDate: string; // T-31 days
  status: "WINDOW_OPEN_TODAY" | "QUEUED_PENDING_WINDOW" | "TICKETS_ISSUED";
  pnr?: string;
}

const INITIAL_QUEUE: RailwayQueueItem[] = [
  {
    id: "rw-101",
    bookingRef: "PL-2026-8812",
    travelDate: "2026-11-19",
    route: "Kandy (KDT) → Nanu Oya (NOA)",
    trainName: "Podi Menike Express #1005",
    saloonClass: "OBSERVATION_SALOON",
    passengerCount: 3,
    leadPassenger: "Marcus Vance",
    passports: [
      { name: "Marcus Vance", passport: "P123456789", nationality: "British" },
      { name: "Sarah Vance", passport: "P987654321", nationality: "British" },
      { name: "Leo Vance", passport: "P554433221", nationality: "British" },
    ],
    windowOpenDate: "2026-10-19",
    status: "WINDOW_OPEN_TODAY",
  },
  {
    id: "rw-102",
    bookingRef: "PL-2026-9041",
    travelDate: "2026-11-21",
    route: "Nanu Oya (NOA) → Ella (ELL)",
    trainName: "Udarata Menike Express #1015",
    saloonClass: "OBSERVATION_SALOON",
    passengerCount: 4,
    leadPassenger: "Elena Rostova",
    passports: [
      { name: "Elena Rostova", passport: "R77481920", nationality: "German" },
      { name: "Lukas Weber", passport: "R99381922", nationality: "German" },
      { name: "Mia Weber", passport: "R11223344", nationality: "German" },
      { name: "Noah Weber", passport: "R55667788", nationality: "German" },
    ],
    windowOpenDate: "2026-10-21",
    status: "WINDOW_OPEN_TODAY",
  },
  {
    id: "rw-103",
    bookingRef: "PL-2026-9280",
    travelDate: "2026-12-05",
    route: "Kandy (KDT) → Ella (ELL)",
    trainName: "Ella Odyssey Special Tourist Train",
    saloonClass: "FIRST_CLASS_AIR_CONDITIONED",
    passengerCount: 2,
    leadPassenger: "David Miller",
    passports: [
      { name: "David Miller", passport: "A44556677", nationality: "Australian" },
      { name: "Claire Miller", passport: "A88990011", nationality: "Australian" },
    ],
    windowOpenDate: "2026-11-04",
    status: "QUEUED_PENDING_WINDOW",
  },
];

export function AdminRailwayView() {
  const isProduction = process.env.NODE_ENV === "production";
  const [queue, setQueue] = useState<RailwayQueueItem[]>(isProduction ? [] : INITIAL_QUEUE);
  const [selectedItem, setSelectedItem] = useState<RailwayQueueItem | null>(null);
  const [pnrInput, setPnrInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const handleIssueTickets = (itemId: string) => {
    if (!pnrInput) return;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, status: "TICKETS_ISSUED", pnr: pnrInput }
          : item
      )
    );
    setNotice(`✓ PNR "${pnrInput}" recorded for booking. Railway tickets marked issued!`);
    setTimeout(() => setNotice(null), 3000);
    setSelectedItem(null);
    setPnrInput("");
  };

  const navItems = [
    { label: "Overview", href: "/admin", icon: <Compass className="w-4 h-4" /> },
    { label: "Destinations", href: "/admin/catalog/destinations", icon: <Building2 className="w-4 h-4" /> },
    { label: "Vehicle Fleet & Seats", href: "/admin/catalog/vehicles", icon: <Car className="w-4 h-4" /> },
    { label: "Railway Queue", href: "/admin/railway", icon: <Train className="w-4 h-4" /> },
    { label: "Cancellation Policy", href: "/admin/settings/cancellation-policy", icon: <Clock className="w-4 h-4" /> },
    { label: "Style Guide", href: "/admin/styleguide", icon: <Sparkles className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="ADMIN"
      userName="Admin Operations"
      userEmail="admin@example.com"
      navItems={navItems}
      title="30-Day Railway Ticket Queue"
      subtitle="Sri Lanka Railways (SLR) Observation Saloon & Tourist Train seat allocations"
    >
      <div className="space-y-6">
        {!isProduction && (
          <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-ink text-xs flex items-center justify-between">
            <span>Sri Lanka Railways Test Queue (Simulated SLR Allotments)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold text-ink">DEV_ONLY</span>
          </div>
        )}

        {notice && (
          <div className="p-4 rounded-2xl bg-success/15 border border-success/30 text-success text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{notice}</span>
          </div>
        )}

        {/* Operational Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KPICard
            title="Window Open Today (T-31)"
            value={isProduction ? "0 Bookings" : "2 Bookings"}
            subtext={isProduction ? "No train segments waiting for T-31 fulfillment" : "Immediate booking at Fort Station or SLR e-service"}
            icon={<AlertTriangle className="w-5 h-5 text-gold" />}
            trend={!isProduction ? { value: "SLR T-31 day opening window", isPositive: false } : undefined}
          />
          <KPICard
            title="Upcoming in Queue"
            value={isProduction ? "0 Bookings" : "1 Booking"}
            subtext="Waiting for T-31 day reservation window"
            icon={<Clock className="w-5 h-5 text-ocean" />}
          />
          <KPICard
            title="Observation Saloon Demand"
            value={isProduction ? "0% Filled" : "100% Filled"}
            subtext="Kandy to Ella & Nanu Oya scenic legs"
            icon={<Train className="w-5 h-5 text-success" />}
            trend={!isProduction ? { value: "Peak season allocation", isPositive: true } : undefined}
          />
        </div>

        {/* Modal for PNR entry */}
        {selectedItem && (
          <div className="p-6 rounded-3xl bg-surface border-2 border-ocean/40 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-muted/15 pb-3">
              <div>
                <h3 className="font-serif font-bold text-lg text-ink">
                  Record Sri Lanka Railways PNR: {selectedItem.bookingRef}
                </h3>
                <p className="text-xs text-muted">
                  Route: {selectedItem.route} • {selectedItem.passengerCount} Passengers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="text-xs text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>

            {/* Manifest table for railway counter clerk */}
            <div className="p-4 rounded-2xl bg-pearl border border-muted/20 space-y-2">
              <span className="text-[11px] font-bold text-muted uppercase tracking-wider block">
                SLR Passenger Manifest (Decrypted from Stage 4)
              </span>
              <div className="space-y-1 text-xs">
                {selectedItem.passports.map((p, idx) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-muted/10">
                    <span className="font-bold text-ink">{p.name} ({p.nationality})</span>
                    <span className="font-mono text-ocean font-bold">Passport: {p.passport}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <input
                type="text"
                placeholder="Enter SLR Ticket PNR Number (e.g. SLR-KDT-99482)"
                value={pnrInput}
                onChange={(e) => setPnrInput(e.target.value)}
                className="flex-1 rounded-xl border border-muted/30 bg-pearl px-3 py-2 text-sm text-ink"
              />
              <button
                type="button"
                onClick={() => handleIssueTickets(selectedItem.id)}
                className="px-5 py-2.5 rounded-full bg-ocean text-white font-semibold text-xs shadow-sm hover:opacity-95"
              >
                Mark Tickets Issued
              </button>
            </div>
          </div>
        )}

        {/* Queue Table */}
        <div className="rounded-3xl border border-muted/20 bg-surface overflow-hidden shadow-sm">
          <div className="p-4 border-b border-muted/15 bg-pearl/50 flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-ink">
              Live Observation Saloon Ticket Allocation Queue
            </h3>
            <span className="text-xs text-muted">{queue.length} Bookings Active</span>
          </div>

          {queue.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Train className="w-10 h-10 text-muted mx-auto" />
              <p className="font-serif font-bold text-lg text-ink">No Train Bookings in Railway Queue</p>
              <p className="text-xs text-muted max-w-md mx-auto">
                When travelers reserve scenic train journeys (such as the Kandy to Ella Observation Saloon), ticket requests appearing within the 30-day Sri Lanka Railways window will appear here for staff fulfillment.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-pearl text-muted font-bold uppercase tracking-wider border-b border-muted/20">
                  <tr>
                    <th className="py-3.5 px-4">Booking Ref</th>
                    <th className="py-3.5 px-4">Train Route & Name</th>
                    <th className="py-3.5 px-4">Travel Date</th>
                    <th className="py-3.5 px-4">Saloon Class</th>
                    <th className="py-3.5 px-4">Pax / Lead</th>
                    <th className="py-3.5 px-4">Window Open Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-muted/15 text-ink">
                  {queue.map((item) => (
                    <tr key={item.id} className="hover:bg-pearl/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-ocean">
                        {item.bookingRef}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-ink">{item.route}</div>
                        <span className="text-[11px] text-muted">{item.trainName}</span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-ink">{item.travelDate}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-gold/15 text-gold font-bold text-[11px]">
                          {item.saloonClass.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold">{item.leadPassenger}</div>
                        <span className="text-muted">{item.passengerCount} Passengers</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-muted">{item.windowOpenDate}</td>
                      <td className="py-3.5 px-4">
                        <StatusChip
                          label={
                            item.status === "WINDOW_OPEN_TODAY"
                              ? "Window Open (Urgent)"
                              : item.status === "TICKETS_ISSUED"
                              ? `Issued: ${item.pnr}`
                              : "Queued (T-31)"
                          }
                          variant={
                            item.status === "WINDOW_OPEN_TODAY"
                              ? "danger"
                              : item.status === "TICKETS_ISSUED"
                              ? "success"
                              : "neutral"
                          }
                          size="sm"
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {item.status !== "TICKETS_ISSUED" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItem(item);
                              setPnrInput("");
                            }}
                            className="px-3 py-1.5 rounded-xl bg-ocean text-white font-semibold text-xs shadow-sm hover:opacity-95"
                          >
                            Process & Issue
                          </button>
                        ) : (
                          <span className="text-success font-semibold text-xs flex items-center justify-end gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirmed</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
