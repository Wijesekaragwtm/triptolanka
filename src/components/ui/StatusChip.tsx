"use client";

import React from "react";
import { CheckCircle2, Clock, AlertCircle, XCircle } from "lucide-react";

export type StatusVariant =
  | "success"
  | "info"
  | "warning"
  | "danger"
  | "neutral";

interface StatusChipProps {
  label: string;
  status?: string;
  variant?: StatusVariant;
  icon?: React.ReactNode;
  size?: "sm" | "md";
  className?: string;
}

export function StatusChip({
  label,
  status,
  variant,
  icon,
  size = "md",
  className = "",
}: StatusChipProps) {
  // Auto-infer variant if status code is provided
  let computedVariant: StatusVariant = variant || "neutral";
  let defaultIcon: React.ReactNode = icon;

  if (status) {
    const s = status.toUpperCase();
    if (
      s.includes("CONFIRMED") ||
      s.includes("FULLY_PAID") ||
      s.includes("COMPLETED") ||
      s.includes("ACTIVE") ||
      s.includes("VERIFIED")
    ) {
      computedVariant = "success";
      defaultIcon = defaultIcon || <CheckCircle2 className="w-3.5 h-3.5" />;
    } else if (
      s.includes("DEPOSIT") ||
      s.includes("HOLD") ||
      s.includes("PROGRESS") ||
      s.includes("DISPATCH")
    ) {
      computedVariant = "info";
      defaultIcon = defaultIcon || <Clock className="w-3.5 h-3.5" />;
    } else if (
      s.includes("PENDING") ||
      s.includes("WAITING") ||
      s.includes("REVIEW") ||
      s.includes("REASSIGN")
    ) {
      computedVariant = "warning";
      defaultIcon = defaultIcon || <AlertCircle className="w-3.5 h-3.5" />;
    } else if (
      s.includes("CANCEL") ||
      s.includes("BREAKDOWN") ||
      s.includes("EXPIRED") ||
      s.includes("SUSPENDED") ||
      s.includes("REJECT")
    ) {
      computedVariant = "danger";
      defaultIcon = defaultIcon || <XCircle className="w-3.5 h-3.5" />;
    }
  }

  const variantStyles = {
    success:
      "bg-status-success-bg text-status-success-text border-status-success/30 font-semibold",
    info:
      "bg-surface-alt text-brand-link border-brand-link/30 font-semibold",
    warning:
      "bg-status-warning-bg text-status-warning-text border-status-warning/30 font-semibold",
    danger:
      "bg-status-error-bg text-status-error-text border-status-error/30 font-semibold",
    neutral:
      "bg-surface-alt text-secondary-ink border-border-subtle font-medium",
  };

  const sizeStyles = {
    sm: "px-2 py-0.5 text-xs gap-1",
    md: "px-3 py-1 text-xs sm:text-sm gap-1.5",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border transition-colors ${variantStyles[computedVariant]} ${sizeStyles[size]} ${className}`}
    >
      {defaultIcon}
      <span>{label}</span>
    </span>
  );
}
