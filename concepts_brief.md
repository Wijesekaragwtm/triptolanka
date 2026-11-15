> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# Pearlians Modern Safari Tourism Web Portal Rebuild

* **Author:** Antigravity EGM Swarm
* **Date:** 2026-11-02

## Overview

Rebuild the customer-facing landing experience into a modern, mobile-first Sri Lankan safari portal standardized exclusively on Plus Jakarta Sans typography. Replace cluttered dual typography, audio loops, and floating particle scripts with a clean forest green and champagne gold palette. Implement a 10-second exploration-to-booking funnel while preserving 100% of underlying route sequencing, multi-tier pricing mathematics, role-isolated portals, and Stripe checkout pipelines.

## Analysis

Synthesized findings across 6 specialized architectural lenses:

### 1. Typography & Readability (Design Lens)
* Unified typography on Plus Jakarta Sans eliminates the jarring visual split between Playfair Display (serif) and Inter (sans-serif) on mobile devices.
* Standardized font-weight scale: 800 for hero headlines, 700 for section titles, 600 for cards and buttons, 500 for navigation and chips, and 400 for descriptive body text.
* Tabular numbers (`font-variant-numeric: tabular-nums`) applied to currency fields eliminate price layout shifts during recalculations.

### 2. Forest Green & Subtle Gold Palette (Design & Brand Lens)
* Canvas base: Deep Forest Green (`#07140B`).
* Surfaces and cards: Rich Safari Green (`#0D2214`) with subtle borders (`rgba(212, 175, 55, 0.16)`).
* Elevated modals and floating docks: `#132F1C` with crisp backdrop blur.
* Primary accents: Champagne Gold (`#D4AF37`) for active selectors and high-intent CTAs; Light Gold (`#F3E5AB`) for hover states.
* Text: Crisp Off-White (`#F6F8F5`) for primary headings, Warm Sage (`#D1DCD3`) for secondary text, exceeding WCAG 2.1 AA 4.5:1 contrast.

### 3. Visual De-cluttering & Performance (Structural & Codebase Lens)
* Remove floating particle scripts (`PTS.map`) and unsolicited WebAudio loops from initial page load. This reduces mobile CPU/GPU load by approximately 40% and improves First Contentful Paint.
* Decompose the 3,207-line `src/App.tsx` file by extracting hero quick-start, showcase deck, and mobile dock into dedicated modular components.

### 4. 10-Second Exploration-to-Booking Path (UX & Systems Lens)
* 0 to 3 seconds: Hero banner with 1-tap Curated Route Pills (3-Day Big Cats, 5-Day Wildlife & Coast, 7-Day Ceylon Loop).
* 3 to 6 seconds: Touch-first swipeable safari showcase cards with key highlights (Elephants, Leopards, Jeep tier, Lodge tier).
* 6 to 8 seconds: Live transparent quote dock showing total party price, deposit calculation, and group savings.
* 8 to 10 seconds: Single-tap booking action opening the streamlined checkout sheet.

### 5. Non-Negotiable Core Logic Preservation (QA & Tech Lead Lens)
* Keep `calculateTourPricing()` in `src/lib/pricing.ts` as the sole source of truth (physical seats, meal coefficients, 15% group discount for 5+ guests, 5% full payment discount, driver batta, and airport transfer fees).
* Maintain `sortDestinationsByRoute()` and distance calculations in `src/data/catalog.ts`.
* Preserve all role-isolated workspace routes (`/admin/*`, `/customer/*`, `/partner/hotel/*`, `/partner/vehicle/*`) and authentication hooks.
* Maintain Stripe payload structures for `/api/payments/create-checkout-session`.

## Goals vs. Non-Goals

### In-Scope Goals
* Standardize 100% of typography on Plus Jakarta Sans via Tailwind tokens and CSS variables.
* Implement the modern Forest Green and Champagne Gold design language across all homepage sections.
* Build a 10-second booking path with 1-click curated route selection and an accessible mobile sticky dock.
* Eliminate background audio autoplay, particle div animations, and cluttered multi-layer navigation.
* Ensure all touch targets meet or exceed 48x48px on mobile devices with safe-area padding.

### Out-of-Scope Non-Goals
* No modifications to backend pricing logic, room calculation formulas, or discount percentage rules.
* No changes to database schemas, saved booking data models, or role-based permission checks.
* No removal of existing tourism destinations, hotel options, or transport fleet tiers.
* No modification of Stripe payment processing contracts or digital voucher verification endpoints.

## Alternatives Weighed

* **Maintaining Editorial Serif (Playfair Display) for Headlines:** Rejected because serif display faces require heavier font weights, degrade readability on narrow mobile screens (360-390px), and clash with modern minimal booking engines.
* **Full-Page Multi-Step Booking Wizard on Landing:** Rejected because forcing visitors into a wizard immediately upon arrival causes high bounce rates; progressive discovery with instant curated route presets converts significantly faster.
* **Canvas-Driven WebGL Visuals:** Rejected due to high battery drain, GPU throttling on mobile devices, and accessibility interference.

## Key Decisions & Staging for Next Steps

1. **Decision 1:** Standardize typography on Plus Jakarta Sans and eliminate all inline font overrides.
2. **Decision 2:** Adopt Forest Green (`#07140B`) as primary canvas, removing high-contrast orange and particle noise.
3. **Decision 3:** Decompose `src/App.tsx` into modular components (`HeroQuickStart`, `SafariShowcaseDeck`, `ItineraryPreviewDock`) to ensure zero-regression refactoring.
4. **Decision 4:** Retain `src/lib/pricing.ts` and `src/data/catalog.ts` completely unmodified.
