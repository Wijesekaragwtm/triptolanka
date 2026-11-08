"use client";

import React, { forwardRef } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      isLoading = false,
      leftIcon,
      rightIcon,
      className = "",
      disabled,
      ...props
    },
    ref
  ) => {
    const baseClasses =
      "inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none select-none rounded-btn active:scale-[0.99]";

    const variantClasses = {
      primary:
        "bg-brand-primary text-white hover:bg-brand-hover focus-visible:ring-brand-link focus-visible:ring-offset-canvas shadow-sm hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(99,102,241,0.35)] motion-reduce:transform-none motion-reduce:shadow-none",
      secondary:
        "bg-transparent text-primary-ink border border-border-controls hover:bg-surface-alt focus-visible:ring-border-controls focus-visible:ring-offset-canvas hover:-translate-y-[1px] motion-reduce:transform-none",
      ghost:
        "bg-transparent text-primary-ink hover:bg-surface-alt focus-visible:ring-border-controls focus-visible:ring-offset-canvas",
      destructive:
        "bg-status-error-bg text-status-error-text border border-status-error/30 hover:bg-status-error hover:text-white focus-visible:ring-status-error focus-visible:ring-offset-canvas",
    };

    // Mobile viewport touch target rule: viewports < 768px default to 44px min height
    const sizeClasses = {
      sm: "h-8 px-3 text-xs md:h-8 min-h-[44px] md:min-h-[32px] gap-1.5",
      md: "h-[38px] px-4 text-sm md:h-[38px] min-h-[44px] md:min-h-[38px] gap-2",
      lg: "h-11 px-6 text-base min-h-[44px] gap-2.5",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {isLoading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            />
          </svg>
        )}
        {!isLoading && leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = "Button";
