# TRIP TO LANKA DECISIONS LOG

This document tracks technical and architectural decisions, dependency choices, and resolved contradictions.

---

### DEC-001: Child Package Add-on Pricing Model
- **Date:** 2026-10-31
- **Status:** APPROVED BY OWNER
- **Context:** The Spec 4.2 states packages have adult and child prices, whereas 9.3 schema listed only one `price_addon_usd`.
- **Decision:** Each package in `attractions.packages_json` has `price_addon_adult_usd` and optional `price_addon_child_usd`. If child price is omitted, it defaults to 50% of the adult price; any explicit child price takes precedence. Infants pay 0.
- **Formula:** `AddonCost = (price_addon_adult_usd * Adults) + (price_addon_child_usd * Children)`.
- **Golden Vectors:** G17–G19.

---

### DEC-002: Whole-USD Rounding Rules
- **Date:** 2026-10-31
- **Status:** APPROVED BY OWNER
- **Context:** The Spec specifies `round()` at the final step.
- **Decision:** Half-up whole-dollar rounding (`Math.round`) applies strictly to `FinalTourTotal` and `AmountDueNow`. All intermediate sums use exact decimal cents. Balances are derived directly as `FinalTourTotal - AmountDueNow`. Display conversions into non-USD currencies round to their respective minor units at payment time.
- **Golden Vector:** G20.

---

### DEC-003: Database Test Strategy & Environments
- **Date:** 2026-10-31
- **Status:** APPROVED BY OWNER
- **Context:** Distinguishing local automated test runs from cloud external integrations.
- **Decision:** Local Supabase (Docker) is used for migrations, schema integrity, and RLS security-rule tests in Phase 1. A separate dedicated cloud development project is used for OAuth redirects, payment webhooks, and live storage validation. No tests ever touch production.

---

### DEC-004: Core Technology Stack & Library Selection
- **Date:** 2026-10-31
- **Status:** APPROVED BY BLUEPRINT
- **Decisions & Justifications:**
  - **Framework:** Next.js (React 18, TypeScript strict, App Router) for SSR, SSG, and secure server API routes.
  - **Styling:** Tailwind CSS with `@tailwindcss/typography` and Radix UI / `shadcn/ui` primitives for accessible, token-driven luxury design.
  - **Icons:** `lucide-react` for clean, consistent line iconography.
  - **State Management:** `zustand` for lightweight client builder store.
  - **Data Fetching:** `@tanstack/react-query` for client caching and synchronization.
  - **Validation:** `zod` shared across server API, forms, and draft schemas.
  - **Date Engine:** `date-fns` and `date-fns-tz` for timezone-safe calendar date calculations in `Asia/Colombo` without UTC drift.
  - **Testing:** `vitest` for blazing fast unit and golden vector tests; `@playwright/test` for browser E2E workflows.

---

### DEC-005: Security Upgrade to Next.js 15.5.28, React 19 & Patched Dependencies (SYS-04 Deviation)
- **Date:** 2026-11-01
- **Status:** APPROVED BY OWNER
- **Context:** `npm audit` against `next@14.2.35`, `zod@3.24.1`, `postcss@8.5.1`, and `vitest@3.0.5` reported 3 Critical RCE CVEs (GHSA-p293-qw3h-jr36, GHSA-2xp9-vwfh-vxw4, GHSA-2464-fhr4-w9xw in Next.js Image Optimization and GHSA-5gmw-xhrv-c9v3 / GHSA-85c8-ppgw-ccpr in `tinypool`/`vitest`) and 5 High CVEs (Server Actions DoS/SSRF in `next`, memory exhaustion DoS in `zod`, arbitrary file read in `postcss`). Blueprint §5.2 requires CI dependency audits to pass with zero Critical/High findings.
- **Decision:**
  1. Deviate from Spec §2 / `SYS-04` ("React 18") and upgrade to the patched `next@15.5.28` release with `react@19.3.1`, `react-dom@19.3.1`, `zod@4.6.7`, `postcss@8.5.32`, and `vitest@5.0.5`, adopting Next.js 15 async `params`.
  2. Lock down `next.config.mjs` `images.remotePatterns` strictly to the exact `<project-ref>.supabase.co` host (`/storage/v1/object/public/**`) and `images.unsplash.com` (placeholder content only, scheduled for removal prior to launch per Blueprint §12), with `dangerouslyAllowSVG: false` and strict image `contentSecurityPolicy`.

---

### DEC-006: Approval of Phase 1 Audit Report & Implementation Roadmap (Phases 2 to 7)
- **Date:** 2026-11-03
- **Status:** APPROVED BY OWNER
- **Context:** Phase 1 Production Audit Report submitted covering Theme System Integrity, Operator Dashboards, Tourist Friction Log, Core Promise Check, and Security Readiness.
- **Decision:** Full approval granted to proceed through Phases 2 to 7. All work continues sequentially on branch `audit/production-readiness`.

---

### DEC-007: Dynamic Vehicle & Tourist Seat Configuration (Zero Hardcoding Mandate)
- **Date:** 2026-11-03
- **Status:** APPROVED BY OWNER
- **Context:** Owner instruction: "dond hard code vehicals or seats or anything let vehical owner or admin or manager to select number of seats availabel for tourists and vehicals and type of vehicals".
- **Decision:**
  1. Strict ban on hardcoded vehicle models, tourist seat counts, luggage limits, and vehicle types in both client and server code.
  2. All capacities (`max_passengers` representing seats available for tourists, `max_luggage`, `max_cabin_bags`) and categories (`car`, `van`, `jeep`, `minibus`, `bus`, `train`) must be dynamically driven by the database catalog and partner inventory.
  3. `VEHICLE_OWNER`, `ADMIN`, and `WEBSITE_MANAGER` have full role-authorized controls in their respective portals to create, edit, activate, and set the exact seat capacity available for tourists, luggage limits, vehicle type, and maintenance blackout dates for every vehicle.
  4. The public Journey Builder (`/plan`) and Checkout (`/checkout`) dynamically query active vehicles/categories and their real tourist seat capacities, validating passenger sizing in real time with 1-tap resolution options.

---

### DEC-008: Completion of Production Readiness Across All Phases (Phases 2 through 7)
- **Date:** 2026-11-03
- **Status:** IMPLEMENTED & VERIFIED
- **Context:** Execution of all owner-approved audit fixes across Theme, Dashboards, Tourist-First Builder, Security, and Timezone verification.
- **Deliverables Completed:**
  1. **Phase 2 (Theme Repair & Shared Component Library):** Full Blueprint 8.2 semantic tokens (`--pearl`, `--surface`, `--ink`, `--muted`, `--ocean`, `--gold`, `--success`, `--danger`, `--border`), pre-paint anti-FOUC script, `ThemeProvider`, `ThemeToggle`, and responsive UI primitives (`KPICard`, `StatusChip`, `FilterBar`, `DataTable`, `EmptyState`, `DashboardShell`, `PublicHeader`). Living style guide at `/admin/styleguide`.
  2. **Phase 3 (Dashboard Redesigns for All 5 Roles):**
     - `HOTEL_OWNER`: Mobile-first arrivals, 1-tap confirm/reject with mandatory reason, interactive room allotment & blackout calendar.
     - `VEHICLE_OWNER`: Mobile milestone cards with 48px touch targets, Google Maps & Waze navigation links, WhatsApp link, breakdown dispatch alert, and full Fleet & Tourist Seat Capacity management.
     - `CUSTOMER`: Actionable "Next Step" manifest card, day-by-day itinerary breakdown, digital QR voucher with HMAC signature and download, WhatsApp chauffeur contact, 1912 Tourist Police and 1990 Ambulance SOS network, chauffeur digital tipping and referral sharing.
     - `ADMIN` & `WEBSITE_MANAGER`: Real-time Command Center KPI overview, 30-day Sri Lanka Railways Saloon queue (`/admin/railway`) with decrypted manifests and PNR recording, Vehicle Fleet & Tourist Seat Catalog (`/admin/catalog/vehicles`), Destination management (`/admin/catalog/destinations`).
  3. **Phase 4 (Tourist-First Public Site & Stay & Ride Implementation):**
     - Step 4 Stay & Ride fully implemented: per-destination boutique hotel recommendations (Boutique Heritage, Eco-Luxury, Classic Comfort) with room category, quantity, and meal plans (`bb`, `hb`, `fb`).
     - Dynamic vehicle fleet selection reading configured tourist seats with 1-tap resolution (upgrade or add 2nd vehicle). Real pricing matrix connection.
  4. **Phase 5 (Security & Middleware Hardening):** Strict Content-Security-Policy, HSTS, frame-ancestors none, rate limiting, and RBAC route boundary protection.
  5. **Phase 6 & 7 (Deterministic Verification & Test Coverage):** 89/89 unit tests pass in both `TZ=UTC` and `TZ=Asia/Colombo`, 11/11 database tests pass, 12/12 Playwright E2E tests pass, zero lint warnings (`eslint --max-warnings 0`), production build succeeds for all 25 routes.

---

### DEC-009: Netlify Production Deployment Architecture
- **Date:** 2026-11-03
- **Status:** DEPLOYED & LIVE
- **Target Site:** `pearlians` (`https://pearlians.netlify.app`) | Site ID: `a4815b8a-9e18-4ef2-a23f-63552905718a`
- **Context:** Deploying TripToLanka DMC ERP & Journey Portal to Netlify production environment.
- **Architecture & Implementation:**
  1. Next.js 15.5.28 runtime integration using `@netlify/plugin-nextjs@5.16.5` OpenNext adapter.
  2. Edge Functions: Next.js middleware compiled and running on Netlify Edge with CSP nonce generation, HSTS, frame-ancestors none, and route access guards.
  3. Serverless Functions: Next.js server handlers (`___netlify-server-handler`) running on Node.js 24.x in AWS `us-east-2`.
  4. Visitor Access Controls: Public visitor access verified (`requiresSSOTeamLogin: false`, `requirePassword: false`).
  5. Live Route Verification: All static and dynamic routes (`/`, `/plan`, `/auth/sign-in`, `/packages`, `/api/health`, `/api/vehicles`) verified returning `HTTP/1.1 200 OK` (with protected admin routes returning expected `307 Temporary Redirect` to sign-in).

---

### DEC-010: Owner Approval of TripToLanka V2 Marketplace Roadmap (Phases 2 through 10)
- **Date:** 2026-11-04
- **Status:** APPROVED BY OWNER
- **Context:** Owner granted full approval to proceed across all phases of the V2 Marketplace evolution roadmap (`docs/V2_CHANGE_PROMPT.md` and `docs/PHASE_1_V2_AUDIT_REPORT.md`).
- **Core Pillars Approved:**
  1. **OSC-1**: Sixth role `INFLUENCER` with account type chooser (`Traveler`, `Hotel Partner`, `Vehicle Partner`, `Influencer`) at signup; `ADMIN` and `WEBSITE_MANAGER` strictly non-selectable.
  2. **OSC-2**: Single owner `ADMIN` created via one-time server-side bootstrap (`ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PHONE`) with mandatory TOTP MFA, self-disabling upon initial enrollment.
  3. **OSC-3**: Partners set their own prices; platform adds configurable margin (default 30% markup, Q1); partners never see other partners' rates or platform margin.
  4. **OSC-4**: Per-leg transport with "Use one vehicle for the whole trip" toggle (default ON); when OFF, individual leg choices for vehicle category, train, or own transport ($0).
  5. **OSC-5**: Bedding preference removed from checkout; room counts automatically computed from guests and bed capacity.
  6. **OSC-6**: Minimum traveler profile required before payment (Full name, WhatsApp verified via OTP, country, residency tier).
  7. **OSC-7**: Influencer affiliate program with 30% commission on platform realized margin on first completed tour, 30-day first-party cookie, and `/influencer` dashboard.
  8. **OSC-8**: Dual attraction options schema (`VARIANTS` vs `TICKET_ONLY`).

---

### DEC-012: Pass-Through Statutory Tax Exemption (FIND-15 / E3) & Profit Guard Floor (E4)
- **Date:** 2026-11-04 (Approved by Owner: 2026-11-07)
- **Status:** OWNER-APPROVED, IMPLEMENTED & VERIFIED (Golden Vectors G21, G22)
- **Context:** Wildlife park permits (DWC) and archaeological entrance tickets (CCF) cannot be discounted by promotional percentages (e.g. 15% group discounts) without creating operational deficits. Additionally, stacked traveler discounts could erode platform margins below sustainable thresholds.
- **Decision:**
  1. Statutory permits (`statutoryPermitsTotal`) are strictly exempt from promotional group discounts and voucher code deductions in `src/lib/pricing.ts`. Government fees are passed through 100% intact.
  2. Profit Guard (`E4`) enforces a minimum platform margin safety floor (default 10%). If stacked customer discounts would reduce the platform margin below 10%, promotional deductions are automatically capped at the threshold.

---

### DEC-013: Official Branded A4 Confirmation Letter (WS6) & Customer Portal Redesign (WS9)
- **Date:** 2026-11-04
- **Status:** IMPLEMENTED & VERIFIED
- **Context:** Travelers need an authoritative, selectable-text A4 printable/downloadable travel document confirming all reservations, room allocations, chauffeur logistics, and permits, without exposing sensitive PII.
- **Decision:**
  1. `generateConfirmationLetterData` and `/verify/[ref]` deliver a branded A4 printable confirmation letter with official SLTDA accreditation (`License # SLTDA/SQA/PRO/01294`).
  2. Strictly forbids passport and NIC numbers (`assertNoForbiddenPII`).
  3. Enforces honest status wording: "Booking received, awaiting supplier confirmation" until all partner allocations are locked, then "Confirmed".
  4. Full `@media print` A4 stylesheet with zero margin bleed and crisp typography.
  5. Dedicated Traveler Dashboard at `/account` (WS9) with one-click access to the printable letter, assigned chauffeur contact with direct WhatsApp link, room allocation summary, and 24/7 concierge & emergency SOS hotlines.

---

### DEC-014: Tiered Cancellation Policy, Refund Mechanics & Force Majeure Wording
- **Date:** 2026-11-09
- **Status:** DOCUMENTED SPEC GAP (NEEDS OWNER INPUT for formal signoff; Safe Defaults Active)
- **Context:** Ambiguity between THE SPEC and operational implementation regarding cancellation tiers, refund calculations, partner failure, and force majeure events.
- **Upstream Citations:**
  1. `docs/pearlians_technical_logical_system_scope.md`:
     - Line 19: Mentions `AbortController` only for client-side stale request cancellation.
     - Line 37: Assigns refund processing exclusively to ADMIN role.
     - Line 218: Mandates legal consent checkbox: `"5. Mandatory legal consent checkbox ('Terms', 'Privacy Policy', and 'Tiered Cancellation Policy')."`
     - *Finding:* THE SPEC contains no tier schedule, no refund percentages, and no force majeure clauses.
  2. `docs/PEARLIANS_BUILD_BLUEPRINT.md`:
     - §1 (lines 25-35) & §4.3 (lines 310-327): Tiered cancellation policy is database-driven and ADMIN-editable via tables `public.cancellation_policies` and `public.cancellation_policy_tiers`.
     - §4.3 item 1: `days_before` = whole calendar days between cancellation timestamp and `tours.start_date` in timezone `Asia/Colombo`.
     - §4.3 item 4: Immutable versioning; snapshot stored in `tours.cancellation_policy_snapshot_json` at checkout.
     - §4.3 item 7 (line 324): *"Supplier-initiated cancellation, ADMIN-initiated cancellation, or force majeure: 100% refund, or tour credit if the customer prefers."*
- **Operational Rule (Safe Default):**
  1. **Customer-Initiated Cancellation:** Strictly follows the active database policy tier (`cancellation_policy_tiers`) snapshot at payment. Whole calendar days in `Asia/Colombo`. Tiers are never hard-coded in client or server code.
  2. **TripToLanka-Initiated / Partner Failure / Force Majeure:** 100% refund of all funds received via the original payment gateway or wire, or tour credit if traveler prefers.
  3. **Refund Timing:** Stated strictly as *"per PayHere / card processor turnaround times"* without invented calendar-day guarantees.


---

### DEC-015: Dedicated Testing Dependency Additions (Lighthouse CLI & Axe Playwright)
- **Date:** 2026-11-10
- **Status:** APPROVED & PINNED
- **Context:** User review requires real Lighthouse CLI audits (Performance, A11y, Best Practices, SEO, LCP, CLS, transferred bytes) against `next start` and browser-level automated accessibility sweeps without inventing synthetic metrics.
- **Dependencies Added:**
  1. `lighthouse@12.3.0` (devDependencies): Pinned CLI runner for authoritative Core Web Vitals and category scores.
  2. `@axe-core/playwright@4.14.0` (devDependencies): Automated in-browser WCAG 2.2 AA accessibility validation during E2E test runs.
- **Decision:** Installed strictly under `devDependencies`. Zero production runtime bundle impact.

---

### DEC-016: OSRM Routing Engine Production Architecture & Server Selection
- **Date:** 2026-11-10
- **Status:** DOCUMENTED SPEC GAP (NEEDS OWNER INPUT for formal signoff; Safe Default Option 2 Recommended)
- **Context:** Project-OSRM's public demo API policy (`router.project-osrm.org`) strictly prohibits production, bulk commercial, and unthrottled traffic. Using the public server in production violates terms of service and risks sudden IP throttling/blacklisting.
- **Options Evaluated:**
  - **Option 1 (Self-Hosted OSRM Instance):** Deploy dedicated OSRM Docker container on Railway/Fly.io/AWS with Sri Lanka OSM extract (`sri-lanka-latest.osm.pbf`). Cost: ~$10-15/month for 1-2GB RAM.
  - **Option 2 (Precomputed Distance Matrix - RECOMMENDED SAFE DEFAULT):** Precompute road distance and drive time between all 15 catalog destinations (a static $15 \times 15$ matrix = 105 unique waypoint pairs) stored in a static JSON/database table. Runtime lookup is instantaneous ($O(1)$), requires zero network round-trips, zero hosting costs, and provides 100% reliability with a safe haversine fallback for custom user-added coordinates.
  - **Option 3 (Paid Third-Party API):** Use Mapbox Directions API or OpenRouteService API with an authenticated API key.
- **Owner Recommendation:** Recommend **Option 2** (Precomputed Distance Matrix).
  - Implementation requirements:
    1. Offline matrix generator script: `scripts/generate-destination-matrix.mjs` querying OSRM or OpenStreetMap once to build the table.
    2. Static matrix artifact: `src/data/destination-distance-matrix.json`.
    3. Missing-pair fallback: Safe Euclidean haversine formula with a 1.35x road curvature factor.
  - **Boot Guard Rule:** Production runtime refuses `router.project-osrm.org` in `src/server/env.ts` unless explicitly overridden by `ALLOW_OSRM_DEMO_SERVER=true`.

---

### DEC-017: Security & Deprecation Dependency Upgrades (Next.js 15.5.31, ESLint 9, Lighthouse 13.9.1, Vite 7.3.8)
- **Date:** 2026-12-19
- **Status:** IMPLEMENTED & VERIFIED
- **Context:** `npm audit` reported vulnerabilities across `next` (`<=15.5.28`), `lighthouse` (`12.3.0` transitive `basic-ftp`, `extract-zip`, `chromium-bidi`/`zod`), `vite` (`<=7.3.7`), `cross-spawn`, `glob`, `minimatch`, `ws`, and `semver`, alongside deprecation warnings for `eslint@8.57.1` and its transitive `@humanwhocodes/*` and `rimraf@3.0.2` packages.
- **Decisions:**
  1. Upgraded `next` and `eslint-config-next` to `15.5.31`, and `@typescript-eslint/eslint-plugin` / `@typescript-eslint/parser` to `8.76.0`.
  2. Migrated ESLint from `8.57.1` (`.eslintrc.json` + `.eslintignore`) to `eslint@9.39.5` flat config (`eslint.config.mjs`) using `@eslint/eslintrc@3.3.7` (`FlatCompat`), eliminating `eslint@8`, `rimraf@3.0.2`, and `@humanwhocodes/*` deprecations.
  3. Upgraded `lighthouse` to `13.9.1` (devDependency) and removed stale `glob`/`minimatch` overrides (which conflicted with `@eslint/eslintrc`'s CommonJS `minimatch` expectation) while pinning `vite@7.3.8` in `overrides` to patch `GHSA-p4f5-76q4-ffq7` without breaking `tsconfig.json` `"jsx": "preserve"` in Vitest.
  4. `vitest@5.0.5` remains pinned; its `EBADENGINE` warning on Node `v25.9.0` occurs because Vite/Vitest `engines.node` lists LTS/even Node releases (`^22.12.0 || ^24.0.0 || >=26.0.0`).
