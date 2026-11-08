"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusChip } from "@/components/ui/StatusChip";
import { DotGrid } from "@/components/ui/DotGrid";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  Compass,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Info,
  ExternalLink,
  Search,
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
    name: "Luxury Heritage Boutique Allotment",
    category: "Boutique Heritage",
    status: "CONFIRMED",
    price: "$240.00 / night",
  },
  {
    id: "2",
    name: "Chauffeured Electric Fleet Unit",
    category: "Chauffeured Fleet",
    status: "IN_PROGRESS",
    price: "$95.00 / day",
  },
  {
    id: "3",
    name: "Attraction Safari Jeep Entry Permit",
    category: "Attraction Package",
    status: "PENDING",
    price: "$140.00 / jeep",
  },
  {
    id: "4",
    name: "Ella Mountain Railway Reserved First Class",
    category: "Scenic Train",
    status: "CANCELLED",
    price: "$45.00 / pax",
  },
];

export function AdminStyleguideView() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [demoInput, setDemoInput] = useState("");
  const [demoSelect, setDemoSelect] = useState("1");

  const isProduction = process.env.NODE_ENV === "production";

  const filteredData = SAMPLE_DATA.filter((item) => {
    const matchSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "ALL" || item.status === filter;
    return matchSearch && matchFilter;
  });

  return (
    <div className="min-h-screen bg-canvas text-primary-ink font-body p-4 sm:p-8">
      {/* Header Landmark */}
      <header className="max-w-7xl mx-auto mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-border-subtle">
        <div>
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 mb-1">
            <Link href="/admin" className="text-xs text-brand-link hover:underline">
              ← Return to Admin
            </Link>
            <span className="text-xs text-secondary-ink">/</span>
            <span className="text-xs text-secondary-ink font-medium">Style Guide</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary-ink">
            Genesis Design System &amp; Living Style Guide
          </h1>
          <p className="text-xs sm:text-sm text-secondary-ink mt-1">
            Authoritative tokens, typography, and base UI components suite (Build Step 1)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <StatusChip label="WCAG 2.2 AA Verified" variant="success" />
        </div>
      </header>

      {/* Main Content Landmark */}
      <main className="max-w-7xl mx-auto space-y-10">
        {/* Dev Mode Banner */}
        {!isProduction && (
          <div className="p-3.5 rounded-card bg-surface-alt border border-border-subtle text-secondary-ink text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-brand-link flex-shrink-0" />
              <span>
                Genesis Living Style Guide — Strictly for internal development reference. Fails closed with 404 in production.
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-pill text-[10px] font-bold bg-brand-primary text-white">
              DEV_ONLY
            </span>
          </div>
        )}

        {/* SECTION 1: BUTTONS SUITE */}
        <section aria-labelledby="section-buttons" className="space-y-4">
          <div>
            <h2 id="section-buttons" className="text-xl font-bold font-display text-primary-ink">
              1. Button Suite (<code>Button.tsx</code>)
            </h2>
            <p className="text-xs text-secondary-ink mt-0.5">
              Primary filled #5B5DE8 (both themes) with #FFFFFF text. Touch targets on mobile viewports &lt; 768px strictly enforce 44px min height.
            </p>
          </div>

          <Card padding="md" className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-secondary-ink uppercase tracking-wider">Button Variants</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">Primary Action</Button>
                <Button variant="secondary">Secondary Action</Button>
                <Button variant="ghost">Ghost Action</Button>
                <Button variant="destructive">Destructive Action</Button>
                <Button variant="primary" disabled>Disabled State</Button>
                <Button variant="primary" isLoading>Loading State</Button>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-secondary-ink uppercase tracking-wider">
                Button Sizes (Desktop: 32px, 38px, 44px | Mobile: Min 44px)
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small (32px / 44px mob)</Button>
                <Button size="md">Medium (38px / 44px mob)</Button>
                <Button size="lg">Large (44px)</Button>
              </div>
            </div>
          </Card>
        </section>

        {/* SECTION 2: FORM CONTROLS */}
        <section aria-labelledby="section-forms" className="space-y-4">
          <div>
            <h2 id="section-forms" className="text-xl font-bold font-display text-primary-ink">
              2. Form Controls (<code>Input.tsx</code>, <code>Select.tsx</code>)
            </h2>
            <p className="text-xs text-secondary-ink mt-0.5">
              1px controls border (<code>border-controls</code>), 6px radius (<code>rounded-input</code>), mobile 16px text size to prevent iOS Safari auto-zoom.
            </p>
          </div>

          <Card padding="md" className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <Input
                label="Lead Guest Full Name"
                placeholder="e.g. Nalin Perera"
                value={demoInput}
                onChange={(e) => setDemoInput(e.target.value)}
                helperText="Stored securely with operational field-level masking"
              />
              <Input
                label="Passport / National ID"
                placeholder="Required for park permits"
                error={demoInput.length > 0 && demoInput.length < 3 ? "Name is too short for international travel" : undefined}
              />
            </div>

            <div className="space-y-4">
              <Select
                label="Assigned Vehicle Category"
                value={demoSelect}
                onChange={(e) => setDemoSelect(e.target.value)}
                helperText="Enforces CAP rules per vehicle capacity"
              >
                <option value="1">Luxury Sedan (1-3 Pax)</option>
                <option value="2">Executive Van (4-7 Pax)</option>
                <option value="3">Mini Coach (8-14 Pax)</option>
              </Select>
              <Select
                label="Disabled Selection Example"
                disabled
                value="disabled"
              >
                <option value="disabled">Unavailable Fleet Unit</option>
              </Select>
            </div>
          </Card>
        </section>

        {/* SECTION 3: STATUS CHIPS */}
        <section aria-labelledby="section-chips" className="space-y-4">
          <div>
            <h2 id="section-chips" className="text-xl font-bold font-display text-primary-ink">
              3. Status Chips (<code>StatusChip.tsx</code>)
            </h2>
            <p className="text-xs text-secondary-ink mt-0.5">
              Pill-shaped (<code>rounded-full</code>), paired with SVG icon and text label. Never conveys status by color alone.
            </p>
          </div>

          <Card padding="md" className="flex flex-wrap items-center gap-3">
            <StatusChip label="PAID_LOCKED" status="PAID_LOCKED" />
            <StatusChip label="IN_PROGRESS" status="IN_PROGRESS" />
            <StatusChip label="DEPOSIT_PAID" status="DEPOSIT_PAID" />
            <StatusChip label="PENDING_REVIEW" status="PENDING" />
            <StatusChip label="CANCELLED" status="CANCELLED" />
            <StatusChip label="Neutral Information" variant="neutral" />
          </Card>
        </section>

        {/* SECTION 4: CARDS & CONTAINERS */}
        <section aria-labelledby="section-cards" className="space-y-4">
          <div>
            <h2 id="section-cards" className="text-xl font-bold font-display text-primary-ink">
              4. Cards &amp; Containers (<code>Card.tsx</code>)
            </h2>
            <p className="text-xs text-secondary-ink mt-0.5">
              Flat cards with 1px border (<code>border-subtle</code>), 12px border radius (<code>rounded-card</code>), and optional interactive hover lift.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card padding="md" className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-secondary-ink uppercase tracking-wider">Confirmed Bookings</span>
                <CheckCircle2 className="w-4 h-4 text-brand-link" />
              </div>
              <div className="text-2xl font-bold font-display text-primary-ink">142</div>
              <p className="text-xs text-status-success-text font-medium">+12% vs last month</p>
            </Card>

            <Card padding="md" className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-secondary-ink uppercase tracking-wider">Awaiting Wire</span>
                <Calendar className="w-4 h-4 text-status-warning-text" />
              </div>
              <div className="text-2xl font-bold font-display text-primary-ink">8</div>
              <p className="text-xs text-status-warning-text font-medium">72h hold active</p>
            </Card>

            <Card padding="md" className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-secondary-ink uppercase tracking-wider">Railway Queue</span>
                <Compass className="w-4 h-4 text-brand-link" />
              </div>
              <div className="text-2xl font-bold font-display text-primary-ink">19</div>
              <p className="text-xs text-secondary-ink font-medium">T-31 window monitoring</p>
            </Card>

            <Card padding="md" className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-secondary-ink uppercase tracking-wider">Security Audits</span>
                <ShieldCheck className="w-4 h-4 text-status-success-text" />
              </div>
              <div className="text-2xl font-bold font-display text-primary-ink">100%</div>
              <p className="text-xs text-status-success-text font-medium">Zero PII leaks detected</p>
            </Card>
          </div>

          <Card interactive padding="md" className="mt-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-primary-ink">Interactive Journey Card (Hover Lift Demo)</h3>
                <p className="text-xs text-secondary-ink mt-0.5">
                  Hover to observe subtle -2px lift and soft shadow. Disabled automatically under <code>prefers-reduced-motion</code>.
                </p>
              </div>
              <ExternalLink className="w-4 h-4 text-brand-link" />
            </div>
          </Card>
        </section>

        {/* SECTION 5: HERO DOT GRID DEMO */}
        <section aria-labelledby="section-dotgrid" className="space-y-4">
          <div>
            <h2 id="section-dotgrid" className="text-xl font-bold font-display text-primary-ink">
              5. Interactive Dot Grid (<code>DotGrid.tsx</code>)
            </h2>
            <p className="text-xs text-secondary-ink mt-0.5">
              Active default on desktop homepage hero. Decorative (<code>aria-hidden=&quot;true&quot;</code>), reactive to mouse proximity, skipped on mobile and reduced motion.
            </p>
          </div>

          <Card padding="none" className="relative h-48 w-full flex items-center justify-center bg-surface overflow-hidden">
            <DotGrid />
            <div className="relative z-10 text-center pointer-events-none p-4">
              <span className="text-xs font-mono text-brand-link tracking-wider uppercase font-semibold">Interactive Canvas Grid</span>
              <h3 className="font-display text-lg font-bold text-primary-ink mt-1">Move cursor across the surface to preview dot reaction</h3>
            </div>
          </Card>
        </section>

        {/* SECTION 6: EDITORIAL DATA LIST */}
        <section aria-labelledby="section-table" className="space-y-4">
          <div>
            <h2 id="section-table" className="text-xl font-bold font-display text-primary-ink">
              6. Editorial Data List Pattern
            </h2>
            <p className="text-xs text-secondary-ink mt-0.5">
              Editorial list with 1px dividers, row hover, Genesis typography, and chip filtering.
            </p>
          </div>

          <Card padding="md" className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-border-subtle">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-secondary-ink absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter catalog items..."
                  aria-label="Filter catalog items"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-surface rounded-input border border-border-controls text-primary-ink placeholder:text-secondary-ink focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {["ALL", "CONFIRMED", "IN_PROGRESS", "PENDING", "CANCELLED"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setFilter(opt)}
                    className={`px-3 py-1 text-xs rounded-pill border transition-colors ${
                      filter === opt
                        ? "bg-brand-primary text-white border-brand-primary font-semibold"
                        : "bg-surface text-secondary-ink border-border-subtle hover:bg-surface-alt font-medium"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle text-xs font-semibold text-secondary-ink uppercase tracking-wider">
                    <th scope="col" className="pb-3 pr-4">Entity Name</th>
                    <th scope="col" className="pb-3 px-4">Category</th>
                    <th scope="col" className="pb-3 px-4">Status</th>
                    <th scope="col" className="pb-3 pl-4 text-right">Rate (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredData.map((item) => (
                    <tr key={item.id} className="hover:bg-surface-alt transition-colors">
                      <td className="py-3 pr-4 font-medium text-primary-ink">{item.name}</td>
                      <td className="py-3 px-4 text-secondary-ink text-xs">{item.category}</td>
                      <td className="py-3 px-4">
                        <StatusChip label={item.status} status={item.status} size="sm" />
                      </td>
                      <td className="py-3 pl-4 text-right font-mono text-xs text-primary-ink">{item.price}</td>
                    </tr>
                  ))}
                  {filteredData.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-sm text-secondary-ink">
                        No entities match the selected filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
}
