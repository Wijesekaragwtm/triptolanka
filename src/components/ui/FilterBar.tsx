"use client";

import React from "react";
import { Search, X } from "lucide-react";

export interface FilterOption {
  id: string;
  label: string;
  count?: number;
}

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;
  filterOptions?: FilterOption[];
  activeFilter?: string;
  onFilterChange?: (filterId: string) => void;
  rightAction?: React.ReactNode;
  className?: string;
}

export function FilterBar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search by booking ref, name, or stop...",
  filterOptions = [],
  activeFilter,
  onFilterChange,
  rightAction,
  className = "",
}: FilterBarProps) {
  return (
    <div
      className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-surface border border-muted/20 shadow-sm ${className}`}
    >
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full pl-10 pr-9 py-2 rounded-xl bg-pearl text-xs sm:text-sm text-ink placeholder:text-muted/60 border border-muted/20 focus:outline-none focus:ring-2 focus:ring-ocean/40 transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filterOptions.map((opt) => {
          const isSelected = activeFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onFilterChange && onFilterChange(opt.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 border ${
                isSelected
                  ? "bg-ocean text-white border-ocean shadow-sm"
                  : "bg-surface border-muted/25 text-muted hover:text-ink hover:border-muted/50"
              }`}
            >
              <span>{opt.label}</span>
              {typeof opt.count === "number" && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isSelected ? "bg-white/20 text-white" : "bg-pearl text-muted"
                  }`}
                >
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
        {rightAction}
      </div>
    </div>
  );
}
