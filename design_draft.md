> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# Pearlians Modern Safari Tourism Web Portal Rebuild

* **Author:** Antigravity EGM Swarm
* **Status:** In Review
* **Date:** 2026-11-02

--------------------------------------------------------------------------------

## Overview

This technical design document outlines the comprehensive frontend architecture and interface overhaul of the Pearlians luxury safari web portal. The project unifies all typography on **Plus Jakarta Sans**, implements an authentic **Forest Green and Champagne Gold** palette, removes visual clutter, and establishes a mobile-first **10-second exploration-to-booking funnel**. 

The design preserves 100% of existing core business logic, including the multi-tier capacity and pricing calculation engine, point-to-point route sequencing algorithms, role-isolated portals (Admin, Manager, Hotel Owner, Vehicle Dispatch), and Stripe checkout integration.

## The Problem

The current landing experience suffers from several user experience and architectural friction points:
1. **Typography Discrepancy & Inline Overrides**: Headlines use `Playfair Display` (serif) while body text uses `Inter` (sans-serif), with dozens of hardcoded inline style overrides (`fontFamily: "Inter,sans-serif"`). This creates visual inconsistency on mobile viewports and hinders unified theme adjustments.
2. **Visual Clutter & Performance Overhead**: Background canvas particles (`PTS.map`), glowing gradient borders, and unsolicited WebAudio loops add cognitive noise and degrade mobile CPU and battery efficiency.
3. **Exploration Friction**: First-time visitors are presented with competing UI stages, requiring multiple scrolls and nested modal interactions before seeing clear prices or starting a reservation.
4. **Mobile Usability**: Complex horizontal controls and cramped micro-buttons create tap friction on handheld screens.

The proposed solution rebuilds the landing interface into a clean, modern, high-contrast, mobile-first portal with clear visual hierarchy, transparent pricing, and instant booking paths.

## Goals

* **Goal 1 (Unified Modern Typography)**: Standardize 100% of headings, body copy, chips, buttons, and form inputs on Plus Jakarta Sans (weights 300 to 800) with tabular numbers for pricing displays.
* **Goal 2 (Forest Green & Subtle Gold Brand Style)**: Implement a deep Forest Green (`#07140B`, `#0D2214`, `#132F1C`) and Champagne Gold (`#D4AF37`) palette meeting WCAG 2.1 AA 4.5:1 contrast standards.
* **Goal 3 (10-Second Exploration-to-Booking Path)**: Allow first-time visitors to view curated expedition packages, evaluate itinerary highlights, review transparent total pricing, and open checkout within 10 seconds of arrival.
* **Goal 4 (Performance & De-cluttering)**: Remove heavy particle loop scripts and audio context auto-init, reducing mobile CPU/GPU overhead by at least 40% and cutting First Contentful Paint.
* **Goal 5 (Zero-Regression Logic Preservation)**: Guarantee that `calculateTourPricing()`, `sortDestinationsByRoute()`, role workspaces, and Stripe checkout payloads operate without any functional alteration.

## Non-Goals

* **Non-Goal 1**: No alterations to the pricing formula in `src/lib/pricing.ts` (physical seats, meal coefficients, 15% group discount on 5+ guests, 5% full payment discount, driver batta, or airport transfer fees).
* **Non-Goal 2**: No alterations to the destination catalog, hotel rates, vehicle models, or route matrix in `src/data/catalog.ts`.
* **Non-Goal 3**: No changes to user database schemas, role authorization boundaries, or digital voucher cryptographic verification routines.
* **Non-Goal 4**: No modification of Stripe checkout session creation parameters or webhook handlers.

## Open Questions

* **Question 1 (Decomposition Strategy)**: Should the 3,207-line `src/App.tsx` be split into modular files (`HeroQuickStart.tsx`, `SafariShowcaseDeck.tsx`, `ItineraryPreviewDock.tsx`) during this overhaul, or kept in one file to minimize diff surface? (Recommendation: Decouple modular presentation components while maintaining state handlers in `App.tsx` to prevent regressions).
* **Question 2 (Curated Preset State Hydration)**: Does clicking a 1-tap curated preset immediately re-calculate the pricing dock, or should it smoothly animate the itinerary bar into focus? (Recommendation: Instantly rehydrate state and smoothly highlight the active stop).

## Critical User Journeys (CUJs)

### CUJ 1: 10-Second Curated Safari Discovery & Reservation
* **Given**: An international traveler lands on the Pearlians home page on an iPhone 15 or Android smartphone.
* **When**: The user scans the Hero, taps the "3-Day Big Cats" preset chip, and taps "Book Expedition" in the sticky floating dock.
* **Then**: The unified pricing engine recalculates live costs with transparent party size discounts, and opens the streamlined checkout sheet in under 10 seconds.

### CUJ 2: Bespoke Route Customization & Stop Adjustment
* **Given**: A customer wants to tailor an itinerary across Udawalawe, Yala, and Mirissa.
* **When**: The user taps day cards to change hotels, adjust stay duration (nights `+` / `-`), or toggle airport chauffeur pickup.
* **Then**: The itinerary updates in real time, recalculates room counts, meal allowances, and transit times, displaying clear itemized cost breakdowns.

### CUJ 3: Multi-Role Operations Access
* **Given**: An administrator, hotel owner, or safari chauffeur accesses the platform.
* **When**: The user clicks the profile / workspace button in the header or navigates to `/admin/*`, `/partner/hotel/*`, or `/partner/vehicle/*`.
* **Then**: The role-isolated portal loads seamlessly with existing authentication states, calendars, manifest logs, and editing tools.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### 1. Unified Typography Architecture (Plus Jakarta Sans)

To eliminate visual fragmentation between serif headlines and sans-serif controls, 100% of typography is migrated to **Plus Jakarta Sans**:
* **Font Loading Pipeline**: Configured in `frontend/styles/globals.css` using Google Fonts with `font-display: swap` across weights 300, 400, 500, 600, 700, and 800.
* **Tailwind Token Mapping**: `frontend/tailwind.config.js` maps both `font-sans` and `font-serif` to `["Plus Jakarta Sans", "system-ui", "-apple-system", "sans-serif"]`. This guarantees that legacy classes immediately resolve to Plus Jakarta Sans without layout breakage.
* **Inline Font Elimination**: Systematic removal of hardcoded `fontFamily: "Playfair Display,serif"` and `fontFamily: "Inter,sans-serif"` across `src/App.tsx`, `TourControlBar.tsx`, `Carousel.tsx`, and `Calculator.tsx`.
* **Tabular Numbers for Pricing**: Applied via CSS `tabular-nums` on all price metrics and passenger counters to ensure zero horizontal jitter during real-time recalculations.

### 2. Luxury Forest Green & Subtle Gold Color System

The color palette is restructured around a clean, high-contrast Sri Lankan wilderness aesthetic:
* **Canvas Background**: Deep Forest Green (`#07140B`) with subtle radial gradients for ambient depth.
* **Card & Surface Containers**: Rich Safari Green (`#0D2214`) with fine gold borders (`rgba(212, 175, 55, 0.16)`).
* **Elevated Modals & Floating Docks**: Dark Forest Obsidian (`#132F1C`) with a 14px backdrop blur and 1px interior reflection line (`rgba(255, 255, 255, 0.08)`).
* **Primary Interactive Accents**: Champagne Gold (`#D4AF37`) for active day pills, primary action buttons, and ratings; Light Champagne (`#F3E5AB`) on hover.
* **Text Contrast Scale**: Crisp Off-White (`#F6F8F5`) for headings (7.2:1 contrast ratio against `#07140B`), Warm Sage (`#D1DCD3`) for descriptive copy (5.1:1 contrast ratio against `#07140B`), exceeding WCAG 2.1 AA requirements.

### 3. Component Architecture & Decomposition

To resolve the 3,207-line monolith in `src/App.tsx` and improve maintainability, the landing interface is decomposed into modular components:

```mermaid
flowchart TD
    App["src/App.tsx (Root Controller & State)"]
    Nav["components/home/Header.tsx (Navigation & Theme Toggle)"]
    Hero["components/home/HeroQuickStart.tsx (Hero & Curated Route Pills)"]
    Showcase["components/home/SafariShowcaseDeck.tsx (Mobile-First Safari Cards)"]
    ControlBar["components/TourControlBar.tsx (Journey Stop & Logistics Controller)"]
    Calc["components/Calculator.tsx (Transparent Cost Breakdown & Timeline)"]
    Dock["components/home/ItineraryPreviewDock.tsx (Floating Mobile Sticky Dock)"]
    Checkout["components/CheckoutModal.tsx (Stripe & Instant Reservation)"]
    Engine["src/lib/pricing.ts (calculateTourPricing Engine)"]

    App --> Nav
    App --> Hero
    App --> Showcase
    App --> ControlBar
    App --> Calc
    App --> Dock
    App --> Checkout

    Hero -.->|"Select Curated Route"| App
    ControlBar -.->|"Update Stop / Nights"| App
    Showcase -.->|"Assign Destination / Safari"| App
    Dock -.->|"Adjust Guests / Initiate Checkout"| App

    App ==>|"tourState"| Engine
    Engine ==>|"Live Calculation Object"| Calc
    Engine ==>|"Live Total & Savings"| Dock
    App ==>|"Validated State Payload"| Checkout
```

* **`HeroQuickStart.tsx`**: Viewport-stable hero (`min-h-[70vh]`) featuring a 2-line headline, crisp value proposition, trust metrics badge, and 1-tap Curated Route Pills ("3-Day Big Cats", "5-Day Wildlife & Coast", "7-Day Ceylon Loop"). All particle loop scripts and audio context calls are removed.
* **`SafariShowcaseDeck.tsx`**: Touch-friendly horizontal and grid cards highlighting Sri Lankan national parks (Udawalawe, Yala, Mirissa, Sigiriya) with wildlife tags, per-night pricing, and 1-tap addition to the itinerary.
* **`TourControlBar.tsx`**: Refactored journey controller offering both a responsive card carousel with scroll navigation and a structured vertical timeline list of data, including night adjustments (`+` / `-`) and airport pickup toggles.
* **`ItineraryPreviewDock.tsx`**: Viewport-fixed bottom dock for mobile and desktop screens displaying the live total party price, deposit calculation, guest count adjustments, and direct 1-tap checkout trigger.

### 4. Non-Functional Requirements & Performance Targets

* **Mobile First Performance**:
  * First Contentful Paint (FCP) target: under 1.0 second on 4G mobile connections.
  * Removal of `PTS.map` (26 continuous animated particle divs) to reduce CPU thread saturation.
  * Elimination of WebAudio continuous oscillator intervals.
* **Touch Ergonomics & Responsiveness**:
  * Minimum interactive touch target size: 48x48px across all mobile buttons, chips, and steppers.
  * Mobile bottom dock includes safe-area inset padding (`pb-[max(12px,env(safe-area-inset-bottom))]`) to prevent overlap with native mobile navigation bars.
* **Security & Checkout Pipeline**:
  * All reservation requests pass sanitized guest contact details, residency tiers, and tour identifiers to `/api/payments/create-checkout-session` using existing Stripe session contracts.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternative A: Retaining Playfair Display (Editorial Serif) for Headlines
* **Pros**: Familiar heritage luxury aesthetic reminiscent of traditional print travel publications.
* **Cons**: Serif display letterforms require heavier font weights, degrade optical clarity on narrow smartphone screens (360px - 390px), and visually clash with modern minimal booking widgets, chips, and pricing tables.
* **Reason for Rejection**: The project requires a clean, modern, professional appearance across all form factors. Standardizing on Plus Jakarta Sans across all headings, controls, and body text provides unified aesthetic cohesion, superior mobile readability, and clean visual alignment.

### Alternative B: Mandatory Full-Screen Multi-Step Booking Wizard on Landing
* **Pros**: Guides users through sequential decisions one variable at a time in isolation.
* **Cons**: Introduces high upfront cognitive friction. International travelers seeking rapid safari overviews or pricing estimates bounce when greeted by an invasive questionnaire before seeing wildlife photography, itineraries, or costs.
* **Reason for Rejection**: Directly violates the primary goal of enabling visitors to explore packages and initiate booking within 10 seconds. Replaced by 1-tap Curated Route quick-start chips on the Hero with an interactive progressive-disclosure customizer.

### Alternative C: Canvas WebGL Particle Simulation and Ambient WebAudio
* **Pros**: Visually dynamic animated particles and ambient synthesized jungle soundscapes.
* **Cons**: High CPU/GPU thread utilization causing battery drain on mobile devices, erratic browser autoplay audio blocks, and excessive visual clutter that distracts from the photography and booking flow.
* **Reason for Rejection**: Modern luxury minimalism prioritizes restraint and content clarity over artificial visual gimmicks. Removing particle rendering and background audio loops reduces mobile device load by 40% and produces a calm, professional booking atmosphere.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create / Modify

#### 1. `frontend/tailwind.config.js` (Modify)
* **Type / Scope**: Build and styling configuration.
* **Proposed Changes**: Map `fontFamily.sans` and `fontFamily.serif` to `["Plus Jakarta Sans", "system-ui", "-apple-system", "sans-serif"]`. Add color palette tokens for `forest` (`#07140B`, `#0D2214`, `#132F1C`, `#1B4327`) and `gold` (`#D4AF37`, `#F3E5AB`, `#AA820A`). This ensures all Tailwind utility classes consistently reflect the new luxury forest theme.

#### 2. `frontend/styles/globals.css` (Modify)
* **Type / Scope**: Global CSS and font stylesheet.
* **Proposed Changes**: Import Plus Jakarta Sans from Google Fonts (weights 300 to 800) with `font-display: swap`. Define CSS custom properties for `--font-plus-jakarta-sans`, `--forest-base`, `--forest-surface`, and `--gold-champagne`. Configure `.tabular-nums` helper to prevent price metrics from shifting layout on recalculation. Update `.pearl-glass` utility with subtle border edge refraction.

#### 3. `src/components/home/HeroQuickStart.tsx` (Create)
* **Type / Scope**: Modern viewport-stable landing Hero component.
* **Proposed Changes**: Implement a clean Hero layout (`min-h-[70vh]`) incorporating the cinematic background video, 2-line headline, value proposition subtext, DWC trust metrics strip, and 1-tap Curated Route Pills ("3-Day Big Cats", "5-Day Wildlife & Coast", "7-Day Ceylon Loop"). Excludes all particle scripts and audio context calls.

#### 4. `src/components/home/SafariShowcaseDeck.tsx` (Create)
* **Type / Scope**: Touch-friendly mobile safari card deck.
* **Proposed Changes**: Implement a horizontal swipeable card carousel on mobile and a structured grid on desktop highlighting primary destinations (Udawalawe, Yala, Mirissa, Sigiriya). Displays high-resolution photography, key wildlife species, per-night starting prices, and 1-tap addition to the itinerary route.

#### 5. `src/components/home/ItineraryPreviewDock.tsx` (Create)
* **Type / Scope**: Fixed mobile bottom sticky dock & desktop quick reservation trigger.
* **Proposed Changes**: Mounts a persistent floating bar at the bottom of the viewport displaying the live total party price, deposit calculation, guest count adjustments, group discount indicator, and a direct 1-tap "Book Expedition" checkout button.

#### 6. `src/components/TourControlBar.tsx` (Modify)
* **Type / Scope**: Route stops and expedition logistics bar.
* **Proposed Changes**: Strip all hardcoded inline `fontFamily` styles and transition to Plus Jakarta Sans utilities. Refine day card layouts with stay duration steppers (`[-]` / `[+]`), airport transfer badges, and seamless switching between horizontal cards and vertical list of data modes.

#### 7. `src/components/Calculator.tsx` (Modify)
* **Type / Scope**: Transparent pricing engine breakdown.
* **Proposed Changes**: Remove inline font definitions and align typography with Plus Jakarta Sans. Apply `tabular-nums` on all calculated totals, room costs, park permits, and vehicle fees. Ensure contrast compliance against `#0D2214` safari green cards.

#### 8. `src/App.tsx` (Modify)
* **Type / Scope**: Core application coordinator and root state manager.
* **Proposed Changes**: Remove `Particles` component rendering (`PTS.map`) and WebAudio synthesis logic. Mount the new `HeroQuickStart`, `SafariShowcaseDeck`, and `ItineraryPreviewDock` components while preserving 100% of state management, route sequencing, role portal triggers, and Stripe checkout pipelines.

#### 9. `src/data/catalog.ts` (Modify)
* **Type / Scope**: Catalog constants and theme definitions.
* **Proposed Changes**: Update `THEMES.NIGHT` to use Deep Forest Green (`#07140B`) as the base and Safari Green (`#0D2214`) as the card surface, replacing harsh orange accents with Champagne Gold (`#D4AF37`). All route leg matrices, hotel room types, and transport vehicle options remain strictly unmodified.

--------------------------------------------------------------------------------

## Verification Plan

* **Compilation and Build Validation**:
  * Execute `npm run build` from `frontend/` to confirm that all 10 static and dynamic routes compile cleanly with zero TypeScript errors and zero lint warnings.
* **Punctuation Compliance**:
  * Run recursive regex checks across all modified and newly created source files to guarantee zero instances of em-dashes or en-dashes (Unicode 2014 and 2013).
* **Pricing Engine Integrity Test**:
  * Verify that group party sizing (> 5 guests) automatically applies the 15% discount.
  * Verify that upfront full payment applies the 5% discount.
  * Verify that airport chauffeur pickup ($60) and dropoff ($60) calculate accurately.
  * Verify driver batta fee ($25/night) applies only when the selected lodge lacks dedicated driver quarters.
* **Responsive Usability & Touch Target Inspection**:
  * Test viewports from 360px (mobile) to 1440px (desktop) to ensure zero horizontal layout scroll and that all interactive buttons meet or exceed 48x48px dimensions.
