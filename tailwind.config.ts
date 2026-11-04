import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        pearl: "var(--pearl)",
        "pearl-bg": "var(--pearl)",
        "pearl-charcoal": "var(--ink)",
        "pearl-muted": "var(--muted)",
        "pearl-border": "var(--border)",
        surface: "var(--surface)",
        "surface-elevated": "var(--surface-elevated)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        ocean: "var(--ocean)",
        "ocean-dark": "var(--ocean-hover)",
        gold: "var(--gold)",
        "gold-accent": "var(--gold)",
        success: "var(--success)",
        danger: "var(--danger)",
        border: "var(--border)",
      },
      fontFamily: {
        serif: ["var(--font-fraunces)", "serif"],
        sans: ["var(--font-manrope)", "sans-serif"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
};

export default config;
