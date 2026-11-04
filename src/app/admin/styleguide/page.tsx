"use client";

import React, { useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { KPICard } from "@/components/ui/KPICard";
import { StatusChip } from "@/components/ui/StatusChip";
import { FilterBar } from "@/components/ui/FilterBar";
import { DataTable, Column } from "@/components/ui/DataTable";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  Sparkles,
  Compass,
  Building2,
  Settings,
  ShieldCheck,
  CheckCircle2,
  Calendar,
} from "lucide-react";

interface SampleItem {
  id: string;
  name: string;
  category: string;
  status: string;
  price: string;
}

const SAMPLE_DATA: SampleItem[] = [
  {
    id: "1",
    name: "Heritance Kandalama Deluxe Suite",
    category: "Boutique Heritage",
    status: "CONFIRMED",
    price: "$240 / night",
  },
  {
    id: "2",
    name: "Luxury A/C Van (Chaminda Silva)",
    category: "Chauffeured Fleet",
    status: "IN_PROGRESS",
    price: "$95 / day",
  },
  {
    id: "3",
    name: "Yala Big Cats Dawn Safari (Jeep #4)",
    category: "Attraction Package",
    status: "PENDING_CONFIRMATION",
    price: "$140 / jeep",
  },
  {
    id: "4",
    name: "Ella Mountain Railway 1st Class",
    category: "Scenic Train",
    status: "WAITING_30_DAY_WINDOW",
    price: "$45 / pax",
  },
];

export default function AdminStyleGuidePage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  const columns: Column<SampleItem>[] = [
    { key: "name", header: "Entity Name" },
    { key: "category", header: "Category" },
    {
      key: "status",
      header: "Live Status",
      render: (item) => <StatusChip label={item.status} status={item.status} />,
    },
    { key: "price", header: "Rate (USD)", align: "right" },
  ];

  const filteredData = SAMPLE_DATA.filter((item) => {
    const matchSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "ALL" || item.status === filter;
    return matchSearch && matchFilter;
  });

  const navItems = [
    { label: "Style Guide", href: "/admin/styleguide", icon: <Sparkles className="w-4 h-4" /> },
    { label: "Dashboard", href: "/admin", icon: <Compass className="w-4 h-4" /> },
    { label: "Destinations", href: "/admin/catalog/destinations", icon: <Building2 className="w-4 h-4" /> },
    { label: "Cancellation Policy", href: "/admin/settings/cancellation-policy", icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      role="ADMIN"
      userName="Nalin Perera (Admin)"
      title="Design System & Living Style Guide"
      subtitle="Blueprint 8.2 & 8.3 Token-Driven Components in Light & Dark Mode"
      navItems={navItems}
      actions={
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <StatusChip label="WCAG 2.2 AA Verified" variant="success" />
        </div>
      }
    >
      {/* Color Palette Swatches */}
      <section className="space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">Design Tokens (Blueprint 8.2)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3">
          <div className="p-3 rounded-xl bg-pearl border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-pearl border border-muted/20 mb-2" />
            <span className="text-xs font-bold block">Pearl</span>
            <span className="text-[10px] text-muted font-mono">--pearl</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-surface border border-muted/20 mb-2" />
            <span className="text-xs font-bold block">Surface</span>
            <span className="text-[10px] text-muted font-mono">--surface</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-ocean mb-2" />
            <span className="text-xs font-bold block">Ocean</span>
            <span className="text-[10px] text-muted font-mono">--ocean</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-gold mb-2" />
            <span className="text-xs font-bold block">Gold</span>
            <span className="text-[10px] text-muted font-mono">--gold</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-ink mb-2" />
            <span className="text-xs font-bold block">Ink</span>
            <span className="text-[10px] text-muted font-mono">--ink</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-muted mb-2" />
            <span className="text-xs font-bold block">Muted</span>
            <span className="text-[10px] text-muted font-mono">--muted</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-success mb-2" />
            <span className="text-xs font-bold block">Success</span>
            <span className="text-[10px] text-muted font-mono">--success</span>
          </div>

          <div className="p-3 rounded-xl bg-surface border border-muted/20 text-center">
            <div className="h-10 rounded-lg bg-danger mb-2" />
            <span className="text-xs font-bold block">Danger</span>
            <span className="text-[10px] text-muted font-mono">--danger</span>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">Key Performance Indicators (KPICard)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Today's Arrivals"
            value="14"
            subtext="Bandaranaike BIA Terminal"
            icon={<Calendar className="w-5 h-5" />}
            trend={{ value: "+2 vs yesterday", isPositive: true }}
          />
          <KPICard
            title="Active Island Tours"
            value="28"
            subtext="Across 6 Destinations"
            icon={<Compass className="w-5 h-5" />}
          />
          <KPICard
            title="Gross Revenue (USD)"
            value="$42,850"
            subtext="Confirmed Bookings"
            icon={<ShieldCheck className="w-5 h-5" />}
            trend={{ value: "+18%", isPositive: true }}
          />
          <KPICard
            title="Partner Confirmations"
            value="98.2%"
            subtext="Response rate under 2h"
            icon={<CheckCircle2 className="w-5 h-5" />}
          />
        </div>
      </section>

      {/* Status Chips */}
      <section className="space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">Status Chips (Plain Language)</h2>
        <div className="flex flex-wrap gap-3 p-6 rounded-2xl bg-surface border border-muted/20">
          <StatusChip label="Booking Confirmed" status="CONFIRMED" />
          <StatusChip label="30% Deposit Paid" status="DEPOSIT_PAID" />
          <StatusChip label="Waiting Partner Confirmation" status="PENDING_CONFIRMATION" />
          <StatusChip label="15-Minute Soft Hold Active" status="SOFT_HOLD" />
          <StatusChip label="Trip Milestone Completed" status="STOP_COMPLETED" />
          <StatusChip label="Chauffeur Breakdown Reported" status="BREAKDOWN_REPORTED" />
          <StatusChip label="Waiting 30-Day Railway Window" status="WAITING_30_DAY_WINDOW" />
        </div>
      </section>

      {/* Responsive Filterable Data Table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-ink">Responsive Data Table</h2>
        </div>

        <FilterBar
          searchQuery={search}
          onSearchChange={setSearch}
          activeFilter={filter}
          onFilterChange={setFilter}
          filterOptions={[
            { id: "ALL", label: "All Items", count: SAMPLE_DATA.length },
            { id: "CONFIRMED", label: "Confirmed", count: 1 },
            { id: "IN_PROGRESS", label: "In Progress", count: 1 },
            { id: "PENDING_CONFIRMATION", label: "Pending", count: 1 },
          ]}
        />

        <DataTable
          columns={columns}
          data={filteredData}
          keyExtractor={(item) => item.id}
          emptyTitle="No matching entities"
          emptyMessage="Try adjusting your search query or filter chip."
        />
      </section>
    </DashboardShell>
  );
}
