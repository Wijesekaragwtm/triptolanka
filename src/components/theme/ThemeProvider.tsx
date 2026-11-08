"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "system" | "light" | "dark";

interface ThemeContextType {
  theme: ThemeMode;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => {},
});

export const THEME_COOKIE_NAME = "pearlians_theme";

export function ThemeProvider({
  children,
  initialServerTheme,
}: {
  children: React.ReactNode;
  initialServerTheme?: ThemeMode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(initialServerTheme || "system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    initialServerTheme === "dark" ? "dark" : "light"
  );

  useEffect(() => {
    // Read persisted theme from localStorage or cookie
    const stored = (localStorage.getItem(THEME_COOKIE_NAME) || initialServerTheme || "system") as ThemeMode;
    setThemeState(stored);

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    function applyTheme(target: ThemeMode) {
      const isDark =
        target === "dark" || (target === "system" && mediaQuery.matches);
      const active = isDark ? "dark" : "light";
      setResolvedTheme(active);

      if (isDark) {
        document.documentElement.classList.add("dark", "theme-dark");
        document.documentElement.classList.remove("theme-light");
      } else {
        document.documentElement.classList.remove("dark", "theme-dark");
        document.documentElement.classList.add("theme-light");
      }
      document.documentElement.style.colorScheme = active;
    }

    applyTheme(stored);

    const listener = () => {
      if (theme === "system") {
        applyTheme("system");
      }
    };
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, [theme, initialServerTheme]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem(THEME_COOKIE_NAME, newTheme);
      document.cookie = `${THEME_COOKIE_NAME}=${newTheme}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // localStorage may fail in private mode
    }

    const isDark =
      newTheme === "dark" ||
      (newTheme === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    const active = isDark ? "dark" : "light";
    setResolvedTheme(active);

    if (isDark) {
      document.documentElement.classList.add("dark", "theme-dark");
      document.documentElement.classList.remove("theme-light");
    } else {
      document.documentElement.classList.remove("dark", "theme-dark");
      document.documentElement.classList.add("theme-light");
    }
    document.documentElement.style.colorScheme = active;
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
