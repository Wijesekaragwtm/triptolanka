> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# Stage 6 Comprehension Test Report: `docs/designs/pearlians_modern_safari_portal_rebuild.md`

### What this proposes
This document proposes a comprehensive frontend architectural and interface rebuild of the Pearlians luxury safari landing experience to create a mobile-first, 10-second exploration-to-booking funnel. It unifies all typography on Plus Jakarta Sans, replaces current visuals with a high-contrast Forest Green and Champagne Gold palette compliant with WCAG 2.1 AA standards, and removes canvas particle loops and WebAudio background audio to reduce mobile CPU and battery consumption. To improve maintainability, the 3,207-line monolithic `src/App.tsx` is partially decoupled into modular presentation components (`HeroQuickStart`, `SafariShowcaseDeck`, and `ItineraryPreviewDock`) while strictly preserving existing tour pricing logic, route sequencing algorithms, role portals, and Stripe checkout pipelines.

### How the existing system works, per this document
Per the document, the current application is coordinated by a single large monolithic controller in `src/App.tsx` that manages state, multi-role workspaces, dynamic expedition pricing, and reservation flows. Its presentation suffers from visual inconsistency due to mixing Playfair Display serif headlines with Inter sans-serif body text across dozens of hardcoded inline style overrides, as well as high mobile resource usage caused by continuous canvas particle divs (`PTS.map`) and automatic WebAudio synthesis loops. Furthermore, first-time mobile visitors encounter high cognitive friction with competing UI stages, multi-screen scrolling, and nested modals before they can view transparent prices or initiate a booking.

--------------------------------------------------------------------------------

## Findings

### 1. Contradictory Architectural Role and Implementation Scope for `Carousel.tsx`
* **Severity**: Major
* **Affected Scope**: Technical Plan Section 1 (Line 71), Section 3 Architecture Diagram (Lines 88-116), and Detailed Implementation Plan (Lines 158-196).
* **Discrepancy Description & Rationale**: 
  In Section 1 (Line 71), the document explicitly mandates the "Systematic removal of hardcoded `fontFamily` ... across `src/App.tsx`, `TourControlBar.tsx`, `Carousel.tsx`, and `Calculator.tsx`". However:
  1. In the Mermaid architecture diagram (Lines 88-116), `Carousel.tsx` is omitted entirely and replaced by `Showcase ["components/home/SafariShowcaseDeck.tsx"]`.
  2. In the "Target Files to Create / Modify" section (Lines 158-196), `Carousel.tsx` is completely missing from the target files list.
  A fresh developer cannot determine whether `Carousel.tsx` is being retained alongside `SafariShowcaseDeck.tsx` (and requires font cleanup), is being deprecated/deleted, or is meant to be refactored. The document must explicitly define the fate of `Carousel.tsx`.

### 2. Omission of `Header.tsx` Decomposition in Target Files
* **Severity**: Major
* **Affected Scope**: Section 3 Component Architecture (Lines 90, 99) and Detailed Implementation Plan (Lines 158-196).
* **Discrepancy Description & Rationale**:
  The Mermaid diagram defines `Nav ["components/home/Header.tsx (Navigation & Theme Toggle)"]` as an independent child component of `App.tsx`. However, `Header.tsx` does not exist as an external component in the codebase (it currently lives inline inside `src/App.tsx`), and it is omitted from both the component decomposition summaries (Lines 118-122) and the "Target Files to Create / Modify" section (Lines 158-196). It is ambiguous whether the engineer is expected to extract `Header` into `src/components/home/Header.tsx` or leave it inline in `src/App.tsx`.

### 3. Inconsistent File Path Prefixing Across Architectural Sections
* **Severity**: Major
* **Affected Scope**: Technical Plan Section 1 (Lines 69-71), Section 3 Mermaid Diagram (Lines 89-97), and Detailed Implementation Plan (Lines 158-196).
* **Discrepancy Description & Rationale**:
  The document uses three conflicting path conventions for components:
  * In Section 1 (Line 71), files are written as bare file names: `TourControlBar.tsx`, `Carousel.tsx`, and `Calculator.tsx`.
  * In Section 3 (Lines 89-97), files are prefixed without `src/`: e.g., `components/TourControlBar.tsx`, `components/Calculator.tsx`, `components/home/Header.tsx`.
  * In Section 158-196, files are prefixed with `src/`: e.g., `src/components/TourControlBar.tsx`, `src/components/Calculator.tsx`, `src/components/home/HeroQuickStart.tsx`.
  For a new developer unfamiliar with the project structure (where Next.js pages live under `frontend/` and React components live under `src/components/`), these mixed path conventions create confusion regarding where files should be created or edited.

### 4. Ambiguity Regarding Light Theme (`THEMES.DAY`) Scope
* **Severity**: Major
* **Affected Scope**: Section 2 Color System (Lines 74-82), Section 3 Architecture (Line 90), and Target File 9 (`src/data/catalog.ts`, Line 194).
* **Discrepancy Description & Rationale**:
  Section 2 defines a luxury Forest Green and Champagne Gold palette, and Target File 9 explicitly updates `THEMES.NIGHT` in `src/data/catalog.ts`. However, Section 3 (Line 90) states that `Header.tsx` retains a "Theme Toggle". The document never mentions `THEMES.DAY` or explains whether light mode is supported, updated with corresponding forest-themed light tokens, or deprecated. A reader cannot know what happens when a user clicks the theme toggle.

### 5. Undefined Domain Acronym: "DWC"
* **Severity**: Nit
* **Affected Scope**: Detailed Implementation Plan: Target File 3 (`HeroQuickStart.tsx`, Line 170).
* **Discrepancy Description & Rationale**:
  Line 170 instructs the implementer to include a "DWC trust metrics strip" in `HeroQuickStart.tsx` (previously referred to simply as "trust metrics badge" in Line 118). "DWC" (Department of Wildlife Conservation, Sri Lanka) is never defined, expanded, or linked. To an unfamiliar reader, "DWC" could easily be mistaken for an internal UI widget, data warehouse connector, or digital certificate system.

### 6. Unexplained Regional Jargon: "driver batta"
* **Severity**: Nit
* **Affected Scope**: Non-Goals (Line 35) and Verification Plan (Line 208).
* **Discrepancy Description & Rationale**:
  Line 35 references "driver batta" as part of the core pricing formulas. While Line 208 provides a functional hint (a $25/night fee applied when a lodge lacks driver accommodation), the regional South Asian term "batta" (a daily subsistence/lodging stipend) is not defined upon first introduction in Line 35 and will be unfamiliar to international developers.

### 7. Unexplained Domain Reference: "digital voucher cryptographic verification routines"
* **Severity**: Nit
* **Affected Scope**: Non-Goals (Line 37).
* **Discrepancy Description & Rationale**:
  Non-Goal 3 explicitly excludes alterations to "digital voucher cryptographic verification routines", yet digital vouchers and their cryptographic routines are never introduced, defined, or referenced anywhere else in the document. A fresh reader has no context for what cryptographic routines exist or why they relate to this landing page rebuild.

### 8. Vague Styling Directive: "subtle border edge refraction"
* **Severity**: Nit
* **Affected Scope**: Detailed Implementation Plan: Target File 2 (`frontend/styles/globals.css`, Line 166).
* **Discrepancy Description & Rationale**:
  Line 166 instructs to "Update `.pearl-glass` utility with subtle border edge refraction" without specifying CSS properties, RGBA color values, or box-shadow tokens. This phrasing is hand-waving and leaves the implementation open to arbitrary interpretation.

### 9. Unexplained Verification Rule: Prohibition of Em-Dashes and En-Dashes
* **Severity**: Nit
* **Affected Scope**: Verification Plan (Lines 202-203).
* **Discrepancy Description & Rationale**:
  Line 202-203 specifies running recursive regex checks to enforce "zero instances of em-dashes or en-dashes (Unicode 2014 and 2013)". The document offers no architectural, typographical, or technical rationale for this strict ban, presenting it as an arbitrary test constraint to a newcomer.

### 10. Unenumerated "10 static and dynamic routes"
* **Severity**: Nit
* **Affected Scope**: Verification Plan (Line 201).
* **Discrepancy Description & Rationale**:
  Line 201 states that `npm run build` must confirm that "all 10 static and dynamic routes compile cleanly". However, the document never enumerates or defines these 10 routes, leaving the developer unable to verify which routes are expected to be present.
