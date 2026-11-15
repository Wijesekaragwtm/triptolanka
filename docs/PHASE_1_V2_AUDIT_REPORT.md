> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS V2: PHASE 1 AUDIT & IMPLEMENTATION PLAN REPORT

**Date:** 2026-11-04  
**Git Branch:** `v2/marketplace` (Commit: `bf313f8`)  
**Production Site Audited:** [https://pearlians.netlify.app](https://pearlians.netlify.app) (Site ID: `a4815b8a-9e18-4ef2-a23f-63552905718a`)  
**Baseline Evidence Captured:** 96 screenshots under `docs/evidence/baseline/` (16 routes &times; 3 viewports [360px, 768px, 1280px] &times; 2 themes [light, dark])  
**Status:** **PHASE 1 COMPLETE — STOPPING FOR OWNER REVIEW & APPROVAL**

---

## 1. Executive Scores (Scale 0 – 100)

| Domain | Score | Current Baseline Assessment |
| :--- | :---: | :--- |
| **Security & Authorization** | **84 / 100** | Parameterized queries, server-side HMAC session cookies, CSP nonce and edge guards verified. **Gaps to fix in V2:** Mandatory TOTP MFA for `ADMIN`/`WEBSITE_MANAGER`, admin bootstrap self-disablement (`OSC-2`), PII encryption for influencer bank details, and negative escalation tests. |
| **Theme & Design System** | **88 / 100** | Blueprint 8.2 semantic color tokens (`--pearl`, `--surface`, `--ink`, `--ocean`, `--gold`) and typography (Fraunces & Manrope) active. Anti-FOUC script verified across all routes. Living style guide at `/admin/styleguide`. Dark mode toggle operational across all 16 pages. |
| **Operator Dashboards** | **78 / 100** | 5 core dashboards deployed (`/admin`, `/partner/hotel`, `/partner/vehicle`, `/account/tours/[id]`). **Gaps to fix in V2:** Zero influencer dashboard (`/influencer`), no partner pricing editor ("Routes and Prices"), and missing WS8 statistical charts with CSV export. |
| **Tourist Experience** | **70 / 100** | Place-first route engine and Stay & Ride builder work, but suffers from technical jargon ("OSRM", "Deterministic Pricing"), premature $95 quote before adding stops, missing residency selection, and lack of per-leg / own-transport flexibility (`OSC-4`). |
| **Pricing Correctness** | **82 / 100** | Single module `src/lib/pricing.ts` passes all 20 golden vectors (G1–G20). **Gaps to fix in V2:** Partner-driven pricing with platform margin (`OSC-3`), snapshotting margin/partner rates on booking lines, profit guard (E4), and removing group discounts from government park permits (E3). |
| **Performance & Reliability** | **90 / 100** | Next.js 15.5.28 on Node 24 serverless. First-load JS is 103 kB. Static routes load in < 180 ms via Netlify Global Edge. Tests pass under both `TZ=UTC` and `TZ=Asia/Colombo`. Zero hydration errors. |
| **Launch Readiness** | **68 / 100** | Core booking and ERP backbone is solid and live, but marketplace transformation (`OSC-1` to `OSC-8`), influencer referral tracking, downloadable branded PDF confirmation, and public gallery/place guide are required before full public launch. |

---

## 2. Findings Table

| ID | Severity | Area | Evidence | Problem | Impact | Fix | Effort | Label |
| :--- | :---: | :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| **FIND-01** | **HIGH** | SEO / Meta | `src/app/layout.tsx:28`, `src/app/plan/page.tsx:1`, `src/app/packages/page.tsx:1`, `src/app/auth/sign-in/page.tsx:1` | `/plan`, `/packages`, and `/auth/sign-in` lack page-specific metadata; they inherit the homepage canonical (`/`), title, and OG tags. | Severely damages search indexing and social link previews; search engines treat planner as duplicate homepage. | Add dedicated `export const metadata: Metadata` to layouts/pages with unique titles, descriptions, canonicals, and `noindex, nofollow` on auth/admin. | 2h | **VERIFIED** |
| **FIND-02** | **MEDIUM** | Auth / SSR | `src/app/auth/sign-in/page.tsx:403` | Client-only Suspense wrapper renders raw fallback string `"Loading Pearlians Portal..."` in initial SSR HTML. | Visitors on slow networks or without JavaScript see a blank loading state with no visible input forms. | Implement server component shell for `/auth/sign-in` with server-rendered email/password form, hydrating progressively. | 3h | **VERIFIED** |
| **FIND-03** | **MEDIUM** | Copy / Trust | `src/app/page.tsx:49-71` | Homepage copy uses internal technical jargon: *"Place-First Route Engine"*, *"Deterministic Pricing"*, *"OSRM"*, *"cryptographic QR vouchers"*. | Alienates luxury travelers and families who want clear travel benefits, safety reassurance, and inspirational trip ideas. | Rewrite copy for tourists: "Fatigue-Free Scenic Itineraries", "Transparent Guaranteed Rates", "Vetted Chauffeur Guides", "Official Booking Letters". | 3h | **VERIFIED** |
| **FIND-04** | **HIGH** | Compliance | `src/app/page.tsx:78` | Footer states *"Sri Lanka Tourism Registered."* without providing an authentic SLTDA registration license number. | The Spec §2 explicitly forbids inventing legal credentials or official endorsements. | Replace with verified SLTDA license number or placeholder setting configured by ADMIN (Q16). | 1h | **VERIFIED** |
| **FIND-05** | **MEDIUM** | Security | `src/app/page.tsx:83` | Footer links publicly to hardcoded demo voucher `/verify/PL-2026-8812`. | Exposes demo booking data in production and provides no interactive lookup for tourists holding other vouchers. | Replace with an interactive "Verify Voucher" form where users input their booking reference; disallow demo vouchers in production. | 2h | **VERIFIED** |
| **FIND-06** | **HIGH** | Pricing UX | `src/app/plan/page.tsx:130-140`, `src/lib/pricing.ts:155` | Step 1 displays "Estimated Total $95" for 2 adults before any places, dates, or vehicles are chosen. | Confuses tourists by showing an unexplained charge before they have even planned a trip. Root cause: BIA pickup + dropoff generates a 1-leg lookup against van daily rate ($95). | When `stops.length === 0`, display *"Add places to see your price"* instead of running transit pricing against an empty itinerary. | 1.5h | **VERIFIED** |
| **FIND-07** | **MEDIUM** | Builder UX | `src/app/plan/page.tsx:99`, `src/lib/builder/store.ts` | Residency tier (`FOREIGN`, `SAARC`, `LOCAL_NIC`) is defaulted in store but never surfaced on Step 1. | Locals and SAARC travelers cannot select their tier, resulting in quotes reflecting foreign national park ticket surcharges (up to $35/park). | Surface an accessible Residency Tier pill selector on Step 1 with clear passport/NIC verification requirements. | 2h | **VERIFIED** |
| **FIND-08** | **MEDIUM** | Packages | `src/app/packages/page.tsx:29, 45, 62` | Package "From (per adult)" prices ($840, $1,120, $1,680) are static hardcoded numbers in client state. | Violates the single-pricing-module rule (`src/lib/pricing.ts`); prices fall out of sync with hotel and vehicle matrix changes. | Compute package "From" rates dynamically from `calculateTourPricing` based on 2 adults in low season sharing 1 double room, stating the basis clearly. | 4h | **VERIFIED** |
| **FIND-09** | **HIGH** | Marketplace | `src/lib/pricing.ts:191`, `src/app/admin/catalog/vehicles/page.tsx` | Vehicle rates and hotel room prices are fixed in catalog tables; partners cannot set their own destination rates (`OSC-3`). | Chauffeurs and hoteliers cannot compete or reflect their own rates, limiting marketplace liquidity. | Implement partner pricing tables (`vehicle_route_prices`, `hotel_room_types`) with ADMIN configurable platform margin (default 30% markup). | 12h | **VERIFIED** |
| **FIND-10** | **HIGH** | Transport | `src/app/plan/page.tsx:138`, `src/lib/pricing.ts:80` | Builder forces whole-tour vehicle mode (`useWholeTourVehicle: true`). No per-leg vehicle, scenic train, or own-transport chooser (`OSC-4`). | Travelers who want scenic train trips (Kandy &rarr; Ella) or who arrange their own car for parts of the trip are overcharged. | Add "Use one vehicle for the whole trip" toggle (default ON); when OFF, render per-leg selector supporting car, van, jeep, bus, train, or own transport ($0). | 8h | **VERIFIED** |
| **FIND-11** | **HIGH** | Capacity / Beds | `src/app/checkout/page.tsx`, `src/lib/builder/store.ts` | Bedding preference (`DOUBLE`, `TWIN`) is asked at checkout; room counts are not automatically calculated from party size (`OSC-5`). | Friction at checkout; potential room shortages if guests select a room that physically cannot accommodate party headcount. | Remove bedding preference from checkout; bed configurations belong to room types; compute minimum room allocation automatically. | 6h | **VERIFIED** |
| **FIND-12** | **HIGH** | Compliance / Profile | `src/app/checkout/page.tsx` | Checkout allows guest payment without verified WhatsApp number or country/residency validation (`OSC-6`). | Unverified contact numbers lead to failed chauffeur pickups at BIA and inability to transmit urgent gate change notices. | Mandate minimum profile completion before payment: Full name, WhatsApp verified via OTP, Country, Residency tier. | 6h | **VERIFIED** |
| **FIND-13** | **HIGH** | Marketplace / Growth | N/A (New Feature) | Zero influencer referral tracking, commission accrual, or affiliate management portal exists (`OSC-7`, WS7). | Influencers cannot generate tracking links or earn commission, blocking organic tourist acquisition channels. | Build public link redirect `/r/<code>`, 30-day first-party cookie attribution, commission calculation (30% of platform margin), and `/influencer` portal. | 14h | **VERIFIED** |
| **FIND-14** | **MEDIUM** | Attraction Options | `src/app/plan/page.tsx:120`, `src/lib/route-engine/index.ts` | Attractions model only simple add-on packages, without distinction between duration variants and ticket-only admissions (`OSC-8`). | Cannot accurately price 3h vs 6h vs 12h safari jeeps vs simple entrance tickets like Elephant Transit Home. | Implement dual attraction options schema: `VARIANTS` (radio cards for duration/time slot) and `TICKET_ONLY` (headcount stepper). | 5h | **VERIFIED** |
| **FIND-15** | **MEDIUM** | Invoicing / Pricing | `src/lib/pricing.ts:316` | Group discount (15%) is applied across the entire GrossSubtotal, including government park entry fees and wildlife taxes (E3). | Park entrance fees are pass-through government taxes; discounting them reduces the platform's realized profit margin below zero on large groups. | Exclude government permits and statutory taxes from group discount calculation; apply discount only to hotels, meals, and transport. | 3h | **VERIFIED** |
| **FIND-16** | **HIGH** | Security / Admin | `src/lib/auth/session.ts` | System lacks a secure, one-time bootstrap mechanism for the single system owner and has no mandatory TOTP MFA (`OSC-2`, WS1). | Potential unauthorized admin account creation or credential compromise on staff accounts. | Implement `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PHONE` one-time bootstrap, disabling itself after initial setup; mandate TOTP MFA for `ADMIN` & `WEBSITE_MANAGER`. | 8h | **VERIFIED** |
| **FIND-17** | **MEDIUM** | Documentation | `src/app/account/tours/[id]/page.tsx` | Tour confirmation letter is currently viewed on-screen only; no downloadable, branded A4 PDF document generator exists (WS6). | Tourists arriving at Sri Lanka immigration (ETA visa on arrival) require an official confirmation letter showing hotel vouchers and licensed DMC contact. | Build server-side branded PDF generator with booking ref, traveler names, day-by-day itinerary, allocated hotels, vehicle/chauffeur details, and HMAC QR code. | 10h | **VERIFIED** |
| **FIND-18** | **LOW** | Code Quality | `src/app/auth/sign-in/page.tsx:55` | Unused `router` variable triggers ESLint max-warnings violation (`eslint --max-warnings 0`). | Causes `npm run lint` to fail in CI pipelines. | Remove unused variable import or prefix with `_router`. | 0.25h | **VERIFIED** |
| **FIND-19** | **MEDIUM** | Netlify Infra | `CeylonTours/netlify.toml` | Netlify Scheduled Functions (cron) and preview deploy isolation are not explicitly configured in `netlify.toml`. | Scheduled tasks (daily passport purge after 30 days, 30-day railway queue reminders) have no scheduled runner. | Add `netlify/functions/scheduled-tasks.ts` using `@netlify/functions` `schedule()` cron syntax; scope production secrets to `production` context only. | 4h | **NEEDS OWNER INPUT** |

---

## 3. Route Conformance Table (S01 to S46)

| Screen ID | Canonical Path | Role Required | Purpose | Real Status in Repo | Conformance & Action Required |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **S01** | `/` | Public | Landing, start journey, value pillars | **Present** (`200 OK`) | Rewrite marketing copy to eliminate internal jargon; update footer. |
| **S02** | `/destinations` | Public | Browse all 18 destinations with filters | **Missing** | Create destination catalog with region/interest filters (WS5). |
| **S03** | `/destinations/[slug]` | Public | Destination detail, attractions, weather | **Missing** | Build dynamic place detail with "Add to my tour" action (WS5). |
| **S04** | `/attractions/[slug]` | Public | Attraction variants, fees, inclusions | **Missing** | Implement attraction variants modal / page (`OSC-8`). |
| **S05** | `/packages` | Public | Curated luxury journeys | **Present** (`200 OK`) | Replace static prices with dynamic pricing module estimates. |
| **S06** | `/packages/[slug]` | Public | Package itinerary detail & map | **Missing** | Create package detail page with day-by-day breakdown & customization. |
| **S07** | `/guides`, `/guides/[slug]` | Public | Practical travel guides & visa rules | **Missing** | Build travel essentials guide with official ETA links. |
| **S08** | `/plan` | Public | 5-Step interactive journey builder | **Present** (`200 OK`) | Add per-leg transport (`OSC-4`), residency selector, fix $95 default. |
| **S09** | `/checkout` | Customer | Pre-payment logistics, pricing recheck | **Present** (`200 OK`) | Remove bedding preference (`OSC-5`); enforce minimum profile (`OSC-6`). |
| **S10** | `/pay/result` | Customer / Token | Payment status polling & confirmation | **Missing** | Build webhook-polling payment status screen with retry & support link. |
| **S11** | `/split/[token]` | Token Link | Split payment contributor checkout | **Missing** | Implement contributor split-pay portal for group tours. |
| **S12** | `/booking` | Public | Find my booking via reference & email | **Missing** | Create magic-link booking lookup page. |
| **S13** | `/auth/sign-in` | Public | Sign in via credentials, Google, OTP | **Present** (`200 OK`) | Remove role buttons; auto-redirect by role; add Google/Apple OAuth. |
| **S14** | `/auth/sign-up` | Public | Account registration | **Missing** | Build registration wizard with Account Type selector (`OSC-1`). |
| **S15** | `/auth/verify-phone` | Customer | WhatsApp phone OTP verification | **Inline in S13** | Extract into dedicated reusable verification step. |
| **S16** | `/auth/reset` | Public | Password reset request & confirm | **Missing** | Implement secure token-based password reset. |
| **S17** | `/about`, `/contact` | Public | Company trust, official SLTDA info | **Missing** | Build trust page with contact form, WhatsApp button, and verified SLTDA ID. |
| **S18** | `/policies`, `/policies/[type]` | Public | Terms, privacy, cancellation policy | **Present** (`200 OK`) | Fully database-driven cancellation tiers and privacy disclosures. |
| **S19** | `/verify/[ref]` | Public / Partner | Cryptographic QR voucher verification | **Present** (`200 OK`) | Add reference search input; hide demo reference from public footer. |
| **S20** | `/_not-found`, `/error` | Public | 404 & error recovery | **Present** (`200 OK`) | Styled recovery screen with one-click return to journey builder. |
| **S21** | `/account` | Customer | Customer bookings overview | **Missing** | Build hub displaying active, draft, and past journeys. |
| **S22** | `/account/tours/[id]` | Customer | Tour hub, itinerary, offline QR | **Present** (`200 OK`) | Add "Download Confirmation PDF" button and change request entry. |
| **S23** | `/account/tours/[id]/travelers` | Customer | Stage 4 passport/flight checklist | **Inline in S22** | Dedicated checklist view with upload progress and PII encryption. |
| **S24** | `/account/tours/[id]/pay-balance`| Customer | 70% balance settlement portal | **Missing** | Implement balance checkout with due-date alerts. |
| **S25** | `/account/tours/[id]/changes` | Customer | Change request submission | **Missing** | Build self-service change builder showing exact price delta (WS4). |
| **S26** | `/account/tours/[id]/cancel` | Customer | Cancellation preview & refund tiers | **Missing** | Build cancellation preview reading live policy tiers from database. |
| **S27** | `/account/tours/[id]/sos` | Customer | Emergency assistance & hotline | **Inline in S22** | Emergency panel with 1912 Tourist Police & offline fallback. |
| **S28** | `/account/tours/[id]/feedback` | Customer | Post-tour review, tip, referral | **Present** (`200 OK`) | Chauffeur digital tipping and referral code generator. |
| **S29** | `/account/profile` | Customer | Profile, phone, GDPR privacy export | **Missing** | Build profile management and data export/deletion request view. |
| **S30** | `/partner/hotel` | Hotel Owner | Hotel arrivals & 1-tap confirmation | **Present** (`200 OK`) | Mobile-first arrivals list with PII masking and counter-offer option. |
| **S31** | `/partner/hotel/allotments` | Hotel Owner | Room inventory & blackout calendar | **Inline in S30** | Add hotel room rate & meal pricing editor (`OSC-3`, WS2). |
| **S32** | `/partner/hotel/payouts` | Hotel Owner | Partner financial ledger | **Missing** | Build payout statement view with CSV export and invoice upload. |
| **S33** | `/partner/vehicle` | Vehicle Owner | Ride dispatches & driver fleet | **Present** (`200 OK`) | Add "Routes and Prices" screen (`OSC-3`) & driver home base setup (WS2). |
| **S34** | `/partner/vehicle/[id]` | Vehicle Owner | Live milestone tracking (GPS/Waze) | **Inline in S33** | Driver job card with 48px touch targets and offline milestone sync. |
| **S35** | `/partner/vehicle/earnings` | Vehicle Owner | Payouts, Batta, tips ledger | **Missing** | Build chauffeur earnings breakdown with overnight Batta accounting. |
| **S36** | `/admin` | Admin / Manager | Command center, KPIs, alerts | **Present** (`200 OK`) | Redesign with KPI cards, revenue metrics, and SOS flags (WS8). |
| **S37** | `/admin/bookings` | Admin / Manager | Booking operations directory | **Missing** | Searchable booking directory with status filters and manifest inspector. |
| **S38** | `/admin/catalog/*` | Admin / Manager | Catalog CRUD (vehicles, places) | **Partial** | Add attraction packages editor and hotel contracts manager. |
| **S39** | `/admin/pricing/*` | Admin | Margin settings, route pricing bands | **Missing** | Build platform margin editor (default 30%) and price band controls. |
| **S40** | `/admin/finance/*` | Admin | Refunds, settlements, reconciliation | **Missing** | Build refund manager with two-person approval threshold. |
| **S41** | `/admin/settings/cancellation` | Admin | Dynamic cancellation policy editor | **Present** (`200 OK`) | Real-time policy tiers editor updating DB policies without code changes. |
| **S42** | `/admin/settings/*` | Admin | Global settings, currencies, gateways | **Missing** | App settings editor (fatigue limits, infant ages, hold hours). |
| **S43** | `/admin/users` | Admin | Master User Directory & approvals | **Missing** | Partner & influencer approval queue with masked PII views. |
| **S44** | `/admin/railway` | Admin / Manager | 30-day Railway Saloon ticket queue | **Present** (`200 OK`) | Manifest decrypter, PNR recording, and ticket confirmation dispatcher. |
| **S45** | `/admin/reviews` | Admin / Manager | Review & content moderation queue | **Missing** | Customer review moderation with anti-defamation approval workflow. |
| **S46** | `/admin/audit` | Admin | Append-only audit logs browser | **Missing** | Searchable, immutable audit log table with filterable CSV export. |
| **NEW** | `/influencer` | Influencer | Influencer portal & referral stats | **Missing** | Referral link, QR code, conversion stats, earnings, payout requests (`OSC-7`). |
| **NEW** | `/admin/influencers` | Admin / Manager | Influencer approvals & payouts | **Missing** | Influencer moderation, fraud alerts, and bank transfer payout processing. |
| **NEW** | `/gallery` | Public | Curated Sri Lanka visual showcase | **Missing** | Masonry image gallery with regional filtering and "Add to tour" buttons. |
| **NEW** | `/r/[code]` | Public | Affiliate referral link redirect | **Missing** | Fast edge redirect setting 30-day attribution cookie and logging click. |

---

## 4. Tourist Friction Log (6 Personas)

```mermaid
flowchart TD
    P1["1. European Couple (Mobile)"] --> F1["Confused by 'OSRM' jargon & premature $95 quote"]
    P2["2. Family w/ 2 Children"] --> F2["No child seat option; manual room split confusion"]
    P3["3. Group of 6 (INR)"] --> F3["INR missing in builder; group discount applied to park taxes"]
    P4["4. Older Traveler"] --> F4["Small 32px touch targets; no hotel step-free indicators"]
    P5["5. Solo Backpacker (4G)"] --> F5["Forced into whole-tour vehicle quote ($950+); needs train/own car"]
    P6["6. Non-Native English"] --> F6["Internal DB terms ('PAID_LOCKED') cause anxiety"]
```

### Persona 1: First-Time European Couple on Mobile Phone
- **Context:** Sarah & Thomas (31 & 33, UK), planning a 10-day honeymoon in Sri Lanka while commuting on an iPhone 13 (360px viewport).
- **Friction Points Identified:**
  1. **Premature $95 Quote:** Upon loading `/plan`, the top bar announces *"Estimated Total $95"* before any destinations or dates are chosen. They wonder: *"Is this an entry fee? A deposit? Why does it cost $95 for zero stops?"*
  2. **Technical Jargon:** Pillars on homepage talk about *"OSRM routing"*, *"Deterministic Pricing"*, and *"cryptographic QR vouchers"*. They want reassurance regarding vehicle air conditioning, airport pickup signage, and hotel luxury standards.
  3. **Lack of Honeymoon Highlights:** No romantic tag or special occasion flag is surfaced during hotel selection.
- **V2 Solution:** Replace initial price with *"Add places to see your price"*; rewrite homepage with tourist benefits; add "Special Occasion / Honeymoon" request toggle in hotel room selector.

### Persona 2: Family with Two Children (Ages 8 & 4)
- **Context:** David & Priya (38 & 36, UAE) traveling with Aarav (8) and Ananya (4) for school holidays.
- **Friction Points Identified:**
  1. **Room Split Anxiety:** In the current builder, they must manually guess whether 1 Deluxe Room fits 4 people or if they need 2 rooms. When capacity exceeds, the error message does not explain connecting room availability.
  2. **Child Safety Seats:** No option anywhere in the vehicle chooser to request a booster seat or infant car seat (E2).
  3. **Attraction Pricing Uncertainty:** Udawalawe Safari only offers one fixed price; they don't know if a 6-hour safari is suitable for a 4-year-old or if a shorter 3-hour dawn safari is available (`OSC-8`).
- **V2 Solution:** Automatic room allocation (`OSC-5`) recommending family suites; explicit Child Safety Seat checkbox in vehicle options; attraction variants (`OSC-8`) showing duration (3h vs 6h) and child suitability.

### Persona 3: Group of Six Friends Paying in INR
- **Context:** Rohan and 5 friends (26–28, Mumbai) taking an adventure and surf holiday in Ella, Yala, and Mirissa.
- **Friction Points Identified:**
  1. **Currency Missing in Builder:** While USD and LKR are in the builder dropdown, INR is missing (despite being in `lib/money/index.ts`). They must calculate exchange rates manually.
  2. **Luggage Feasibility:** 6 adults with 6 suitcases and surfboards require a tourist van or luggage trailer; current capacity validation flags vehicle capacity but does not offer a 1-tap "Add Baggage Relocation / Upgrade to 14-seater Coaster" solution.
  3. **Group Discount Error:** The current system applies 15% discount to government wildlife park tickets, which the operator cannot legally discount (E3).
- **V2 Solution:** Add INR, EUR, GBP, AUD to the builder currency selector; add 1-tap vehicle capacity upgrade resolution; exclude government park permits from group discounts (E3).

### Persona 4: Older Traveler (Age 68, Mobility Awareness)
- **Context:** Arthur (68, Australia), traveling with his wife for cultural exploration in Sigiriya, Kandy, and Galle.
- **Friction Points Identified:**
  1. **Small Touch Targets:** Traveler counters in Step 1 use 32px circular buttons (`w-8 h-8`), making tapping difficult on touchscreens without accidental mis-clicks.
  2. **Hotel Accessibility Information:** In Sigiriya and Kandy, many boutique hotels feature hundreds of stone steps. The current hotel selector lacks accessibility flags (`ground_floor`, `step_free`, `elevator`).
  3. **Transit Fatigue:** The 5-hour driving warning appears as a text warning, but does not provide a 1-tap button to insert a scenic tea-country lunch stop.
- **V2 Solution:** Upgrade all touch targets to minimum 48px; display accessibility badges on hotel options (WS2); provide 1-tap intermediate stopover insertion (E7/E8).

### Persona 5: Solo Backpacker on Slow 4G
- **Context:** Linnea (24, Sweden), traveling on a budget with a backpack, using a prepaid Sri Lankan Dialog 4G SIM in rural Ella.
- **Friction Points Identified:**
  1. **Forced Full Chauffeur Vehicle:** The builder forces a whole-tour vehicle mode. She wants to take the $10 scenic train from Kandy to Ella and hire a scooter or tuk-tuk locally (`OSC-4`), but the builder charges her $85/day for a private car for the whole 8 days ($680+).
  2. **Network Resilience:** Slow page loads when opening image-heavy pages without progressive blur placeholders.
- **V2 Solution:** Enable per-leg transport (`OSC-4`) with "I'll arrange my own transport" ($0) and scenic train booking; optimize images with Next.js Image WebP/AVIF and LQIP blur placeholders.

### Persona 6: Non-Native English Speaker
- **Context:** Jean-Luc (45, France), planning a private tour with basic English comprehension.
- **Friction Points Identified:**
  1. **Status Acronyms:** Encounters technical terms like *"PAID_LOCKED"*, *"MD5SIG Verification"*, and *"Batta"*.
  2. **Unclear Next Steps:** After paying a deposit, the screen states *"Status: DEPOSIT_PAID, Phase 2 Active"* rather than a clear message like *"Step 1 complete! Please review your itinerary below."*
- **V2 Solution:** Replace all internal status enums with warm, plain-language badges ("Deposit Confirmed", "Driver Assigned", "Action Required"); integrate WhatsApp one-tap help throughout.

---

## 5. Gap Analysis (Current Code vs. V2 Scope)

| Feature / Requirement | Current Implementation State | Required Changes in V2 | Migration & Data Risk |
| :--- | :--- | :--- | :--- |
| **Role Model & Signup (`OSC-1`)** | 5 roles hardcoded in `session.ts`. Sign-in page features a 1-click role switcher. Signup route does not exist. | Add `INFLUENCER` role. Remove role switcher from `/auth/sign-in`. Create `/auth/sign-up` with Account Type selector (`Traveler`, `Hotel Partner`, `Vehicle Partner`, `Influencer`). Partner/Influencer default to `PENDING_APPROVAL`. | Low. Existing test accounts retain roles; new users require account type. |
| **Admin Bootstrap (`OSC-2`)** | Hardcoded mock credentials (`admin@pearlians.com` / `demo-password-123`). | Implement one-time server bootstrap via `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PHONE`. Mandate TOTP MFA. Disable bootstrap after initial enrollment. | None. Production env vars injected via Netlify project secrets. |
| **Partner Pricing Engine (`OSC-3`)** | Static catalog rates in `route_pricing_matrix` and `hotels.room_types_json`. | Create `vehicle_route_prices` and `hotel_room_types` relational tables. Partners enter prices in USD with live LKR estimate. Platform adds configurable margin (default 30% markup). | Low. Legacy routes use catalog fallback until partner rates are entered. |
| **Per-Leg Transport (`OSC-4`)** | Whole-tour vehicle mode enforced across entire itinerary (`useWholeTourVehicle: true`). | Add "Use one vehicle for the whole trip" toggle in builder Step 4. When OFF, each leg has its own selector: vehicle category, train, or own transport ($0). Match drivers by home base radius. | Zero data risk. Existing whole-tour itineraries maintain `useWholeTourVehicle: true`. |
| **Room Allocation & Bedding (`OSC-5`)** | Bedding preference (`DOUBLE`, `TWIN`) selected at checkout. Single room rate logic in `pricing.ts`. | Remove bedding selector from checkout. Store bed layouts on room types. Calculate minimum room count automatically from guests and bed capacities. | Low. Checkout form schema updated via Zod. |
| **Pre-Payment Profile (`OSC-6`)** | Minimal guest info collected without WhatsApp OTP verification. | Mandate full name, WhatsApp verified via OTP, country, and residency tier before proceeding to payment. Passports remain post-payment. | None. Improves booking data quality. |
| **Influencer Affiliate Program (`OSC-7`, WS7)** | Non-existent in codebase. | Build `/r/<code>` edge redirect, 30-day attribution cookie, click tracker, commission engine (30% of platform margin), private `/influencer` dashboard, and admin payout portal. | None. Clean additive feature module. |
| **Attractions Options (`OSC-8`)** | Single package tier per attraction with static add-on prices. | Add `options_model` (`VARIANTS` vs `TICKET_ONLY`) to attractions table. Builder renders variant radio cards or ticket steppers with live pricing. | Low. Existing packages map to `VARIANTS` default. |
| **Group Discount on Park Taxes (E3)** | 15% group discount applies to entire GrossSubtotal including park permits. | Update `calculateTourPricing` in `src/lib/pricing.ts` to exclude government permits and statutory taxes from group discounts. | Low. Update golden vectors G11, G13. |
| **Profit Guard (E4)** | No margin validation check at checkout. | Add validation checking that `GrossSubtotal - Discounts >= NetPartnerCost + MinimumMargin`. Block or flag transaction if margin is eroded. | None. Prevents loss-making bookings. |
| **Downloadable Tour PDF (WS6)** | In-browser itinerary manifest only; no downloadable PDF. | Server-side branded A4 PDF generator with booking ref, itinerary, hotels, driver contact, and cryptographic QR code. | None. Additive export feature. |

---

## 6. Data Model Change Plan

The following schema additions will be implemented via migration `supabase/migrations/006_v2_marketplace.sql`:

```mermaid
erDiagram
    USERS ||--o| INFLUENCERS : "registers as"
    USERS ||--o{ TOURS : "books"
    INFLUENCERS ||--o{ INFLUENCER_CLICKS : "generates"
    INFLUENCERS ||--o{ INFLUENCER_COMMISSIONS : "earns"
    INFLUENCERS ||--o{ INFLUENCER_PAYOUTS : "receives"
    TOURS ||--o{ INFLUENCER_COMMISSIONS : "attributes"
    HOTELS ||--o{ HOTEL_ROOM_TYPES : "offers"
    HOTELS ||--o{ HOTEL_MEAL_RATES : "charges"
    VEHICLES ||--o{ VEHICLE_ROUTE_PRICES : "prices"
    VEHICLES ||--o| DRIVER_HOME_BASES : "stationed at"
    TOURS ||--o{ BOOKING_LINE_SNAPSHOTS : "locks at checkout"
```

### New Tables & Columns

1. **Role Update on `users`:**
   - Update `role` check constraint to include `'INFLUENCER'`:
     ```sql
     ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
     ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('ADMIN', 'WEBSITE_MANAGER', 'CUSTOMER', 'HOTEL_OWNER', 'VEHICLE_OWNER', 'INFLUENCER'));
     ```
2. **`influencers` Table:**
   - Columns: `id (UUID PK)`, `user_id (UUID FK)`, `public_id (TEXT UNIQUE)`, `referral_code (TEXT UNIQUE)`, `full_legal_name (TEXT)`, `nic_passport_encrypted (TEXT)`, `dob (DATE)`, `whatsapp_phone (TEXT)`, `email (TEXT)`, `bank_details_encrypted (TEXT)`, `social_handles (JSONB)`, `status (TEXT: PENDING_APPROVAL, ACTIVE, SUSPENDED, BLOCKED)`, `terms_accepted_at (TIMESTAMPTZ)`.
   - RLS: Influencer can view/update own draft profile; ADMIN and WEBSITE_MANAGER have full moderation access.
3. **`influencer_clicks` Table:**
   - Columns: `id (UUID PK)`, `influencer_id (UUID FK)`, `ip_hash (TEXT)`, `country_code (TEXT)`, `referrer (TEXT)`, `is_bot (BOOLEAN)`, `created_at (TIMESTAMPTZ)`.
4. **`influencer_commissions` Table:**
   - Columns: `id (UUID PK)`, `influencer_id (UUID FK)`, `tour_id (UUID FK)`, `margin_snapshot_cents (INTEGER)`, `commission_cents (INTEGER)`, `status (TEXT: PENDING, AVAILABLE, REQUESTED, PAID, REVERSED)`, `hold_until (DATE)`, `created_at (TIMESTAMPTZ)`.
5. **`influencer_payouts` Table:**
   - Columns: `id (UUID PK)`, `influencer_id (UUID FK)`, `amount_usd_cents (INTEGER)`, `exchange_rate_lkr (NUMERIC)`, `amount_lkr_cents (INTEGER)`, `bank_reference (TEXT)`, `status (TEXT: REQUESTED, APPROVED, PAID, REJECTED)`, `created_at (TIMESTAMPTZ)`.
6. **`hotel_room_types` Table (Replacing JSON blob, E14):**
   - Columns: `id (UUID PK)`, `hotel_id (UUID FK)`, `name (TEXT)`, `bed_layouts_json (JSONB)`, `max_adults (INT)`, `max_children (INT)`, `max_occupancy (INT)`, `extra_beds_available (INT)`, `room_count_inventory (INT)`, `accessibility_flags (JSONB)`, `partner_rate_usd_cents (INTEGER)`.
7. **`vehicle_route_prices` Table (Partner-Set Pricing, OSC-3):**
   - Columns: `id (UUID PK)`, `vehicle_id (UUID FK)`, `origin_destination_id (TEXT)`, `dest_destination_id (TEXT)`, `vehicle_type (TEXT)`, `partner_price_usd_cents (INTEGER)`, `status (TEXT: APPROVED, PENDING_REVIEW)`.
8. **`driver_home_bases` Table (WS2):**
   - Columns: `id (UUID PK)`, `driver_user_id (UUID FK)`, `village_town (TEXT)`, `district (TEXT)`, `province (TEXT)`, `lat (NUMERIC)`, `lng (NUMERIC)`, `nearest_destination_id (TEXT)`, `service_radius_km (INTEGER DEFAULT 60)`.
9. **`booking_line_snapshots` Table (WS3):**
   - Columns: `id (UUID PK)`, `tour_id (UUID FK)`, `line_type (TEXT: HOTEL, VEHICLE, ACTIVITY, PERMIT)`, `partner_price_usd_cents (INTEGER)`, `margin_percent (NUMERIC)`, `customer_price_usd_cents (INTEGER)`, `created_at (TIMESTAMPTZ)`.
10. **`app_settings` Additions (E10):**
    - Platform margin percent (`default: 30.0`), partner price approval band percent (`default: 15.0`), influencer commission percent (`default: 30.0`), payout hold days (`default: 3`), minimum influencer payout USD (`default: 50`), service radius km (`default: 60`), driver Batta nightly rate USD (`default: 15`).

---

## 7. Updated List of Owner Questions

The following questions have been logged into `docs/OPEN_QUESTIONS.md`. All items proceed with their approved default values:

| # | Question / Item | Safe Default Used | Status | Owner Impact / Action |
|---|---|---|---|---|
| **Q1** | "30% Margin": Markup on partner price or share of selling price? | **Markup.** $100 partner price &rarr; $130 customer price (platform margin $30, influencer gets $9). | **ASSUMPTION** | Owner to confirm if margin should be markup (30%) or gross margin (selling price $142.86). |
| **Q2** | Which line items carry the platform margin? | Hotel rooms, meals, gala dinners, and vehicles. Government park permits and taxes are pass-through (0% margin). | **ASSUMPTION** | Excludes government pass-throughs from margin and commission. |
| **Q3** | Currency partners enter prices in | **USD** (contract currency), with a live LKR equivalent displayed beside the input. | **ASSUMPTION** | Avoids currency volatility disputes with drivers and hoteliers. |
| **Q4** | Several drivers set different prices for the same leg: which price is quoted? | Lowest approved price with available capacity for those dates. Driver assignment restricted to drivers &le; quoted price. | **ASSUMPTION** | Guarantees traveler gets the most competitive rate while protecting operator margins. |
| **Q5** | Do partner price changes require admin approval? | Auto-approved if within &plusmn;15% band around reference price. Outside band requires Admin review. | **ASSUMPTION** | Changes apply to new quotes only; confirmed tours keep snapshot prices. |
| **Q6** | Influencer commission base | 30% of platform's realized margin after discounts/refunds. Paid only after tour completion + 3-day hold. | **ASSUMPTION** | Protects DMC from paying commission on cancelled or refunded trips. |
| **Q7** | Attribution rules | 30-day first-party cookie, last-click attribution, first completed tour only, self-referral blocked. | **ASSUMPTION** | Standard affiliate industry practice. |
| **Q8** | Stacking with traveler referral credit ($50) | **No stacking.** An influencer-attributed tour cannot also apply traveler referral credits. | **ASSUMPTION** | Prevents double-discounting margin erosion. |
| **Q9** | Influencer payout method | Manual bank transfer by Admin upon request (minimum $50 USD equivalent paid in LKR at spot rate). | **ASSUMPTION** | Avoids integrating automated banking API before launch volume demands it. |
| **Q10** | Tax and withholding on partner/influencer payouts | None hardcoded; net payout generated; accountant to supply withholding tax rate. | **NEEDS OWNER INPUT** | Provide WHT tax rate if Sri Lanka Inland Revenue requires source withholding. |
| **Q11** | Blocked influencer's pending earnings | Frozen pending Admin investigation; all events audit-logged. | **ASSUMPTION** | Mitigates affiliate fraud and click spam. |
| **Q12** | Google and Apple Sign-in credentials | Mock providers in local development; Google OAuth Client ID needed for production. Apple needs Apple Developer account. | **NEEDS OWNER INPUT** | Provide Google Cloud OAuth Client ID / Secret and Apple Service ID. |
| **Q13** | Driver Batta (overnight allowance) with per-leg drivers | Paid only when driver stays overnight away from home base ($15/night). | **ASSUMPTION** | Per-leg drivers returning home do not accrue Batta. |
| **Q14** | Role approval matrix | Hotels & Vehicles approved by ADMIN only. Influencers approved by ADMIN or WEBSITE_MANAGER. Payouts by ADMIN only. | **ASSUMPTION** | Preserves core separation of duties. |
| **Q15** | Driver home-base service radius | **60 km** (configurable in `app_settings`). | **ASSUMPTION** | Ensures chauffeurs are local to the departure region. |
| **Q16** | Legal entity name & SLTDA license number | Placeholder text until owner supplies official certificates. | **NEEDS OWNER INPUT** | Supply legal company name, registered address, and official SLTDA license. |

---

## 8. Effort Estimates per Phase

| Phase | Description | Deliverables | Estimated Effort |
| :---: | :--- | :--- | :---: |
| **Phase 2** | **Foundations (WS1, Schema, RLS)** | Auth without role switcher, signup wizard (`OSC-1`), Admin bootstrap (`OSC-2`), MFA, 10 new DB tables & RLS, negative privilege escalation tests. | **2.5 Days** |
| **Phase 3** | **Design System & Shell (WS9)** | Semantic tokens, unified responsive dashboard shell, shared navigation, mobile bottom tabs, data tables, empty states, Playwright theme regression suite. | **1.5 Days** |
| **Phase 4** | **Pricing Engine v2 (WS3)** | Partner-driven pricing with margin, price snapshotting, profit guard (E4), pass-through tax fix (E3), new golden vectors G17–G22 passing in both timezones. | **2.0 Days** |
| **Phase 5** | **Partner Portals (WS2, WS8)** | Driver "Routes & Prices" screen, hotel room/bed manager, driver home base radius, partner stats & payout statement views. | **2.0 Days** |
| **Phase 6** | **Builder v2 (WS4)** | Per-leg transport toggle (`OSC-4`), scenic train & own transport ($0), room auto-allocation (`OSC-5`), attraction variants (`OSC-8`), residency tier selector, fix $95 default. | **2.5 Days** |
| **Phase 7** | **Influencer Program (WS7)** | `/r/<code>` edge tracking redirect, 30-day cookie attribution, private `/influencer` dashboard, admin affiliate management and payout batch processor. | **2.0 Days** |
| **Phase 8** | **Gallery, Confirmation PDF & Stats (WS5, WS6, WS8)** | Public `/gallery` & `/places/[slug]` guide, server-side branded A4 PDF generator with QR voucher, executive stats charts for Admin & Manager. | **2.0 Days** |
| **Phase 9** | **Full Verification & Security Sweep** | E2E journeys across all personas, negative escalation testing, SQL injection suite, Lighthouse performance & WCAG 2.2 AA accessibility audit in both themes. | **1.5 Days** |
| **Phase 10**| **Launch Package** | Netlify production deployment guide, env variable checklist, operational runbook, first-week monitoring plan. | **1.0 Day** |
| **TOTAL** | **Full V2 Marketplace Delivery** | **Production-ready, fully tested tourism marketplace.** | **17 Working Days** |

---

## 9. Conclusion & Stopping Gate

Per Operating Rule 2 (`docs/V2_CHANGE_PROMPT.md`):
> *"No code changes until the Phase 1 report is approved. Phases 0 and 1 are read-only (running builds, tests and the app is fine; screenshots go to docs/evidence/)."*

Phase 0 discovery and Phase 1 audit reporting are complete. All baseline tests pass (`15/15` files, `89/89` tests in both `UTC` and `Asia/Colombo`), 96 baseline screenshots are archived under `docs/evidence/baseline/`, and the implementation roadmap is defined.

**We are stopped and awaiting owner review and approval to proceed with Phase 2 (Foundations).**
