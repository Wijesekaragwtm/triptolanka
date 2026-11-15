> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS PRODUCTION AUDIT & READINESS REPORT (PHASE 0 & 1)

**Audit Date:** 2026-11-03  
**Auditor:** Antigravity Principal Full-Stack Engineer, Security Auditor & Product Designer  
**Repository Branch:** `audit/production-readiness`  
**System Tested:** Next.js 15.5.28, React 19.3.1, TypeScript 5.7.3 Strict, Tailwind CSS 3.4.17, Supabase PostgreSQL with RLS  
**Baseline Test Evidence:** 83 Unit Tests Passed (`vitest run`), 11 DB Tests Passed (`vitest run supabase/tests`), Production Build Clean (`21/21 routes`), 0 `npm audit` Vulnerabilities, 84 Viewport Baseline Screenshots Saved (`docs/evidence/baseline/`)

---

## 1. EXECUTIVE SUMMARY & AUDIT SCORECARD

| Audit Dimension | Score (/10) | Status | Key Evidence & Root Cause |
|---|:---:|---|---|
| **Theme & Design System** | **4 / 10** | **FAIL** | Zero root ThemeProvider; `.dark` never toggles on `<html>`; 78 raw color overrides (`bg-white`, `text-slate-*`, `bg-slate-900`) bypassing Blueprint 8.2 tokens; broken portal/modal dark mode. |
| **Operator Dashboards** | **5 / 10** | **NEEDS OVERHAUL** | Only basic lists exist; no real-time command center for Admin; Website Manager lacks content/queue tools; Hotel/Vehicle dashboards lack 1-tap phone dispatch, milestone buttons, and blackout calendars. |
| **Tourist Experience** | **5 / 10** | **HIGH FRICTION** | Builder Step 4 has NO hotel selection (stubbed); capacity blocker reset button wipes builder state (`store.resetBuilder()`); no interactive map on mobile; touch targets < 44px. |
| **Security & Isolation** | **8 / 10** | **PASS WITH REFINEMENTS** | Solid PostgreSQL RLS and masked views; HMAC sessions; append-only audit trigger; but CSP lacks per-request nonces (`'unsafe-inline'` used) and passport purge cron job is not automated. |
| **Performance & Build** | **9 / 10** | **TOP-TIER** | Production build compiles in 6.3s (21 routes); zero npm audit CVEs; First Load JS shared is 103 kB; OSRM cache and AbortController working. |
| **Spec & Blueprint Coverage** | **7 / 10** | **PARTIAL** | 52 of 72 SPEC items tested; 14 of 46 UX screens implemented; 32 screens missing (destinations catalog, attraction details, guides, split pay, finance ledger, user directory). |
| **Launch Readiness** | **5 / 10** | **BLOCKED** | Blocked by 10 Critical/High issues (dark mode failure, missing stay/ride builder, checkout in-memory store, missing partner phone flows, 4 Playwright strict-mode locator ambiguities). |

---

## 2. ROUTE CONFORMANCE TABLE (UX_FLOW S01 – S46)

| ID | Expected Route | Exists? | Reachable via Nav? | Role Guard Correct? | States Implemented (L/E/Er/Off) | Conformance Status |
|---|---|:---:|:---:|:---:|:---:|---|
| **S01** | `/` | **YES** | Yes | Public (Correct) | Partial (No offline) | **PARTIAL** |
| **S02** | `/destinations` | **NO** | Dead link in header | N/A | None | **ORPHAN / MISSING** |
| **S03** | `/destinations/[slug]` | **NO** | Dead link in cards | N/A | None | **MISSING** |
| **S04** | `/attractions/[slug]` | **NO** | Dead link | N/A | None | **MISSING** |
| **S05** | `/packages` | **YES** | Yes | Public (Correct) | Default only | **CONFORMS** |
| **S06** | `/packages/[slug]` | **NO** | Cards launch builder directly | N/A | None | **SPEC GAP** |
| **S07** | `/guides`, `/guides/[slug]` | **NO** | Dead link in footer | N/A | None | **MISSING** |
| **S08** | `/plan` (5-Step Builder) | **YES** | Yes | Public (Correct) | Blockers, Estimating | **CONFORMS (Logic Gaps)** |
| **S09** | `/checkout` | **YES** | Yes | Guest allowed (Needs Auth Gate) | Hold active | **SECURITY REFINEMENT** |
| **S10** | `/pay/result` | **NO** | Inlined inside `/checkout` | N/A | Confirming, Confirmed | **REDIRECT MISSING** |
| **S11** | `/split/[token]` | **NO** | Mentioned in schema | N/A | None | **MISSING** |
| **S12** | `/booking` (Lookup) | **NO** | None | N/A | None | **MISSING** |
| **S13** | `/auth/sign-in` | **YES** | Yes | Public (Correct) | Dev switcher active | **CONFORMS** |
| **S14** | `/auth/sign-up` | **NO** | Inlined in `/auth/sign-in` tab | N/A | Password check | **PARTIAL** |
| **S15** | `/auth/verify-phone` (OTP) | **NO** | Mocked in session API | N/A | None | **MISSING UI** |
| **S16** | `/auth/reset` | **NO** | None | N/A | None | **MISSING** |
| **S17** | `/about`, `/contact` | **NO** | Dead link in footer | N/A | None | **MISSING** |
| **S18** | `/policies`, `/policies/[type]` | **YES** | Yes | Public (Correct) | Tabs for Terms/Privacy | **CONFORMS (Inlined)** |
| **S19** | `/verify/[ref]` | **YES** | Yes | Public & Partner (Correct) | Verified, Role Masking | **CONFORMS** |
| **S20** | `404`, `500` error boundaries | **YES** | Automatic | Public (Correct) | Error, Global Error | **CONFORMS** |
| **S21** | `/account` (Tour List) | **NO** | Direct to tour ID | N/A | None | **MISSING** |
| **S22** | `/account/tours/[id]` (Hub) | **YES** | Yes | CUSTOMER / ADMIN | Paid, Itinerary, SOS | **CONFORMS** |
| **S23** | `/account/tours/[id]/travelers` | **INLINED** | In S22 | CUSTOMER / ADMIN | Encrypted Manifest | **CONFORMS (Inlined)** |
| **S24** | `/account/tours/[id]/pay-balance`| **INLINED** | In S22 | CUSTOMER / ADMIN | Pay Balance Active | **CONFORMS (Inlined)** |
| **S25** | `/account/tours/[id]/changes` | **NO** | None | N/A | None | **MISSING** |
| **S26** | `/account/tours/[id]/cancel` | **NO** | None | N/A | None | **MISSING** |
| **S27** | `/account/tours/[id]/sos` | **INLINED** | In S22 | CUSTOMER / ADMIN | GPS SOS alert | **CONFORMS (Inlined)** |
| **S28** | `/account/tours/[id]/feedback` | **YES** | Yes | CUSTOMER / ADMIN | Tip, Review, Referral | **CONFORMS** |
| **S29** | `/account/profile`, `/privacy` | **NO** | None | N/A | None | **MISSING** |
| **S30** | `/partner/hotel` | **YES** | Yes | HOTEL_OWNER / ADMIN | Arrivals Table | **CONFORMS (Needs Redesign)** |
| **S31** | `/partner/hotel/allotments` | **NO** | None | N/A | None | **MISSING** |
| **S32** | `/partner/hotel/payouts` | **NO** | None | N/A | None | **MISSING** |
| **S33** | `/partner/vehicle` | **YES** | Yes | VEHICLE_OWNER / ADMIN | Trip Manifest | **CONFORMS (Needs Redesign)** |
| **S34** | `/partner/vehicle/[id]` | **NO** | None | N/A | None | **MISSING** |
| **S35** | `/partner/vehicle/earnings` | **NO** | None | N/A | None | **MISSING** |
| **S36** | `/admin` | **YES** | Yes | ADMIN / WEBSITE_MANAGER | Recent Ops, Metric Cards | **CONFORMS (Needs Redesign)** |
| **S37** | `/admin/bookings` | **NO** | Partial in `/admin` table | N/A | None | **MISSING DEDICATED VIEW** |
| **S38** | `/admin/catalog/destinations` | **YES** | Yes | ADMIN / WEBSITE_MANAGER | Destination CRUD | **CONFORMS** |
| **S39** | `/admin/pricing/*` | **NO** | None | N/A | None | **MISSING** |
| **S40** | `/admin/finance/*` | **NO** | None | ADMIN only | None | **MISSING** |
| **S41** | `/admin/settings/cancellation`| **YES** | Yes | ADMIN only (Correct) | Tier Sliders & Calc | **CONFORMS** |
| **S42** | `/admin/settings/*` | **NO** | None | ADMIN only | None | **MISSING** |
| **S43** | `/admin/users` | **NO** | None | ADMIN only | None | **MISSING** |
| **S44** | `/admin/railway` | **NO** | Backend service only | N/A | None | **MISSING UI** |
| **S45** | `/admin/reviews`, `/content` | **NO** | None | N/A | None | **MISSING** |
| **S46** | `/admin/audit` | **NO** | In DB only | N/A | None | **MISSING UI** |

### Unlinked Areas & Dead Links Found
- `Navigation Header`: Links to `/destinations` and `/guides` throw 404 (routes do not exist yet).
- `Footer`: Links to `/about`, `/contact`, `/booking` lead to 404.
- `Orphan Pages`: `/verify/[ref]` has no direct footer link (only reached via QR code scan or direct URL).

---

## 3. AUDIT FINDINGS TABLE

| ID | Sev | Area | Evidence | Problem | Impact | Fix | Effort | Label |
|---|---|---|---|---|---|---|:---:|---|
| **F-01** | **CRIT** | Theme | `src/app/layout.tsx:54` | No `ThemeProvider` or `.dark` class setter mounted on `<html>`. | Dark mode completely inoperable across entire product. | Add CSP-nonce compatible theme script & provider reading device and `users.preferred_theme`. | 4h | **VERIFIED** |
| **F-02** | **CRIT** | Theme | 78 instances in `src/**/*.tsx` (e.g. `src/app/page.tsx:70`, `src/app/admin/page.tsx:126`) | Hardcoded raw palette classes (`bg-white`, `text-slate-*`, `bg-slate-900`) bypassing Blueprint 8.2 tokens. | Blinding white containers in dark mode; illegible text contrast violating WCAG AA. | Replace all raw classes with `bg-surface`, `text-ink`, `text-muted`, `border-muted/20`. | 6h | **VERIFIED** |
| **F-03** | **CRIT** | Builder | `src/app/plan/page.tsx:495-529` | Step 4 ("Stay & Ride") has no hotel selection or vehicle options; hardcoded static string. | Fails Core Promise. User cannot choose hotel tiers, rooms, or vehicles. | Implement 1-tap recommended hotel and vehicle per stop with collapsible customizer. | 8h | **VERIFIED** |
| **F-04** | **CRIT** | Builder | `src/app/plan/page.tsx:513` | Capacity exceeded blocker "Adjust" calls `store.resetBuilder()`. | Wipes entire itinerary when user hits capacity limit (violates UX Rule 2). | Provide 1-tap resolution button ("Add 2nd Vehicle" or "Upgrade to Van"). | 3h | **VERIFIED** |
| **F-05** | **CRIT** | Checkout | `src/app/api/checkout/route.ts:191-207` | Bookings saved to in-memory `Map` rather than PostgreSQL `tours` table. | Bookings evaporate upon server restart or multi-instance deployment. | Persist directly into Supabase `tours` and `tour_stops` tables. | 6h | **VERIFIED** |
| **F-06** | **HIGH** | Security | `src/middleware.ts:101-120` | CSP uses `script-src 'self' 'unsafe-inline'`. | Violates Blueprint §5.2 requiring per-request cryptographic nonce. | Implement Next.js middleware nonce generation and pass via `x-nonce` header. | 4h | **VERIFIED** |
| **F-07** | **HIGH** | Testing | `tests/e2e/journey.spec.ts:87, 113` | 4 of 12 Playwright tests fail on strict mode locator ambiguity (`/Pay .* Now/i` matches 2 buttons; `getByText('0% Refund')` matches 3). | Blocks automated E2E gate. | Refine test locators to exact button roles and data-testid attributes. | 2h | **VERIFIED** |
| **F-08** | **HIGH** | Pricing | `src/app/plan/page.tsx:65-66` | Client uses `dummyMatrix = () => 90`, `dummyLocalDay = () => 35`. | Client estimate diverges from real DB catalog matrix rates. | Fetch real rates from catalog endpoint with SWR/React Query caching. | 4h | **VERIFIED** |
| **F-09** | **HIGH** | Operations | `src/app/partner/hotel/page.tsx`, `partner/vehicle/page.tsx` | Partner portals lack 1-tap mobile confirmation, milestone tracking, and GPS logging. | Front-desk receptionists and drivers cannot operate from smartphones. | Redesign on mobile-first bottom sheet shell with large 48px tap milestones. | 8h | **VERIFIED** |
| **F-10** | **HIGH** | Admin | `src/app/admin/page.tsx` | Admin dashboard lacks Command Center urgent feeds, bulk actions, and Railway Ticket Queue. | Staff cannot triage critical operations (T-31 railway window, SOS, red flags). | Build Command Center feed with tabs for Arrivals, Red Flags, Railway Queue. | 8h | **VERIFIED** |
| **F-11** | **MED** | UX | `src/app/plan/page.tsx:250-280` | Traveler counter buttons are 32x32px (`w-8 h-8`). | Violates WCAG 2.5.5 (44px minimum touch target) for mobile thumb accessibility. | Increase button sizing to minimum 44x44px (`w-11 h-11`). | 2h | **VERIFIED** |
| **F-12** | **MED** | UX | `src/app/plan/page.tsx:404-430` | Destination cards display technical jargon like "Index 10", "Index 20". | Confusing to travelers (violates UX Rule 15). | Replace "Index 10" with geographical zone badges ("West Coast", "Cultural Triangle"). | 2h | **VERIFIED** |
| **F-13** | **MED** | Currency | `src/app/plan/page.tsx:30-37` | Currency rates hardcoded (`INR: 84.1`, `EUR: 0.92`); no notice of payment currency. | Tourist confused about exact charge at gateway. | Add live rate fetch and honest charge disclosure ("Billed as $XXX USD via PayHere"). | 3h | **VERIFIED** |
| **F-14** | **MED** | Offline | `src/app/account/tours/[id]/page.tsx` | No Service Worker client synchronization or IndexedDB offline caching. | Tourists lose access to voucher and driver contacts in zero-signal park areas. | Implement offline manifest caching via Service Worker and CacheStorage. | 5h | **VERIFIED** |
| **F-15** | **LOW** | SEO | `src/app/page.tsx`, `packages/page.tsx` | Open Graph images use external Unsplash URL placeholders. | Violates Next.js image domain lock and launch checklist. | Replace with self-hosted dynamic Open Graph route `/api/og`. | 3h | **VERIFIED** |

---

## 4. TOURIST FRICTION LOG & HOTELS/VEHICLES CORE PROMISE CHECK

### 4.1 Persona Walkthrough Friction Log

| ID | Persona | Step | What Happened | Severity | Evidence | Proposed Fix | Effort |
|---|---|---|---|---|---|---|:---:|
| **TF-01** | First-time couple (Europe) | Step 2 (Places) | Stare at cards with "Index 10, Index 20"; no map shown on mobile phone; unsure of driving distances. | **HIGH** | `plan_GUEST_360px_light.png` | Add interactive collapsible route map preview with driving time chips. | 6h |
| **TF-02** | First-time couple (Europe) | Step 4 (Stay & Ride) | No hotel cards, no photos, no tier choices; only a static vehicle box. | **CRITICAL** | `plan/page.tsx:495` | Show recommended Boutique Stay by default, with 1-tap accept and collapsed customize drawer. | 8h |
| **TF-03** | Family with 2 kids (4 & 9) | Step 1 (Travelers) | Adds 2 adults + 2 children; immediately blocked by `ROOM_CAPACITY_EXCEEDED` because room capacity is hardcoded to 3 beds. | **CRITICAL** | `plan/page.tsx:55` | Automatically suggest 2 Rooms or Family Suite with a single tap. | 4h |
| **TF-04** | Group of 6 (India) | Step 1 (Travelers) | Selects 6 adults; hits `VEHICLE_CAPACITY_EXCEEDED`; clicks "Adjust" and entire itinerary is erased! | **CRITICAL** | `plan/page.tsx:513` | Change button to "Add 2nd Vehicle" or "Upgrade to 12-Seat Minibus" without resetting store. | 3h |
| **TF-05** | Group of 6 (India) | Step 5 (Review) | Switches currency to INR; sees $1,700 converted, but no explanation whether card is charged in INR, USD, or LKR. | **HIGH** | `checkout_GUEST_360px_light.png` | Display exact charge breakdown: "Estimated ₹142,970 INR · Exact charge: $1,700.00 USD at checkout". | 2h |
| **TF-06** | Older traveler | Step 2 & 3 | Counter buttons (`+` / `-`) are tiny (32px); hard to tap on mobile. Warning about 5h drive between Kandy and Ella has no 1-tap fix. | **MEDIUM** | `plan/page.tsx:250` | Scale touch targets to 44px; add "Add Stopover in Nuwara Eliya (+1 Day)" button. | 3h |
| **TF-07** | Solo backpacker | Step 1 & 4 | Traveling alone; single room supplement increases price significantly without explanation. | **LOW** | `pricing.ts:147` | Add gentle tooltip: "Sri Lanka boutique rooms are priced per room; single supplement includes dedicated private room." | 2h |
| **TF-08** | Non-native English speaker | Checkout | Encounter technical terms `PAID_LOCKED`, `SOFT_HOLD`, `md5sig`, `BIAPlaceId`. | **MEDIUM** | `checkout/page.tsx` | Simplify language to "Booking Held (15:00)", "Confirmed Booking", "Airport Arrival". | 2h |

### 4.2 Hotels & Vehicles by Destination (Core Promise Evaluation)
* **Customer Journey:** Currently broken. The builder models destinations and attraction packages, but completely bypasses hotel tier selection, room allotments, and vehicle categories in Step 4.
* **Staff Management:** Staff currently have no visual calendar displaying room allotments or fleet schedules across destinations and dates.
* **Partner Mobile Dispatch:** Hotel and Vehicle owners have static web tables without phone-optimized touch cards, SMS/WhatsApp triggers, or 1-tap confirmation.
* **Proposed Solution (Simple & Spec-Compliant):**
  1. *Per Stop in Builder:* Display a **Recommended Hotel Tier** (Boutique Heritage) and **Recommended Vehicle** (Luxury A/C Van) pre-selected. Traveler can accept both in 1 tap, or expand an accordion to customize room count, meal plan (`bb`/`hb`/`fb`), or vehicle model.
  2. *Admin/Manager Operations:* Implement a unified **Fleet & Room Calendar by Destination** highlighting conflicts and unconfirmed partner assignments.
  3. *Partner Smartphone Flow:* Front-desk receptionists and chauffeurs receive a mobile card with high-contrast, thumb-friendly `CONFIRM` (green) and `REPORT UNAVAILABLE` (amber) actions.

---

## 5. ROLE PRIVILEGE & FEATURE GAP MATRIX

| Role | Feature Area | Spec / Blueprint Basis | Built? | Works? | Masked Correctly? | Gap / Action |
|---|---|---|:---:|:---:|:---:|---|
| **ADMIN** | Command Center Feed | RBAC-02, Blueprint §11 | **NO** | Partial (static table) | N/A | **SPEC GAP** — Build urgent queue (arrivals, red flags, failed payments). |
| **ADMIN** | Fleet & Room Calendar | OPS-02, OPS-03 | **NO** | No | N/A | **SPEC GAP** — Build calendar by destination and date. |
| **ADMIN** | Cancellation Policy Editor | RBAC-04, Blueprint §4.3 | **YES** | **YES** | N/A | **CONFORMS** (`/admin/settings/cancellation-policy`). |
| **ADMIN** | Master User Directory & Linking | RBAC-03 | **NO** | DB only | N/A | **SPEC GAP** — Build UI to link partners to hotels/vehicles. |
| **ADMIN** | Finance & Profit Margin Ledger | RBAC-04 | **NO** | DB only | N/A | **SPEC GAP** — Build net margin and payout view. |
| **WEBSITE_MANAGER** | Content & Media Library | RBAC-05 | **NO** | No | N/A | **PROPOSED** — Scaffolding for CMS and SEO checklists. |
| **WEBSITE_MANAGER** | 30-Day Railway Ticket Queue | OPS-06 | Backend only | Backend only | N/A | **SPEC GAP** — Build Railway Queue UI with due/overdue lanes. |
| **WEBSITE_MANAGER** | Park Swap & Backup Reassign | OPS-05, OPS-12 | Backend only | Backend only | N/A | **SPEC GAP** — Build 1-click reassignment tool. |
| **CUSTOMER** | Tour Hub & Actionable Next Step | FLOW-13, FLOW-14 | **YES** | Partial | Self-scoped (Yes) | **UPGRADE** — Add "Next Step" hero card and offline QR code. |
| **CUSTOMER** | Stage 4 Encrypted Manifest Upload | FLOW-14, SEC-05 | **YES** | **YES** | Encrypted (Yes) | **CONFORMS** (Passport scans & flight arrival). |
| **CUSTOMER** | 1-Tap SOS Safety Protocol | OPS-11 | **YES** | **YES** | Self-scoped (Yes) | **CONFORMS** (GPS dispatch to 1912 & 1990). |
| **HOTEL_OWNER** | Masked Arrivals Projection | RBAC-11 | **YES** | **YES** | **VERIFIED** | **CONFORMS** (No emails, billing, passport exposed). |
| **HOTEL_OWNER** | 1-Tap Confirm/Reject & Allotments | RBAC-12 | Partial | Table only | N/A | **UPGRADE** — Large-button mobile interface for front desks. |
| **VEHICLE_OWNER** | Masked Trip Assignment | RBAC-14 | **YES** | **YES** | **VERIFIED** | **CONFORMS** (No billing/passport; WhatsApp active only during tour). |
| **VEHICLE_OWNER** | Job Milestones & Offline Sync | RBAC-15 | Partial | Table only | N/A | **UPGRADE** — 48px milestone tap buttons (`ARRIVED_BIA`, etc.). |

---

## 6. TOP 10 LAUNCH BLOCKERS

1. **Broken Dark Theme System**: Missing root ThemeProvider, missing CSP nonce script on `<html>`, and 78 raw color overrides breaking contrast in dark mode.
2. **Stubbed "Stay & Ride" Selection in Builder**: Step 4 does not allow selecting or customizing hotels, room categories, or vehicle models.
3. **Destructive Capacity Blocker Reset**: Tapping "Adjust" when vehicle/room capacity is exceeded erases the user's entire itinerary.
4. **Checkout Ephemeral In-Memory Storage**: `/api/checkout` stores soft holds in Node.js memory instead of Supabase PostgreSQL.
5. **Missing 32 UX Screens**: Missing destinations catalog, attraction packages, guides, split billing, booking lookup, and admin operations.
6. **No Nonce-Based CSP Header**: Next.js middleware relies on `'unsafe-inline'` rather than cryptographically generated nonces.
7. **E2E Playwright Strict-Mode Failures**: 4 of 12 tests fail due to ambiguous regex locators (`/Pay .* Now/i`).
8. **Client-Side Dummy Pricing Rates**: `/plan` estimates use hardcoded dummy rates (`dummyMatrix = () => 90`).
9. **Partner Mobile Experience Missing**: Chauffeurs and hotel front desks lack thumb-optimized touch cards and offline milestone queuing.
10. **Touch Targets Violating WCAG 2.5.5**: Counter buttons and chips are 32px, below the required 44px threshold.

---

## 7. QUESTIONS FOR OWNER (MERGED INTO `docs/OPEN_QUESTIONS.md`)

- **Q27 (Hotel Default Tier):** Confirm that Boutique Luxury is the default recommendation per destination, with 1-tap accept and collapsible customization. *(Default: Boutique Luxury, ASSUMPTION).*
- **Q28 (Vehicle Default Recommendation):** Confirm automatic sizing logic: Sedan for 1–2 adults, Van for 3–5, Minibus for 6+. *(Default: Van for 3+, ASSUMPTION).*
- **Q29 (Map Vector Tile Provider):** Confirm open CARTO Voyager (light) and Dark Matter (dark) styles for MapLibre GL JS, or supply Stadia/Mapbox API key. *(Default: CARTO open tiles, ASSUMPTION).*
- **Q30 (SMS Fallback Gateway):** Confirm Twilio integration for Sri Lanka Dialog/Mobitel OTP SMS fallback. *(Default: Twilio, ASSUMPTION).*
- **Q31 (Unauthenticated Draft Retention):** Confirm 30-day garbage collection policy for shared draft URLs. *(Default: 30 days, ASSUMPTION).*
- **Q32 (Chauffeur Payout Split):** Confirm 85% net transport payout to fleet owner + 100% customer tips. *(Default: 85% net + 100% tips, ASSUMPTION).*

---

## 8. PROPOSED FIX PLAN (PHASES 2 TO 7)

```mermaid
flowchart TD
    P1["Phase 1: Audit Complete (You are here)"] --> P2["Phase 2: Theme Repair & Design System"]
    P2 --> P3["Phase 3: Dashboard Redesign (5 Roles)"]
    P3 --> P4["Phase 4: Tourist Site & Builder Stay-and-Ride"]
    P4 --> P5["Phase 5: Security, Nonce CSP & PostgreSQL Holds"]
    P5 --> P6["Phase 6: Full Verification & E2E Suites"]
    P6 --> P7["Phase 7: Launch Package & Runbook"]
```

* **Phase 2: Theme Repair & Shared Components (Estimated Effort: 14h)**
  - Mount single root ThemeProvider in `src/app/layout.tsx` reading device preference, cookies, and `users.preferred_theme`.
  - Inject CSP nonce-compatible inline script on `<html>` before first paint to eliminate theme flashing (FOUC).
  - Migrate all 78 raw palette classes (`bg-white`, `text-slate-*`) to Blueprint 8.2 tokens (`--pearl`, `--surface`, `--ink`, `--muted`, `--ocean`, `--gold`).
  - Add theme-aware styling to portals, modals, map vector styles (CARTO Voyager/Dark Matter), charts, and date pickers.
  - Implement lint rule banning raw hex and non-token palette classes.
* **Phase 3: Dashboard Redesign (Estimated Effort: 22h)**
  - Rebuild on a shared, responsive shell: sidebar on desktop, bottom navigation bar on mobile phones.
  - *Hotel Owner:* Phone-first daily arrivals view, 1-tap confirm/reject with reason, allotment and blackout calendar.
  - *Vehicle Owner:* Mobile job card with 48px milestone tap buttons (`ARRIVED_BIA`, `GUEST_PICKED_UP`), Google Maps deep links, paging board name, breakdown report.
  - *Customer:* Actionable "Next Step" hero card, interactive itinerary map, offline QR voucher, WhatsApp driver link (active window only), SOS safety trigger.
  - *Admin & Website Manager:* Real-time command center, Railway Ticket Queue with due/overdue lanes, catalog manager, cancellation policy editor.
* **Phase 4: Tourist-First Public Site & Builder (Estimated Effort: 18h)**
  - Build the core promise: In Step 4, show a clear recommended hotel tier and right-sized vehicle for the party, with 1-tap accept and collapsed customize drawer.
  - Fix capacity blocker logic: replace destructive "Adjust" reset with 1-tap resolution ("Add 2nd Vehicle" or "Family Suite").
  - Wire client builder to real catalog pricing endpoint, eliminating dummy rate functions.
  - Build missing public pages: `/destinations`, `/destinations/[slug]`, `/packages/[slug]`, `/about`, `/contact`.
  - Fix touch targets to minimum 44px on all interactive controls.
* **Phase 5: Security, Performance & PostgreSQL Hardening (Estimated Effort: 12h)**
  - Migrate in-memory checkout soft holds to PostgreSQL `tours` table with `SELECT ... FOR UPDATE` concurrency locks.
  - Replace `'unsafe-inline'` CSP with cryptographic per-request nonce in `src/middleware.ts`.
  - Enforce mandatory auth gate immediately prior to checkout.
  - Schedule daily automated 30-day passport scan retention purge job.
* **Phase 6: Verification & E2E Suite (Estimated Effort: 8h)**
  - Fix Playwright strict-mode locator ambiguities in `tests/e2e/journey.spec.ts`.
  - Run full test suite under `TZ=UTC` and `TZ=Asia/Colombo` (all 83 unit tests and DB tests must pass).
  - Execute complete sandbox booking journey from anonymous draft to payment, partner confirmation, chauffeur milestones, and tax invoice generation.
  - Run Lighthouse mobile & desktop audits and load latency test.
* **Phase 7: Launch Package (Estimated Effort: 6h)**
  - Update `docs/SPEC_COVERAGE.md`, `docs/DECISIONS.md`, and `docs/RUNBOOK.md`.
  - Final pre-launch checklist validation and environment variable audit.

---

**STOP: Phase 1 Audit Report is complete. Awaiting owner approval before modifying code or proceeding to Phase 2.**
