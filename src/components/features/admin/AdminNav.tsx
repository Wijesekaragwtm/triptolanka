"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  Compass,
  DollarSign,
  Train,
  Sliders,
  LogOut,
  Building2,
  Car,
  Sparkles,
} from "lucide-react";

interface AdminNavProps {
  role: "ADMIN" | "WEBSITE_MANAGER";
  activeTab?: string;
}

export const AdminNav: React.FC<AdminNavProps> = ({ role, activeTab }) => {
  const router = useRouter();
  const isAdmin = role === "ADMIN";

  const navItems = [
    { label: "Overview", href: "/admin", icon: Compass, show: true },
    { label: "Style Guide", href: "/admin/styleguide", icon: Sparkles, show: true },
    { label: "Destinations", href: "/admin/catalog/destinations", icon: Building2, show: true },
    { label: "Vehicle Fleet & Seats", href: "/admin/catalog/vehicles", icon: Car, show: true },
    { label: "Railway Queue", href: "/admin/railway", icon: Train, show: true },
    {
      label: "Cancellation Policy",
      href: "/admin/settings/cancellation-policy",
      icon: Sliders,
      show: isAdmin,
    },
    { label: "Finance & Payouts", href: "/admin/finance", icon: DollarSign, show: isAdmin },
    { label: "Hotel Partner View", href: "/partner/hotel", icon: Building2, show: isAdmin },
    { label: "Vehicle Partner View", href: "/partner/vehicle", icon: Car, show: isAdmin },
  ];

  const handleSignOut = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/auth/sign-in");
  };

  return (
    <aside className="w-64 min-h-screen bg-surface text-ink flex flex-col justify-between p-4 border-r border-muted/20 transition-colors">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 py-3 border-b border-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-4 h-4 rounded-full bg-ocean border border-gold" />
            <div>
              <h2 className="font-serif font-bold text-lg text-ink tracking-tight">Pearlians</h2>
              <span className="text-xs text-gold font-semibold uppercase tracking-wider">{role}</span>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <nav aria-label="Admin navigation" className="space-y-1">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.label;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-ocean text-white shadow-sm font-semibold"
                      : "text-muted hover:bg-pearl hover:text-ink"
                  }`}
                >
                  <Icon className="w-4 h-4 text-ocean" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
        </nav>
      </div>

      <div className="pt-4 border-t border-muted/20 px-2 space-y-2">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex items-center gap-3 text-sm text-muted hover:text-danger transition-all w-full text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
        <div className="text-[10px] text-muted/60">
          Pearlians DMC ERP v0.1.0 · RLS Active
        </div>
      </div>
    </aside>
  );
};
