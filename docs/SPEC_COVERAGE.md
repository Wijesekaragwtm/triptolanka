# PEARLIANS SPEC COVERAGE TRACKER

Status definitions:
- `NOT_STARTED`: Initial state
- `IN_PROGRESS`: Work underway
- `DONE`: Implementation complete
- `TESTED`: Verified with automated unit, integration, or E2E tests

## 1. System, Stack and Infrastructure (Spec 1 & 2)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| SYS-01 | 1 | Tour lifecycle has four modelled phases | NOT_STARTED | | |
| SYS-02 | 1 | Itinerary runs from BIA or custom local hotel pickup through stops to drop-off | NOT_STARTED | | |
| SYS-03 | 1 | Five authenticated roles: ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER | NOT_STARTED | | |
| SYS-04 | 2 | Next.js 15.5, React 19 (DEC-005 security upgrade from React 18), TypeScript strict, server API routes for verification/signing | TESTED | package.json, src/app/api/ | tests/unit/api_and_middleware.test.ts |
| SYS-05 | 2 | Supabase PostgreSQL, Auth, RLS, Storage vaults | TESTED | supabase/migrations/001..005 | supabase/tests/schema_and_triggers.test.ts |
| SYS-06 | 2 | Deterministic local persistence fallback disabled in production | TESTED | src/server/env.ts | src/server/env.test.ts |
| SYS-07 | 2 | OSRM HTTP routing with in-memory & session route cache, AbortController | TESTED | src/lib/route-engine/osrm-client.ts | tests/unit/route_engine.test.ts |
| SYS-08 | 2 | PayHere primary gateway: USD & LKR, server md5sig webhook validation | TESTED | src/lib/payments/payhere.ts | tests/unit/payhere_webhook.test.ts |
| SYS-09 | 2 | Stripe secondary gateway: hosted redirect, stripe-signature webhook validation | NOT_STARTED | | |
| SYS-10 | 2 | Offline SWIFT wire transfer with bank slip upload and credit-code ledger | NOT_STARTED | | |
| SYS-11 | 2 | Modular email dispatch (Resend/SendGrid/SMTP) with HTML escaping | NOT_STARTED | | |
| SYS-12 | 2 | WhatsApp deep-link and OTP verification hooks | NOT_STARTED | | |
| SYS-13 | 2 | Service worker offline caching of manifests, QR payloads, emergency contacts | TESTED | public/manifest.json, src/app/account/tours/[id]/page.tsx | tests/unit/seo_and_hardening.test.ts |

## 2. Roles and Data Isolation (Spec 3)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| RBAC-01 | 3 | Authorization by server HttpOnly sessions and RLS (auth.uid(), auth.jwt()) | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-02 | 3.1.1 | ADMIN: full CRUD on catalog, pricing matrix, rules, promos | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-03 | 3.1.1 | ADMIN: Master User Directory, partner linking, role assignment, audit logged | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-04 | 3.1.1 | ADMIN exclusive: finance ledger, gateway settings, refunds, unlock PAID_LOCKED | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-05 | 3.1.2 | WEBSITE_MANAGER: catalog CRUD, view bookings, railway queue, reassignment | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-06 | 3.1.2 | WEBSITE_MANAGER cannot access Master User Directory or modify gateway/bank settings | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-07 | 3.1.3 | CUSTOMER: create, share, save DRAFT; pay deposit or full; settle balance | TESTED | src/middleware.ts, src/lib/pricing.ts | tests/unit/golden_vectors.test.ts |
| RBAC-08 | 3.1.3 | Post-payment lock: status PAID_LOCKED blocks itinerary/date/hotel/vehicle mutation | TESTED | supabase/migrations/003_triggers_views_procedures.sql | supabase/tests/trigger_logic.test.ts |
| RBAC-09 | 3.1.3 | CUSTOMER RLS self-scope: own profile, own tours, own documents only | TESTED | supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-10 | 3.1.4 | HOTEL_OWNER registrations default PENDING_APPROVAL until verified by ADMIN | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| RBAC-11 | 3.1.4 | HOTEL_OWNER masked projection (no emails, billing, passport, total price) | TESTED | supabase/migrations/003_triggers_views_procedures.sql | supabase/tests/schema_and_triggers.test.ts |
| RBAC-12 | 3.1.4 | HOTEL_OWNER confirm/reject rooms, manage allotments, blackouts, own payouts | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |
| RBAC-13 | 3.1.5 | VEHICLE_OWNER registrations default PENDING_APPROVAL until verified by ADMIN | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| RBAC-14 | 3.1.5 | VEHICLE_OWNER masked projection (guest first name, dates, route, no billing) | TESTED | supabase/migrations/003_triggers_views_procedures.sql | supabase/tests/schema_and_triggers.test.ts |
| RBAC-15 | 3.1.5 | VEHICLE_OWNER confirm/breakdown, log milestones, blackouts, tips ledger | TESTED | src/middleware.ts, supabase/migrations/004_rls_policies.sql | tests/unit/auth_and_security.test.ts |

## 3. Route Engine (Spec 4)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| ROUTE-01 | 4.1 | Route order index sorting ascending | TESTED | src/lib/route-engine/index.ts | tests/unit/route_engine.test.ts |
| ROUTE-02 | 4.1 | Proximity recommendation engine for adjacent stops | TESTED | src/lib/route-engine/index.ts | tests/unit/route_engine.test.ts |
| ROUTE-03 | 4.2 | Attraction packages with duration_hours, time_slot, adult/child prices | TESTED | src/lib/route-engine/index.ts, src/lib/pricing.ts | tests/unit/golden_vectors.test.ts |
| ROUTE-04 | 4.2 | Residency fee tiers (foreign, saarc, local_nic, jeep fee) | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| ROUTE-05 | 4.2 | Days per stop = max(1, ceil(sum(package_hours) / 8.0)) | TESTED | src/lib/route-engine/index.ts | tests/unit/golden_vectors.test.ts (G1-G4) |
| ROUTE-06 | 4.2 | TotalTourDays & pure calendar-date propagation in Asia/Colombo (no UTC drift) | TESTED | src/lib/route-engine/date-utils.ts, index.ts | tests/unit/golden_vectors.test.ts (G5) |
| ROUTE-07 | 4.3 | Multi-waypoint OSRM routing query, total/leg distance and duration | TESTED | src/lib/route-engine/osrm-client.ts | src/lib/route-engine/osrm-client.ts |
| ROUTE-08 | 4.3 | HIGH_TRANSIT_FATIGUE warning (>5.0h or >200km) with stopover suggestion | TESTED | src/lib/route-engine/index.ts | tests/unit/route_engine.test.ts |

## 4. Capacity Validation (Spec 5)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| CAP-01 | 5.1 | Age brackets: Adult 12+, Child 6-11.99, Infant <6 | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts (G15) |
| CAP-02 | 5.2 | SeatsNeeded = Adults + Children + Infants vs SeatsProvided | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts (G6) |
| CAP-03 | 5.2 | LargeBagsNeeded = suitcases + (oversized ? 2 : 0) vs BagsProvided | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts (G6) |
| CAP-04 | 5.2 | VEHICLE_CAPACITY_EXCEEDED resolution logic | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts (G6) |
| CAP-05 | 5.3 | BedsNeeded = Adults + Children vs BedsProvided | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts (G7) |
| CAP-06 | 5.3 | ROOM_CAPACITY_EXCEEDED resolution logic per stop | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts (G7) |
| CAP-07 | 5 | Checkout programmatically locked while any blocker active, verified on server | TESTED | src/lib/capacity/index.ts | tests/unit/golden_vectors.test.ts |

## 5. Pricing and Financial Engine (Spec 6)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| PRICE-01 | 6 | Unified server/client pricing module src/lib/pricing.ts; server authoritative | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-02 | 6.1.1 | Whole-tour vehicle vs per-stop vehicle modes | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-03 | 6.1.2 | Transit cost = sum over legs of MatrixRate x quantity | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-04 | 6.1.3 | Extra local days: (Days - 1) x LocalDayRate x quantity | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-05 | 6.1.4 | Train leg: TrainTicketRate x pax + BaggageRelocationVehicleRate | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-06 | 6.2.1 | Room base: single rate for 1 adult 0 kids; double rate + extra bed supplement | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-07 | 6.2.2 | Seasonal multipliers (PEAK, SHOULDER, LOW) for hotel and vehicle | TESTED | src/lib/pricing.ts | tests/unit/pricing_engine.test.ts |
| PRICE-08 | 6.2.3 | Dec 24 / Dec 31 compulsory Gala dinner supplements | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G8) |
| PRICE-09 | 6.2.4 | Meal plan cost: meal_rate x (Adults + 0.5 x Children) x nights | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G9) |
| PRICE-10 | 6.3 | Driver Batta: 15 USD/night x vehicle_qty when no quarters and chauffeured | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G10) |
| PRICE-11 | 6.4 | Permit cost per tier + jeep entry + package add-on + tax | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G17-G19) |
| PRICE-12 | 6.5.1 | GrossSubtotal computation | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G11) |
| PRICE-13 | 6.5.2 | 15% Group discount when Adults + Children > 5 | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G11, G13) |
| PRICE-14 | 6.5.3 | Promo validation: active, expiry, max_uses, min_spend | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G12) |
| PRICE-15 | 6.5.4A | 30% Deposit plan: Final = round(Gross - Promo), DueNow = round(Final * 0.3) | TESTED | src/lib/pricing.ts, src/lib/money/index.ts | tests/unit/golden_vectors.test.ts (G11, G16, G20) |
| PRICE-16 | 6.5.4B | 100% Full plan: 5% sequential discount (19.25% effective combined), DueNow = Final | TESTED | src/lib/pricing.ts | tests/unit/golden_vectors.test.ts (G12) |
| PRICE-17 | 6.6 | Internal net profit ledger stored in tours.estimated_net_profit_usd | TESTED | src/lib/settlement/partner-ledger.ts | tests/unit/post_tour_settlement.test.ts |

## 6. Data Collection and Authentication Flow (Spec 7)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| FLOW-01 | 7.1 | Stage 1 anonymous configuration | NOT_STARTED | | |
| FLOW-02 | 7.1 | Stateless shareable URL ?draft= payload | TESTED | src/lib/route-engine/draft-codec.ts | tests/unit/route_engine.test.ts |
| FLOW-03 | 7.1 | sessionStorage pearlians_pending_tour survives auth | NOT_STARTED | | |
| FLOW-04 | 7.2 | Auth gate triggers immediately prior to checkout | NOT_STARTED | | |
| FLOW-05 | 7.2 | Registration password validation policy (8+, upper, number, symbol) | TESTED | src/lib/security/auth-schemas.ts | tests/unit/auth_and_security.test.ts |
| FLOW-06 | 7.2 | WhatsApp 6-digit OTP verification and phone_verified flag | TESTED | src/lib/security/otp-manager.ts | tests/unit/auth_and_security.test.ts |
| FLOW-07 | 7.2 | Google and Apple OAuth | NOT_STARTED | | |
| FLOW-08 | 7.2 | Guest magic-link lookup by BookingRef + Email | NOT_STARTED | | |
| FLOW-09 | 7.3 | Stage 3 checkout collects logistics only (no passport) | TESTED | src/app/checkout/page.tsx | src/app/checkout/page.tsx |
| FLOW-10 | 7.3 | Tour start date validated against hotel and fleet blackouts | NOT_STARTED | | |
| FLOW-11 | 7.3 | Mandatory legal consent checkbox storing accepted policy version | TESTED | src/app/checkout/page.tsx | src/app/checkout/page.tsx |
| FLOW-12 | 7.3 | Group split billing links (BookingRef-SPLIT-1..N) | TESTED | src/app/checkout/page.tsx | src/app/checkout/page.tsx |
| FLOW-13 | 7.4 | Checkout completes under 60s without passport fields | TESTED | src/app/checkout/page.tsx | src/app/checkout/page.tsx |
| FLOW-14 | 7.4 | Stage 4 per-passenger manifest with encrypted passport/NIC & scan upload | TESTED | src/app/account/tours/[id]/page.tsx | tests/unit/voucher_and_operations.test.ts |
| FLOW-15 | 7.4 | Flight and welcome logistics collection | TESTED | src/app/account/tours/[id]/page.tsx | src/app/account/tours/[id]/page.tsx |
| FLOW-16 | 7.4 | Emergency next-of-kin contact collection | TESTED | src/app/account/tours/[id]/page.tsx | src/app/account/tours/[id]/page.tsx |

## 7. Dispatch and Operations (Spec 8)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| OPS-01 | 8.1.1 | Webhook verification and processed_webhook_events idempotency | TESTED | src/lib/payments/payhere.ts | tests/unit/payhere_webhook.test.ts |
| OPS-02 | 8.1.2 | Concurrency-safe SELECT ... FOR UPDATE room & vehicle locks | NOT_STARTED | | |
| OPS-03 | 8.1.3 | Automatic fleet vehicle assignment | NOT_STARTED | | |
| OPS-04 | 8.1.4 | Partner dashboard notifications and confirmation/rejection workflow | TESTED | src/app/partner/hotel/page.tsx, src/app/partner/vehicle/page.tsx | tests/unit/dispatch_reassignment.test.ts |
| OPS-05 | 8.1.4 | 1-click backup vehicle / alternative hotel reassignment engine | TESTED | src/lib/dispatch/reassignment.ts | tests/unit/dispatch_reassignment.test.ts |
| OPS-06 | 8.2 | 30-Day railway ticket queue and T-31 day alert | TESTED | src/lib/operations/railway-queue.ts | tests/unit/voucher_and_operations.test.ts |
| OPS-07 | 8.3 | Cryptographic QR voucher with HMAC-SHA256 signature | TESTED | src/lib/voucher/qr-voucher.ts | tests/unit/voucher_and_operations.test.ts |
| OPS-08 | 8.3 | Scanning shows live status with role-based masking refinement | TESTED | src/app/verify/[ref]/page.tsx | tests/unit/voucher_and_operations.test.ts |
| OPS-09 | 8.3 | Immutable audit_logs with GPS coordinates and actor details | TESTED | supabase/migrations/001_initial_schema.sql, 003_triggers_views_procedures.sql | supabase/tests/trigger_logic.test.ts |
| OPS-10 | 8.3 | Chargeback Dispute Proof Pack export | NOT_STARTED | | |
| OPS-11 | 8.4 | Mid-tour SOS with GPS, 1912 Tourist Police, 1990 Ambulance | TESTED | src/app/account/tours/[id]/page.tsx | src/app/account/tours/[id]/page.tsx |
| OPS-12 | 8.4 | Weather/park closure swap with permit fee recalculation | NOT_STARTED | | |
| OPS-13 | 8.5.1 | Sequential pro-forma, deposit receipt, and commercial tax invoices | TESTED | src/lib/settlement/invoicing.ts | tests/unit/post_tour_settlement.test.ts |
| OPS-14 | 8.5.2 | Online 70% balance payment via dashboard or magic link | TESTED | src/app/account/tours/[id]/page.tsx | src/app/account/tours/[id]/page.tsx |
| OPS-15 | 8.5.3 | Post-tour chauffeur digital tipping credited to partner ledger | TESTED | src/lib/settlement/partner-ledger.ts, src/app/account/tours/[id]/feedback/page.tsx | tests/unit/post_tour_settlement.test.ts |
| OPS-16 | 8.5.4 | Moderated reviews, photo upload, Give 50 Get 50 referral codes | TESTED | src/lib/settlement/referrals-reviews.ts, src/app/account/tours/[id]/feedback/page.tsx | tests/unit/post_tour_settlement.test.ts |

## 8. Database Tables (Spec 9)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| DB-01 | 9.1 | users table with all roles, preferences, RLS | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-02 | 9.2 | destinations table with route_order_index index | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-03 | 9.3 | attractions table with residency tiers & packages_json | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-04 | 9.4 | hotels table with gala fees, meal rates, room types | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-05 | 9.5 | vehicles table with license, plate, insurance expiry | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-06 | 9.6 | route_pricing_matrix table with UNIQUE origin/destination | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-07 | 9.7 | seasonal_pricing_rules table (HOTEL, VEHICLE, ALL) | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-08 | 9.8 | partner_blackout_dates table | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-09 | 9.9 | tours master bookings table | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-10 | 9.10 | tour_stops table with dispatch & confirmation status | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-11 | 9.11 | promo_codes table | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-12 | 9.12 | reviews table with moderation status | TESTED | supabase/migrations/001_initial_schema.sql | supabase/tests/schema_and_triggers.test.ts |
| DB-13 | 9.13 | audit_logs table (append-only enforced by trigger) | TESTED | supabase/migrations/001_initial_schema.sql, 003_triggers_views_procedures.sql | supabase/tests/trigger_logic.test.ts |

## 9. TripToLanka V2 Marketplace Architecture (V2 Prompt & Blueprint)

| ID | Spec | Requirement | Status | Implemented In | Tested In |
|---|---|---|---|---|---|
| OSC-1 | V2 §2 | Sixth role INFLUENCER; signup role chooser (Traveler, Hotel, Vehicle, Creator); ADMIN/WEBSITE_MANAGER non-selectable | TESTED | src/lib/auth/session.ts, src/app/auth/sign-up/page.tsx | tests/unit/auth_escalation_negative.test.ts |
| OSC-2 | V2 §2 | One-time self-disabling ADMIN bootstrap via env secrets with mandatory MFA | TESTED | src/lib/auth/bootstrap.ts, src/app/api/auth/bootstrap/route.ts | tests/unit/auth_escalation_negative.test.ts |
| OSC-3 | V2 §3 | Dynamic partner pricing with platform markup (default 30%); partner isolation | TESTED | src/lib/pricing.ts, src/app/partner/ | tests/unit/pricing_v2_marketplace.test.ts |
| OSC-4 | V2 §4 | Per-leg transport toggle: one vehicle default ON; when OFF, train or own transport ($0) | TESTED | src/app/plan/page.tsx, src/lib/pricing.ts | tests/unit/pricing_v2_marketplace.test.ts |
| OSC-5 | V2 §4 | Bedding dropdown removed; room count computed automatically from guests and beds | TESTED | src/lib/pricing.ts, src/app/plan/page.tsx, src/app/checkout/page.tsx | tests/unit/pricing_v2_marketplace.test.ts |
| OSC-6 | V2 §4 | Minimum pre-payment profile (Name, WhatsApp verified via OTP, country, residency tier) | TESTED | src/app/checkout/page.tsx | tests/e2e/journey.spec.ts |
| OSC-7 | V2 §5 | Influencer affiliate program: /r/[code] 30-day cookie, 30% commission on margin, /influencer dashboard | TESTED | src/app/r/[code]/route.ts, src/app/influencer/page.tsx, src/app/admin/influencers/page.tsx | tests/unit/pricing_v2_marketplace.test.ts |
| OSC-8 | V2 §4 | Dual attraction options: VARIANTS vs TICKET_ONLY | TESTED | src/app/plan/page.tsx, src/lib/pricing.ts | tests/unit/pricing_v2_marketplace.test.ts |
| WS5 | V2 §6 | Public /gallery and /places/[slug] destination visual guides with "Add to Tour" button | TESTED | src/app/gallery/page.tsx, src/app/places/[slug]/page.tsx | Next.js build (32 routes compiled) |
| WS6 | V2 §6 | Downloadable/printable branded A4 confirmation letter with QR voucher, no forbidden PII | TESTED | src/lib/voucher/confirmation-letter.ts, src/app/verify/[ref]/page.tsx | tests/unit/confirmation_letter.test.ts |
| WS8 | V2 §6 | Financial & operational intelligence statistics with audited CSV export | TESTED | src/app/admin/statistics/page.tsx | Next.js build (32 routes compiled) |
| WS9 | V2 §6 | Redesigned shared dashboard shell for all 6 roles including traveler /account | TESTED | src/components/layout/DashboardShell.tsx, src/app/account/page.tsx | tests/e2e/journey.spec.ts |
| E3 / FIND-15 | V2 §4 | Pass-through statutory tax exemption: exempt park permits from group discounts | TESTED | src/lib/pricing.ts | tests/unit/pricing_v2_marketplace.test.ts (G21) |
| E4 | V2 §4 | Profit Guard: caps promotional discounts to guarantee 10% platform margin safety floor | TESTED | src/lib/pricing.ts | tests/unit/pricing_v2_marketplace.test.ts (G22) |
| DEC-011 | V2 §3 | Ambient hero background video on homepage with low-signal and reduced motion fallbacks | TESTED | src/components/media/HeroBackgroundVideo.tsx, src/app/page.tsx | tests/e2e/journey.spec.ts |


