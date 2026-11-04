"use client";

import React from "react";
import { useTheme } from "./ThemeProvider";
import { Sun, Moon, Laptop } from "lucide-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const cycleTheme = () => {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("system");
    else setTheme("light");
  };

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={`Current theme: ${theme}. Click to switch theme.`}
      title={`Theme: ${theme.toUpperCase()} (${resolvedTheme} active). Click to toggle.`}
      className={`relative inline-flex items-center justify-center p-2 rounded-full border border-muted/20 bg-surface text-ink hover:text-ocean transition-colors focus:outline-none focus:ring-2 focus:ring-ocean/40 ${className}`}
    >
      {theme === "system" ? (
        <Laptop className="w-4 h-4" />
      ) : resolvedTheme === "dark" ? (
        <Moon className="w-4 h-4 text-ocean" />
      ) : (
        <Sun className="w-4 h-4 text-gold" />
      )}
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}
