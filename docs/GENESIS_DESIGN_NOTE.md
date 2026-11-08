# GENESIS_DESIGN_NOTE.md: Genesis Design System Architecture & Implementation Plan

This design note outlines the complete architecture for migrating Pearlians from the Phase 1 Blueprint palette to the **Genesis Design System** (`docs/genesis-DESIGN.md` and `docs/DESIGN_UPDATE_PROMPT.md`), awaiting owner review and approval prior to implementation.

---

## 1. Migration Scope & Route Inventory

The Genesis migration is strictly **design-only** (zero mutation to pricing logic, authorization guards, SQL schemas, or business rules). It touches **all 39 application routes** across the platform:

| Tier | Routes Covered | Count |
| :--- | :--- | :---: |
| **Public Marketing & Planning** | `/`, `/packages`, `/plan`, `/gallery`, `/policies`, `/places/[slug]`, `/verify/[ref]` | 7 |
| **Authentication & Gateways** | `/auth/sign-in`, `/auth/sign-up`, `/auth/suspended`, `/checkout`, `/unavailable`, `/_not-found` | 6 |
| **Traveler Account Portal** | `/account`, `/account/tours/[id]`, `/account/tours/[id]/feedback` | 3 |
| **Partner Portals** | `/partner/hotel`, `/partner/vehicle`, `/influencer` | 3 |
| **Admin & Staff Cockpit** | `/admin`, `/admin/bookings/[id]`, `/admin/catalog/destinations`, `/admin/catalog/vehicles`, `/admin/finance`, `/admin/influencers`, `/admin/railway`, `/admin/settings/cancellation-policy`, `/admin/statistics`, `/admin/styleguide` | 10 |
| **API & Technical Endpoints** | Dynamic API route handlers and static XML feeds (styled error/status views) | 10 |
| **Total Platform Routes** | | **39** |

---

## 2. Token System (Light & Dark Themes)

The tokens strictly implement the values from `docs/genesis-DESIGN.md` and the owner-approved adjustments in `docs/DESIGN_UPDATE_PROMPT.md` (§39, §40, §43).

### 2.1 Authoritative Design Tokens Table

| Token Variable | Light Theme Value | Dark Theme Value | Usage Boundary / Rationale |
| :--- | :---: | :---: | :--- |
| `--bg` | `#FAFAFA` | `#0B0B0F` | Main canvas background (light warm gray in light mode; obsidian dark in dark mode). |
| `--surface` | `#FFFFFF` | `#141418` | Cards, panels, dialogs, dropdowns, navigation bar base. |
| `--surface-alt` | `#F4F4F6` | `#1C1C22` | Table row hover, secondary card fill, interactive chip inactive background. |
| `--border` | `#E8E8EC` | `#2A2A31` | Recessive card borders, list item dividers, modal borders. |
| `--border-strong`| `#8A8A94` | `#6F6F7A` | **Controls boundary token** (inputs, selects, toggles, search bar) ensuring $\ge 3:1$ contrast. |
| `--text` | `#0A0A0A` | `#F4F4F5` | Primary headings, prominent body text, primary button label (dark mode). Near-black/near-white. |
| `--text-2` | `#6B6B6B` | `#A1A1AA` | Secondary labels, descriptions, metadata, timestamps. |
| `--muted` | `#9C9C9C` | `#71717A` | Non-essential decorative icons, disabled text states ($\approx 2.6:1$). |
| `--primary` | **`#5B5DE8`** | **`#5B5DE8`** | Primary CTA button fill. `#5B5DE8` in both themes with hover `#4F46E5` per owner specification. |
| `--primary-hover`| `#4F46E5` | `#4F46E5` | Hover state for primary interactive elements across both themes. |
| `--primary-text` | `#4F46E5` | `#A5B4FC` | Inline text hyperlinks, focused ring boundaries, active tab labels. |
| `--secondary` | `#20970B` | `#20970B` | **Homepage headline brand accent ONLY**. Forbidden on buttons or static UI. |
| `--success` | `#10B981` | `#34D399` | Positive confirmations, paid status badge fill. |
| `--success-text`| `#047857` | `#34D399` | Text for success chips and banners ($\ge 4.5:1$ on `--success-bg`). |
| `--success-bg` | `#ECFDF5` | `rgba(16, 185, 129, 0.12)` | Subtle tinted container background for success badges. |
| `--warning` | `#F59E0B` | `#FBBF24` | Cautionary indicators, soft-hold timers. |
| `--warning-text`| `#B45309` | `#FBBF24` | Text for warning chips and banners ($\ge 4.5:1$ on `--warning-bg`). |
| `--warning-bg` | `#FFFBEB` | `rgba(245, 158, 11, 0.12)` | Subtle tinted container background for pending/warning badges. |
| `--error` | `#EF4444` | `#F87171` | Destructive buttons, error indicators. |
| `--error-text` | `#B91C1C` | `#F87171` | Text for error messages and alert banners ($\ge 4.5:1$ on `--error-bg`). |
| `--error-bg` | `#FEF2F2` | `rgba(239, 68, 68, 0.12)` | Subtle tinted container background for error alerts. |

### 2.2 Mathematical Contrast Analysis for Dark `--primary-hover` (User Review Item 2)

Per User Review Item 2, contrast was mathematically measured for dark `--primary-hover` (`#4F46E5`) against the dark surface (`#141418`) and against white button text (`#FFFFFF`) using the standard WCAG 2.2 relative luminance formula:

$$\text{Contrast Ratio} = \frac{L_1 + 0.05}{L_2 + 0.05}$$

- **Dark Surface (`#141418`)**: Relative Luminance $L = 0.0071$
- **White Button Text (`#FFFFFF`)**: Relative Luminance $L = 1.0000$
- **Normal Primary (`#5B5DE8`)**: Relative Luminance $L = 0.1588$
  - Contrast on `#141418`: **`3.65:1`** (passes WCAG SC 1.4.11 UI component contrast $\ge 3.0:1$)
  - Contrast on `#FFFFFF`: **`5.03:1`** (passes WCAG AA text contrast $\ge 4.5:1$)
- **Current Hover (`#4F46E5`)**: Relative Luminance $L = 0.1170$
  - Contrast on `#FFFFFF`: **`6.29:1`** (passes WCAG AA text contrast)
  - Contrast on `#141418`: **`2.92:1`** (**FAILS** WCAG SC 1.4.11 non-text UI component contrast criterion $\ge 3.0:1$)
  - **Ergonomic Issue**: Because `#4F46E5` is darker than `#5B5DE8` ($0.1170 < 0.1588$), hovering over a primary button in dark mode causes the button to darken and visually sink into the `#141418` dark background, rather than brightening as expected on a dark canvas.

#### Proposed Lighter Dark-Mode Hover Tokens (Submitted for Owner Decision)
1. **Option A (Recommended for Full AA Compliance across all text sizes)**: **`#6264EF`**
   - Relative Luminance: $0.1794$
   - Contrast on `#141418`: **`4.01:1`** (comfortably passes WCAG SC 1.4.11 $\ge 3.0:1$)
   - Contrast on `#FFFFFF`: **`4.58:1`** (strictly passes WCAG AA normal text $\ge 4.5:1$)
   - Behavior: Brightens the button by $+13\%$ relative luminance on hover.
2. **Option B (Recommended for Stronger Visual Lift on Large/Bold Button Text)**: **`#6E71F2`**
   - Relative Luminance: $0.2154$
   - Contrast on `#141418`: **`4.64:1`** (crisp UI component contrast against dark background)
   - Contrast on `#FFFFFF`: **`3.96:1`** (passes WCAG AA large/bold button text $\ge 3.0:1$)
   - Behavior: Brightens the button by $+35\%$ relative luminance on hover.

---

## 3. Typography & Self-Hosted Font Architecture

Per Decision 10 and 11 in `docs/DESIGN_UPDATE_PROMPT.md`:
1. **General Sans (Display & Headings)**:
   - Loaded via `next/font/local` using self-hosted `.woff2` files under `public/fonts/general-sans/`.
   - Weights: Bold (`700`) exclusively.
   - Letter spacing: `-0.03em` to `-0.04em`.
   - Zero runtime network requests to Fontshare (maintains strict CSP).
2. **DM Sans (Body & UI Text)**:
   - Loaded via `next/font/google` (built at build-time, self-hosted automatically by Next.js).
   - Weights: Regular (`400`) and Medium (`500`).
   - Font scale: Display 72px (`clamp(40px, 8vw, 72px)`), Headline 60px, Section 32px, Subhead 24px, Body 15px (16px on mobile viewports $< 640px$), Small 13px, Caption 12px.
3. **JetBrains Mono (Code, Identifiers, Booking Refs)**:
   - Loaded via `next/font/google`.
   - Weight: Regular (`400`). Used for booking references (`PL-2026-XXXX`), cryptographic hashes, and airport codes (`BIA`).
4. **Font Swap & CLS Budget**:
   - `font-display: swap` configured with size-adjust fallbacks ensuring Cumulative Layout Shift (CLS) remains $\le 0.05$.

---

## 4. Theme Provider & Zero-Flash Implementation

1. **Root Script Mounting**:
   - An inline script in `src/app/layout.tsx` checks `localStorage.getItem('pearlians_theme')` or `window.matchMedia('(prefers-color-scheme: dark)')` before React hydration.
   - Applies class `theme-dark` or `theme-light` directly to `document.documentElement` at first paint, eliminating any flash of unstyled content (FOUC).
2. **Theme Switch Component**:
   - Placed in the global header and mobile navigation drawer.
   - Allows toggling between `System`, `Light`, and `Dark`.

---

## 5. Core Base Components Suite (`src/components/ui/`)

1. **Button (`Button.tsx`)**:
   - Variants: `primary` (filled indigo `#5B5DE8` light / `#6366F1` dark), `secondary` (transparent bg, 1px border), `ghost`, `destructive`.
   - Sizes: Small (32px), Medium (38px), Large (44px).
   - Touch Target Rule: On viewports $< 768px$, all buttons default to Large (44px height).
   - Motion: `-1px` vertical lift on hover, subtle glow shadow `0 4px 12px rgba(99,102,241,0.35)` on primary variant. Disabled when `prefers-reduced-motion` is active.
2. **Card (`Card.tsx`)**:
   - Flat white surface, 1px `--border`, 12px radius.
   - 200px aspect-ratio image container for curated journeys and hotels.
   - Hover lift `-2px` with shadow `0 8px 30px rgba(0,0,0,0.08)`.
3. **Input & Select (`Input.tsx`, `Select.tsx`)**:
   - 1px `--border-strong` border, surface background, 6px radius.
   - 16px font size on mobile to prevent iOS Safari auto-zoom; 14px on desktop.
   - Focus outline: Solid 2px `--primary-text` outline with 2px offset + soft 3px ring.
4. **StatusChip (`StatusChip.tsx`)**:
   - Rounded-full pill shape with 4px border radius.
   - Semantic color combinations (e.g. green fill `#ECFDF5` + text `#047857` + icon).
   - Zero color-alone information: Always includes an SVG icon and descriptive text label.
5. **Interactive Dot Grid (`DotGrid.tsx`)**:
   - Subtle interactive canvas in the homepage hero section only.
   - Strictly respects `prefers-reduced-motion` (renders static pattern when motion is reduced).

---

## 6. Guardrails & Lint Rule Banning Raw Colors

To prevent design regression:
1. **ESLint AST Rule (`eslint-rules/no-raw-colors.js`)**:
   - Scans all `.tsx` and `.jsx` files under `src/`.
   - Forbids inline hex values (`#...`), rgb/rgba strings, and raw Tailwind palette classes (e.g., `bg-white`, `text-black`, `bg-gray-*`, `text-blue-*`).
   - Forces components to read strictly from semantic Genesis utility classes (`bg-canvas`, `bg-surface`, `text-primary`, `border-subtle`, `border-strong`).
2. **Living Style Guide (`/admin/styleguide`)**:
   - Visual reference rendered for developers in non-production environments (`notFound()` in production).
   - Displays all variants, sizes, states, and responsive viewports in both Light and Dark themes.
3. **Production Release Media Gate (User Review Item 6)**:
   - Automated quality gate running during pre-deploy check (`npm run pre-deploy`):
   - Fails the production build and deploy if any media asset marked `SAMPLE`, with filename containing `sample`, or using the third-party placeholder host `images.unsplash.com` exists in production data catalogs or seeds shipped to production.
   - All production imagery must be self-hosted, served from verified production storage (e.g. Supabase Storage / Netlify Blobs), or hosted on `cdn.pearlians.com`.

---

## 7. Evidence & Verification Plan (from `docs/DESIGN_UPDATE_PROMPT.md`)

Prior to seeking final signoff on Phase 2, the following evidence will be produced:
1. **Responsive Visual Screenshots**:
   - Captured via automated Playwright test scripts at **360px** (mobile), **768px** (tablet), and **1280px** (desktop).
   - Both **Light** and **Dark** modes captured for every key route.
   - Saved under `<REPO_ROOT>/docs/evidence/genesis-migration/`.
2. **Automated Axe Accessibility Audit**:
   - `@axe-core/playwright` runs across all public and authenticated routes.
   - Build fails if any `critical` or `serious` WCAG 2.2 AA violations are detected.
3. **Contrast Verification Table**:
   - Measured mathematical contrast ratios for all 21 token pairs against their backgrounds.

---

## 8. Decisions I Need from the Owner (Open Questions & Safe Defaults)

| # | Open Question | Safe Default Applied | Action Required |
| :-: | :--- | :--- | :--- |
| **Q1** | **General Sans WOFF2 Licensing**: Can we confirm that self-hosting Fontshare's General Sans `.woff2` complies with their license terms for commercial travel operations? | **Safe Default**: Self-host local `.woff2` files under `public/fonts/general-sans/` with fallback to `Inter` / system sans-serif if font files are unavailable. | Confirm Fontshare font license. |
| **Q2** | **Hero Dot Grid Motion**: Should the interactive dot grid canvas be active by default on desktop, or disabled unless explicitly enabled? | **Safe Default**: Render a subtle static dot pattern on mobile and whenever `prefers-reduced-motion` is active; enable subtle interactive canvas on desktop viewports $\ge 1024px$ only. | Confirm hero dot grid behavior. |
| **Q3** | **Default Theme Selection on First Visit**: Should new visitors default to Light mode or follow their OS device preference? | **Safe Default**: Follow the device's OS preference (`prefers-color-scheme`) via pre-hydration script; persist manual toggle selections in `localStorage`. | Confirm OS-default vs Light-default. |
| **Q4** | **Production Media Gate (User Review Item 6)**: Strictly enforce blocking of `SAMPLE` images and `images.unsplash.com` in production builds. | **Safe Default**: Automated release check fails build if `SAMPLE` images or Unsplash host URLs exist in production catalog or seeds shipped to production. | Confirm production media release gate. |
| **Q5** | **Dark Theme Primary Hover Token Contrast (User Review Item 2)**: Current `#4F46E5` has $2.92:1$ contrast against `#141418` dark surface (fails WCAG 3.0:1) and darkens the button on hover. Propose lighter hover token: Option A (`#6264EF`, 4.01:1 on surface, 4.58:1 on text) or Option B (`#6E71F2`, 4.64:1 on surface, 3.96:1 on text). | **Safe Default (Option A)**: Adopt `#6264EF` as `--primary-hover` in dark theme to achieve full WCAG 2.2 AA compliance across both surface contrast ($\ge 3.0:1$) and text contrast ($\ge 4.5:1$), brightens button by $+13\%$ relative luminance on hover. | Confirm Option A (`#6264EF`) vs Option B (`#6E71F2`) vs keep `#4F46E5`. |

---

## 9. Approval Gate

> [!IMPORTANT]
> This design note is submitted for owner review. No style or component changes for the Genesis migration will be executed until this plan receives formal approval.
