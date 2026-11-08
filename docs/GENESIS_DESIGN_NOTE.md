# GENESIS_DESIGN_NOTE.md: Genesis Design System Architecture & Implementation Plan

This document establishes the authoritative technical design and migration plan for **Genesis Design System Foundation (Build Step 1)**, incorporating all owner decisions.

---

## 1. Executive Summary & Design Scope

The Genesis Design System provides the modern, clean, premium visual language for Pearlians, moving the platform from transitional styling to a unified design system.

### Build Step 1 Scope (Foundation Only)
As specified by the owner:
- **Scope**: Tokens, self-hosted fonts, theme provider, base UI components suite, AST lint rule, and living style guide.
- **Strict Boundary**: Zero full-page migrations in Step 1. Page migrations occur systematically in Step 4.

---

## 2. Authoritative Token System & Tailwind Utility Mapping

### 2.1 Design Tokens Table (Light & Dark Themes)

| Token Variable | Light Value | Dark Value | Purpose & Boundaries |
| :--- | :---: | :---: | :--- |
| `--bg` | `#FAFAFA` | `#0B0B0F` | Main canvas background. |
| `--surface` | `#FFFFFF` | `#141418` | Cards, panels, dialogs, dropdowns, navigation bar base. |
| `--surface-alt` | `#F4F4F6` | `#1C1C22` | Table row hover, secondary card fill, inactive chip fill. |
| `--border` | `#E8E8EC` | `#2A2A31` | Recessive card borders, dividers, modal borders. |
| `--border-strong`| `#8A8A94` | `#6F6F7A` | **Controls boundary token** (inputs, selects, toggles) ensuring $\ge 3:1$ contrast. |
| `--text` | `#0A0A0A` | `#F4F4F5` | Primary headings, prominent body text. (Never button labels). |
| `--text-2` | `#6B6B6B` | `#A1A1AA` | Secondary labels, descriptions, metadata, timestamps. |
| `--muted` | `#9C9C9C` | `#71717A` | Non-essential decorative icons, disabled text states. |
| `--primary` | **`#5B5DE8`** | **`#5B5DE8`** | Primary CTA button fill. `#5B5DE8` in both themes per owner specification. |
| `--primary-hover`| `#4F46E5` | **`#6264EF`** | Hover state for primary interactive elements (Option A approved for dark theme). |
| `--primary-text` | `#4F46E5` | `#A5B4FC` | Text hyperlinks, focused ring boundaries, active tab labels. |
| `--secondary` | `#20970B` | `#20970B` | **Homepage headline brand accent ONLY**. Forbidden on buttons or static UI. |
| `--success` | `#10B981` | `#10B981` | Positive confirmations, paid status badge fill. |
| `--success-text`| `#047857` | `#34D399` | Text for success chips and banners ($\ge 4.5:1$ on `--success-bg`). |
| `--success-bg` | `#ECFDF5` | `rgba(16, 185, 129, 0.12)` | Subtle tinted container background for success badges. |
| `--warning` | `#F59E0B` | `#FBBF24` | Cautionary indicators, soft-hold timers. |
| `--warning-text`| `#B45309` | `#FBBF24` | Text for warning chips and banners ($\ge 4.5:1$ on `--warning-bg`). |
| `--warning-bg` | `#FFFBEB` | `rgba(245, 158, 11, 0.12)` | Subtle tinted container background for pending/warning badges. |
| `--error` | `#EF4444` | `#F87171` | Destructive buttons, error indicators. |
| `--error-text` | `#B91C1C` | `#F87171` | Text for error messages and alert banners ($\ge 4.5:1$ on `--error-bg`). |
| `--error-bg` | `#FEF2F2` | `rgba(239, 68, 68, 0.12)` | Subtle tinted container background for error alerts. |

### 2.2 Token to Tailwind Utility Mapping Table
To eliminate naming collisions and avoid the ambiguous `text-primary`:

| CSS Token | Tailwind Background Class | Tailwind Text Class | Tailwind Border Class |
| :--- | :--- | :--- | :--- |
| `--bg` | `bg-canvas` | — | — |
| `--surface` | `bg-surface` | — | — |
| `--surface-alt` | `bg-surface-alt` | — | — |
| `--border` | — | — | `border-subtle` |
| `--border-strong`| — | — | `border-controls` |
| `--text` | — | `text-primary-ink` | — |
| `--text-2` | — | `text-secondary-ink` | — |
| `--muted` | — | `text-muted-ink` | — |
| `--primary` | `bg-brand-primary` | — | `border-brand-primary` |
| `--primary-hover`| `hover:bg-brand-hover` | — | — |
| `--primary-text` | — | `text-brand-link` | `ring-brand-focus` |
| `--secondary` | — | `text-brand-headline` | — |
| `--success` | `bg-status-success` | `text-status-success` | `border-status-success` |
| `--success-bg` | `bg-status-success-bg`| — | — |
| `--warning` | `bg-status-warning` | `text-status-warning` | `border-status-warning` |
| `--warning-bg` | `bg-status-warning-bg`| — | — |
| `--error` | `bg-status-error` | `text-status-error` | `border-status-error` |
| `--error-bg` | `bg-status-error-bg`  | — | — |

### 2.3 Mathematical Contrast Analysis for Dark `--primary-hover`
- **Dark Surface (`#141418`)**: Relative Luminance $L = 0.0071$
- **White Button Text (`#FFFFFF`)**: Relative Luminance $L = 1.0000$
- **Normal Primary (`#5B5DE8`)**: Relative Luminance $L = 0.1588$
  - Contrast on `#141418`: **`3.65:1`** (passes WCAG SC 1.4.11 UI component contrast $\ge 3.0:1$)
  - Contrast on `#FFFFFF`: **`5.03:1`** (passes WCAG AA text contrast $\ge 4.5:1$)
- **Previous Unadjusted Hover (`#4F46E5`)**: Relative Luminance $L = 0.1170$
  - Contrast on `#FFFFFF`: **`6.29:1`**
  - Contrast on `#141418`: **`2.92:1`** (**FAILS** $\ge 3.0:1$ UI contrast, darkens button on dark background)
- **Approved Option A Hover Token (`#6264EF`)**: Relative Luminance $L = 0.1794$
  - Contrast on `#141418`: **`4.01:1`** (comfortably passes WCAG SC 1.4.11 UI contrast $\ge 3.0:1$)
  - Contrast on `#FFFFFF`: **`4.58:1`** (passes WCAG AA normal body text $\ge 4.5:1$)
  - Brightens button by $+13\%$ relative luminance on hover.
- **Rejected Option B (`#7B7DF6`, L = 0.231)**:
  - Contrast on `#141418`: `4.92:1` (passes UI contrast)
  - Contrast on `#FFFFFF`: `3.74:1` (**FAILS** WCAG AA $\ge 4.5:1$ for normal-size button text). Option B is strictly rejected. Option A is the authoritative owner-approved token.

---

## 3. Typography & Self-Hosted Font Architecture

### 3.1 Local Font Files & Zero Network Dependencies
All fonts are committed locally to `<REPO_ROOT>/public/fonts/` with Open Font License (OFL) / Fontshare license texts:
1. **General Sans (Display & Headings)**:
   - Weight: Bold (`700`) exclusively.
   - Files: `public/fonts/general-sans/GeneralSans-Bold.woff2`. License: `public/fonts/general-sans/LICENSE.txt`.
   - Fallback: `Inter`, system sans-serif.
   - Letter-spacing: `-0.03em` to `-0.04em`.
2. **DM Sans (Body & UI Text)**:
   - Weights: Regular (`400`) and Medium (`500`).
   - Files: `public/fonts/dm-sans/DMSans-Regular.woff2`, `public/fonts/dm-sans/DMSans-Medium.woff2`. License: `public/fonts/dm-sans/LICENSE.txt`.
3. **JetBrains Mono (Code, Booking Refs, Identifiers)**:
   - Weight: Regular (`400`).
   - Files: `public/fonts/jetbrains-mono/JetBrainsMono-Regular.woff2`. License: `public/fonts/jetbrains-mono/LICENSE.txt`.

Loaded via `next/font/local` in `<REPO_ROOT>/src/app/fonts.ts` ensuring Netlify builds never make external font network calls.

---

## 4. Theme Provider & Zero-Flash Implementation

1. **Server-Side Cookie Read**:
   - `src/app/layout.tsx` reads the `theme` cookie (`dark` | `light`) on the server.
   - Applies `className="theme-dark"` or `className="theme-light"` directly to `<html>` during SSR, guaranteeing zero flash of unstyled content (FOUC).
2. **CSP-Compliant Inline Fallback Script**:
   - For visitors without a cookie, a small inline script reads `window.matchMedia('(prefers-color-scheme: dark)')`.
   - Script is hashed with SHA-256 (`'sha256-...'`) in Content-Security-Policy header in `<REPO_ROOT>/src/middleware.ts`.
   - Sets CSS `color-scheme: light dark`.
3. **User Preference Synchronization**:
   - For authenticated users, theme changes sync to `users.preferred_theme` via server action.

---

## 5. Core Base Components Suite (`src/components/ui/`)

1. **Button (`src/components/ui/Button.tsx`)**:
   - Variants:
     - `primary`: Filled `#5B5DE8` in both themes. Hover: `#4F46E5` (light) / `#6264EF` (dark). Text: `#FFFFFF` (never `--text`).
     - `secondary`: Transparent background, 1px `--border-strong` border.
     - `ghost`: Transparent background, subtle surface hover.
     - `destructive`: Filled `--error-bg` with `--error-text`.
   - Touch Target Rule: On mobile viewports ($< 768px$), buttons render at minimum 44px height.
2. **Card (`src/components/ui/Card.tsx`)**:
   - Flat `bg-surface`, 1px `border-subtle`, 12px border radius.
   - Hover lift `-2px` with shadow `0 8px 30px rgba(0,0,0,0.08)`.
3. **Input & Select (`src/components/ui/Input.tsx`, `src/components/ui/Select.tsx`)**:
   - 1px `border-controls` border, `bg-surface` background, 6px radius.
   - 16px font size on mobile to prevent iOS Safari auto-zoom; 14px on desktop.
4. **StatusChip (`src/components/ui/StatusChip.tsx`)**:
   - Pill-shaped (`rounded-full` / `border-radius: 9999px`). The 4px radius applies strictly to inline code and small badges.
   - Always pairs an SVG icon with descriptive text label (zero color-alone communication).
5. **Dot Grid (`src/components/ui/DotGrid.tsx`)**:
   - Active default on desktop homepage hero.
   - Decorative (`aria-hidden="true"`), initialized after first paint, skipped on mobile and when `prefers-reduced-motion` is active.
   - When the PR-G4 Hero Video feature flag is ON, hero video supersedes dot grid.

---

## 6. AST Lint Rule Banning Raw Colors

1. **AST Linter Rule (`eslint-rules/no-raw-colors.js`)**:
   - Scans CSS files outside token block, Tailwind classes, inline style objects, SVG attributes, and `.ts`/`.tsx` files.
   - Bans raw hex codes, raw rgb/rgba strings, and raw Tailwind palette classes (e.g. `bg-white`, `text-black`, `bg-gray-*`).
   - Allowlist: `<REPO_ROOT>/src/app/globals.css` (token definitions), email templates, print stylesheet (`@media print`).
2. **Automated Verification**:
   - A dedicated test in `<REPO_ROOT>/tests/unit/no_raw_colors_lint.test.ts` proves the linter strictly fails on deliberate violations.

---

## 7. Living Style Guide (`/admin/styleguide`)

- Non-production living style guide route demonstrating every component variant, state, and responsive viewport in both Light and Dark themes.
- Fails closed with `notFound()` in production.

---

## 8. Complete Production Route Inventory

### 8.1 UI Pages (Client & Server Rendered)
1. `/` (Public Homepage with Hero Dot Grid & Showcase)
2. `/planner` (Public Visual Itinerary Builder)
3. `/gallery` (Public Wildlife & Heritage Gallery)
4. `/policies` (Public Legal Terms, Cancellation Tiers & Privacy)
5. `/checkout` (Public & Guest Tour Checkout)
6. `/verify/[ref]` (Public Cryptographic Voucher Verification)
7. `/auth/sign-in` (Auth Sign In)
8. `/auth/sign-up` (Auth Sign Up)
9. `/auth/forgot-password` (Auth Password Reset Request)
10. `/auth/reset-password` (Auth Password Reset Confirmation)
11. `/auth/mfa-setup` (Auth Staff MFA Enrollment)
12. `/auth/mfa-verify` (Auth Staff MFA Step-Up Challenge)
13. `/account` (Traveler Account Overview)
14. `/account/tours` (Traveler Bookings List)
15. `/account/tours/[id]` (Traveler Booking Detail)
16. `/account/tours/[id]/feedback` (Post-Tour Rating & Wildlife Photo Submission)
17. `/admin` (Admin Overview & Metrics)
18. `/admin/bookings` (Admin Bookings Console)
19. `/admin/bookings/[id]` (Admin Booking Detail & Dispatch)
20. `/admin/railway` (Admin 30-Day SLR Railway Queue)
21. `/admin/influencers` (Admin Influencer Moderation & Affiliates)
22. `/admin/alerts` (Admin Payment Mismatch & Security Alerts)
23. `/admin/statistics` (Admin BI & Platform Analytics)
24. `/admin/finance` (Admin Finance Ledger)
25. `/admin/users` (Admin Staff & Partner Directory)
26. `/admin/styleguide` (Living Style Guide - dev only)
27. `/partner/hotel` (Partner Hotel Portal)
28. `/partner/vehicle` (Partner Vehicle Portal)
29. `/influencer` (Influencer Affiliate Portal)
30. `/r/[code]` (Public Influencer Referral Code Redirection)

### 8.2 Authenticated & Public API Route Handlers
1. `/api/auth/sign-in` (POST)
2. `/api/auth/sign-up` (POST)
3. `/api/auth/session` (GET, POST, DELETE)
4. `/api/auth/mfa/enroll` (POST)
5. `/api/auth/mfa/challenge` (POST)
6. `/api/checkout` (POST)
7. `/api/checkout/balance` (POST)
8. `/api/webhooks/payhere` (POST)
9. `/api/health` (GET)
10. `/api/account/manifest` (GET, POST)
11. `/api/admin/alerts` (GET, PATCH)
12. `/api/admin/finance/export` (GET)
13. `/api/admin/bootstrap` (POST)

---

## 9. Evidence Suite (Build Step 1)

1. **Lighthouse Scores**: Mobile and Desktop scores measured for root layout.
2. **Measured CLS**: Cumulative Layout Shift verified $\le 0.05$ with local fonts.
3. **Playwright Visual Sweeps**: Captures styleguide in Light and Dark themes at **360px**, **768px**, and **1280px**.
4. **Automated Axe Accessibility Audit**: `@axe-core/playwright` verifies zero critical/serious violations in both Light and Dark themes.
5. **Quality Gates**: `npm run lint`, `npm run typecheck`, and dual-timezone `npm test`.
