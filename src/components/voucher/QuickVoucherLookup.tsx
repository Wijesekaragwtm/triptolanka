"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ShieldCheck } from "lucide-react";

export function QuickVoucherLookup() {
  const [ref, setRef] = useState("");
  const router = useRouter();

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = ref.trim().toUpperCase();
    if (!cleanRef) return;
    router.push(`/verify/${encodeURIComponent(cleanRef)}`);
  };

  return (
    <form
      onSubmit={handleLookup}
      className="flex items-center gap-2 max-w-md w-full bg-surface border border-muted/20 rounded-xl p-1.5 shadow-sm"
    >
      <div className="pl-2.5 text-muted">
        <ShieldCheck className="w-4 h-4 text-ocean" />
      </div>
      <input
        type="text"
        value={ref}
        onChange={(e) => setRef(e.target.value)}
        placeholder="Enter Booking Reference (e.g. PEARL-2026-BIA9)"
        aria-label="Voucher Reference"
        className="flex-1 bg-transparent border-none text-xs text-ink placeholder:text-muted focus:outline-none px-2 py-1"
      />
      <button
        type="submit"
        disabled={!ref.trim()}
        className="px-3.5 py-1.5 rounded-lg bg-ocean text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity flex items-center gap-1.5"
      >
        <Search className="w-3.5 h-3.5" />
        <span>Verify</span>
      </button>
    </form>
  );
}
