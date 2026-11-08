"use client";

import React, { forwardRef } from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, id, className = "", ...props }, ref) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-secondary-ink">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`w-full rounded-input border border-border-controls bg-surface px-3 py-2 text-base md:text-sm text-primary-ink placeholder:text-muted-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-link focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
            error ? "border-status-error focus-visible:ring-status-error" : ""
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-status-error-text font-medium">{error}</p>}
        {!error && helperText && <p className="text-xs text-secondary-ink">{helperText}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";
