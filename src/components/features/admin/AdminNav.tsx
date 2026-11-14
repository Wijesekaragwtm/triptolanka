"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LogOut } from "lucide-react";
import { UserRole } from "@/lib/auth/session";
import { getNavigationForRole } from "@/config/navigation";
import { renderNavIconByName } from "@/components/layout/DashboardShell";

interface AdminNavProps {
  role: "ADMIN" | "WEBSITE_MANAGER";
  activeTab?: string;
}

export const AdminNav: React.FC<AdminNavProps> = ({ role, activeTab }) => {
  const router = useRouter();

  // Central role-based navigation config (PR-G1, PR-G3)
  const navItems = getNavigationForRole(role as UserRole);

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } finally {
      router.push("/auth/sign-in");
    }
  };

  return (
    <aside className="w-64 min-h-screen bg-surface text-ink flex flex-col justify-between p-4 border-r border-muted/20 transition-colors">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 py-3 border-b border-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-4 h-4 rounded-full bg-ocean border border-gold" />
            <div>
              <h2 className="font-serif font-bold text-lg text-ink tracking-tight">TripToLanka</h2>
              <span className="text-xs text-gold font-semibold uppercase tracking-wider">{role}</span>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <nav aria-label="Portal navigation" className="space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.label;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all min-h-[44px] ${
                  isActive
                    ? "bg-ocean text-white shadow-sm font-semibold"
                    : "text-muted hover:bg-pearl hover:text-ink"
                }`}
              >
                <span className={isActive ? "text-white" : "text-ocean"}>
                  {renderNavIconByName(item.iconName)}
                </span>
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
          className="flex items-center gap-3 text-sm text-muted hover:text-danger transition-all w-full text-left py-2 min-h-[44px]"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
        <div className="text-[10px] text-muted/60">
          TripToLanka DMC ERP v0.1.0 · RLS Active
        </div>
      </div>
    </aside>
  );
};
