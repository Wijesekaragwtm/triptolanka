import React from "react";
import { AdminNav } from "@/components/features/admin/AdminNav";
import { Plus, Edit2, Shield } from "lucide-react";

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
    <div className="flex min-h-screen bg-pearl text-ink">
      <AdminNav role="ADMIN" activeTab="Destinations" />

      <main className="flex-1 p-8 space-y-8 overflow-y-auto">
        <header className="flex items-center justify-between border-b border-muted/20 pb-4">
          <div>
            <h1 className="font-serif text-3xl font-bold">Destinations Catalog</h1>
            <p className="text-sm text-muted">
              Manage destination stops, route order indices, terrain types, and local extra day rates.
            </p>
          </div>
          <button className="px-5 py-2.5 rounded-full bg-ocean text-pearl dark:text-ink font-semibold shadow-sm hover:opacity-95 text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>Add Destination</span>
          </button>
        </header>

        <div className="bg-surface rounded-2xl border border-muted/15 shadow-sm overflow-hidden">
          <table className="w-full text-left text-sm">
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
                    {d.index}
                  </td>
                  <td className="py-4 px-6 font-medium text-ink flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-gold" />
                    <span>{d.name}</span>
                  </td>
                  <td className="py-4 px-6 text-xs text-muted font-medium">
                    {d.terrain}
                  </td>
                  <td className="py-4 px-6">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-success/10 text-success">
                      Active
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button className="text-muted hover:text-ocean p-1.5 rounded-lg transition-all">
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

