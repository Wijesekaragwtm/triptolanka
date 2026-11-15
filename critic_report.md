> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# Stage 7 Critic Review Report: Pearlians Modern Safari Tourism Web Portal Rebuild

* **Target Document**: `docs/designs/pearlians_modern_safari_portal_rebuild.md` (lines 1 to 155)
* **Mode**: CRITIC
* **Reviewers**: `egm-design`, `egm-structural`, `egm-style`

## Reviewer Status

| Reviewer | Status |
| :--- | :--- |
| `egm-design` | Completed |
| `egm-structural` | Completed |
| `egm-style` | Completed |

## Severity Summary

* 🔴 **Blocker**: 2
* 🟡 **Major**: 5
* 🟢 **Nit**: 4
* **Total Findings**: 11

--------------------------------------------------------------------------------

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Invalid Direct Data Link from Pricing Utility to UI Components (Severity: Blocker)
* **Reviewer Lens**: `egm-structural`
* **Affected Scope**: Lines 88-116 (`### 3. Component Architecture & Decomposition`)
* **Discrepancy Description**: The Mermaid architecture diagram depicts `Engine` (`src/lib/pricing.ts`) directly delivering live data objects to React UI presentation components (`Engine ==> Calc` and `Engine ==> Dock`). `src/lib/pricing.ts` is a pure TypeScript mathematical function (`calculateTourPricing(tourState: FullTourState)`), not a state container or event emitter. In React's unidirectional data flow, a utility function cannot push state directly to child presentation components bypassing their parent controller (`src/App.tsx`).
* **Rationale & Recommendation**: Depicting pure functions as reactive data producers directly feeding UI components creates confusion regarding component contracts. Update the diagram and text to show `App.tsx` executing `calculateTourPricing(tourState)` and passing the resulting calculation object down to `Calculator.tsx` and `ItineraryPreviewDock.tsx` via props.

### 2. Missing Foreground Contrast Specification on Champagne Gold Primary Interactive Elements (Severity: Blocker)
* **Reviewer Lens**: `egm-design`
* **Affected Scope**: Lines 28, 80-81 (`Goal 2`, `### 2. Luxury Forest Green & Subtle Gold Color System`)
* **Discrepancy Description**: The design specifies Champagne Gold (`#D4AF37`) for active day pills, ratings, and primary action buttons, but defines only Off-White (`#F6F8F5`) and Warm Sage (`#D1DCD3`) in its text contrast scale. It omits the foreground text color for buttons and pills filled with `#D4AF37`. If developers apply off-white text (`#F6F8F5`) over `#D4AF37`, the contrast ratio is only 1.8:1, failing WCAG 2.1 AA (which mandates 4.5:1 for standard text and 3:1 for large text).
* **Rationale & Recommendation**: Interactive controls filled with Champagne Gold require dark foreground typography. Explicitly document that all buttons, chips, and pills with a `#D4AF37` background must use Deep Forest Green (`#07140B` / `#07130a`) text, providing an 8.5:1 contrast ratio.

### 3. Redundant and Competing Horizontal Discovery Controls Along the Landing Funnel (Severity: Major)
* **Reviewer Lens**: `egm-design`
* **Affected Scope**: Lines 20, 85-121 (`The Problem - Item 3`, `### 3. Component Architecture & Decomposition`)
* **Discrepancy Description**: Item 3 of "The Problem" criticizes existing landing friction where "visitors are presented with competing UI stages, requiring multiple scrolls and nested modal interactions before seeing clear prices". However, the proposed component architecture stacks three separate horizontal/card interaction zones in immediate sequence:
  1. `HeroQuickStart.tsx` (Curated Route quick-start chips)
  2. `SafariShowcaseDeck.tsx` (Touch-friendly horizontal card deck)
  3. `TourControlBar.tsx` (Card carousel with scroll navigation)
* **Rationale & Recommendation**: Presenting three sequential card and pill carousels introduces visual competition and user confusion over which control alters the active itinerary. Clarify the visual hierarchy: position `SafariShowcaseDeck` as an inspirational preview that directly appends items into `TourControlBar`, or merge the showcase deck into the control bar to provide a single, unified journey-planning stage.

### 4. Viewport Saturation and Desktop Clash of Sticky Itinerary Preview Dock (Severity: Major)
* **Reviewer Lens**: `egm-design`
* **Affected Scope**: Lines 121, 131 (`### 3. Component Architecture & Decomposition`, `### 4. Non-Functional Requirements`)
* **Discrepancy Description**: Line 121 designates `ItineraryPreviewDock.tsx` as a "Viewport-fixed bottom dock for mobile and desktop screens displaying the live total party price, deposit calculation, guest count adjustments, and direct 1-tap checkout trigger." On desktop screens, a persistent bottom dock overlaps footer content and duplicates the sticky summary card already present in `Calculator.tsx`. On mobile viewports (360px-390px wide), packing party price, deposit, guest increment steppers (`+`/`-`), and a 48px touch-target CTA into a single bar exceeds 140px in height, obstructing over 20% of the usable viewport.
* **Rationale & Recommendation**: On desktop viewports, disable the bottom dock in favor of the existing right-hand sticky calculator card. On mobile, define a compact collapsed state (showing total cost, deposit, and a single "Review & Book" button with `max-h-20`) that expands into an interactive drawer for guest count adjustments, preventing viewport saturation.

### 5. Mandatory Reservation Parameters Omitted from 10-Second Funnel CUJ (Severity: Major)
* **Reviewer Lens**: `egm-structural`
* **Affected Scope**: Lines 47-51 (`### CUJ 1: 10-Second Curated Safari Discovery & Reservation`)
* **Discrepancy Description**: CUJ 1 specifies that a visitor taps a preset ("3-Day Big Cats") and immediately taps "Book Expedition" in the floating dock to open checkout in under 10 seconds. However, Stripe session creation (`/api/payments/create-checkout-session`) and reservation integrity depend on mandatory parameters that are not set by simply selecting a preset: departure date (`startDate`), adult/child pax breakdown, and chauffeur pickup details.
* **Rationale & Recommendation**: Opening checkout without valid tour dates or guest allocations leads to runtime validation rejections or unhandled Stripe payload errors. CUJ 1 must document the default hydration strategy (for example: defaulting party size to 2 adults and auto-selecting the nearest available season date via `getDefaultStartDate()`), or specify that tapping "Book Expedition" reveals an expedited single-sheet date/pax confirmation step prior to Stripe session initialization.

### 6. Ambiguous Monorepo Directory Boundary for Target Component Artifacts (Severity: Major)
* **Reviewer Lens**: `egm-structural`
* **Affected Scope**: Lines 69-71, 88-97, 118-122 (`Section 1`, `Section 3`)
* **Discrepancy Description**: The document alternates between root-relative and subfolder paths without defining directory boundaries. Lines 69-70 reference `frontend/styles/globals.css` and `frontend/tailwind.config.js`, line 89 references `src/App.tsx`, lines 90-96 reference `components/home/...`, and line 97 references `src/lib/pricing.ts`. In this workspace, Next.js configuration resides in `frontend/`, but source code and existing components reside in `src/components/`.
* **Rationale & Recommendation**: Inconsistent directory references risk developers placing newly created components inside `frontend/components/` rather than `src/components/`, causing module resolution failures. Add a concise directory structure convention clarifying that all React components belong under `src/components/` while Next.js and Tailwind configurations belong under `frontend/`.

### 7. Unsubstantiated Quantitative Claims Regarding Mobile CPU Overhead (Severity: Major)
* **Reviewer Lens**: `egm-style`
* **Affected Scope**: Lines 30, 152 (`Goal 4`, `Alternative C`)
* **Discrepancy Description**: Goal 4 and Alternative C claim that removing canvas particles and WebAudio loops will reduce "mobile CPU/GPU overhead by at least 40%". This exact numerical figure is presented as an architectural certainty without citing a profiler trace, benchmark setup, or device baseline.
* **Rationale & Recommendation**: Replace the speculative "at least 40%" claim with an objective, verifiable performance requirement: "Eliminates continuous 60fps `requestAnimationFrame` particle recalculations and periodic oscillator ticks, lowering background main-thread CPU utilization to under 5% on 4x CPU throttling."

### 8. Subjective Marketing and Hype Vocabulary in Architectural Specification (Severity: Nit)
* **Reviewer Lens**: `egm-style`
* **Affected Scope**: Lines 11, 74, 76, 79, 152 (`Overview`, `Section 2`, `Alternative C`)
* **Discrepancy Description**: Several sections use promotional and subjective phrases, such as "authentic Forest Green and Champagne Gold", "Sri Lankan wilderness aesthetic", "Dark Forest Obsidian", and "modern luxury minimalism prioritizes restraint".
* **Rationale & Recommendation**: Replace "authentic" with "brand-consistent", replace creative color labels with token variables (`color-surface-elevated` or `#132F1C`), and replace design philosophy arguments with concrete technical trade-offs.

### 9. Contrast Failure of Global Focus Outline on Champagne Gold Interactive Controls (Severity: Nit)
* **Reviewer Lens**: `egm-design`
* **Affected Scope**: Lines 80, 129-131 (`Section 2`, `Section 4`)
* **Discrepancy Description**: The global stylesheet defines focus styling as `:focus-visible { outline: 2px solid #d4af37; outline-offset: 2px; }`. When keyboard or assistive focus shifts to buttons or pills with a Champagne Gold (`#D4AF37`) fill, the focus ring matches the surface color with a 1:1 contrast ratio, violating WCAG 2.4.7 (Focus Visible).
* **Rationale & Recommendation**: Specify an accessible focus state for gold buttons and chips: a high-contrast dual ring (`outline: 2px solid #07140B; box-shadow: 0 0 0 4px #F6F8F5`), ensuring visible focus indicators.

### 10. Font Metric Layout Shift Risk from Blanket Serif-to-Sans Token Aliasing (Severity: Nit)
* **Reviewer Lens**: `egm-structural`
* **Affected Scope**: Line 70 (`Section 1: Unified Typography Architecture`)
* **Discrepancy Description**: The design maps `font-serif` to `["Plus Jakarta Sans", ...]` in `tailwind.config.js` to ensure legacy classes resolve without layout breakage. However, serif typefaces (`Playfair Display`) differ significantly in aspect ratio and glyph width from `Plus Jakarta Sans`. Remapping the class without adjusting tracking, font sizing, or line heights can lead to unexpected text wrapping.
* **Rationale & Recommendation**: Audit legacy `font-serif` instances in `src/App.tsx`, `TourControlBar.tsx`, and `PublicPages.tsx`. Explicitly transition them to `font-sans` with appropriate leading and tracking tokens rather than relying entirely on font-family aliasing.

### 11. Missing Accessibility Live-Region Announcers for Dynamic Route Hydration (Severity: Nit)
* **Reviewer Lens**: `egm-design`
* **Affected Scope**: Lines 43-44, 47-51 (`Open Questions - Question 2`, `CUJ 1`)
* **Discrepancy Description**: Selecting a curated preset dynamically mutates itinerary days, assigned destinations, transport legs, and live pricing. While sighted users observe immediate visual changes, screen-reader users receive no auditory feedback that the active itinerary, stop count, and total cost have updated.
* **Rationale & Recommendation**: Specify an `aria-live="polite"` announcer region for preset activations and live price recalculations to ensure accessibility compliance for assistive technology users.
