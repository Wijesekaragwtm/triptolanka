> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# Stage 9 Implementation Readiness Review Report: Pearlians Modern Safari Tourism Web Portal Rebuild

**Target:** `docs/designs/pearlians_modern_safari_portal_rebuild.md` (Lines 156 to 210)  
**Mode:** IMPLEMENTATION_READINESS  
**Standards:** `implementation-readiness-standard` (incorporating pruning decisions from `intermediate_zoom_out_report.md`)

---

## Reviewer Status

| Reviewer | Status |
| :--- | :--- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

## Severity Summary

* 🔴 **Blocker**: 2
* 🟡 **Major**: 7
* 🟢 **Nit**: 4
* **Total Prioritized Findings**: 13

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Inclusion of Pruned and Rejected Speculative Components (`SafariShowcaseDeck.tsx` and `ItineraryPreviewDock.tsx`) - Severity: Blocker
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Lines 172-179, 188-191 (Target Files 4, 5, and 8)
* **Discrepancy Description:** The implementation plan instructs developers to create `src/components/home/SafariShowcaseDeck.tsx` (Target File 4) and `src/components/home/ItineraryPreviewDock.tsx` (Target File 5), and subsequently mount both into `src/App.tsx` (Target File 8). Both components were categorically pruned and rejected in the Stage 8 Intermediate Zoom Out Report (`intermediate_zoom_out_report.md`, Findings 1 and 2). Creating `SafariShowcaseDeck.tsx` introduces triple horizontal carousel bloat and duplicates the existing 331-line `src/components/Carousel.tsx`. Creating `ItineraryPreviewDock.tsx` packs pax steppers and deposit math into a 140px-high bar that obstructs over 20% of mobile viewports, duplicates `Calculator.tsx`, and ignores the existing mobile sticky bottom bar in `src/App.tsx` (lines 2889-2907).
* **Rationale & Recommendation:** Carrying rejected components into the implementation plan violates Stage 8 architectural decisions and creates technical debt. Delete Target Files 4 and 5 entirely. Update Target File 8 (`src/App.tsx`) to mount only `HeroQuickStart.tsx`, reskin the existing mobile sticky bar, and use `MobileDrawer` in `Calculator.tsx` for mobile booking details.

---

### 2. Complete Omission of Mandated Pruning Replacement Files (`Carousel.tsx` and `frontend/pages/_app.js`) - Severity: Blocker
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Lines 158-196 (`### Target Files to Create / Modify`)
* **Discrepancy Description:** The implementation plan completely omits two essential files required to execute the rebuild:
  1. `src/components/Carousel.tsx`: Mandated by Stage 8 Intermediate Zoom Out Finding 1 as the designated card showcase component to be reskinned with Plus Jakarta Sans and Tailwind `safari.*` color tokens.
  2. `frontend/pages/_app.js`: Mandated by Stage 5 Zoom Out Finding 4 and Stage 8 Finding 5 to implement native Next.js 14 font optimization via `next/font/google`, which eliminates Cumulative Layout Shift (CLS) and allows removal of the runtime `useGoogleFonts()` DOM injection in `App.tsx`.
* **Rationale & Recommendation:** An implementer following this plan has no instruction to modify `Carousel.tsx` or `frontend/pages/_app.js`. Add `src/components/Carousel.tsx` (Modify) and `frontend/pages/_app.js` (Modify) to the target files list with explicit, declarative styling and font configuration instructions.

---

### 3. Directory Hierarchy Sprawl and Path Boundary Fragmentation (`src/components/home/`) - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Line 168 (Target File 3)
* **Discrepancy Description:** Target File 3 places the new Hero component in `src/components/home/HeroQuickStart.tsx`. The existing codebase strictly uses a flat component structure under `src/components/` (`Carousel.tsx`, `TourControlBar.tsx`, `Calculator.tsx`, `HeroVideoBackdrop.tsx`, etc.). Introducing an isolated `components/home/` subfolder creates inconsistent import pathing (`../components/home/...` vs `../components/...`) without architectural justification, directly contradicting Stage 8 Finding 6.
* **Rationale & Recommendation:** Update the target file path to `src/components/HeroQuickStart.tsx`, maintaining directory uniformity across the component library.

---

### 4. Color Namespace Duplication and Missing Foreground Contrast Anchor in Tailwind Config - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Lines 160-163 (Target File 1: `frontend/tailwind.config.js`)
* **Discrepancy Description:** The plan instructs adding new `forest` and `gold` color namespaces. `frontend/tailwind.config.js` already defines a project-wide semantic palette under `safari` (`safari.dark: '#07130a'`, `safari.card: '#0c1a0e'`, `safari.gold: '#D4AF37'`, `safari.border`, etc.). Declaring parallel `forest` and `gold` namespaces creates naming fragmentation across the team. Furthermore, the plan fails to specify the dark foreground typography required on Champagne Gold interactive elements (`text-safari-dark`), leaving developers to introduce the 1.8:1 WCAG contrast failure flagged in Critic Finding 2.
* **Rationale & Recommendation:** Instruct updating hex values directly inside the existing `safari` namespace in `frontend/tailwind.config.js`. Explicitly mandate that all interactive controls and chips filled with `safari.gold` (`#D4AF37`) specify `text-safari-dark` (`#07130a` / `#07140B`) to enforce an 8.5:1 WCAG AA compliant contrast ratio.

---

### 5. Suboptimal CSS `@import` Font Delivery Violating Next.js 14 Conventions - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Lines 164-167 (Target File 2: `frontend/styles/globals.css`)
* **Discrepancy Description:** Target File 2 directs importing Plus Jakarta Sans via CSS `@import` in `globals.css`. The application runs on Next.js 14 (`frontend/package.json`). CSS `@import` triggers external render-blocking network requests, causes layout shifts on font swap, and circumvents Next.js automatic font self-hosting.
* **Rationale & Recommendation:** Shift font loading to `frontend/pages/_app.js` using `next/font/google` (`Plus_Jakarta_Sans`) with CSS variable scoping (`--font-plus-jakarta`). In `globals.css`, instruct only the configuration of the font variable fallback on `:root` / `body` and the `.tabular-nums` helper class.

---

### 6. Missing State Hydration Interface and Prop Contracts for `HeroQuickStart.tsx` - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 168-171, 188-191 (Target Files 3 and 8)
* **Discrepancy Description:** Line 170 specifies that `HeroQuickStart.tsx` renders 1-tap Curated Route Pills ("3-Day Big Cats", "5-Day Wildlife & Coast", "7-Day Ceylon Loop"). However, the plan fails to define the callback prop interface (e.g., `onSelectPreset: (presetId: string) => void`) or how `src/App.tsx` handles selection. As established in Stage 8 Finding 4, clicking a preset chip must deterministically hydrate default values for `startDate` (`getDefaultStartDate()`), `adults: 2`, `kids: 0`, `infants: 0`, `wholeTourVehicleId: "van"`, and `rooms: 1`. Without defining this execution contract, the 10-second booking funnel cannot function.
* **Rationale & Recommendation:** Define the exact prop contract for `HeroQuickStart.tsx` and instruct `src/App.tsx` on handling preset selection with deterministic state hydration.

---

### 7. Omission of `MobileDrawer` Styling in `Calculator.tsx` - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Lines 184-187 (Target File 7: `src/components/Calculator.tsx`)
* **Discrepancy Description:** Following the pruning of `ItineraryPreviewDock.tsx`, `MobileDrawer` (which is co-located in `src/components/Calculator.tsx`) serves as the sole mobile interface for inspecting pricing breakdowns, modifying guest counts, and triggering checkout. Target File 7 only instructs modifying typography on `Calculator.tsx`, completely omitting `MobileDrawer`.
* **Rationale & Recommendation:** Explicitly instruct that typography updates, tabular numbers, and contrast styling be applied to both `Calculator` and `MobileDrawer` components in `src/components/Calculator.tsx`.

---

### 8. Non-Existent Key Reference in `THEMES.NIGHT` Schema - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 192-195 (Target File 9: `src/data/catalog.ts`)
* **Discrepancy Description:** Line 194 directs developers to set "Safari Green (`#0D2214`) as the card surface" in `THEMES.NIGHT`. In `src/data/catalog.ts`, the `ThemePalette` TypeScript interface contains keys `bg`, `nav`, `glass`, `bd`, `gold`, `acc`, `tx`, `dm`, and `mode`. It does not contain a `card surface` key. Attempting to add this property causes a TypeScript compilation error (`ts(2322)`).
* **Rationale & Recommendation:** Align instructions with the existing `ThemePalette` keys: update `bg` to `#07140B`, `glass` to `rgba(13,34,20,0.94)`, `bd` to `rgba(212,175,55,0.16)`, and `acc` to `#D4AF37`.

---

### 9. Verification Plan Misalignment: Testing Untouched Business Logic While Omitting Altered Scope - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 204-208 (`Pricing Engine Integrity Test`)
* **Discrepancy Description:** Lines 204-208 dedicate four bullet points to manual verification of pricing calculations ($60 airport transfer, $25 batta fee, 15% discount), despite lines 35-36 designating `src/lib/pricing.ts` as Non-Goal 1 (untouched). Simultaneously, the verification plan completely omits verification for the actual features altered by this rebuild:
  1. Verifying that `PTS.map` canvas particles are completely absent from the DOM.
  2. Verifying that WebAudio oscillator intervals are never initiated on mount or unmuting.
  3. Verifying that native Next.js font delivery causes zero Cumulative Layout Shift (CLS).
  4. Verifying that clicking curated preset pills in `HeroQuickStart` hydrates `tourState` defaults cleanly.
  5. Verifying that the mobile sticky bottom bar in `App.tsx` renders at 50px height and opens `MobileDrawer`.
* **Rationale & Recommendation:** Remove the manual pricing calculation tests for untouched logic. Replace them with explicit verification criteria for DOM particle removal, WebAudio elimination, preset state hydration, mobile drawer toggling, and font stability.

---

### 10. Vague, Hand-Waving Directives Violating Implementation Actionability - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 166 (Target File 2) and Line 182 (Target File 6)
* **Discrepancy Description:** Target File 2 instructs developers to "Update `.pearl-glass` utility with subtle border edge refraction" without providing CSS attributes, alpha values, or border parameters. Target File 6 instructs "seamless switching between horizontal cards and vertical list of data modes" without specifying how the view toggle is triggered or structured.
* **Rationale & Recommendation:** Replace subjective phrases with clear declarative specifications: specify `.pearl-glass` properties (`border: 1px solid rgba(212, 175, 55, 0.16); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08)`) and clarify responsive card-versus-list layout rules.

---

### 11. Unsubstantiated Verification Scope: Unenumerated "10 Static and Dynamic Routes" - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`, `egm-style`
* **Affected Scope:** Line 201 (`Compilation and Build Validation`)
* **Discrepancy Description:** Line 201 mandates confirming that "all 10 static and dynamic routes compile cleanly". In the Next.js `frontend/pages/` directory, only four route files exist (`index.js`, `admin/index.js`, `payments/cancel.js`, `payments/success.js`). The document never enumerates or defines these supposed 10 routes.
* **Rationale & Recommendation:** Replace the ambiguous "10 routes" statement with the exact build verification command: "Execute `npm run build` from `frontend/` to confirm that all Next.js page routes (`/`, `/admin`, `/payments/cancel`, `/payments/success`) compile cleanly with zero TypeScript errors and zero lint warnings."

---

### 12. Arbitrary and Unexplained Punctuation Verification Rule - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 202-203 (`Punctuation Compliance`)
* **Discrepancy Description:** Lines 202-203 mandate recursive regex checks across all source files to enforce zero em-dashes or en-dashes without providing any technical rationale or providing the exact command to execute.
* **Rationale & Recommendation:** State the technical rationale (standardizing on ASCII hyphens to prevent character encoding corruption in SMS/voucher gateways) and provide an automated verification command (e.g., using `git diff --cached` with a regex grep pattern).

---

### 13. Undefined Domain Acronym ("DWC") - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 170 (Target File 3)
* **Discrepancy Description:** Mentions a "DWC trust metrics strip" without expanding or defining the acronym DWC (Department of Wildlife Conservation, Sri Lanka).
* **Rationale & Recommendation:** Expand the acronym to "Department of Wildlife Conservation (DWC)" upon first usage in the implementation instructions.

---

## Actionable Delta Summary for Implementation Plan (Lines 156-210)

To achieve 100% implementation readiness, update Section 5 and Section 6 of `docs/designs/pearlians_modern_safari_portal_rebuild.md` with the following clean delta:

1. **Delete**: Target File 4 (`SafariShowcaseDeck.tsx`) and Target File 5 (`ItineraryPreviewDock.tsx`).
2. **Normalize Path**: Move Target File 3 from `src/components/home/HeroQuickStart.tsx` to `src/components/HeroQuickStart.tsx`.
3. **Add Missing Target Files**:
   * `frontend/pages/_app.js` (Modify): Load `Plus_Jakarta_Sans` via `next/font/google` and scope variable `--font-plus-jakarta`.
   * `src/components/Carousel.tsx` (Modify): Reskin card typography to Plus Jakarta Sans and apply Tailwind `safari.*` color tokens.
4. **Refine Target File 1 (`tailwind.config.js`)**: Consolidate colors into the existing `safari` namespace; enforce `text-safari-dark` on `safari.gold` surfaces.
5. **Refine Target File 2 (`globals.css`)**: Bind CSS variables to `--font-plus-jakarta`; define `.pearl-glass` with exact RGBA and inset shadow values.
6. **Refine Target File 7 (`Calculator.tsx`)**: Explicitly include styling and tabular numbers for both `Calculator` and `MobileDrawer`.
7. **Refine Target File 8 (`App.tsx`)**: Mount only `HeroQuickStart.tsx`; remove `useGoogleFonts()` hook, `PTS.map`, and `useAudio()`; restyle existing mobile bottom bar.
8. **Refine Target File 9 (`catalog.ts`)**: Update existing keys `bg`, `glass`, `bd`, and `acc` on `THEMES.NIGHT`.
9. **Update Verification Plan**: Replace untouched pricing calculation tests with verification of DOM particle removal, WebAudio elimination, preset default hydration, mobile sticky bar activation, and automated `npm run build` validation across actual Next.js routes.
