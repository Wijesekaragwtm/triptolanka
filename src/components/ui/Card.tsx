"use client";

import React, { forwardRef } from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ children, interactive = false, padding = "md", className = "", ...props }, ref) => {
    const baseClasses =
      "bg-surface border border-border-subtle rounded-card transition-all duration-150 overflow-hidden";

    const interactiveClasses = interactive
      ? "hover:-translate-y-[2px] hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] cursor-pointer motion-reduce:transform-none motion-reduce:shadow-none"
      : "";

    const paddingClasses = {
      none: "p-0",
      sm: "p-3 md:p-4",
      md: "p-4 md:p-6",
      lg: "p-6 md:p-8",
    };

    return (
      <div
        ref={ref}
        className={`${baseClasses} ${interactiveClasses} ${paddingClasses[padding]} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";
