# OPEN_ITEMS.md: Tracked Minor Items & Architectural Backlog

| ID | Item | Status | Target Phase |
|---|---|---|---|
| **OI-RENDER-01** | **Root Layout Dynamic Rendering & CDN Cache Restoration:** `src/app/layout.tsx` currently invokes `await cookies()` (to read `tl_theme`) and `await headers()` (to read `x-nonce`), which Next.js treats as dynamic functions. Consequently, every page (including `/`, `/packages`, `/gallery`, `/policies`) evaluates as dynamic (`ƒ`), opting out of static CDN HTML caching on Netlify. See architectural note below for tradeoffs and options. | Logged (Awaiting Owner Decision) | Post-Phase 3 |
| **OI-A** | **Click-Before-Hydration Resilience (Progressive Enhancement):** The click-before-hydration failure observed during cold dev runs is a real user problem on slow mobile connections. Primary actions (Customize, Plan your trip, Continue, Pay) must be real links or form submissions (for example Next.js `<Link>` anchors) that work before JavaScript hydrates, or must be disabled with a visible loading state until hydrated. Test with throttled mobile and with JavaScript disabled for the `/packages` catalog page and the builder entry. | Completed (Verified in E2E) | Phase 3 |
| **OI-LAUNCH-01** | **Precomputed Distance Matrix (OSRM Option 2 - Launch Blocker):** Generating the precomputed distance & travel-time matrix is a launch blocker if OSRM Option 2 is chosen (DEC-016). Required: script (`scripts/generate-distance-matrix.mjs` or similar), output file (`src/data/distance-matrix.json`) or database table, haversine mathematical fallback for missing coordinate pairs, and automated unit tests verifying matrix lookup accuracy and completeness across all catalog destinations. | Launch Blocker (NEEDS BUILD) | Phase 3 / Launch Gate |
| **OI-B** | **Staging-Targeted E2E Suite Execution:** Make the E2E suite runnable against a deployed staging URL (`PLAYWRIGHT_TEST_BASE_URL` / `E2E_BASE_URL` variable), with the checkout journey enabled against staging and the PayHere payment step marked manual or sandbox-verified. The skipped production-mode checkout test (OI-001) is covered only by staging until then. | Planned | Owner Staging Run |
| **OI-C** | **Database Rate-Limiter Unreachable Telemetry & Runbook:** Checkout fails closed when the database rate limiter is unreachable. Keep that invariant, but add a log counter, an alert emit, a runbook note in `docs/DEPLOY_RUNBOOK.md` describing the effect (bookings stop with 503) and recovery actions, plus an automated unit test. | Planned | Post-Merge Ops Hardening |
| **OI-D** | **E2E Hydration Marker:** Replace `networkidle` waits in the E2E suite (`tests/e2e/journey.spec.ts`) with an explicit hydration marker (for example a `data-hydrated="true"` attribute set by a root client component). | Planned | Post-Merge Test Ergonomics |
| **OI-E** | **Automated Partner Ledger Entries and NetTripToLankaProfit Recording:** In SPEC section 6.6, `NetTripToLankaProfit = CustomerPaidTotal - (Sum HotelNetPayout + Sum VehicleNetPayout + Sum DWC_And_RailwayPermitCosts + Sum DriverBattaPayout)`. Architecture design completed in `docs/FINANCE_LEDGER_DESIGN.md`. Background settlement routine to be implemented during settlement phase. | Designed (`docs/FINANCE_LEDGER_DESIGN.md`) | Post-Merge Settlement Phase |
| **OI-F** | **Per-Route OG / Twitter Social Metadata & Dynamic Images:** Provide dedicated per-route OpenGraph and Twitter card metadata for each signature package (`/packages/[slug]`), destination guide (`/places/[slug]`), and marketing page with custom preview images and canonical tags. | Planned | SEO Phase 3 Polish |
| **OI-G** | **Custom Branded 404 & 500 Error Pages with Noindex:** Provide custom branded error pages conforming to Genesis design (Fraunces serif typography, pearl background, ocean teal accent) with `X-Robots-Tag: noindex` and immediate navigation recovery links back to `/plan` and `/packages`. | Completed (Item 3) | Phase 3 |
| **OI-H** | **Deferred Traveler Booking Secondary Actions (Item F):** In traveler account views, only endpoints that exist are linked (`/account/tours/[id]`, `/verify/[ref]`, and feedback). Unbuilt secondary actions (PDF confirmation download, tax invoice generation, digital balance pay-down, and formal change-request modal) are intentionally omitted from UI links until their backend handlers and templates are built. | Deferred (Omitted from UI) | Post-Launch Traveler Portal |
| **OI-I** | **Humanize Pass Copy Jargon Audit List (Item K):** Catalog of internal/technical jargon identified in copy to be rewritten to natural, warm English during the humanize pass: "expedition" -> "journey" / "tour"; "cryptographic masked voucher" -> "official travel voucher"; "cryptographic HMAC validation" -> "official verification"; "stage 4 manifest" -> "traveler details"; "zero floating-point ledger" -> "exact pricing". | Cataloged | Humanize Pass |
| **OI-001** | The checkout journey E2E cannot run locally against a production build without a real database. A production build fails closed on the missing Netlify client-IP header and the database rate-limit RPC (observed in `e2e-prod-probe.log`). In local production mode the test is skipped with an explicit reason. It must be verified on the staging deployment. | NEEDS STAGING RUN | Owner Staging Run |
| **OI-002** | The dev-server E2E hydration and cold-compile race was mitigated in the test suite (hydration network idle wait, 30s navigation timeout). | Mitigated | Complete in `69414c7` |
| **OI-003** | The original single UTC failure (`test-e2e-utc-run1-FAILED.log`) had no captured trace. The cause is attributed to the same cold-dev-server compilation race. It was reproduced across multiple fresh dev server spawns (100% failure rate) and resolved by the navigation timeout and hydration wait (0% failure rate). | LIKELY | Complete in `69414c7` |

---

## Wired-Versus-Mock Inventory (Opening Item 1)

This comprehensive inventory catalogues every authenticated dashboard page, portal view, and backend API route across the platform.

### Dashboard & Portal Pages

| Page Route | Widget, KPI or Table | Data Source (File & Table / Store) | Production Behavior Today | Authorized Roles | Status |
|---|---|---|---|---|---|
| `/account` | Expeditions summary KPIs, Filter tabs, Booking cards list, Route pills, Financial breakdown, Pagination | `src/lib/bookings/server-booking-service.ts` queries `public.tours` table in Supabase via REST; fallback to `serverBookingsStore` | Real traveler bookings from DB; honest empty state when zero bookings | `CUSTOMER`, `ADMIN`, `WEBSITE_MANAGER` | **FULLY WIRED** |
| `/account/tours/[id]` | Booking details, Plain status chip, Stage 4 passenger manifest form, Flight details, Chauffeur details, SOS safety banner | `src/lib/bookings/server-booking-service.ts` (`public.tours`); `POST /api/account/manifest` with AES-256 encryption | Real booking details for owner; 404 Not Found on IDOR | `CUSTOMER`, `ADMIN`, `WEBSITE_MANAGER` | **FULLY WIRED** |
| `/account/tours/[id]/feedback` | Star ratings, Comment textarea, Digital chauffeur tip selector, Referral link card | `src/lib/bookings/server-booking-service.ts` (`public.tours`); `src/lib/settlement/referrals-reviews.ts` | Real booking ownership verified; 404 on IDOR; digital tip submitted | `CUSTOMER`, `ADMIN`, `WEBSITE_MANAGER` | **FULLY WIRED** |
| `/admin` | Operational mismatch alerts (FIND-05), Dispatch status KPI, Fleet movements table, Hotel allotments table | Alerts: `GET /api/admin/alerts` (`public.admin_review_queue`); Fleet/hotels: in-memory mock fixtures | Live security/mismatch alerts from DB; honest empty state for unassigned fleet | `ADMIN`, `WEBSITE_MANAGER` | **PARTIALLY WIRED** |
| `/admin/finance` | Partner settlement balances table, Gross volume, Signed CSV export action | `src/app/api/admin/finance/ledger/route.ts` queries `public.partner_ledger_entries` in Supabase | Live database rows from `partner_ledger_entries`; honest empty state ("No settlements yet") | `ADMIN` strictly | **READ-ONLY WIRED, NO WRITER (OI-E)** |
| `/admin/railway` | Window Open Today (T-31) KPI, Observation Saloon demand, Railway queue table, Mark Booked modal | In-memory queue fixtures in dev/test | Honest empty state in production ("No Train Bookings in Railway Queue") | `ADMIN`, `WEBSITE_MANAGER` | **NOT WIRED** |
| `/admin/statistics` | Financial settlement records, Gross margin KPI, Platform revenue chart, Volume breakdown | In-memory statistical fixtures in dev/test | Honest empty state in production ("No Financial Settlement Records") | `ADMIN` strictly | **NOT WIRED** |
| `/admin/influencers` | Creator affiliates table, Commission rate editor, Approve/reject actions | In-memory creator fixtures in dev/test | Honest empty state in production ("No Creator Affiliates Registered Yet") | `ADMIN`, `WEBSITE_MANAGER` | **NOT WIRED** |
| `/admin/catalog/destinations` | Destinations table, UNESCO toggles, Entry permit fees inputs, Add/edit modal | Authoritative reference dataset in `src/data/destinations.ts` | Full verified 10-destination SLTDA catalog | `ADMIN`, `WEBSITE_MANAGER` | **FULLY WIRED** |
| `/admin/catalog/vehicles` | Vehicle category cards, Seat count, Luggage limits, SLTDA license badge, Add vehicle modal | `src/lib/vehicles/store.ts` (`INITIAL_DYNAMIC_VEHICLES`) | Configurable vehicle fleet categories (Sedan, Luxury Van, Safari Jeep, Mini Coach) | `ADMIN`, `WEBSITE_MANAGER` | **PARTIALLY WIRED** |
| `/admin/settings/cancellation-policy` | Refund tiers table (>30d, 14-30d, <14d), Peak season surcharge inputs | Authoritative policy definition in `src/lib/cancellation/policy.ts` (DEC-004) | Official cancellation terms and refund percentage rules | `ADMIN` strictly | **FULLY WIRED** |
| `/admin/styleguide` | Genesis design system tokens, typography scales, components showcase | Static Genesis UI components | Restricted to ADMIN in dev; hidden in production (404/redirect) | `ADMIN` strictly | **FULLY WIRED** |
| `/partner/hotel` | Pending guest arrivals table, Room allotment calendar, Confirm reservation action | In-memory hotel arrivals in dev/test | Honest empty state in production ("No Pending Guest Arrivals") | `HOTEL_OWNER`, `ADMIN` | **NOT WIRED** |
| `/partner/vehicle` | Assigned tour duties table, Passenger manifest, Pickup schedule | In-memory chauffeur duties in dev/test | Honest empty state in production ("No Active Chauffeur Duties") | `VEHICLE_OWNER`, `ADMIN` | **NOT WIRED** |
| `/influencer` | Dynamic referral link card, Click counter, Attributed bookings table, Payout request button | Referral code generated dynamically from session; bookings list in dev/test | Dynamic referral URL; honest empty state for bookings; $0 available payout | `INFLUENCER`, `ADMIN` | **PARTIALLY WIRED** |

---

### Authenticated API Endpoints

| API Endpoint | Method | Security & Authorization Policy | Data Source / Backing Table | Status |
|---|---|---|---|---|
| `/api/auth/session` | POST | Validates user credentials, MFA TOTP, checks account status | `public.users`, `public.session_salts` | **FULLY WIRED** |
| `/api/auth/mfa` | POST / GET | Authenticated staff/user TOTP setup, verification, recovery | `public.users` (`mfa_secret`, `mfa_enabled`) | **FULLY WIRED** |
| `/api/auth/bootstrap` | POST | `pg_advisory_xact_lock`, single-use bootstrap OTP, atomic admin claim | `public.users`, `public.admin_bootstrap_otps` | **FULLY WIRED** |
| `/api/checkout` | POST / GET | Authoritative tour pricing recomputation, guest checkout token single-use check, rate limit | `public.tours`, `public.guest_checkout_claims`, `serverless_rate_limits` | **FULLY WIRED** |
| `/api/account/manifest` | POST / GET | AES-256-GCM passport encryption, HMAC-SHA256 voucher signature, strict IDOR ownership | `public.tours`, `public.passengers` | **FULLY WIRED** |
| `/api/admin/finance/ledger` | GET | ADMIN role strictly, bypassCache, parameterized settlement query | `public.partner_ledger_entries` | **FULLY WIRED** |
| `/api/admin/finance/export` | GET | ADMIN role strictly, rate-limited, audit-logged stream | `public.partner_ledger_entries`, `public.audit_logs` | **FULLY WIRED** |
| `/api/admin/alerts` | GET / PATCH | ADMIN role strictly, review queue fetch and forensic resolution logging | `public.admin_review_queue`, `public.audit_logs` | **FULLY WIRED** |
| `/api/vehicles` | GET | Public parameterized vehicle fleet listing with capacity filters | `src/lib/vehicles/store.ts` (Dynamic vehicles) | **FULLY WIRED** |
| `/api/webhooks/payhere` | POST | Constant-time MD5 signature check, RPC atomic confirmation, idempotent replay handling | `public.tours`, `public.payments`, `public.processed_webhook_events` | **FULLY WIRED** |
| `/api/health` | GET | Public probe, build commit SHA, token-gated header inspection | Server runtime memory & environment | **FULLY WIRED** |

---

### Priority Order for Wiring Unwired Pages

1. **Priority 1 (`/admin/railway` — Railway Ticketing Queue)**:
   - Work required: Add database query querying `public.tours` joined with `itinerary_days` for legs where `transport_mode = 'train'`, filtered to tours departing within the 30-day SLR window (`start_date <= CURRENT_DATE + INTERVAL '31 days'`). Add RPC to mark tickets as issued with government ticket numbers.
2. **Priority 2 (`/partner/hotel` — Hotel Partner Portal)**:
   - Work required: Query `public.tours` and room allocation JSON filtered by `session.linkedHotelId` to show real confirmed guest check-ins, meal plans, and voucher QR verification.
3. **Priority 3 (`/partner/vehicle` — Chauffeur & Fleet Partner Portal)**:
   - Work required: Query `public.tours` filtered by `session.linkedVehicleId` to display real chauffeur daily transit assignments, airport arrival flights, and guest paging boards.
4. **Priority 4 (`/influencer` — Influencer Affiliate Portal)**:
   - Work required: Query `public.influencer_referrals` joining confirmed bookings to display real attributed visitor bookings and accrued commissions.
5. **Priority 5 (`/admin/statistics` — Financial Intelligence Dashboard)**:
   - Work required: Implement serverless aggregation procedure summing gross revenue, partner payouts, and computing NetTripToLankaProfit grouped by month and route.
6. **Priority 6 (`/admin/influencers` — Creator Management Console)**:
   - Work required: Query `public.users` where `role = 'INFLUENCER'` to allow ADMIN approval/suspension of affiliate accounts and custom commission override adjustments.


---

## Architectural Note: Root Layout Dynamic Rendering vs Static CDN Caching (OI-RENDER-01)

### 1. Root Cause Analysis
In Next.js App Router, invoking `await cookies()` or `await headers()` in a layout or page causes that entire subtree to opt out of static prerendering (`○`). 
In `src/app/layout.tsx`:
```tsx
const cookieStore = await cookies();
const headerStore = await headers();
const nonce = headerStore.get("x-nonce") || undefined;
const serverTheme = cookieStore.get("tl_theme")?.value;
```
Because `RootLayout` wraps every single route in the application, Next.js marks every route (including public marketing pages `/`, `/packages`, `/gallery`, `/policies`) as dynamic (`ƒ`).

### 2. Operational & Financial Cost on Netlify
- **No Edge CDN HTML Caching:** Public visitor page hits cannot be served directly from Netlify's global CDN edge cache.
- **Serverless Invocations:** Every single visit triggers a Netlify Functions / SSR execution, incurring function runtime costs and consuming execution time quota.
- **Time to First Byte (TTFB):** Increases from ~15–30ms (static edge CDN hit) to ~120–250ms (serverless cold/warm function execution).

### 3. Proposed Architectural Options & Tradeoffs

| Option | Architecture | Netlify CDN Caching | Flash of Incorrect Theme (FOUC) | CSP Nonce & Strict Security | Cumulative Layout Shift (CLS) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Option 1: Blocking Inline Script with Hashes (Recommended)** | Remove `cookies()` & `headers()` from `layout.tsx`. Pages become static (`○`). Inject a tiny blocking inline script (`THEME_INIT_SCRIPT`) in `<head>` that reads `tl_theme` from `document.cookie` / `localStorage` and adds `.dark` before first paint. Add the script's SHA-256 hash (or strict-dynamic) to the CSP in `middleware.ts` instead of per-request random nonces for static pages. | **100% Static CDN Edge Hit** (0ms function invocation for marketing pages) | **Zero Flash** (Script executes synchronously in `<head>` before browser paints) | **Preserved** (CSP allows exact script SHA-256 hash or hash-based CSP) | **Zero CLS** (Color tokens evaluate before DOM renders) |
| **Option 2: Small Client Island with Cookie / LocalStorage** | Remove `cookies()` from layout; mount `ThemeProvider` as a client component that inspects theme on mount (`useEffect`). | **100% Static CDN Edge Hit** | **Noticeable White Flash** on dark mode reload until hydration finishes | **Preserved** (No layout nonces needed) | **Zero CLS** (Only colors switch, layout geometry untouched) |
| **Option 3: Route-Group Isolation (`(marketing)` vs `(app)`)** | Create two root layouts: static routes (`(marketing)`) use Option 1, while authenticated dashboards (`(app)`) keep server-side `cookies()` and dynamic SSR. | **Static for Public; Dynamic for Admin/Portal** | **Zero Flash** across all routes | **Preserved** | **Zero CLS** |

*Status: Awaiting owner review and decision before modifying code.*
