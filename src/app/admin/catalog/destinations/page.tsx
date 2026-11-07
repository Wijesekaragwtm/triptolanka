"use client";

import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Plus } from "lucide-react";

export default function DestinationsCatalogPage() {
  const destinations = [
    { name: "Negombo & BIA", index: 10, terrain: "COASTAL", active: true },
    { name: "Sigiriya", index: 20, terrain: "FOREST_ROCK", active: true },
    { name: "Trincomalee", index: 30, terrain: "COASTAL_REEF", active: true },
    { name: "Kandy", index: 40, terrain: "HIGHLAND", active: true },
    { name: "Nuwara Eliya & Ella", index: 50, terrain: "MOUNTAIN", active: true },
    { name: "Udawalawe", index: 60, terrain: "SAVANNAH", active: true },
    { name: "Yala National Park", index: 70, terrain: "SCRUBLAND_COASTAL", active: true },
    { name: "Mirissa", index: 80, terrain: "COASTAL", active: true },
    { name: "Galle Fort", index: 90, terrain: "COASTAL_HERITAGE", active: true },
  ];

  return (
    <DashboardShell
      role="ADMIN"
      title="Destinations Catalog"
      subtitle="Manage destination stops, route order indices, terrain types, and local extra day rates."
      actions={
        <button
          type="button"
          className="px-5 py-2.5 rounded-full bg-ocean text-white font-semibold shadow-sm hover:opacity-95 text-xs flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Destination</span>
        </button>
      }
    >
      <div className="bg-surface rounded-3xl border border-muted/15 shadow-sm overflow-hidden p-6">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-muted/20 text-xs font-semibold text-muted uppercase bg-pearl/40">
              <th className="py-3.5 px-6">Route Order Index</th>
              <th className="py-3.5 px-6">Destination</th>
              <th className="py-3.5 px-6">Terrain Type</th>
              <th className="py-3.5 px-6">Status</th>
              <th className="py-3.5 px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-muted/10">
            {destinations.map((d) => (
              <tr key={d.index} className="hover:bg-pearl/20 transition-all">
                <td className="py-4 px-6 font-mono text-xs font-bold text-ocean">
                  {d.index.toString().padStart(2, "0")}
                </td>
                <td className="py-4 px-6 font-semibold text-ink">{d.name}</td>
                <td className="py-4 px-6">
                  <span className="px-2.5 py-1 rounded-full bg-pearl border border-muted/20 text-[11px] font-mono font-medium text-muted">
                    {d.terrain}
                  </span>
                </td>
                <td className="py-4 px-6">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/15 text-success text-[11px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                    Active Hub
                  </span>
                </td>
                <td className="py-4 px-6 text-right">
                  <button
                    type="button"
                    className="text-ocean hover:underline font-semibold text-xs"
                  >
                    Configure
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardShell>
  );
}
