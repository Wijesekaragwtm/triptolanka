"use client";

import React from "react";
import { EmptyState } from "./EmptyState";

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionText?: string;
  emptyActionHref?: string;
  onRowClick?: (item: T) => void;
  className?: string;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyTitle = "No records found",
  emptyMessage = "There are currently no items to display in this list.",
  emptyActionText,
  emptyActionHref,
  onRowClick,
  className = "",
}: DataTableProps<T>) {
  if (isLoading) {
    return (
      <div className={`space-y-3 ${className}`}>
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-16 rounded-xl bg-surface border border-muted/15 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyMessage}
        actionText={emptyActionText}
        actionHref={emptyActionHref}
        className={className}
      />
    );
  }

  return (
    <div
      className={`rounded-2xl border border-muted/20 bg-surface shadow-sm overflow-hidden ${className}`}
    >
      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-pearl/70 text-muted uppercase tracking-wider text-[11px] font-semibold border-b border-muted/15">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-5 py-3.5 ${
                    col.align === "right"
                      ? "text-right"
                      : col.align === "center"
                      ? "text-center"
                      : "text-left"
                  } ${col.className || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-muted/10 font-normal">
            {data.map((item) => (
              <tr
                key={keyExtractor(item)}
                onClick={() => onRowClick && onRowClick(item)}
                className={`transition-colors ${
                  onRowClick
                    ? "cursor-pointer hover:bg-pearl/50"
                    : "hover:bg-pearl/30"
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-5 py-4 ${
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                        ? "text-center"
                        : "text-left"
                    } ${col.className || ""}`}
                  >
                    {col.render ? col.render(item) : String(item[col.key] ?? "-")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View (< 640px) */}
      <div className="sm:hidden divide-y divide-muted/15">
        {data.map((item) => (
          <div
            key={keyExtractor(item)}
            onClick={() => onRowClick && onRowClick(item)}
            className={`p-4 space-y-2 transition-colors ${
              onRowClick ? "cursor-pointer active:bg-pearl" : ""
            }`}
          >
            {columns.map((col) => (
              <div
                key={col.key}
                className="flex items-center justify-between text-xs"
              >
                <span className="font-semibold text-muted text-[11px] uppercase tracking-wider">
                  {col.header}
                </span>
                <span className="font-medium text-ink">
                  {col.render ? col.render(item) : String(item[col.key] ?? "-")}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
