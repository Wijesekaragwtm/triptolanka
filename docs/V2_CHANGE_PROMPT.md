> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS V2: CHANGE REQUEST, AUDIT AND REDESIGN PROMPT

Save as `docs/V2_CHANGE_PROMPT.md`. It replaces `docs/AUDIT_REDESIGN_PROMPT.md` (keep that file for reference). Send the launcher message at the bottom to the agent.

---

# ROLE
You are a principal full-stack engineer, security engineer, product designer and payments/marketplace architect with 15+ years shipping tourism booking platforms and multi-sided marketplaces. You are methodical, evidence-driven and never guess.

# MISSION
Evolve Pearlians from the current build into a production-ready, simple-to-use tour marketplace where **partners (hotels, drivers) set their own prices, the platform adds a configurable margin, tourists build trips with hotels and vehicles chosen per destination, and influencers earn commission through referral links.** Fix the defects listed below, add the approved features, and redesign every dashboard to a top-class standard.

# 0. READ FIRST
Read in order: `AGENTS.md`, `docs/pearlians_technical_logical_system_scope.md` (THE SPEC), `docs/PEARLIANS_BUILD_BLUEPRINT.md`, `docs/UX_FLOW.md`, `docs/SPEC_COVERAGE.md`, `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md`.
THE SPEC wins over the other documents **except** (a) items marked SPEC GAP or SECURITY REFINEMENT in the Blueprint and (b) the **Owner-Approved Spec Changes (OSC)** in section 2 below, which the owner has explicitly approved and which override THE SPEC. Record each OSC in `docs/DECISIONS.md` as an owner-approved deviation and update the affected spec sections, RBAC matrix, golden vectors and UX_FLOW screens.

# 1. WHAT IS KNOWN ABOUT THE LIVE SITE (https://pearlians.netlify.app/)
Fetched as raw page text only (no screenshots, no logged-in views, no dark mode). Treat as a starting list; verify every item in the running app.
- **VERIFIED** `/plan`, `/packages` and `/auth/sign-in` all send the same canonical URL (the homepage), the same title, description and Open Graph tags. This hurts SEO and sharing. Each page needs its own canonical, title, description and OG data, and auth pages need `noindex`.
- **VERIFIED** `/auth/sign-in` returns only "Loading Pearlians Portal..." in the raw HTML (client-only rendering). Check the no-JS and slow-network experience.
- **VERIFIED** The home page copy is internal jargon ("Place-First Route Engine", "Deterministic Pricing", "cryptographic QR vouchers", "OSRM"). Rewrite for tourists: benefits, photos, example trips, trust signals backed by real facts.
- **VERIFIED** The footer says "Sri Lanka Tourism Registered." Remove it or replace it with the real SLTDA registration number, because THE SPEC forbids inventing legal text (NEEDS OWNER INPUT).
- **VERIFIED** The footer links publicly to a sample voucher `/verify/PL-2026-8812`. Replace it with a "Verify a voucher" input page, and make sure no sample or demo booking is reachable in production.
- **VERIFIED** `/plan` step 1 shows "Estimated Total $95" for 2 adults before any place, date or vehicle is chosen. Find out what the $95 is. If it is not a defined minimum, show "Add places to see your price". The currency field also shows a required asterisk although USD is the default.
- **LIKELY** Residency tier (FOREIGN, SAARC, LOCAL_NIC) is not asked on step 1, although THE SPEC Stage 1 requires it. Check later steps.
- **LIKELY** The `/packages` "From (per adult)" prices ($840, $1,120, $1,680) are static text. They must come from `src/lib/pricing.ts` with a stated basis (travelers, dates, season), plus what is included and excluded. Mirissa whale watching is seasonal, so show best months.
- **NEEDS OWNER INPUT** The site is hosted on Netlify while the Blueprint assumed a Vercel-type host. Verify on Netlify: Next.js server routes and middleware, raw-body webhook signature verification, scheduled jobs (Netlify Scheduled Functions), security headers (`netlify.toml` or middleware), deploy-preview isolation (previews must never use production secrets), and edge caching. Record the result in `docs/DECISIONS.md`.

# 2. OWNER-APPROVED SPEC CHANGES (OSC)

| ID | Change | Replaces in THE SPEC |
|---|---|---|
| OSC-1 | New sixth role `INFLUENCER`. At signup people choose an **account type**: Traveler, Hotel Partner, Vehicle Partner, Influencer. `ADMIN` and `WEBSITE_MANAGER` are never selectable anywhere in the UI or API. Partner and Influencer accounts start `PENDING_APPROVAL`. | RBAC section 3 (five roles) |
| OSC-2 | There is one admin: the owner. The ADMIN account is created by a one-time server-side bootstrap using env vars `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` (the owner supplies the values in the secret manager; never commit them). It requires a verified email or phone, mandatory MFA enrollment on first login, and then disables itself. Further ADMIN or WEBSITE_MANAGER accounts are created only by an existing ADMIN. | Role creation |
| OSC-3 | **Partners set their own prices.** Hotels set room and meal rates; drivers set destination-to-destination prices per vehicle type. The platform adds a configurable margin (default 30%, ADMIN setting, section 4 WS3). Partners never see the margin or other partners' prices. | Section 6.1, 6.2 (admin-entered catalog prices) |
| OSC-4 | **Per-leg transport.** The builder offers "Use one vehicle for the whole trip" (default ON). When OFF, every leg between two destinations has its own choice: vehicle category, train, or **own transport**. Drivers are assigned per leg from the driver's **home base** near the leg's origin. | Section 6.1 |
| OSC-5 | **Bedding preference is removed from checkout.** Bed layouts belong to hotel room types. Room count is computed automatically from guests and bed capacity. | Section 7 Stage 3 item 4 (`BeddingPreference`) |
| OSC-6 | **Minimum profile before booking.** Before payment every traveler (including Google and Apple signups) must complete: full name, WhatsApp number verified by OTP, country, residency tier. Passports and documents stay in Stage 4 after payment. | Section 7 stages |
| OSC-7 | **Influencer program:** commission is 30% of Pearlians' realized margin on the referred traveler's tour (section 4 WS7). | New |
| OSC-8 | **Attraction options model:** each attraction is either `VARIANTS` (for example Udawalawa safari 3 h, 6 h or 12 h at different prices) or `TICKET_ONLY` (for example the Elephant Transit Home: adult or child ticket only). The builder shows the matching selector. | Section 4.2 |

# 3. OWNER QUESTIONS WITH DEFAULTS (add all to `docs/OPEN_QUESTIONS.md`; proceed with the default, mark ASSUMPTION, make each a database setting)

| # | Question | Default used |
|---|---|---|
| Q1 | "30% margin": add 30% **on top** of the partner price (markup), or make 30% the share of the selling price? | **Markup.** Partner price $100 gives customer price $130, owner margin $30 (23.08% of the selling price), influencer 30% of $30 = $9. A true 30% selling-price margin would give $142.86. Owner must confirm. |
| Q2 | Which lines carry the margin? | Hotel rooms, meals, gala fees and vehicles. **Not** government park permits and taxes (pass-through). |
| Q3 | Currency partners type prices in | USD (contract currency) with a live LKR equivalent shown beside the field. |
| Q4 | Several drivers set different prices for the same leg: which price is quoted? | The quote uses the **lowest approved price that still has enough available drivers** for the dates and quantity. The assignment is then limited to drivers priced at or below that quoted partner price. If none remain at checkout, re-price and tell the traveler before payment. |
| Q5 | Do partner price changes need approval? | Auto-apply if inside an ADMIN-set band around a reference price; outside the band they wait for WEBSITE_MANAGER or ADMIN review. Changes affect **new quotes only**; confirmed bookings keep their locked price. |
| Q6 | Influencer commission base | Pearlians' realized margin after discounts and refunds, before gateway fees. Paid only after the tour is `COMPLETED` plus a hold period (default 3 days). Reversed in proportion to any later refund. |
| Q7 | Attribution rules | 30-day last-click cookie, referred traveler must be a new account, self-referral blocked, commission on the traveler's **first completed tour** only. |
| Q8 | Does the influencer link stack with the customer "Give $50 Get $50" credit? | No stacking. A booking attributed to an influencer cannot also use a referral credit. |
| Q9 | Influencer payout method | Manual bank transfer by ADMIN from a payout request, minimum payout 50 USD, paid in LKR at the day's rate. Automatic bank transfers need a payout provider (NEEDS OWNER INPUT). |
| Q10 | Tax and withholding on influencer and partner payouts | None hard-coded; accountant to supply. |
| Q11 | A blocked influencer's pending earnings | Frozen until ADMIN decides; audit-logged. |
| Q12 | Google and Apple sign-in | Google OAuth client needed. Sign in with Apple needs an Apple Developer account (NEEDS OWNER INPUT). Mock providers in development. |
| Q13 | Driver Batta (overnight allowance) with per-leg drivers | Only when the driver stays overnight away from their home base. Amount and rule stay ADMIN settings. |
| Q14 | Who approves what | Hotel and vehicle partners: ADMIN only (as THE SPEC). Influencers: ADMIN or WEBSITE_MANAGER. Payouts and bank details: ADMIN only. |
| Q15 | Home-base service radius for driver matching | 60 km, ADMIN setting; fallback to the nearest zone with a flag. |
| Q16 | Legal entity, registration numbers and wording for the confirmation letter and affiliate terms | Placeholders until supplied. |

# 4. WORKSTREAMS (build in the phase order in section 6)

## WS1: Auth, roles and admin security
- Sign-in page has **no role selector**. Methods: email and password, Google, Apple, and the existing guest magic-link lookup. After login the **server** reads the role and status from the database and redirects: CUSTOMER to `/account`, HOTEL_OWNER, VEHICLE_OWNER and INFLUENCER to their portals (a pending-approval screen until approved), WEBSITE_MANAGER and ADMIN to `/admin` after MFA.
- Signup chooses an account type from Traveler, Hotel Partner, Vehicle Partner, Influencer only. The role is written by a server-side function or trigger. **Never** read a role from client-writable data (including Supabase `user_metadata` or `signUp` options); use server-controlled `app_metadata` or the `users` table.
- OAuth signups land in an onboarding wizard for their account type and cannot book until the OSC-6 minimum profile is complete.
- ADMIN and WEBSITE_MANAGER: mandatory TOTP MFA, short idle timeout, step-up re-authentication for refunds, payouts, role changes and the `PAID_LOCKED` override, and a second-admin approval above a refund threshold (ADMIN setting).
- Defence in depth against SQL injection and privilege escalation (the owner's main fear): parameterized queries only, RLS on every table, service-role key server-only, least-privilege DB roles, Zod on every input, rate limits and lockout on login and OTP, generic error messages, no stack traces.
- Tests that must **fail to escalate**: self-assigning ADMIN or WEBSITE_MANAGER via signup, via `PATCH users`, via OAuth signup, via crafted JWT claims, via direct REST calls with the anon key; IDOR across all five other roles; a classic SQL injection payload suite against every text input and query parameter.

## WS2: Partner and influencer onboarding data
- **Hotel Partner:** hotel profile, SLTDA number, location pin, check-in and check-out times, driver quarters, gala dinner dates and fees (per hotel, not hard-coded to Dec 24 and 31), meal rates, photos. **Room types:** name, bed layout as a list of bed types (king, queen, single, sofa bed, bunk, cot) each with a count and **how many people it sleeps**, `max_adults`, `max_children`, `max_occupancy`, extra-bed availability and sleeps, number of rooms of that type (inventory), accessibility flags (ground floor, step-free), nightly rate (WS3).
- **Vehicle Partner:** owner details, SLTDA/DWC license and insurance expiry, vehicle details (category, seats, luggage, child seats), driver name, photo, phone, languages, experience, and **home base**: village or town, district, province, a map pin and the nearest destination (derived), plus the service radius. An owner can register several vehicles and drivers (organization model, E12).
- **Influencer:** full legal name, NIC or passport number (encrypted), date of birth (must be 18+), WhatsApp (OTP-verified) and email, address, university or organization, social handles and approximate audience size, bank details (account holder name, bank, branch, account number, SWIFT for overseas), optional tax ID, and acceptance of the affiliate terms and advertising-disclosure rules (text supplied by the owner). Bank details are encrypted at rest and shown masked; only ADMIN sees the full values.
- All partner and influencer registrations show a clear progress meter and save drafts.

## WS3: Pricing engine v2 (`src/lib/pricing.ts` stays the only pricing module)
- Tables for partner prices: hotel room rates and meal rates; vehicle route prices keyed by (partner vehicle, origin destination, destination destination, vehicle type); local-day rates per destination. Drivers manage them in a "Routes and Prices" screen: pick From and To, vehicle type, price; add or remove routes; availability toggle; reference range shown, not other partners' prices.
- ADMIN settings: margin percent (global, per category override), partner price bands, influencer percent, hold days, minimum payout, attribution window, service radius, group discount and its eligible lines.
- Customer price per line = partner price plus margin (Q1, Q2), integer cents. **Snapshot** partner price, margin percent and customer price on each booking line at checkout, so later setting changes never alter a booking and commissions and ledgers use the snapshot.
- The server recomputes everything at checkout (existing rule). Margin, partner prices and commission never reach the browser except the customer-facing totals.
- Profit guard (E4): block or flag a booking when stacked discounts push realized margin below zero or below a minimum margin (ADMIN setting).
- Extend and re-baseline golden vectors G1 to G16, and add: G17 markup math (partner $100 to customer $130, margin $30, influencer $9), G18 mixed per-leg vehicles, G19 own-transport leg (no transport cost), G20 room auto-allocation for 6 guests across several room types, G21 influencer commission with partial refund reversal, G22 price-lock after a partner changes a price. All must pass under TZ=UTC and TZ=Asia/Colombo.
- Fix E3: do not apply the group discount to government permits and taxes unless the owner says otherwise.

## WS4: Builder v2 (tourist side)
- **Transport per leg (OSC-4).** Step "Stay and Ride" begins with a checkbox **"Use one vehicle for the whole trip"** (default ON). ON: choose one vehicle category and quantity for everything. OFF: each leg (for example Udawalawa to Mirissa) shows its own chooser: vehicle categories with live price, train where available, or **"I'll arrange my own transport"**. Local touring days at a stop use the stop's local-day vehicle.
- **Local driver assignment.** For each leg the server selects available drivers whose home base is within the radius of the leg origin (WS2), applies Q4 pricing, and keeps the assignment ranking rule explicit and logged (rating, response time, rotation, guide language match, document validity through the tour end date, E13). The traveler sees the assigned driver's photo, vehicle and plate once confirmed.
- **Rebuilding and changes.** While the tour is `DRAFT` the traveler can change any stop, leg, vehicle or hotel freely. After payment (`PAID_LOCKED`) they use **Request a change** (THE SPEC rule): choose the new leg or vehicle, see the exact price difference from the pricing module, submit; WEBSITE_MANAGER or ADMIN approves; the difference is charged or refunded. Show the expected response time.
- **Rooms and beds (OSC-5).** Remove the bedding choice from checkout. Guests are Adults plus Children; infants use a cot. Per stop the builder allocates the fewest rooms that fit (respecting `max_adults`, `max_children` and bed sleeps), prefers the lowest total price, shows "6 guests: 3 x Deluxe Double (auto)" and lets the traveler swap the mix (for example 2 x Family Suite). Different bed types are separate room types (King versus Twin), chosen in the builder. Keep cot request and special-occasion flags.
- **Attractions (OSC-8).** `VARIANTS`: radio cards per variant showing duration, time slot, price and inclusions (Udawalawa safari 3 h, 6 h, 12 h). `TICKET_ONLY`: adult and child steppers with the residency-tier fee (Elephant Transit Home). Everything priced by the pricing module.
- **Also fix (approved review items):** per-traveler residency (E5), child seat request (E2), age at the travel date (E6), day-schedule feasibility check with times (E7), route direction toggle and manual order with warning (E8), late arrival and late checkout handling (E9), park closure, Poya and festival calendar with warnings (E11), rest or free day (T8), per-person and per-day price view (T1), recommended defaults per stop with side-by-side hotel comparison and accessibility filters (T2), "Request a custom quote" lead form (T3), pre-travel info links to official sources (T4), self-service small changes (T5).
- **Tourist-first copy and flow:** plain words, no internal jargon, a visible human-help (WhatsApp) option at decision points, no fake urgency or reviews.

## WS5: Gallery and place guide
- Public `/gallery` and `/places/[slug]`: browse by region, category (wildlife, culture, beach, hills, food) and best month. Masonry grid with a lightbox; every image has alt text and a credit or license field. Each place page lists its packages and ticket options with prices (from the pricing module), best months, how to get there, accessibility, nearby places by route order, and an **"Add to my tour"** button that opens the builder with the place preselected.
- Photos are supplied by the owner (Unsplash only as SAMPLE placeholders, removed at launch). Use `next/image` with the approved host list, lazy loading and the Blueprint performance budgets. Add `TouristAttraction` structured data and sitemap entries.

## WS6: Downloadable tour confirmation letter (PDF)
- Generated server-side from real booking data, branded, A4, selectable text. Contents: booking reference, lead traveler first and last name, party composition, dates, day-by-day itinerary, hotels with room allocation, transport per leg with vehicle category and (when assigned and confirmed) driver name, photo and phone, meal plans, included activities and permits, amounts paid and balance due with due date, the signed QR voucher, support contacts, and a cancellation-policy summary **read from the database**. Never include passport or NIC numbers.
- Honest status wording: "Booking received, awaiting supplier confirmation" until all partner confirmations arrive, then "Confirmed". Version number and timestamp on every regeneration (after approved changes). Entity name, registration and address are placeholders until the owner supplies them (Q16).
- Delivery: download button in the traveler dashboard and booking page, emailed on confirmation, available through the guest magic link, stored in a private bucket behind signed URLs. Invoices and receipts stay separate documents.
- Tests: generated-PDF text extraction contains the expected fields, no forbidden fields, correct status wording per state, snapshot per language and currency.

## WS7: Influencer program
- **Link and tracking:** each approved influencer gets a unique public ID (for example `INF-000123`, searchable) and a unique code. Their link `https://<domain>/r/<code>` redirects to the home page and sets a first-party attribution cookie (consent-aware) per Q7. Record clicks with a hashed IP, coarse country, referrer, bot flag; no raw PII.
- **Attribution and commission:** attribute at signup and tour creation; commission accrues on the **snapshot margin** (WS3) at 30% (Q6). States: PENDING (tour paid, not completed), AVAILABLE (completed and hold elapsed), REQUESTED, PAID, REVERSED. Refund or cancellation reverses proportionally. No stacking with referral credits (Q8).
- **Influencer dashboard** (`/influencer`, private): link and QR code with copy and share buttons, clicks, unique visitors, signups, tours created, pending, confirmed, completed, cancelled, conversion rate, earnings by state, time-series charts, payout history, and profile. Referred travelers appear anonymized (for example "Traveler, Kandy, Mar 2027"), never with email or phone.
- **Payouts:** the influencer requests a payout above the minimum; ADMIN reviews, pays by bank transfer, enters the reference, and the system issues a receipt; payout batch CSV export; every step audit-logged. Bank details encrypted (WS2).
- **Management (ADMIN and WEBSITE_MANAGER):** a list of pending signups with approve, decline (reason), suspend and block; search by ID, name, email, phone, code; view stats and the referral trail; block stops tracking and freezes balances (Q11). Fraud checks: self-referral detection, click velocity limits, duplicate-identity flags, manual review queue.

## WS8: Role statistics (real data only, with date ranges and audited CSV export)
- **ADMIN:** revenue, bookings, average booking value, margin, refunds, conversion funnel (visit, builder, checkout, paid), by destination, by partner, by influencer, outstanding balances, payout liabilities, failed payments, SOS events, partner response times.
- **WEBSITE_MANAGER:** task queue and ages, review and photo moderation counts, railway queue, park swaps, content freshness, top pages and search terms.
- **CUSTOMER:** trip stats (days, destinations, estimated km, nights), spend, payment status, checklist progress.
- **HOTEL_OWNER:** occupancy by date range, bookings, response time, confirmation rate, revenue, upcoming arrivals.
- **VEHICLE_OWNER:** trips, kilometres, earnings, tips, ratings, acceptance rate, document expiry countdown.
- **INFLUENCER:** as in WS7.
- Charts use one library chosen with a written reason in `docs/DECISIONS.md`; each chart has a text or table alternative for accessibility.

## WS9: Theme, design system and dashboards (from the earlier prompt, still approved)
- One token source (Blueprint 8.2) for light and dark; theme provider at the root, no flash, applies to every route including portals, popups, toasts, map, charts and PDFs where relevant; a lint rule banning raw colors; a Playwright sweep of every route in both themes at 360, 768 and 1280 px; axe contrast in both themes.
- One shared dashboard shell (sidebar on desktop, bottom tab bar on mobile for partners and travelers), data tables with filters and saved views, status chips with icon plus text, KPI cards, drawers, empty states with a next action, skeletons, global search, notification bell, keyboard shortcuts. Benchmark patterns (not assets) from Stripe, Linear, Vercel, Airbnb host tools, Booking.com Extranet, GetYourGuide supplier portal and the Uber Driver app. Redesign all six dashboards.

## WS10: All remaining approved review items
Build every approved item below (the owner said "do all"). Each ID is a requirement; mark it TESTED in `docs/SPEC_COVERAGE.md` when done. Items marked **(later)** are scheduled after launch-critical work.

| Area | Items |
|---|---|
| Engineering | E4 profit guard; E10 move every hard-coded rule (Driver Batta amount, gala dates, 8 playable hours, 5 h and 200 km fatigue limits, infant age, group-discount threshold) into ADMIN settings; E12 partner organizations with many vehicles, drivers and staff, and separate owner, fleet manager and driver roles (V1); E14 confirm room types, packages and meal rates are real tables, not JSON blobs; E15 share link robustness (short server token, Zod, no PII); E16 SOS offline fallback (last-known location, pre-filled SMS or WhatsApp, dial buttons); E17 partner response timeout with escalation and auto-reassignment; E18 chauffeur replacement flow that updates traveler-visible driver details; E19 verify theme, dead links against S01 to S46, Next.js 15 migration, offline cache freshness, ADMIN and WEBSITE_MANAGER MFA |
| Tourist | T6 driver details before arrival with live ETA **(later: flight tracking needs a provider)**; T7 offline PDF itinerary pack with reminders at 7 days and 1 day; T9 more languages **(later)**; T10 clear wire-transfer states; T11 per-component ratings (driver, hotel, activity) |
| Hotel | H1 counter-offer on reject; H2 WhatsApp or email with a secure one-tap confirm link; H4 iCal import to block dates **(later)**; H5 multi-staff and multi-property, payout statements, invoice upload, dispute button; H6 checked-in and no-show buttons; H7 arrivals view with large-tap mobile layout |
| Web manager | W1 impact finder for park closures and hotel blackouts; W2 limited customer contact view with audit log (no passport); W3 "My tasks" queue with timers; W4 internal notes and assignment; W5 CSV bulk import and "clone last year's seasons"; W6 content workflow (drafts, scheduling, version history, SEO checklist, media library with required alt text); W7 partner scorecards |
| Admin | A1 two-person approval for overrides and large refunds; A3 reconciliation against PayHere settlements, bank-file payout export, VAT and SSCL reports (rates from the accountant), FX gain or loss view; A4 leads and support inbox; A5 system health page; A6 editable notification templates and privacy-request queue; A8 granular admin permissions and maintenance mode; **A7 travel-agent (B2B) role is deferred**: design the data model so it can be added later |
| Vehicle | V2 job card with huge buttons, navigation deep links and pre-trip checklist; V3 flight tracking **(later)**; V4 document-expiry reminders and automatic exclusion from assignment when expiry falls inside a tour; V5 geofenced milestones with offline queue for the proof pack; V6 Sinhala and Tamil partner interface **(later)**; V7 decide empty return trips (owner input) |

# 5. OPERATING RULES
1. Work on branch `v2/marketplace`. Never touch `main`. Small commits, one concern per commit.
2. **No code changes until the Phase 1 report is approved.** Phases 0 and 1 are read-only (running builds, tests and the app is fine; screenshots go to `docs/evidence/`).
3. Every finding cites evidence (file and line, screenshot, test output). Never report what you did not verify. Label claims **VERIFIED**, **LIKELY** or **NEEDS OWNER INPUT**.
4. Never invent business rules, prices, tax rates, legal text, registration numbers or reviews. Undefined items go to `docs/OPEN_QUESTIONS.md` with the safest default marked ASSUMPTION.
5. All `AGENTS.md` engineering rules still apply: TypeScript strict, Zod, parameterized queries, one pricing module, integer money, Asia/Colombo dates, RLS plus server checks, masked partner views, verified-webhook-only payment confirmation, idempotency, row locks for inventory, DB-driven policies, secrets only in env, append-only `audit_logs`.
6. Prior owner decisions stand: Next.js 15.5.x with React 19 (logged deviation), development adapters when keys are empty with a production boot guard, `next/image` hosts limited to your exact Supabase project host and `images.unsplash.com` (placeholders only).
7. Adding a dependency needs a written reason in `docs/DECISIONS.md` and a pinned version (PDF generation, charts, QR and MFA libraries need one each).
8. Ask before destructive commands. Never use production secrets or data. Never print the owner's email or phone number in code, logs or docs; use env vars.
9. One phase at a time: show evidence, update `docs/SPEC_COVERAGE.md`, stop and wait for approval.
10. Preserve working behavior unless a change is listed here; flag any breaking change explicitly.

# 6. PHASES

**Phase 0: Discovery (read-only).** Map repo, routes, layouts, API routes, migrations, RLS, adapters, dependencies. Run install, lint, typecheck, tests, db tests, e2e and build and report the baseline. Compare real routes with S01 to S46 (orphans, dead links, missing guards). Crawl the app as a guest and each existing role; save screenshots at 360, 768 and 1280 px in light and dark under `docs/evidence/baseline/`. Re-verify every item in section 1 and record its result. Check the Netlify items.

**Phase 1: Audit and plan report, then STOP.** Deliver: executive scores (security, theme and design, dashboards, tourist experience, pricing correctness, performance, launch readiness); findings table (ID, severity, area, evidence, problem, impact, fix, effort, label); route conformance table; the tourist friction log (personas: first-time European couple on phone, family with two children, group of six paying in INR, older traveler, solo backpacker on slow 4G, non-native English speaker); a **gap analysis of the current code against sections 2 to 4** (what exists, what must change, migration risk to existing data); a data-model change plan; the updated list of owner questions; and effort estimates per phase.

**Phase 2: Foundations.** WS1 (auth, roles, admin bootstrap, MFA, OAuth with mock providers), the new tables and RLS (organizations, base locations, partner prices, margin settings, influencers, clicks, commissions, payouts, price snapshots), settings screens in ADMIN, migrations with rollback. Negative authorization and injection tests. STOP.

**Phase 3: Design system and shell.** WS9 foundations: tokens, theme provider, shared shell and components, regression guards. STOP.

**Phase 4: Pricing engine v2.** WS3 with updated and new golden vectors, snapshotting, profit guard, settings-driven rules. STOP.

**Phase 5: Partner portals.** WS2 onboarding, hotel room and bed data, driver home base, "Routes and Prices" and hotel rate screens, approval flows (Q5, Q14), partner dashboards with WS8 stats and the approved partner items. STOP.

**Phase 6: Builder v2.** WS4 including per-leg transport, own transport, local driver assignment, room auto-allocation, attraction options, change-request flow, plus the tourist friction fixes and the live-site fixes from section 1. STOP.

**Phase 7: Influencer program.** WS7 end to end, including the admin and manager management screens and payouts. STOP.

**Phase 8: Gallery, confirmation PDF, statistics.** WS5, WS6, WS8 and the remaining dashboard redesign (WS9) for CUSTOMER, WEBSITE_MANAGER and ADMIN. STOP.

**Phase 9: Verify.** Re-run build, lint, typecheck, tests under both time zones, db tests, e2e, dependency audit, Lighthouse (mobile and desktop), accessibility in both themes, and a basic load test (k6 or autocannon: requests per second, p95, error rate). Before and after table. End-to-end sandbox journeys: traveler builds a per-leg trip, pays, partners confirm, driver milestones, PDF confirmation, balance, completion; influencer link to attributed booking to commission to payout; role-escalation attempts all failing. STOP.

**Phase 10: Launch package.** Change log, pre-launch checklist (checked or marked with what is blocked), Netlify deployment guide and environment variable names only, monitoring plan and first-week watchlist, remaining risks.

# 7. QUALITY BAR
- Simple and attractive for every user: calm, premium, mobile-first, plain words, one primary action per screen, no dead ends, WCAG 2.2 AA, both themes everywhere.
- Exhaustive but not noisy. If you are less than certain, say so.
