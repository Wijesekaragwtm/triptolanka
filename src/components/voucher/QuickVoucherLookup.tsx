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
      className="flex items-center gap-2 max-w-md w-full bg-surface border border-controls rounded-panel p-1.5 focus-within:ring-2 focus-within:ring-brand-focus transition-shadow"
    >
      <div className="pl-2.5 text-brand-link" aria-hidden="true">
        <ShieldCheck className="w-4 h-4" />
      </div>
      <input
        id="voucher-lookup-ref"
        name="voucherRef"
        type="text"
        value={ref}
        onChange={(e) => setRef(e.target.value)}
        placeholder="Enter Booking Reference (e.g. TL-2026-BIA9)"
        aria-label="Voucher Reference"
        className="flex-1 bg-transparent border-none text-sm md:text-xs font-mono text-primary-ink placeholder:text-muted-ink focus:outline-none px-2 py-1.5 min-h-[36px]"
      />
      <button
        type="submit"
        disabled={!ref.trim()}
        className="px-3.5 py-1.5 rounded-btn bg-brand-primary hover:bg-brand-hover text-white text-xs font-medium disabled:opacity-40 transition-colors flex items-center gap-1.5 min-h-[36px]"
      >
        <Search className="w-3.5 h-3.5" />
        <span>Verify</span>
      </button>
    </form>
  );
}
