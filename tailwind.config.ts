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
      padding: "1.5rem",
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      colors: {
        // Genesis Authoritative Tokens
        canvas: "var(--bg)",
        surface: "var(--surface)",
        "surface-alt": "var(--surface-alt)",
        "border-subtle": "var(--border)",
        "border-controls": "var(--border-strong)",
        "primary-ink": "var(--text)",
        "secondary-ink": "var(--text-2)",
        "muted-ink": "var(--muted)",
        "brand-primary": "var(--primary)",
        "brand-hover": "var(--primary-hover)",
        "brand-link": "var(--primary-text)",
        "brand-headline": "var(--secondary)",
        "status-success": "var(--success)",
        "status-success-text": "var(--success-text)",
        "status-success-bg": "var(--success-bg)",
        "status-warning": "var(--warning)",
        "status-warning-text": "var(--warning-text)",
        "status-warning-bg": "var(--warning-bg)",
        "status-error": "var(--error)",
        "status-error-text": "var(--error-text)",
        "status-error-bg": "var(--error-bg)",

        // Legacy compatibility mappings
        pearl: "var(--pearl)",
        "pearl-bg": "var(--pearl)",
        "pearl-charcoal": "var(--ink)",
        "pearl-muted": "var(--muted)",
        "pearl-border": "var(--border)",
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
        display: ["var(--font-general-sans)", "Inter", "sans-serif"],
        body: ["var(--font-dm-sans)", "var(--font-manrope)", "-apple-system", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
        // Legacy compatibility
        serif: ["var(--font-general-sans)", "var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-dm-sans)", "var(--font-manrope)", "sans-serif"],
      },
      borderRadius: {
        tag: "4px",
        chip: "4px",
        btn: "6px",
        input: "6px",
        panel: "8px",
        card: "12px",
        pill: "9999px",
        lg: "12px",
        md: "8px",
        sm: "6px",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
};

export default config;
