"use client";

import React from "react";
import Link from "next/link";
import { FolderSearch } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionText?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionText,
  actionHref,
  onAction,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`p-10 rounded-2xl bg-surface border border-dashed border-muted/25 text-center flex flex-col items-center justify-center space-y-4 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-pearl flex items-center justify-center text-ocean shadow-sm">
        {icon || <FolderSearch className="w-7 h-7" />}
      </div>

      <div className="max-w-md space-y-1">
        <h3 className="font-serif text-lg font-bold text-ink">{title}</h3>
        <p className="text-sm text-muted leading-relaxed">{description}</p>
      </div>

      {(actionText && (actionHref || onAction)) && (
        <div className="pt-2">
          {actionHref ? (
            <Link
              href={actionHref}
              className="px-5 py-2.5 rounded-full bg-ocean text-white font-medium text-xs sm:text-sm hover:opacity-95 shadow-sm transition-all inline-flex items-center gap-2"
            >
              {actionText}
            </Link>
          ) : (
            <button
              type="button"
              onClick={onAction}
              className="px-5 py-2.5 rounded-full bg-ocean text-white font-medium text-xs sm:text-sm hover:opacity-95 shadow-sm transition-all inline-flex items-center gap-2"
            >
              {actionText}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
