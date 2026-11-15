> [!NOTE]
> Historical file name. The company is TripToLanka. The design section of the Blueprint is superseded by Genesis; business logic in the spec remains the source of truth.

# PEARLIANS: MASTER BUILD BLUEPRINT FOR GOOGLE ANTIGRAVITY

Brand-new build of the TripToLanka DMC ERP and tourism booking website (Sri Lanka).
Status of this file: build instructions for an AI coding agent. Read fully before writing code.

---

## 0. HOW THE AGENT MUST USE THIS FILE

1. This blueprint is the BUILD PLAN. The owner's document `pearlians_technical_logical_system_scope.md` (called THE SPEC) is the SOURCE OF TRUTH for business logic. Both files must be in the project under `docs/`.
2. If this blueprint and THE SPEC conflict, THE SPEC wins, except where this file says "SPEC GAP" (a point THE SPEC leaves undefined) or "SECURITY REFINEMENT" (a change that keeps the feature but protects data). Record every conflict in `docs/DECISIONS.md` and ask the owner.
3. Never invent business rules. If something is not defined in THE SPEC or this file, add it to `docs/OPEN_QUESTIONS.md` and continue with the safest default marked `ASSUMPTION`.
4. Section 2 is the SPEC COVERAGE MATRIX. Every row has an ID. Create `docs/SPEC_COVERAGE.md` containing every ID with status (NOT_STARTED, IN_PROGRESS, DONE, TESTED), the files that implement it, and the test that proves it. A phase is not finished until all its IDs are TESTED.
5. Build phase by phase (Section 11). Stop at the end of each phase, show evidence (test output, screenshots, running app), and wait for the owner's approval.
6. Never print, commit or log secrets. Never put secrets in client code. Use `.env.example` with names only.
7. Label every claim about the project as VERIFIED (you ran it), LIKELY, or NEEDS OWNER INPUT. Never say something works until you have run it.

## 1. OWNER DECISIONS ALREADY MADE

| Decision | Value |
|---|---|
| Build type | Brand new, from scratch |
| Base (contract) currency | USD |
| Display currencies | USD, LKR, EUR, GBP, AUD, INR (customer can switch; choice saved in `users.preferred_currency` or a cookie for guests) |
| Cancellation and refund policy | Tiered, stored in the database and editable by ADMIN in the admin dashboard at any time (Section 4.3). Starting tiers below. |
| Design direction | Modern, simple, clean, iconic, premium, mobile-first (Section 8) |
| Business logic | Exactly as THE SPEC |

Starting cancellation tiers (days = whole calendar days between the cancellation date and tour start date, in Asia/Colombo):

| Days before start | Refund of amount paid |
|---|---|
| 30 or more | 100% |
| 15 to 29 | 50% |
| 7 to 14 | 25% |
| 0 to 6, or no-show | 0% |

These are only the seed data. The admin dashboard must let ADMIN add, edit, reorder and deactivate tiers (days threshold and percentage) without a code change (Section 4.3).

## 2. SPEC COVERAGE MATRIX (EVERY POINT FROM THE SPEC)

Column "Spec" is the section number in THE SPEC (3.1.n means role number n inside section 3.1; 7.n means Stage n of section 7; 8.1.n means numbered step n of 8.1). "Done when" is the acceptance test. Copy this table into `docs/SPEC_COVERAGE.md` and track status there.

### 2.1 System, stack and infrastructure (Spec 1 and 2)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| SYS-01 | 1 | Tour lifecycle has four modelled phases: pre-booking validation; checkout, payment and dispatch; pre-arrival and mid-tour operations; post-tour settlement, chargeback protection and retention | Each phase has its states, jobs and screens, and an end-to-end test passes through all four |
| SYS-02 | 1 | Itinerary runs from BIA (lat 7.1801, lng 79.8841) or a custom local hotel pickup, through every stop, to departure drop-off | BIA stored as one constant; route string starts and ends correctly in both modes |
| SYS-03 | 1 | Five authenticated roles: ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER | Role enum exists in DB and app; each role lands on its own dashboard |
| SYS-04 | 2 | Next.js, React 18, TypeScript (strict). Server API routes for webhook verification, cryptographic signing and privileged operations | `tsc --noEmit` clean; webhook and signing code only exists server-side |
| SYS-05 | 2 | Supabase: PostgreSQL, Auth, Row-Level Security, Storage for document vaults | All tables have RLS enabled; storage buckets are private |
| SYS-06 | 2 | Deterministic local persistence fallback (localStorage + sessionStorage sync queue with dirty-state flags) only for local development when cloud env vars are absent | Fallback is impossible to enable when `NODE_ENV=production` (build or boot fails); unit test proves it |
| SYS-07 | 2 | OSRM HTTP routing with in-memory and session route cache keyed by coordinate string, and AbortController to cancel stale requests | Rapid stop changes cancel older requests; identical coordinate strings hit the cache. `OSRM_BASE_URL` is configurable; the public demo server named in THE SPEC is for light or test use, so production uses a self-hosted or paid instance (THE SPEC allows self-hosted) |
| SYS-08 | 2 | PayHere primary gateway: USD and LKR, local and international cards, wallets, server-side `md5sig` webhook validation | Valid signature accepted, tampered rejected, replay ignored |
| SYS-09 | 2 | Stripe Checkout secondary gateway (hosted redirect, cards, Apple/Google Pay) with `stripe-signature` webhook validation | Same tests as SYS-08; adapter behind a feature flag (see 4.8 and Section 13 item 7) |
| SYS-10 | 2 | Offline SWIFT wire transfer with bank slip upload and a tour credit-code ledger | Slip uploaded to private bucket; ADMIN approves; ledger entry created; booking moves to paid state |
| SYS-11 | 2 | Modular email dispatch (Resend, SendGrid or SMTP) with HTML escaping | Provider swappable by env var; injected HTML in names is escaped in sent mail |
| SYS-12 | 2 | WhatsApp deep-link and OTP verification hooks | Deep links open prefilled chats; OTP flow per FLOW-06 |
| SYS-13 | 2 | Service worker (CacheStorage and IndexedDB) caches confirmed tour manifests, QR payloads and emergency contacts for zero-signal use | App loads the confirmed tour in airplane mode after one online visit |

### 2.2 Roles and data isolation (Spec 3)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| RBAC-01 | 3 | Authorization by server-issued HttpOnly sessions and RLS using `auth.uid()` and `auth.jwt() ->> 'role'`; client state never trusted for privilege | Pen-test script as each role confirms forbidden reads and writes fail at the database |
| RBAC-02 | 3.1.1 | ADMIN: full CRUD on destinations, attractions, hotels, vehicles, route_pricing_matrix, seasonal_rules, promo_codes | CRUD works for ADMIN only where stated |
| RBAC-03 | 3.1.1 | ADMIN: Master User Directory with full PII view, create partner accounts, link HOTEL_OWNER to hotel_id and VEHICLE_OWNER to vehicle_id, change roles, reset passwords, suspend | All actions audit logged; non-ADMIN gets 403 |
| RBAC-04 | 3.1.1 | ADMIN exclusive: financial and profit-margin ledger, payment gateway settings, refund processing, override and unlock PAID_LOCKED tours | WEBSITE_MANAGER and others are denied |
| RBAC-05 | 3.1.2 | WEBSITE_MANAGER: CRUD on destinations, attractions, hotels, vehicles, route_pricing_matrix, packages, reviews; view bookings; manage 30-day Railway Ticket Reminder Queue; mid-tour backup vehicle or hotel reassignment | Each action works for the role |
| RBAC-06 | 3.1.2 | WEBSITE_MANAGER cannot access Master User Directory for privilege elevation, cannot delete ADMIN accounts, cannot modify gateway keys or bank payout ledgers | Negative tests pass |
| RBAC-07 | 3.1.3 | CUSTOMER: create, modify, share, save DRAFT tours; checkout 30% deposit or 100%; settle remaining 70% online | End-to-end test |
| RBAC-08 | 3.1.3 | Post-payment lock: status `PAID_LOCKED` blocks changes to stops, dates, hotels, vehicles. Changes require an Admin Change Request ticket | Update attempts are rejected by the database (trigger) and API; ticket flow works |
| RBAC-09 | 3.1.3 | CUSTOMER RLS self-scope: own profile, own tours, own passport and flight documents only | Cross-user access test fails as expected |
| RBAC-10 | 3.1.4 | HOTEL_OWNER registrations default `PENDING_APPROVAL` until SLTDA number verified and linked to hotel_id by ADMIN | Pending user sees no data |
| RBAC-11 | 3.1.4 | HOTEL_OWNER sees only tour_days assigned to `linked_hotel_id`, with masked projection: Booking Reference, Lead Guest First Name, Adults/Kids/Infants, Check-in/out dates, ETA, Room Type and Quantity, Bedding, Meal Plan (bb, hb, fb), Dietary/Allergy flags, Special Occasion flags, Driver Quarters status. Emails, billing addresses, passport numbers, total prices stripped server-side | API response snapshot test contains no other fields |
| RBAC-12 | 3.1.4 | HOTEL_OWNER can set room booking status PENDING to CONFIRMED or REJECTED_UNAVAILABLE, manage daily room allotments, set blackout dates, view own payout ledger | Works; cannot touch other hotels |
| RBAC-13 | 3.1.5 | VEHICLE_OWNER registrations default `PENDING_APPROVAL` until SLTDA/DWC license and insurance expiry verified and linked to vehicle_id | As RBAC-10 |
| RBAC-14 | 3.1.5 | VEHICLE_OWNER sees only legs for `linked_vehicle_id`, masked: Booking Reference, Guest First Name, WhatsApp (only when tour active), Airport Pickup/Drop-off dates and exact times, Flight Numbers, Airport Paging Board Name, Passenger and Luggage/Oversized counts, Child Seat needs, Day-by-Day Route and Attraction schedule | Snapshot test; WhatsApp absent before tour window |
| RBAC-15 | 3.1.5 | VEHICLE_OWNER can set CONFIRMED or BREAKDOWN_REPORTED, log milestones ARRIVED_BIA, GUEST_PICKED_UP, STOP_COMPLETED, TOUR_COMPLETED, set maintenance blackout dates, view transport payout and digital tip ledger | Works; milestones write audit logs |

### 2.3 Route engine (Spec 4)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| ROUTE-01 | 4.1 | Each destination has integer `route_order_index` (e.g. 10 BIA/Negombo, 20 Sigiriya, 30 Trincomalee, 40 Kandy, 50 Nuwara Eliya/Ella, 60 Udawalawe, 70 Yala, 80 Mirissa, 90 Galle). Adding or removing a stop re-sorts ascending | Unit test: any insertion order yields ascending order |
| ROUTE-02 | 4.1 | Proximity recommendation: unselected destinations with minimal absolute index difference to active stops are suggested | Unit test with fixtures |
| ROUTE-03 | 4.2 | Each attraction has packages/tiers with `duration_hours`, `time_slot` (DAWN_0530, AFTERNOON_1400, FULL_DAY_0530, FLEXIBLE), adult and child prices | Schema and admin form support all fields |
| ROUTE-04 | 4.2 | Residency fee tiers: foreign_adult_fee, saarc_adult_fee, local_nic_fee, jeep_entrance_fee (plus child fees per Spec 9.3) | Fee lookup test per tier |
| ROUTE-05 | 4.2 | Days per stop = max(1, ceil(sum of selected package hours / 8.0)) | Golden vectors G1 to G4 (Section 7.3) |
| ROUTE-06 | 4.2 | TotalTourDays = sum of stop days. CheckIn_i = D0 + sum(previous days); CheckOut_i = CheckIn_i + Days_i. Use pure calendar-date arithmetic in Asia/Colombo; never `toISOString()` for dates | Golden vector G5; test run under TZ=UTC and TZ=Asia/Colombo gives identical dates |
| ROUTE-07 | 4.3 | OSRM request: semicolon-delimited coordinates from origin (BIA if airportPickup else Stop 1) through sorted stops, back to BIA if airportDropoff; `/route/v1/driving/{coords}?overview=full&geometries=geojson`; extract total and per-leg distance (km) and duration (hours) | Mocked OSRM test; coordinate order is lng,lat |
| ROUTE-08 | 4.3 | If any single inter-stop leg exceeds 5.0 hours or 200 km, flag `HIGH_TRANSIT_FATIGUE` and suggest an intermediate stopover with route_order_index between the two stops | Unit test both thresholds and suggestion |

### 2.4 Capacity validation (Spec 5)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| CAP-01 | 5.1 | Adults 12+; Children 6 to 11.99 (50% meals and child-rated activities, 1 seat, 1 bed); Infants under 6 (free park entry, free crib sharing, 1 vehicle seat) | Age to bracket function tested at 5.99, 6.0, 11.99, 12.0 |
| CAP-02 | 5.2 | SeatsNeeded = Adults + Children + Infants; SeatsProvided = max_passengers x quantity | Golden vector G6 |
| CAP-03 | 5.2 | LargeBagsNeeded = large suitcases + (oversized gear ? 2 : 0); BagsProvided = max_luggage x quantity | Unit test |
| CAP-04 | 5.2 | If seats or bags exceed provided, set VEHICLE_CAPACITY_EXCEEDED; resolution: higher-capacity vehicle or quantity = ceil(seats needed / max_passengers) | Resolution suggestion shown and applied |
| CAP-05 | 5.3 | BedsNeeded = Adults + Children; BedsProvided_i = room max_beds x room quantity; check every stop where hotelId is not `own` | Golden vector G7 |
| CAP-06 | 5.3 | ROOM_CAPACITY_EXCEEDED per stop; resolution: larger room type or quantity = ceil(beds needed / max_beds) | Tested |
| CAP-07 | 5 | Checkout is programmatically locked while any blocker is true, checked on the client for feedback AND again on the server before payment session creation | Server rejects a forged request |

### 2.5 Pricing and financial engine (Spec 6)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| PRICE-01 | 6 | One deterministic module `src/lib/pricing.ts` used for live client estimates and authoritative server totals; client totals never trusted at payment session creation | Same inputs give identical output on both sides; server ignores client-sent totals |
| PRICE-02 | 6.1.1 | `useWholeTourVehicle` true: one vehicle type and quantity for all legs and local days; false: per-stop type and quantity | Both modes tested |
| PRICE-03 | 6.1.2 | Transit cost = sum over legs of MatrixRate(origin to destination, vehicle type) x quantity, from `route_pricing_matrix`, for BIA, stops, BIA | Test with fixture matrix |
| PRICE-04 | 6.1.3 | Extra local days: (Days_i - 1) x LocalDayRate(place, vehicle) x quantity, from `local_extra_day_vehicle_rates_json` | Test |
| PRICE-05 | 6.1.4 | Train leg: TrainTicketRate x (Adults + Children) + BaggageRelocationVehicleRate(previous to current) | Test; train rates stored per Section 4.5 |
| PRICE-06 | 6.2.1 | Room base: 1 adult and 0 children uses `single_room_rate_usd`; otherwise `double_room_rate_usd` x rooms plus `extra_bed_supplement_usd` for each guest beyond 2 x rooms | Test |
| PRICE-07 | 6.2.2 | Each night checked against `seasonal_pricing_rules` (PEAK, SHOULDER, LOW); nightly rate x multiplier | Test across a season boundary |
| PRICE-08 | 6.2.3 | If any night is Dec 24 or Dec 31, add Hotel gala fee x (Adults + 0.5 x Children) | Golden vector G8 |
| PRICE-09 | 6.2.4 | Meal cost = meal rate(plan) x (Adults + 0.5 x Children) x nights | Golden vector G9 |
| PRICE-10 | 6.3 | Driver Batta: if hotel does not provide driver quarters and vehicle is chauffeured (not `own`): 15 USD x nights x vehicle quantity | Golden vector G10; amount is an admin setting with 15 as default |
| PRICE-11 | 6.4 | Permit cost = adult fee(tier) x Adults + child fee(tier) x Children + jeep park fee x jeep count; plus package add-on and VAT/SSCL percentage | Tests per tier (FOREIGN, SAARC, LOCAL_NIC) |
| PRICE-12 | 6.5.1 | GrossSubtotal = Transport + Accommodation + Meal + DriverBatta + Attraction and Permit totals | Test |
| PRICE-13 | 6.5.2 | If Adults + Children > 5, AfterGroupDiscount = Gross x 0.85, else Gross | Test at 5 and 6 pax |
| PRICE-14 | 6.5.3 | Promo validated: is_active, expiry_date, max_uses, min_spend_usd | Each failure reason tested |
| PRICE-15 | 6.5.4A | Deposit plan: Final = round(AfterGroup - Promo); DueNow = round(Final x 0.30); Balance = Final - DueNow | Golden vector G11 |
| PRICE-16 | 6.5.4B | Full plan: Final = round(AfterGroup x 0.95 - Promo); DueNow = Final; Balance = 0; effective discount 19.25 percent, never flat 20 | Golden vector G12 |
| PRICE-17 | 6.6 | Ledger per confirmed booking: NetProfit = CustomerPaid - (HotelNetPayout + VehicleNetPayout + DWC and Railway permit costs + DriverBattaPayout) | Stored in `tours.estimated_net_profit_usd`; visible to ADMIN only |

### 2.6 Data collection and authentication flow (Spec 7)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| FLOW-01 | 7.1 | Stage 1 anonymous config collects only: Adults, Children with individual ages, Infants, ResidencyTier, Stops, AttractionPackages with safari time slots, VehicleType and Quantity, Hotel, RoomType, RoomQuantity, MealPlan | No login needed to configure and see price |
| FLOW-02 | 7.1 | Stateless shareable URL `?draft=<base64_compressed_json>` reproduces the exact itinerary on another device before login | Round-trip test; invalid or oversized payload is rejected safely |
| FLOW-03 | 7.1 | On "Proceed to Checkout" while logged out, state is saved to `sessionStorage` key `tl_pending_tour`; nothing lost through sign-in or sign-up | E2E test |
| FLOW-04 | 7.2 | Auth gate triggers immediately before checkout when `currentUser === null` | Test |
| FLOW-05 | 7.2 | Registration: FullName, Email, WhatsAppPhone (international code), Password, ConfirmPassword; must match; 8+ chars with uppercase, number, symbol | Validator tests |
| FLOW-06 | 7.2 | WhatsApp 6-digit OTP, time-bound; valid entry sets `phone_verified = true` and restores `tl_pending_tour` bound to `user.id` | E2E with mocked provider; expiry and attempt-limit tests |
| FLOW-07 | 7.2 | One-click OAuth: Google and Apple | Both sign in; Apple requires owner credentials |
| FLOW-08 | 7.2 | Guest Magic-Link lookup by BookingRef + Email to view or pay balance without password | Link single-use and expiring; no account enumeration |
| FLOW-09 | 7.3 | Stage 3 collects only logistics: TourStartDate; PickupMode (BIA_AIRPORT or LOCAL_COLOMBO_NEGOMBO_HOTEL with address) and DropoffMode; LargeSuitcasesCount, CabinBagsCount, OversizedGearFlags (SURFBOARDS, CAMERA_TRIPODS, GOLF_BAGS); BeddingPreference (KING, TWIN, TRIPLE, INTERCONNECTING), ChildCotRequest, SpecialOccasionFlag (HONEYMOON, ANNIVERSARY, BIRTHDAY, BABYMOON), DietaryFlags (VEGAN, VEGETARIAN, HALAL, KOSHER, GLUTEN_FREE, NUT_ALLERGY, SEAFOOD_ALLERGY, LACTOSE_INTOLERANT), MobilityNotes, GuideLanguagePreference | All fields persisted to `tours` |
| FLOW-10 | 7.3 | TourStartDate validated against blackout dates of all selected hotels and fleet availability | Blocked dates rejected with reason |
| FLOW-11 | 7.3 | Mandatory consent checkbox covering Terms, Privacy Policy and Tiered Cancellation Policy; accepted policy version stored | Cannot pay without it |
| FLOW-12 | 7.3 | Group split billing: N individual payment links `BookingRef-SPLIT-1..N` splitting AmountDueNow; tour becomes PAID_LOCKED once the primary deposit threshold is met | Rules in Section 4.2 |
| FLOW-13 | 7.4 | Stage 3 stays quick (target checkout under 60 seconds); passport data is NOT collected at checkout | Stopwatch test on mobile; no passport fields in Stage 3 |
| FLOW-14 | 7.4 | Stage 4 (after payment) per-passenger manifest: FullLegalName, PassportOrNICNumber (encrypted at rest with pgcrypto), Nationality, DateOfBirth, PassportBioPageScanUpload for each of the N travelers | Stored encrypted; scan in private bucket; completeness tracker |
| FLOW-15 | 7.4 | Flight and welcome logistics: ArrivalFlightNumber (e.g. UL 504), ExactArrivalTime, DepartureFlightNumber, ExactDepartureTime, AirportPagingBoardName, TouristSIMRequestToggle | Persisted; visible to VEHICLE_OWNER per RBAC-14 |
| FLOW-16 | 7.4 | Emergency next-of-kin: Name, Relationship, EmergencyPhone | Persisted; used by SOS |

### 2.7 Dispatch and operations (Spec 8)

| ID | Spec | Requirement | Done when |
|---|---|---|---|
| OPS-01 | 8.1.1 | On payment webhook: verify cryptographic signature and check `processed_webhook_events` to prevent duplicate execution | Replaying the same event changes nothing |
| OPS-02 | 8.1.2 | Inside one PostgreSQL transaction use `SELECT ... FOR UPDATE` to verify room allotment and vehicle availability across all stay dates | Concurrency test: two tours race for the last room, exactly one wins |
| OPS-03 | 8.1.3 | Automatic fleet assignment: pick active, verified vehicles of the chosen category with no overlapping PAID_LOCKED booking and no `partner_blackout_dates` in the date range; assign required quantity; set `PENDING_PARTNER_CONFIRMATION` | Test with fixtures |
| OPS-04 | 8.1.4 | Assigned HOTEL_OWNER and VEHICLE_OWNER get instant manifest notifications on dashboards; CONFIRM sets CONFIRMED; REPORT_UNAVAILABLE or BREAKDOWN flags the booking red for ADMIN and WEBSITE_MANAGER | Realtime update test |
| OPS-05 | 8.1.4 | 1-click Backup Vehicle and Alternative Hotel Reassignment engine without cancelling the locked tour | Reassign; old partner notified; new partner pending; tour unchanged for customer |
| OPS-06 | 8.2 | Train leg more than 30 days away: `train_ticket_status = WAITING_30_DAY_WINDOW`; scheduled alert at TrainLegDate minus 31 days in the Railway Ticket Queue with passenger manifest and fallback preference chain (1st Class A/C, then 2nd Class Reserved, then Private Scenic Road Transfer) | Scheduled job test with time travel |
| OPS-07 | 8.3 | QR encodes `https://pearlians.lk/verify/{bookingRef}?sig={hmac}` with HMAC-SHA256 signature | Signature verified server-side with constant-time compare; tampering fails |
| OPS-08 | 8.3 | Scanning shows live status (FULLY_PAID or DEPOSIT_PAID with exact balance due, passenger count, assigned vehicle and hotel) | See SECURITY REFINEMENT in Section 5.5 |
| OPS-09 | 8.3 | Every QR scan and driver milestone writes an immutable `audit_logs` row: timestamp, actor_user_id, ip_address, gps_coordinates | UPDATE and DELETE on audit_logs blocked by trigger |
| OPS-10 | 8.3 | Log bundle exports as a Stripe/PayHere Chargeback Dispute Proof Pack proving service delivery | PDF/ZIP export per booking, ADMIN only |
| OPS-11 | 8.4 | During active tour window, Customer SOS captures live GPS, sends high-priority alert to ADMIN and the assigned chauffeur, provides dial buttons for Tourist Police 1912 and Suwa Seriya Ambulance 1990 | Works offline-tolerant (queues if no signal), alert is delivered when signal returns |
| OPS-12 | 8.4 | ADMIN or WEBSITE_MANAGER can swap a closed park for another (e.g. Yala Block 1 to Udawalawe or Wilpattu); permit fees recalculated; driver and customer manifests update in real time | Test with price difference shown and approved |
| OPS-13 | 8.5.1 | DEPOSIT_PAID generates Pro-Forma Invoice and Deposit Receipt; FULLY_PAID generates sequential Commercial Tax Invoice with accommodation, transport, permits, taxes, discounts | Numbering sequential and gap-free (Section 4.6) |
| OPS-14 | 8.5.2 | Deposit customers pay the remaining 70% online anytime via dashboard or guest magic link; booking becomes FULLY_PAID | Test |
| OPS-15 | 8.5.3 | After completion customers can tip by card; credited to the assigned VEHICLE_OWNER payout ledger | Ledger row created |
| OPS-16 | 8.5.4 | Post-tour rating and wildlife photo submission moderated by ADMIN or WEBSITE_MANAGER before publishing; personal referral code (Give 50 USD, Get 50 USD) tracked in `promo_codes` | Moderation states PENDING, APPROVED, HIDDEN; referral flow in Section 4.7 |

### 2.8 Database (Spec 9)

Implement every column named in THE SPEC section 9 exactly (names, types, enums, FKs, UNIQUE constraints). Add indexes on all FKs, on `destinations.route_order_index`, `tours.booking_ref`, `tours.customer_id`, `tour_stops.tour_id`, and on every column used in RLS policies.

| ID | Table | Done when |
|---|---|---|
| DB-01 | users | All columns incl. role, status, linked ids, sltda_or_brn_number, encrypted ID, preferred_currency, preferred_theme |
| DB-02 | destinations | All columns incl. route_order_index (indexed), monsoon_advisory, local_extra_day_vehicle_rates_json |
| DB-03 | attractions | All fee columns and packages_json |
| DB-04 | hotels | All columns incl. meal_rates_json, gala fees, room_types_json |
| DB-05 | vehicles | All columns incl. license, plate, insurance_expiry_date |
| DB-06 | route_pricing_matrix | UNIQUE(origin_place_id, destination_place_id); all rate columns |
| DB-07 | seasonal_pricing_rules | applies_to HOTEL, VEHICLE or ALL |
| DB-08 | partner_blackout_dates | entity_type, entity_id, nullable room_type_id |
| DB-09 | tours | All columns and enums (status, payment_status, payment_plan, gateway_used) |
| DB-10 | tour_stops | All columns incl. dispatch and confirmation statuses, train_ticket_status |
| DB-11 | promo_codes | UNIQUE code; percent and flat; min_spend; max_uses; used_count |
| DB-12 | reviews | status PENDING, APPROVED, HIDDEN |
| DB-13 | audit_logs | Append-only, enforced by trigger |

The spec has "`tour_days`" in RBAC-11 and "`packages`" in RBAC-05 without defining tables. Resolve as: `tour_days` is a database VIEW derived from `tour_stops` (one row per night per stop); `packages` becomes the `curated_packages` table in Section 4.5.
## 3. ARCHITECTURE, STACK AND REPOSITORY

### 3.1 Stack (THE SPEC stack plus the minimum extras)

Required by THE SPEC: Next.js (App Router), React 18, TypeScript strict, Supabase (Postgres, Auth, RLS, Storage, Realtime), OSRM, PayHere, Stripe, Resend/SendGrid/SMTP adapter, WhatsApp hooks, Service Worker.

Extras the agent should use (each is justified; do not add others without writing the reason in `docs/DECISIONS.md`):

| Need | Choice | Reason |
|---|---|---|
| Styling and components | Tailwind CSS + shadcn/ui (Radix primitives) | Fast, accessible, consistent design tokens |
| Icons | lucide-react | Clean, consistent line icons for the "iconic" look |
| Validation | Zod, shared by client and server | One schema for forms, API and drafts |
| Data fetching | TanStack Query for client data; Server Components for public pages | Speed and caching |
| Builder state | Zustand | Small, predictable store for the tour builder |
| Maps | MapLibre GL JS with a vector tile provider that permits production use (owner chooses and supplies key) | The public OpenStreetMap tile servers are not meant for production traffic |
| i18n | next-intl, English at launch, structure ready for more languages | SEO hreflang and future markets |
| Dates | Temporal-style pure date handling via `date-fns` plus `date-fns-tz`, or a small own helper operating on `YYYY-MM-DD` strings | ROUTE-06 forbids UTC drift |
| Rate limiting | Upstash Redis (or equivalent) | Protect OTP, login, quotes, webhooks |
| Errors and logs | Sentry plus structured logs | Observability |
| Analytics | Privacy-friendly analytics (PostHog or Plausible) with consent gating | Funnel measurement |
| Tests | Vitest (unit), Playwright (end to end), pgTAP or SQL tests for RLS | Section 7 |
| PDF | Server-side PDF generation library (invoices, proof pack) | OPS-10, OPS-13 |
| Scheduling | Supabase scheduled functions (pg_cron) or host cron calling signed internal endpoints | Section 3.4 |

Hosting recommendation (NEEDS OWNER INPUT): Next.js on Vercel or similar edge platform; Supabase project in a region close to Sri Lanka and key source markets (for example Singapore); CDN for images. Pin exact dependency versions after confirming compatibility with React 18.

### 3.2 Repository layout

```
/
  AGENTS.md                      # short rules file (Antigravity reads this)
  .agents/rules/                 # optional split rules (each file short)
  .agents/workflows/             # optional slash-command workflows
  docs/
    pearlians_technical_logical_system_scope.md   # THE SPEC (unchanged)
    PEARLIANS_BUILD_BLUEPRINT.md                  # this file
    SPEC_COVERAGE.md  DECISIONS.md  OPEN_QUESTIONS.md  RUNBOOK.md
  src/
    app/                         # routes (public, auth, dashboards per role, api)
    lib/pricing.ts               # THE single pricing module (PRICE-01)
    lib/route-engine/            # sorting, days, dates, OSRM client, fatigue
    lib/capacity/                # seat, bag, bed validation
    lib/money/                   # currency, FX, rounding helpers
    lib/security/                # HMAC, signing, rate limits, crypto helpers
    lib/payments/                # payhere.ts stripe.ts wire.ts adapter interface
    lib/notify/                  # email, whatsapp, sms, in-app adapters
    components/ ui/ features/    # design system and feature components
    server/                      # server-only code (never imported by client)
  supabase/
    migrations/                  # all schema, RLS, triggers, views, functions
    seed/                        # seed destinations, rules, tiers, currencies
    tests/                       # RLS and concurrency tests
  tests/ e2e/ unit/
  public/ sw.js manifest.webmanifest
  .env.example                   # names only
```

### 3.3 Environment variable names (values never committed)

`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `DATABASE_URL`, `PII_ENCRYPTION_KEY` (server only), `QR_HMAC_SECRET_V1`, `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `PAYHERE_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `FEATURE_STRIPE_ENABLED`, `EMAIL_PROVIDER`, `RESEND_API_KEY` or `SENDGRID_API_KEY` or `SMTP_*`, `WHATSAPP_PROVIDER`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `SMS_PROVIDER_KEY`, `OSRM_BASE_URL`, `MAP_TILES_KEY`, `FX_PROVIDER_KEY`, `UPSTASH_REDIS_URL`, `UPSTASH_REDIS_TOKEN`, `SENTRY_DSN`, `ANALYTICS_KEY`, `CRON_SECRET`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `APPLE_OAUTH_*`.

Production boot must fail with a clear message if a required secret is missing, and must fail if the local persistence fallback flag is set (SYS-06).

### 3.4 Scheduled jobs (each idempotent, locked so one instance runs, logged in `job_runs`, alerting on failure)

| Job | Frequency | Purpose |
|---|---|---|
| expire-holds | every minute | Release expired `inventory_holds`, release split-billing holds |
| reconcile-payments | hourly | Compare gateway records to `payments`; flag mismatches |
| fx-refresh | daily (and on demand) | Update `fx_rates` |
| railway-queue-scan | daily | Create alerts at TrainLegDate minus 31 days (OPS-06) |
| tour-state-advance | hourly | PAID_LOCKED to IN_PROGRESS on start date; IN_PROGRESS to COMPLETED after end |
| balance-reminders | daily | Remind unpaid 70% balances (Section 4.10) |
| manifest-reminders | daily | Remind incomplete Stage 4 checklist |
| partner-confirmation-escalation | every 15 minutes | Escalate partner confirmations not answered in time |
| review-requests | daily | Post-tour review and tip prompts |
| draft-nurture | hourly | Saved-draft reminders to consenting users |
| retention-purge | daily | Delete passport scans and expired data per Section 5.4 |
| sitemap-regenerate | on content change and nightly | SEO |
| backup-verify | weekly | Confirm backup freshness |

## 4. SPEC GAPS RESOLVED (RULES THE SPEC LEAVES OPEN)

These rules complete THE SPEC. Where a value is marked ASSUMPTION it must be an admin-editable setting (Section 4.11) and listed in `docs/OPEN_QUESTIONS.md` for owner confirmation.

### 4.1 Booking integrity: holds, inventory and state machine

THE SPEC locks inventory only after the payment webhook (OPS-02). That can leave a customer who has paid with no room or vehicle. Add a soft hold in front of payment, and keep OPS-02 as the final authority.

1. **Per-date room inventory.** Table `room_inventory(hotel_id, room_type_id, date, total_allotment, blocked, booked, held)` with UNIQUE(hotel_id, room_type_id, date). Default `total_allotment` comes from `room_types_json[].total_allotment`; HOTEL_OWNER daily allotment edits and blackout dates override it. A CHECK constraint makes `booked + held <= total_allotment` when not blocked. Counters change only inside the same transaction that takes the row lock.
2. **Vehicle availability.** A vehicle is available for a date range when it is active, verified, insurance not expired on any date in the range, has no overlapping PAID_LOCKED assignment, no `partner_blackout_dates`, and no ACTIVE hold.
3. **Hold on payment start.** When the customer submits Stage 3, inside one transaction: lock rows (`SELECT ... FOR UPDATE`), re-run capacity checks (CAP-07), re-price on the server (PRICE-01), create `inventory_holds` for rooms and vehicles with `expires_at = now() + hold_minutes` (default 15), then create the payment session. If anything is unavailable, return the exact reason and alternatives; create no payment.
4. **On payment success** (webhook): run OPS-01 to OPS-03. Holds convert to bookings (`booked` increments, `held` decrements). Because holds exist, this normally succeeds.
5. **Paid-but-unavailable saga** (hold expired, partner blackout added, or race): first try automatic reassignment inside the same category; if impossible, mark the tour `NEEDS_ATTENTION` (flag column, red in ADMIN and WEBSITE_MANAGER dashboards), notify staff immediately, tell the customer, and apply `auto_refund_on_conflict_hours` (default 24, ASSUMPTION). Money is never silently kept.
6. **Payment in flight protection.** The expire-holds job extends a hold by a grace period (default 10 minutes) while a payment for that tour is `PENDING`.
7. **Tour states** (keep THE SPEC enums; extend `payment_status` with `PARTIALLY_REFUNDED`):

| From | To | Trigger |
|---|---|---|
| DRAFT | PAID_LOCKED | Paid amount reaches required threshold (deposit amount, or full for FULL_100; for split billing see 4.2) |
| PAID_LOCKED | IN_PROGRESS | Start date reached (job) |
| IN_PROGRESS | COMPLETED | End date passed and final milestone logged, or ADMIN closes |
| DRAFT, PAID_LOCKED | CANCELLED | Cancellation flow (4.3) or ADMIN |
| IN_PROGRESS | CANCELLED | ADMIN only |

Only these transitions are legal. A database function performs every transition, writes `audit_logs`, and a trigger blocks any direct status update. A trigger also blocks changes to stops, dates, hotels and vehicles when status is PAID_LOCKED or later, unless performed through the ADMIN override or an approved change request (RBAC-08).
8. **Change requests.** Table `change_requests(id, tour_id, requested_by, type [DATE_CHANGE|STOP_CHANGE|HOTEL_CHANGE|VEHICLE_CHANGE|PAX_CHANGE|CANCEL|OTHER], payload_json, status [OPEN|QUOTED|APPROVED|REJECTED|APPLIED|CLOSED], price_difference_usd, staff_notes, created_at)`. Approved changes re-run the pricing engine, compute the difference, collect or refund it, update inventory atomically and notify partners.
9. **Pricing snapshot.** At payment time store `tours.pricing_snapshot_json` (every line item, rate, multiplier, discount, tax, setting values, FX rate) so later rate or setting changes never alter an existing booking. Add this column to `tours`.

### 4.2 Group split billing (FLOW-12)

- The primary booker chooses N between 2 and 20. Shares default to equal; the last share absorbs rounding cents. Custom shares are allowed but must sum exactly to `AmountDueNow`.
- Each share is an unguessable signed link `BookingRef-SPLIT-k` stored in `split_payment_links(id, tour_id, index, amount_usd, token_hash, status [OPEN|PAID|EXPIRED|REFUNDED], payer_name, payer_email, payment_id, expires_at)`. Payers need no account.
- Required threshold = `AmountDueNow` of the chosen plan (ASSUMPTION: the "primary deposit threshold" in THE SPEC means the amount due now). When the sum of PAID shares reaches it, the tour becomes PAID_LOCKED.
- Inventory stays held for `split_hold_hours` (default 24, ASSUMPTION) instead of 15 minutes. If the threshold is not reached before expiry, release inventory, automatically refund every paid share to its payer, and notify all.
- Overpayment on a link is rejected; duplicate payment on a PAID link is refunded.

### 4.3 Cancellation and refund policy engine (ADMIN-EDITABLE)

**Data**
- `cancellation_policies(id, name, version, status [DRAFT|ACTIVE|ARCHIVED], is_default, effective_from, created_by, created_at)`
- `cancellation_policy_tiers(id, policy_id, min_days_before INT, refund_percent NUMERIC(5,2), label)`
- Seed the default policy with the tiers in Section 1.

**Rules**
1. `days_before` = whole calendar days from the cancellation date to `tours.start_date`, both in Asia/Colombo. No-show counts as 0 days and uses the catch-all tier.
2. Choose the tier with the largest `min_days_before` that is less than or equal to `days_before`.
3. Validation when ADMIN saves a policy: at least one tier with `min_days_before = 0`; no duplicate `min_days_before`; `refund_percent` between 0 and 100; refund percent must not decrease as `min_days_before` increases (more notice never means less refund). Show clear errors.
4. A policy is never edited in place once ACTIVE. Editing creates a new version (new policy row) with `effective_from`. New bookings use the version active at payment time; the tiers and version are copied to `tours.cancellation_policy_snapshot_json` and shown to the customer before payment (FLOW-11). Existing bookings keep their snapshot.
5. All customer-facing policy text (checkout, emails, invoices, policy page) is generated from the tiers in the database. No hard-coded policy text anywhere.
6. Refund amount = round(AmountPaidUsd x refund_percent / 100). ADMIN may apply a manual adjustment (for supplier costs already incurred, such as train tickets or permits already bought) only with a written reason; the adjustment is shown to the customer and audit logged.
7. Supplier-initiated cancellation, ADMIN-initiated cancellation, or force majeure: 100% refund, or tour credit if the customer prefers.
8. Flow: customer requests cancellation and sees the exact refund with the matching tier highlighted, then confirms. This creates a `change_requests` row of type CANCEL. ADMIN approves (optional auto-approve setting for amounts under a limit). Then: gateway refund in the original charge currency (4.4), inventory released, partners notified, credit note issued (4.6), partner ledger adjusted, tour set to CANCELLED and payment_status to REFUNDED or PARTIALLY_REFUNDED.

**Admin dashboard page "Cancellation Policy" must provide:** list of policy versions with status; create new version from current; editable tier table (days threshold and percentage with add, remove, reorder); live calculator ("cancelled N days before start gives X percent"); the auto-generated customer-facing text preview; validation errors; activate with effective date; archive; full audit trail of who changed what. Only ADMIN can activate; WEBSITE_MANAGER can view.

### 4.4 Multi-currency (USD, LKR, EUR, GBP, AUD, INR)

- All prices are computed, stored and contracted in USD. Conversion happens only for presentation and at payment.
- Tables: `currency_settings(code, symbol, decimals, enabled_display, margin_percent)` seeded with the six currencies; `fx_rates(id, quote_code, rate, source, fetched_at)` keeping history.
- The `fx-refresh` job updates daily. If the source fails, use the last good rate for up to 24 hours; after that disable non-USD display automatically, show USD only, and alert ADMIN.
- Non-USD amounts are shown as estimates (prefix with the approximately-equals sign) until checkout, where the exact charge currency and amount are shown before payment.
- Charge currency rule: PayHere supports USD and LKR (THE SPEC). Stripe's supported charge currencies are an admin setting (NEEDS OWNER INPUT). If the customer's display currency is LKR, charge in LKR through PayHere. If the display currency is not chargeable on any enabled gateway, charge in USD and show: "You will be charged X USD (approximately Y in your currency)".
- `payments` stores `usd_amount`, `charge_currency`, `charge_amount`, `fx_rate_id`, `fx_rate`. The 70% balance converts at the rate current when that payment is made, shown before paying.
- Refunds go back in the original charge currency: refund charge amount = refund USD / paid USD x original charge amount, rounded to the currency's minor unit.
- Format with `Intl.NumberFormat` using the customer's locale; INR and LKR formatting must be correct.
- Rounding: THE SPEC says `round()` for FinalTourTotal and AmountDueNow. Implement it as round-half-up to whole USD at exactly those two steps (setting `ROUND_FINAL_TO_WHOLE_USD`, default true, ASSUMPTION). Use integer cents or a decimal library internally for every other calculation, never floating point sums.
### 4.5 Additional tables required (not in THE SPEC schema)

Create these in migrations with RLS enabled on every table, indexes on every FK, and `created_at`/`updated_at`.

| Table | Purpose and key columns |
|---|---|
| `app_settings` | Versioned key/value settings editable by ADMIN (Section 4.11), with `updated_by`, audit logged |
| `cancellation_policies`, `cancellation_policy_tiers` | Section 4.3 |
| `currency_settings`, `fx_rates` | Section 4.4 |
| `tax_rules` | `name` (VAT, SSCL, other), `rate_percent`, `applies_to`, `inclusive`, `effective_from`, `effective_to` |
| `payments` | `id`, `tour_id`, `split_link_id`, `gateway`, `gateway_ref`, `purpose` [DEPOSIT, BALANCE, FULL, SPLIT_SHARE, TIP], `status` [PENDING, REQUIRES_ACTION, CAPTURED, FAILED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, DISPUTED, PENDING_VERIFICATION], `usd_amount`, `charge_currency`, `charge_amount`, `fx_rate_id`, `idempotency_key` UNIQUE, `failure_code` |
| `processed_webhook_events` | `provider`, `event_id` UNIQUE(provider, event_id), `payload_hash`, `received_at`, `processed_at`, `status` |
| `refunds` | `payment_id`, `tour_id`, `usd_amount`, `charge_amount`, `reason_code`, `tier_applied`, `manual_adjustment_usd`, `adjustment_reason`, `status` [REQUESTED, APPROVED, SUBMITTED, SETTLED, FAILED, REFUND_PENDING_MANUAL], `approved_by` |
| `invoices`, `invoice_counters` | Section 4.6 |
| `partner_ledger_entries` | `partner_user_id`, `entity_type`, `entity_id`, `tour_id`, `type` [PAYOUT_ACCRUAL, TIP, ADJUSTMENT, CLAWBACK, PAYOUT_PAID], `usd_amount`, `status`, `eligible_on`, `batch_id` |
| `partner_payout_batches` | `id`, `period`, `total_usd`, `status`, `paid_at`, `reference` |
| `tips` | `tour_id`, `vehicle_id`, `payment_id`, `usd_amount`, `status` |
| `tour_credits` | `id`, `code` UNIQUE nullable, `user_id` nullable, `usd_amount`, `remaining_usd`, `source` [REFERRAL, WIRE_CREDIT, GOODWILL, REFUND_AS_CREDIT], `expires_at`, `status` |
| `referrals` | `referrer_user_id`, `referred_user_id`, `promo_code_id`, `status` [PENDING, QUALIFIED, REWARDED, REJECTED], `qualified_tour_id` |
| `room_inventory`, `inventory_holds` | Section 4.1 |
| `change_requests` | Section 4.1 |
| `split_payment_links` | Section 4.2 |
| `train_rates` | `origin_place_id`, `destination_place_id`, `class` [FIRST_AC, SECOND_RESERVED, OTHER], `rate_usd_per_person`; needed for PRICE-05 because THE SPEC schema has only the baggage transfer rate |
| `railway_queue_items` | `tour_stop_id`, `train_date`, `alert_at`, `status` [WAITING_30_DAY_WINDOW, ALERTED, BOOKED, FALLBACK_USED], `fallback_preference`, `assigned_to`, `notes` |
| `documents` | `owner_user_id`, `tour_id`, `kind` [PASSPORT_SCAN, BANK_SLIP, OTHER], `storage_path`, `status`, `uploaded_at`, `delete_after` |
| `otp_codes` | Section 4.9 |
| `notifications`, `notification_templates` | Section 4.10 |
| `sos_events` | `tour_id`, `user_id`, `lat`, `lng`, `accuracy`, `message`, `status` [OPEN, ACKNOWLEDGED, RESOLVED], `acknowledged_by`, timestamps |
| `curated_packages`, `curated_package_stops` | Ready-made itineraries that load into the builder; slug, localized title and summary, hero image, `stops` with attractions, recommended days, price-from (computed), SEO fields, status |
| `content_posts`, `faqs` | Guides and blog (localized), SEO fields, author, status, scheduled publish |
| `contact_enquiries` | Pre-sale questions and custom-trip requests with source attribution |
| `job_runs` | `job`, `started_at`, `finished_at`, `status`, `error` |

Also resolve three schema gaps in THE SPEC:

- **Partner net rates.** THE SPEC 6.6 computes profit as customer paid minus supplier payouts, but no net-rate fields exist. Add `commission_percent` (NOT NULL, no default) to `hotels` and `vehicles`; payout = customer-priced component x (1 - commission_percent / 100). ADMIN must set it when linking a partner. NEEDS OWNER INPUT: confirm this model or provide net-rate tables.
- **`own` option.** `hotelId = 'own'` and `vehicle_type = 'own'` mean the customer arranges it. They are priced at zero, skip capacity validation, create no partner assignment, and show as "arranged by guest" on manifests.
- **Seasonal rules for vehicles.** `seasonal_pricing_rules.applies_to` may be VEHICLE or ALL (Spec 9.7), but THE SPEC formulas only multiply room rates. Implement: HOTEL rules multiply the nightly room rate (literal Spec 6.2.2, not meals, gala or extra beds); VEHICLE rules multiply transit-leg and local-day rates using the departure date of the leg; ALL does both. If no VEHICLE or ALL rule exists the vehicle price is unchanged.

### 4.6 Taxes and invoices

- Apply taxes exactly where THE SPEC says (6.4: the applicable government percentage on attraction package add-ons). Store rates in `tax_rules`, never in code. Any wider tax scope (for example on accommodation or transport) needs written sign-off from the owner's accountant. NEEDS OWNER INPUT: current VAT/SSCL rates, whether prices are tax-inclusive, legal entity name, registration and tax numbers.
- Invoice series: pro-forma `PF-YYYY-000001`, receipt `RC-YYYY-000001`, commercial tax invoice `INV-YYYY-000001`, credit note `CN-YYYY-000001`. Numbers come from `invoice_counters` updated with a row lock inside the same transaction that creates the invoice, so numbering is sequential and gap-free (database sequences can leave gaps, so do not use them for this).
- Invoices are immutable. A correction is a credit note plus a new invoice. The PDF is stored in a private bucket and downloaded through a short-lived signed URL.
- The invoice lists accommodation, transport, permits, taxes, discounts (group, full-payment, promo), the currency of charge, and the FX rate used.
- DEPOSIT_PAID issues a pro-forma and a deposit receipt; FULLY_PAID issues the commercial tax invoice (OPS-13).

### 4.7 Referral, credits, wire credit codes and tips

- Referral: a customer receives a personal code after a COMPLETED tour. The friend gets 50 USD off through `promo_codes` (first booking only, minimum spend setting default 500 USD, ASSUMPTION). The referrer receives a 50 USD `tour_credits` entry when the friend's tour reaches COMPLETED (ASSUMPTION, prevents fraud). Block self-referral and flag matching phone, payment fingerprint or device to ADMIN.
- Credits: applied after promo, never exceed the amount due, expire after `credit_expiry_months` (default 12, ASSUMPTION), tracked with remaining balance. ADMIN can issue goodwill and wire-transfer credit codes (SYS-10).
- Wire transfer: the customer uploads the slip, payment becomes PENDING_VERIFICATION, inventory is held for `wire_hold_hours` (default 72, ASSUMPTION). ADMIN verifies against the bank statement and records the received amount, currency and date; the system converts to USD with the rate of the receipt date and marks the payment CAPTURED. Mismatched amounts create a shortfall or credit.
- Tips: allowed after COMPLETED for 30 days. Not part of the tour total or invoice. A separate receipt is issued. Credited 100% to the assigned VEHICLE_OWNER ledger as type TIP; gateway fee handling is the setting `tip_fee_policy` (default PLATFORM_ABSORBS, ASSUMPTION).

### 4.8 Payments, webhooks, refunds, payouts

- All payment sessions are created on the server from a server-computed amount (PRICE-01). The browser redirect is never proof of payment. The booking confirms only from a verified webhook or a server-side status check.
- **PayHere:** build the checkout hash on the server. Verify the notification with `md5sig` computed as `strtoupper(md5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + strtoupper(md5(merchant_secret))))`. Confirm the formula against PayHere's current documentation before coding. Compare amount and currency with the stored payment; any mismatch is rejected and logged.
- **Stripe:** use hosted Checkout Sessions with `booking_ref` and `payment_id` in metadata. Verify with the raw request body and signing secret. Handle completed sessions, payment failures and refunds. Stripe availability for the owner's business entity is NEEDS OWNER INPUT; the adapter stays behind `FEATURE_STRIPE_ENABLED` until confirmed. PayHere alone must be able to run the whole business.
- **Webhook handler order:** read raw body, verify signature, insert into `processed_webhook_events` (unique constraint stops duplicates), respond quickly, then process in a transaction. Out-of-order events are compared by state before applying.
- **Idempotency:** every payment session and refund carries an idempotency key. A provider timeout is treated as unknown: query status first, never retry blindly.
- **Reconciliation job** (hourly): provider records versus `payments`; paid-without-booking, booking-without-payment and amount differences go to an ADMIN work queue. Paid-without-booking triggers the saga in 4.1.
- **Refunds:** by gateway API when available. If a gateway cannot refund by API, create `REFUND_PENDING_MANUAL` with a task for ADMIN to complete in the gateway portal and attach proof. Total refunded can never exceed total paid (database CHECK).
- **Chargebacks:** a dispute event sets `payments.status = DISPUTED`, freezes related partner payouts, and enables the Proof Pack export (OPS-10) with the booking record, policy snapshot, consent timestamp, communication log, scans, milestones and GPS entries.
- **Partner payouts:** accrue when the tour becomes PAID_LOCKED, become eligible `payout_hold_days` after COMPLETED (default 3, ASSUMPTION), pay by ADMIN-created batch, with clawback entries on cancellations. Hotel and vehicle owners see only their own ledger.
- **Fraud controls:** rate limits per IP, email and card fingerprint; manual review queue for high-value or mismatched-country bookings (threshold setting).

### 4.9 WhatsApp OTP (FLOW-06)

- `otp_codes(id, user_id, phone, code_hash, channel, expires_at, attempts, max_attempts, consumed_at, created_at)`. Store only an HMAC of the code. Default expiry 10 minutes, 5 attempts, resend cooldown 60 seconds, at most 5 sends per phone per hour and per IP. Compare in constant time. Never log codes.
- Send through the WhatsApp Business Cloud API using an approved authentication template. The owner must register and approve the template (NEEDS OWNER INPUT). Provide an SMS fallback adapter when WhatsApp delivery fails or the user chooses SMS.
- On success set `phone_verified = true`, restore `tl_pending_tour`, and bind it to `user.id`.
- Test mode with a fixed code is allowed only when `NODE_ENV` is not production.

### 4.10 Notification catalogue

Channels: email (required), WhatsApp templates, in-app realtime (Supabase Realtime), SMS fallback. Every message is rendered server-side from versioned, localized templates stored in `notification_templates`, sent through a queue with retries and a dead-letter state, idempotent per (event, recipient), and logged without sensitive content. Transactional mail always sends; marketing needs consent and one-step unsubscribe.

| Event | Recipients |
|---|---|
| Deposit or full payment received, booking confirmed with QR voucher, invoice or receipt | Customer |
| Split payment link created, paid, expiring | Primary booker, payer |
| Balance due reminders (days before the due date: 45, 35, 30) and overdue alert | Customer; ADMIN on overdue |
| Stage 4 checklist reminders (30, 14, 7, 3 days before start) until manifest and flights complete | Customer |
| Pickup details 48 and 24 hours before; driver details when assigned | Customer |
| New assignment, unanswered confirmation (escalate), breakdown reported, reassignment | HOTEL_OWNER, VEHICLE_OWNER, ADMIN, WEBSITE_MANAGER |
| Railway queue alert at date minus 31 days | ADMIN, WEBSITE_MANAGER |
| SOS alert | ADMIN, assigned chauffeur |
| Change request received, quoted, approved or rejected | Customer, staff |
| Cancellation confirmed and refund issued, credit note | Customer |
| Park swap or itinerary change | Customer, driver, hotel |
| Review request and tip prompt after completion | Customer |
| Saved-draft reminders at 1 hour, 24 hours, 72 hours (consenting users only) | Customer |
| Account events: verification, password reset, new-device login | User |
| Failed payment, refund failure, reconciliation mismatch, low inventory | ADMIN |

Balance due date (SPEC GAP): THE SPEC lets customers pay the 70% "at any time" but sets no deadline. Default `balance_due_days_before = 30` (ASSUMPTION). An unpaid balance triggers reminders and an ADMIN alert only; automatic cancellation is OFF by default and is an OWNER DECISION.

### 4.11 Admin settings (all editable by ADMIN only, versioned, audit logged; THE SPEC values are the defaults)

`group_discount_min_pax` = 5 (discount applies above this), `group_discount_percent` = 15, `full_payment_discount_percent` = 5, `deposit_percent` = 30, `driver_batta_usd_per_night` = 15, `standard_day_hours` = 8.0, `fatigue_max_hours` = 5.0, `fatigue_max_km` = 200, `gala_dates` = 12-24 and 12-31, `hold_minutes` = 15, `split_hold_hours` = 24, `wire_hold_hours` = 72, `balance_due_days_before` = 30, `railway_window_days` = 30, `railway_alert_lead_days` = 31, `sos_numbers` = 1912 and 1990, `referral_give_usd` = 50, `referral_get_usd` = 50, `referral_min_spend_usd` = 500, `credit_expiry_months` = 12, `payout_hold_days` = 3, `auto_refund_on_conflict_hours` = 24, `tip_fee_policy`, `ROUND_FINAL_TO_WHOLE_USD`, `retention_passport_days_after_trip` = 30, feature flags. Changes affect only new quotes; confirmed tours keep their `pricing_snapshot_json`.

---

## 5. SECURITY AND PRIVACY (MANDATORY)

### 5.1 Principles
Deny by default. Enforce authorization in the database (RLS) and again in server code. Validate every input with Zod on the server. Least privilege everywhere. No secret in the browser. Log security events without logging secrets or personal data.

### 5.2 Application security checklist
- HTTPS only with HSTS; secure, HttpOnly, SameSite cookies; CSRF protection on state-changing cookie-authenticated requests; strict CORS allow-list.
- Security headers: nonce-based Content-Security-Policy (no `unsafe-inline` scripts), `X-Content-Type-Options: nosniff`, `frame-ancestors` restriction, `Referrer-Policy: strict-origin-when-cross-origin`, minimal `Permissions-Policy` (geolocation only where SOS needs it), no framework version banner.
- Rate limits and bot challenges on login, signup, OTP send and verify, password reset, quote and price endpoints, promo validation, enquiry forms, magic-link lookup, SOS (generous but bounded).
- Parameterized queries only. Mass assignment prevented with explicit allow-lists. Rich text sanitized. Open redirects blocked. Uploads: content-type sniffing, size limits, virus scan where available, random names, private buckets, signed URLs.
- `?draft=` payloads: size cap, decompress safely (zip-bomb limit), schema validate, never trust prices inside them.
- Passwords: use Supabase Auth hashing; enforce FLOW-05 policy, check against breached passwords where possible, lockout and new-device alerts. MFA required for ADMIN and WEBSITE_MANAGER; recommended for partners.
- Secrets in the host secret manager; scan git history; rotate anything exposed. Dependency audit in CI fails on High and Critical. Lockfile committed.
- Admin routes protected by role middleware and RLS; sensitive actions (refund, role change, export, payout, override unlock) need re-authentication and are audit logged.
- `audit_logs` is append-only (trigger rejects UPDATE and DELETE; revoke those privileges).

### 5.3 Data isolation (RLS) details
- RLS gives row isolation, not column isolation. Implement partner PII masking (RBAC-11, RBAC-14) with database VIEWS or security-definer functions that expose only the allowed columns, and grant partners access to those views only, never to base tables.
- Write RLS tests per role, per table, per operation (SELECT, INSERT, UPDATE, DELETE), including attempts to read another customer's, another hotel's or another vehicle's rows.
- Service-role key is used only in server-only modules.

### 5.4 Sensitive data and retention
- Passport or NIC numbers: THE SPEC requires pgcrypto. Keep it, but the key comes from the server secret at runtime and is never stored in the database; encryption and decryption happen only in server-only functions, and decryption is logged. Passport scans live in a private bucket, access through signed URLs of a few minutes, only the owner, ADMIN, and (for permit processing) the staff roles that need them.
- Retention: delete passport scans and manifest identity fields `retention_passport_days_after_trip` days after tour end (default 30, ASSUMPTION) unless a legal hold applies. Financial records are retained as required by Sri Lankan law (NEEDS OWNER INPUT with accountant).
- Offline cache (SYS-13) stores only what is needed (itinerary, QR payload, emergency numbers, guest first name). No passport data in the service worker cache. Clear it on logout.

### 5.5 SECURITY REFINEMENT for the QR verify page (OPS-07, OPS-08)
Verification always checks the HMAC (constant-time compare, key id versioned so keys can rotate). Show the full live view (status, exact balance due, passenger count, assigned vehicle and hotel) to signed-in ADMIN, WEBSITE_MANAGER and the assigned HOTEL_OWNER or VEHICLE_OWNER. A scan by anyone else sees only: valid or invalid, booking reference and guest first name. The owner can relax this in settings. Every scan writes an audit row in either case.

### 5.6 Privacy and legal
- Sri Lanka's Personal Data Protection Act (No. 9 of 2022) and, for EU and UK guests, GDPR/UK GDPR. NEEDS OWNER INPUT: have a Sri Lankan lawyer confirm obligations.
- Cookie and analytics consent gate: non-essential scripts load only after consent; consent logged with policy version; withdrawable.
- Data subject rights workflow: export, correction, deletion (anonymize what must be retained), with a tracked deadline.
- Versioned Terms, Privacy Policy, Cookie Policy and Cancellation Policy text; acceptance stored per booking.
- Consumer clarity: show the total price with all mandatory taxes and fees and the cancellation tiers before payment.
- Children: travelers under 18 are booked by an adult guardian; no marketing profiling of minors.
- Geolocation (SOS, driver milestones): explicit permission prompt with plain-language purpose; GPS stored only for safety and dispute evidence.
---

## 6. PERFORMANCE, SEO AND ANALYTICS

### 6.1 Performance targets (release gates)
- Core Web Vitals at the 75th percentile on mobile: LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1. Lighthouse CI budgets fail the build when exceeded.
- Public pages: initial JavaScript at most 170 KB compressed; the builder, map, dashboards and PDF code are code-split and loaded on demand.
- Public catalog pages use static generation with incremental revalidation; admin edits revalidate by cache tag so changes appear within seconds.
- Images: `next/image` with AVIF and WebP, responsive sizes, blur placeholders, explicit width and height (no layout shift), hero image prioritized, everything else lazy. Fonts are self-hosted with `next/font`, subset, `display: swap`.
- Map is lazy-loaded and never on the LCP path. Third-party scripts load after consent and after the page is interactive.
- Builder pricing: client estimate uses the same `pricing.ts` module with debounce; route calls use the cache and AbortController (SYS-07); the server re-prices on checkout.
- Database: indexes listed in 2.8, no N+1 queries, pagination on all lists, connection pooling, slow-query log reviewed.
- Works on slow mobile networks and low-end phones; the confirmed tour works offline (SYS-13).

### 6.2 SEO
- Server-rendered or statically generated pages: home, `/destinations`, `/destinations/[slug]`, `/attractions/[slug]`, `/packages` and `/packages/[slug]` (from `curated_packages`), `/guides/[slug]`, `/plan`, about, contact, policies.
- One canonical URL per page; reciprocal hreflang when more languages are added; XML sitemap index regenerated on content change; `robots.txt` blocks `/api`, `/admin`, dashboards, `/verify` and shared draft states.
- A shared itinerary link (`/plan?draft=...`) is `noindex` with canonical to `/plan`.
- Metadata templates with per-page overrides, unique titles and descriptions, generated Open Graph images.
- Structured data (JSON-LD) validated in CI: Organization/TravelAgency, BreadcrumbList, TouristDestination and TouristAttraction, TouristTrip or Product with Offer for packages (price-from), FAQPage only where the same FAQ text is visible, AggregateRating and Review only from genuine approved reviews.
- Proper 301, 404 and 410 behavior; no soft 404s; internal linking: destination to attractions to packages to guides and back.
- Content plan the agent should scaffold (owner supplies real text and photos): a guide per destination; best time to visit by season and region; safari comparison (Yala, Udawalawe, Wilpattu); scenic train guide; ready-made 5, 7, 10 and 14 day itineraries; practical info pages (weather, packing, etiquette, entry requirements with a link to the official source and a last-reviewed date). Never publish invented facts: placeholder content is clearly marked DRAFT and unpublished.

### 6.3 Analytics (consent-gated, no personal data in events)
Events: `builder_started`, `stop_added`, `package_selected`, `price_breakdown_viewed`, `currency_changed`, `draft_shared`, `draft_saved`, `checkout_started`, `otp_sent`, `otp_verified`, `payment_started`, `payment_succeeded`, `payment_failed`, `split_created`, `manifest_completed`, `review_submitted`, `referral_shared`. ADMIN sees a funnel (visit to builder to checkout to paid) with drop-off and traffic source, stored on the tour as first-touch and last-touch attribution (UTM and referrer, only after consent).

---

## 7. QUALITY, OPERATIONS AND TEST VECTORS

### 7.1 Test strategy
- **Unit (Vitest):** pricing, days and dates, capacity, cancellation tiers, fatigue, age brackets, referral and credit rules, FX conversion and rounding. Property tests: refund never exceeds paid; sum of line items equals total.
- **Database tests:** RLS for every role and operation; triggers (PAID_LOCKED lock, audit_logs append-only, illegal state transitions); concurrency (two tours racing for the last room, 50 parallel holds for one room); migrations apply cleanly on an empty database.
- **Integration:** PayHere and Stripe webhooks with signed fixtures (valid, tampered, replayed, out of order); email and WhatsApp adapters with mocks; OSRM mock.
- **End to end (Playwright):** build itinerary as guest, share the link, open on another browser, sign up with OTP, pay deposit (sandbox), partner confirms, driver milestones, QR scan, pay balance, invoice downloaded, complete tour, tip, review, referral; split billing success and expiry; cancellation with each tier; change request; park swap; SOS; offline mode; each role's forbidden-action attempts.
- **Security tests:** authorization matrix, injection and upload suites, rate-limit checks, header checks, dependency audit, secret scan.
- **Accessibility:** automated axe checks in CI plus manual keyboard and screen-reader pass of the builder and checkout.
- **Load (k6 or similar):** pricing endpoint, builder route calls, search, checkout, webhook burst; report p50, p95, p99 and error rate; meet Section 6.1.
- **Time zone tests:** the whole suite runs with `TZ=UTC` and `TZ=Asia/Colombo`; results must be identical.

### 7.2 Operations and delivery
- Environments: local, staging (sandbox gateway keys, anonymized or fake data), production. Staging is `noindex` and password protected.
- CI stages: lint, type check, unit, database tests, build, e2e, security scans, dependency audit, performance budget; deploy to staging; smoke test; manual approval; deploy to production; post-deploy smoke test.
- Migrations are versioned, forward-safe (add before remove), tested on a copy before production.
- Monitoring: Sentry with release tags and personal-data scrubbing; structured logs with `request_id`; uptime checks on home, plan, pricing API, checkout start, health endpoint; alerts on payment success rate drop, 5xx rate, webhook failures, job failures, reconciliation mismatches, certificate expiry, queue age.
- Backups: use the managed database's point-in-time recovery (confirm the plan includes it), keep a second independent backup of storage, test a full restore before launch and monthly, record the time taken. Targets: data loss window 15 minutes or less, recovery within 1 hour.
- Runbook `docs/RUNBOOK.md`: rollback, secret rotation, payment incident, data breach (notify within the legal deadline), SOS handling, partner no-show.

### 7.3 Golden test vectors (the agent must turn each into an automated test)

| ID | Input | Expected result |
|---|---|---|
| G1 | Package hours [4.5, 4.5] | 9.0 / 8.0 gives 2 days |
| G2 | Package hours [10.0] | 2 days |
| G3 | Package hours [8.0] | 1 day |
| G4 | No packages, or [3.5] | 1 day (the max(1, ...) rule) |
| G5 | Start 2026-12-20, stop days [2, 1, 3] | Stop 1: 12-20 to 12-22; Stop 2: 12-22 to 12-23; Stop 3: 12-23 to 12-26; total 6 days; gala supplement applies to Stop 3 only (night of 12-24) |
| G6 | Adults 3, Children 2, Infants 1; one vehicle with max_passengers 5 | Seats needed 6, provided 5: VEHICLE_CAPACITY_EXCEEDED; suggested quantity ceil(6/5) = 2 |
| G7 | Adults 2, Children 2, Infants 1; room max_beds 3, quantity 1 | Beds needed 4 (infants excluded), provided 3: ROOM_CAPACITY_EXCEEDED; suggested quantity 2 |
| G8 | Gala fee 100; Adults 2, Children 2 | 100 x (2 + 0.5 x 2) = 300 |
| G9 | Meal rate 20; Adults 2, Children 2; 3 nights | 20 x 3 x 3 = 180 |
| G10 | Hotel has no driver quarters; chauffeured; 3 nights; quantity 1 (then 2) | 15 x 3 x 1 = 45 (then 90) |
| G11 | Gross 2000; Adults + Children = 6 (infants are not counted for the discount); deposit plan; no promo | After group 1700; Final 1700; DueNow 510; Balance 1190 |
| G12 | Same, full plan; then with promo 50 | 1700 x 0.95 = 1615; with promo 1565; effective combined discount 19.25 percent (never 20) |
| G13 | Gross 2000; Adults + Children = exactly 5 | No group discount (rule is more than 5) |
| G14 | Tour starts 2027-03-01; cancelled on 2027-01-25, 02-10, 02-20, 02-26 | Days before 35, 19, 9, 3: refunds 100, 50, 25, 0 percent with the seed tiers |
| G15 | Ages 5.99, 6.0, 11.99, 12.0 | Infant, Child, Child, Adult |
| G16 | 807.5 under the whole-USD rule | 808 (round half up) |

---

## 8. DESIGN SYSTEM AND SCREENS (MODERN, SIMPLE, CLEAN, ICONIC)

### 8.1 Design principles
- **Calm luxury.** Generous white space, large photography, few colors, one clear action per screen. Nothing decorative that does not help someone decide or book.
- **One signature motif:** a thin route line connecting pearl-shaped dots. It appears in the logo mark, the hero, the builder's stop timeline, loading states and section dividers. This is what makes the site recognizable.
- **Mobile first.** Most visitors browse on phones. Design the 360 px width first, then scale up. Thumb-reachable primary actions; 44 px minimum touch targets.
- **Honest and transparent.** Price breakdowns, cancellation tiers and inclusions are visible, never hidden.
- **Fast feels premium.** No heavy sliders or autoplay video above the fold; video is optional, lazy and muted.

### 8.2 Design tokens (contrast ratios were computed, not guessed)

| Token | Light mode | Notes |
|---|---|---|
| `--pearl` background | #F8F6F1 | Page background |
| `--surface` | #FFFFFF | Cards |
| `--ink` text | #0B1F2A | 15.63:1 on pearl |
| `--muted` text | #4A5B66 | 6.53:1 on pearl |
| `--ocean` primary | #0B6E7F | 5.48:1 on pearl; white text on it is 5.91:1 (primary buttons) |
| `--gold` accent | #E8B04B | Highlights, badges, selected states; ink text on gold is 8.64:1 |
| `--success` | #17692F | 6.28:1 on pearl |
| `--danger` | #B3261E | 6.05:1 on pearl |

Dark mode (`users.preferred_theme`, default follows the device): background #0B1F2A, text #F8F6F1 (15.63:1), primary on dark #5CC4D4 (8.28:1), surfaces slightly lighter than the background. Do not use white text on a coral or orange button (a tested coral gave only 4.33:1).

Typography: headings in Fraunces (soft serif, used sparingly for H1 and H2), interface and body in Manrope; both via `next/font`, self-hosted, with a system fallback stack. Fluid sizes with `clamp()`, body 16 to 18 px, line height 1.5 to 1.65. Spacing on an 8 px scale. Radius 16 px cards, fully rounded pills and chips. Soft, low-contrast shadows. Motion 150 to 250 ms with easing; the route line may animate once on the hero; every animation respects `prefers-reduced-motion`.

Icons: lucide-react, one stroke width everywhere. THE SPEC stores `emoji` on destinations and attractions; keep the columns, but render category icons from `category_tag` in the public UI and use the emoji only in admin lists or as a fallback.

### 8.3 Core components
Top navigation with currency switcher and language slot; primary and secondary buttons; destination and attraction cards (image, tag chips, season hint, "from" price); package cards; stop timeline (route-line motif); traveler counter with child age inputs; date picker (calendar dates only, Asia/Colombo); vehicle and room selectors that show capacity at a glance; live price chip with expandable breakdown drawer; inline warning banners (fatigue, capacity, blackout) each with a one-tap fix; step indicator; rating stars; review card with photos; trust strip; cancellation tier table generated from the database; skeleton loaders; empty states; toast and confirmation patterns; WhatsApp contact button.

### 8.4 Public screens

1. **Home.** Full-width hero image with one headline, one sentence, and one primary button: "Build your Sri Lanka journey". Under it a compact route-line preview of popular stops. Then: three ready-made journeys, "How it works" in three steps, destination grid, transparent pricing promise, trust strip, reviews with photos, FAQ, final call to action.
2. **Plan (the builder).** The signature feature. Desktop: map on one side, steps on the other. Mobile: map header with a bottom sheet. Steps: Travelers, Places, Experiences, Stay and Ride, Review. Price chip stays visible and updates live; changing currency updates it too. Stops auto-sort; days and dates appear as stops are added; warnings appear inline with fixes. Save draft, share link, and proceed. No account needed until checkout.
3. **Destination, attraction and package pages.** Photography first, "best months", difficulty, monsoon advisory, packing tips, attraction tiers with durations, "add to my journey" button, related stops, reviews, FAQ.
4. **Checkout.** Short and calm: Stage 3 fields only, payment plan choice showing both totals and the 5 percent saving, cancellation tiers and the consent checkbox, split-billing option, payment method, clear exact charge currency and amount. No passport fields.
5. **Payment result and booking confirmation.** QR voucher, next steps checklist (Stage 4), add to calendar, WhatsApp contact.
6. **Booking lookup** by reference and email (magic link) for balance payment and details.
7. **Auth:** sign up, sign in, WhatsApp OTP, Google and Apple sign-in.
8. **Guides, About (company, licenses actually held, team), Contact and WhatsApp, Policies (rendered from the database), 404 and error pages with useful links.**
9. **`/verify/{bookingRef}`:** minimal, legible in sunlight, large status indicator.

### 8.5 Dashboards by role

| Role | Pages |
|---|---|
| ADMIN | Overview (today's arrivals, active tours, open SOS, red flags, pending approvals, failed payments); Bookings and tour detail; Change requests; Master User Directory; Catalog (destinations, attractions with packages, hotels with room types, vehicles); Pricing (route matrix editor, local day rates, train rates, seasonal rules, promo codes, tax rules); Finance (payments, refunds, partner ledger and payout batches, profit ledger, reconciliation); **Cancellation Policy editor (4.3)**; Settings (4.11, currencies and FX, gateways); Railway queue; Review moderation; Content and curated packages; Audit logs; Chargeback Proof Pack export; Funnel analytics |
| WEBSITE_MANAGER | Overview; Bookings (no financial ledger); Catalog; Pricing (no payouts or gateway keys); Railway queue; Mid-tour reassignment and park swap; Reviews; Content; Change requests (prepare and recommend, ADMIN approves money moves) |
| CUSTOMER | My tours; Tour detail with itinerary, QR voucher, dates, assigned driver and hotel when confirmed; Stage 4 checklist with progress (manifest, passport scans, flights, emergency contact); pay balance; invoices and receipts; change request; cancel with tier preview; SOS during the tour; tip; review and referral code; profile and data export or deletion |
| HOTEL_OWNER | Arrivals (masked projection); room booking confirmations; allotment and blackout calendar; payout ledger; hotel profile |
| VEHICLE_OWNER | Assignments; day-by-day route and schedule; milestone buttons; breakdown report; maintenance blackout calendar; payout and tips ledger; vehicle and license profile |

Pending partners see only a "waiting for approval" state. Every dashboard is mobile friendly (drivers and receptionists use phones).

### 8.6 Accessibility (WCAG 2.2 AA)
Semantic landmarks, skip link, visible focus, full keyboard operation of the builder, labelled form fields with clear error text, price changes announced politely to screen readers, mandatory alt text for catalog images, no color-only meaning, respect reduced motion, text resizable to 200 percent. Automated axe checks block the build on serious violations.

---

## 9. CUSTOMER ATTRACTION AND CONVERSION STRATEGY

Build these deliberately; each one has a technical requirement.

1. **Instant-price journey builder as the hero feature.** Visitors design a route and see an honest total in under a minute with no signup. Requirement: the builder works without login, prices live with the shared module, and saves progress.
2. **Radical price transparency.** One breakdown drawer listing transport, stay, meals, driver allowance, permits, taxes, discounts. Show the 5 percent full-payment saving and the 15 percent group discount where they apply. Requirement: breakdown is generated from the same calculation, never typed by hand.
3. **Risk reversal.** Show the cancellation tiers (from the database) on the builder's Review step and at checkout; offer the 30 percent deposit; show secure payment logos only for gateways actually enabled.
4. **Real social proof only.** Verified-tour reviews with photos (OPS-16), rating aggregates, "traveled with us" counts from real data. Never show fabricated reviews, fake countdown timers or invented scarcity.
5. **Honest availability signals.** When inventory is genuinely low, show it ("2 rooms left for these dates") from `room_inventory`. Never fake urgency.
6. **Group and share loop.** Shareable itinerary links and split billing make groups plan together, which brings in more travelers per booking.
7. **Referral engine.** Give 50 USD, Get 50 USD with a one-tap share (WhatsApp first).
8. **WhatsApp-first support.** Floating contact entry and prefilled messages including the draft link; staff reply targets shown honestly; after-payment updates on WhatsApp.
9. **Draft recovery.** Saved drafts trigger consented reminders at 1, 24 and 72 hours with a deep link back to the exact itinerary.
10. **SEO content engine.** Destination and itinerary guides that answer real questions and link into the builder, plus a library of ready-made journeys that load into the builder with one tap (this is where `curated_packages` earns traffic).
11. **Multi-currency comfort.** Prices in the visitor's own currency (USD, LKR, EUR, GBP, AUD, INR) with the exact charge shown before payment.
12. **Trust pack.** About page with company details and the licenses and registrations the owner actually holds (SLTDA number etc. supplied by the owner), driver profiles with photo, languages and experience (already in the `vehicles` schema), hotel photos, and visible policies.
13. **Speed and polish.** The performance gates in 6.1 are part of the strategy: a fast, clear site converts better and ranks better.
14. **Post-tour growth.** Review request, tip prompt, referral code, and a "plan your next trip" prompt with the previous journey as a template.
15. **Measure and improve.** The funnel dashboard (6.3) shows where visitors leave; the agent must propose one improvement per month based on it.
---

## 10. OPERATING METHOD FOR ANTIGRAVITY

1. Put `AGENTS.md` at the project root and the long documents in `docs/`. Keep rule files short (one third-party guide reports a 12,000 character limit per Antigravity rules file, so treat that as a ceiling and keep each rule file well under it). Long material lives in `docs/` and rules point to it.
2. Work one phase at a time (Section 11). Paste only that phase's prompt. Start a fresh agent task per phase so context stays small.
3. Keep terminal and browser permissions on the review-before-run setting for the first phases. Never allow the agent to run destructive database commands against production, and never give it production secrets; use a development Supabase project and sandbox gateway keys.
4. After each phase: run the tests yourself, open the running app, check `docs/SPEC_COVERAGE.md`, commit to git, then approve the next phase.
5. If the agent proposes something not in this file or THE SPEC, it must write it in `docs/DECISIONS.md` and wait for approval.

## 11. BUILD PHASES (PASTE-READY PROMPTS)

Each prompt assumes the agent has read `AGENTS.md`, `docs/pearlians_technical_logical_system_scope.md` and `docs/PEARLIANS_BUILD_BLUEPRINT.md`.

### Phase 0: Foundation
Prompt: "Initialize the project per Blueprint Section 3: Next.js App Router, React 18, TypeScript strict, Tailwind, shadcn/ui, lucide-react, Zod, Vitest, Playwright, ESLint, Prettier, Husky, CI pipeline, environment validation that fails fast, `.env.example` with names only, and the folder layout in 3.2. Create `docs/SPEC_COVERAGE.md` from the matrix in Section 2 with every ID set to NOT_STARTED, plus empty `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md` (seed it with Section 13) and `docs/RUNBOOK.md`. Add the design tokens from 8.2 as CSS variables with light and dark themes. Do not build features yet."
Show me: running app, passing lint, type check and empty test run, the coverage file.

### Phase 1: Database, security and seed data
Prompt: "Write Supabase migrations for every table in THE SPEC section 9 (DB-01 to DB-13) and every table in Blueprint 4.5, with enums, constraints, indexes and RLS enabled on all tables. Implement the masked partner views (5.3), the `tour_days` view, the append-only `audit_logs` trigger, the PAID_LOCKED lock trigger, the tour state-transition function and trigger (4.1), the invoice counter function (4.6) and the refund-never-exceeds-paid check. Seed: destinations with the `route_order_index` values from THE SPEC 4.1 (mark any content you invent as SAMPLE and unpublished), the six currencies, the default cancellation policy tiers from Section 1, the settings in 4.11. Write database tests for RLS per role and operation, triggers and the room-race concurrency case."
Show me: migration run on a clean database, all database tests green. IDs: DB-01..13, RBAC-01, RBAC-08, RBAC-11, RBAC-14, OPS-09 (database part).

### Phase 2: Core engines with golden tests
Prompt: "Implement pure, framework-free TypeScript modules with unit tests: money and rounding (4.4), date arithmetic on `YYYY-MM-DD` strings that never uses `toISOString()` (ROUTE-06), route ordering, proximity recommendation, days-per-stop, date propagation, OSRM client with in-memory and session cache keyed by coordinate string plus AbortController and a safe fallback when OSRM is down, fatigue detection, age brackets, vehicle and room capacity validation with resolution suggestions, and `src/lib/pricing.ts` covering PRICE-02 to PRICE-17 including seasonal rules for HOTEL and VEHICLE (4.5), cancellation tier calculation (4.3) and referral and credit math. Implement every golden vector G1 to G16 from 7.3 as a test. The pricing module must refuse to price a leg with a missing `route_pricing_matrix` entry (return `ROUTE_RATE_MISSING`, never zero). Run the suite under TZ=UTC and TZ=Asia/Colombo."
Show me: test output for both time zones. IDs: ROUTE-01..08, CAP-01..07, PRICE-01..17, FLOW-02 (codec).

### Phase 3: Authentication, roles and security baseline
Prompt: "Implement Supabase Auth with HttpOnly sessions, the five roles, pending-approval partner registration, role middleware, ADMIN-created partner accounts with linking, Google and Apple OAuth, registration with the FLOW-05 password policy, the WhatsApp OTP flow and SMS fallback behind adapters (4.9), guest magic-link lookup, MFA for ADMIN and WEBSITE_MANAGER, rate limiting, CSRF protection, security headers and CSP (5.2), and the audit logging helper. Provide mocks for WhatsApp and SMS in development. Write an authorization test that signs in as each role and tries forbidden actions."
Show me: forbidden-action test results. IDs: RBAC-01..15, FLOW-03..08, SYS-12.

### Phase 4: Admin and manager dashboards, catalog and settings
Prompt: "Build the ADMIN and WEBSITE_MANAGER dashboards (8.5) with catalog CRUD for destinations, attractions with packages and residency fees, hotels with room types, vehicles, route pricing matrix editor, local day rates, train rates, seasonal rules, promo codes, tax rules, curated packages and content posts; the Master User Directory; the settings page (4.11); currency and FX settings with the fx-refresh job; the Cancellation Policy editor exactly as specified in 4.3 with validation, versioning, live calculator and generated policy text; the audit log viewer. Media upload goes to storage with validation. Every mutation is audit logged and role-restricted."
Show me: screen recordings or screenshots per page, and role restriction tests. IDs: RBAC-02..06, ROUTE-03..04, DB seed content workflows.

### Phase 5: Public website and journey builder
Prompt: "Implement the design system (Section 8) and the public site (8.4), following flows F1 to F4 in `docs/UX_FLOW.md`: home, destinations, attractions, curated packages, guides, about, contact, policies rendered from the database, and the Plan builder with the map, stop timeline, traveler counters with child ages, residency tier, packages with time slots, vehicle and room selection, live price chip and breakdown drawer, currency switcher, inline warnings with one-tap fixes, save draft, shareable `?draft=` link, and `tl_pending_tour` restore. The builder uses the shared engines from Phase 2. Public pages are statically generated with revalidation. Add SEO metadata, sitemap, robots, structured data. Meet the performance budgets in 6.1."
Show me: Lighthouse mobile results, accessibility scan, a recorded builder session. IDs: FLOW-01..03, SYS-07, plus UI parts of ROUTE and CAP.

### Phase 6: Checkout, holds, payments, invoices
Prompt: "Implement Stage 3 checkout (FLOW-09 to FLOW-13) following flows F5 and F6 in `docs/UX_FLOW.md`, blackout and fleet availability validation, the inventory hold system (4.1), server-side re-pricing, payment plans, split billing (4.2), PayHere integration with correct hash and `md5sig` verification, Stripe behind a feature flag, wire transfer with slip upload and ADMIN verification, FX-aware charge currency rules (4.4), idempotent webhook processing with `processed_webhook_events`, the paid-but-unavailable saga, the reconciliation job, PDF invoices and receipts with gap-free numbering (4.6). Use sandbox credentials only. Write signed-webhook fixtures for valid, tampered, replayed and out-of-order events."
Show me: sandbox payment end to end, webhook test results, invoice PDFs. IDs: SYS-08..10, OPS-01..02, OPS-13, FLOW-09..13, CAP-07.

### Phase 7: Dispatch and partner portals
Prompt: "Implement flows F12 to F14 in `docs/UX_FLOW.md` and automatic fleet assignment (OPS-03), PENDING_PARTNER_CONFIRMATION, the HOTEL_OWNER and VEHICLE_OWNER dashboards with masked views only (RBAC-11 to RBAC-15), confirmations and rejections, red flags for staff, escalation job for unanswered confirmations, the 1-click backup vehicle and alternative hotel reassignment engine (OPS-04, OPS-05), allotment and blackout calendars writing to `room_inventory` and `partner_blackout_dates`, milestone logging with GPS to `audit_logs`, and the partner ledger with accruals, payout batches and clawbacks (4.8). Use `commission_percent` from 4.5."
Show me: a full dispatch simulation, reassignment demo, and a test proving partners cannot see masked fields. IDs: OPS-03..05, OPS-09, RBAC-10..15.

### Phase 8: Customer dashboard, operations, safety
Prompt: "Implement the CUSTOMER dashboard (8.5) following flows F7 to F11 in `docs/UX_FLOW.md`: itinerary, Stage 4 manifest with encrypted identity fields and private document vault (FLOW-14 to FLOW-16, 5.4), balance payment, invoices, change requests, the cancellation flow with tier preview and refunds (4.3, 4.8), QR voucher with HMAC signature and the verify page with the refinement in 5.5, the Chargeback Proof Pack export (OPS-10), the Railway Ticket Queue with the 30-day logic (OPS-06), park closure swap with recalculation (OPS-12), SOS (OPS-11) and the offline service worker (SYS-13) with the privacy limits in 5.4."
Show me: airplane-mode test, SOS test, cancellation tier tests, proof pack sample. IDs: FLOW-14..16, OPS-06..12, OPS-14, SYS-13.

### Phase 9: Post-tour, notifications, retention
Prompt: "Implement tipping to the driver ledger, review and photo submission with moderation, the referral engine and credits (4.7), the complete notification catalogue with templates and retries (4.10), balance-due reminders, draft nurture with consent, and the retention-purge job (5.4). Implement data export and account deletion for users."
Show me: end-to-end test from completion to referral reward. IDs: OPS-15, OPS-16, remaining notifications.

### Phase 10: SEO, content scaffolding, analytics, performance polish
Prompt: "Complete technical SEO (6.2), structured data validation in CI, generated Open Graph images, the content scaffold with unpublished DRAFT placeholders and clear TODO markers for owner-supplied text and photos, consent-gated analytics with the event list and the funnel view (6.3), and fix every performance and accessibility issue found until the targets in 6.1 and 8.6 are met on the key templates."
Show me: Lighthouse and axe reports before and after.

### Phase 11: Hardening and launch readiness
Prompt: "Run a full security review against Section 5 and the OWASP Top 10; run dependency audit and secret scan including git history; run load tests (7.1) and fix bottlenecks; verify backups with a timed restore; configure monitoring and alerts (7.2); finalize the RUNBOOK; complete `docs/SPEC_COVERAGE.md` so every ID is TESTED or has an owner-approved exception; produce a launch checklist report with remaining risks stated honestly."
Show me: the completed coverage file, security report, load test numbers, restore time.

## 12. DEFINITION OF DONE AND LAUNCH GATE

An item is done only when: implemented, covered by an automated test including failure paths, authorized at the database, validated on the server, logged and monitored, documented, and its ID is TESTED in `docs/SPEC_COVERAGE.md`.

Launch is blocked until all of these are true:
- Every row in Section 2 is TESTED or has an owner-approved exception.
- All golden vectors G1 to G16 pass in both time zones.
- RLS and authorization tests pass for all five roles.
- Sandbox payments pass for success, failure, 3-D Secure where offered, replayed webhook, tampered webhook, split billing success and expiry, balance payment, refund at each cancellation tier. Then small real-money tests in live mode with each enabled gateway.
- Last-room race test passes; hold expiry works; paid-but-unavailable saga tested.
- No High or Critical findings in security review; secrets rotated; admin MFA on.
- Core Web Vitals and accessibility targets met on mobile.
- Backup restore tested and timed; monitoring and alerts live; runbook complete.
- Legal pages approved by the owner's lawyer; tax rates and invoice details approved by the owner's accountant; cookie consent verified.
- Real photos, copy, licenses and company details supplied by the owner replace all SAMPLE content.
- Email authentication (SPF, DKIM, DMARC) valid; WhatsApp templates approved.

## 13. ASSUMPTIONS AND OPEN QUESTIONS FOR THE OWNER

Copy this table to `docs/OPEN_QUESTIONS.md`. Every item is an admin setting or an easy change; the agent proceeds with the default and flags it.

| # | Item | Default used | Owner action |
|---|---|---|---|
| 1 | Rounding of FinalTourTotal and AmountDueNow | Round half up to whole USD | Confirm whole dollars or cents |
| 2 | Split billing threshold | Equals AmountDueNow of chosen plan | Confirm |
| 3 | Hold durations | 15 min card, 24 h split, 72 h wire | Confirm |
| 4 | Balance due date and overdue behavior | 30 days before start; alerts only, no auto-cancel | Decide |
| 5 | Partner payout model | `commission_percent` per partner, no default | Provide commission or net-rate model |
| 6 | Tax rates, inclusive or exclusive, entity and tax numbers | None hard-coded | Provide with accountant |
| 7 | Stripe eligibility for your business | Feature flag off | Confirm availability or choose another international gateway |
| 8 | WhatsApp Business API account and approved OTP template | Mock in development | Register and approve |
| 9 | FX rate provider and margin | Adapter, margin 0 | Choose provider and margin |
| 10 | Map tile provider | Vector tile provider with production rights | Choose and supply key |
| 11 | Hosting and database region | Vercel-type host, Supabase Asia region | Confirm |
| 12 | Passport retention | 30 days after trip | Confirm with lawyer |
| 13 | Referral rules | Minimum spend 500 USD; referrer paid when friend's tour completes; credits expire after 12 months | Confirm |
| 14 | Tip fee policy | Platform absorbs gateway fee | Confirm |
| 15 | Partner payout hold | 3 days after completion | Confirm |
| 16 | Auto-refund when paid but unavailable | After 24 hours | Confirm |
| 17 | Languages at launch | English only; structure ready for more | Choose next languages |
| 18 | Infants defined as under 6 | As in THE SPEC | Confirm this matches park and hotel rules you apply |
| 19 | Seasonal multiplier scope | Room nightly rate (and vehicle rates when a VEHICLE rule exists); not meals, gala, extra bed | Confirm |
| 20 | Promo percent base and minimum spend check | Percent applies to the amount after group and full-payment discounts; minimum spend tested against GrossSubtotal | Confirm |
| 21 | Gateway fee in refunds | Customer refund is a percent of the full amount paid | Confirm |
| 22 | Brand assets | Placeholder wordmark and pearl-route motif | Supply logo, photography, copy, licenses held |
| 23 | Legal entity, address, registration numbers, support hours | Placeholders | Supply |
| 24 | Can unauthenticated QR scanners see full status? | No, minimal view only (5.5) | Confirm |
| 25 | OSRM server for production | Configurable URL; self-hosted or paid instance | Choose and fund hosting |
| 26 | Domain and email sending domain | pearlians.lk as named in THE SPEC | Confirm domain and DNS access |

## 14. WHAT TO UPLOAD TO ANTIGRAVITY AND THE FIRST MESSAGE

Place these in a new empty project folder, then open it in Antigravity:
1. `AGENTS.md` at the project root (the short rules file delivered with this blueprint).
2. `docs/pearlians_technical_logical_system_scope.md` (THE SPEC, unchanged).
3. `docs/PEARLIANS_BUILD_BLUEPRINT.md` (this file).
4. `docs/UX_FLOW.md` (all user journeys, screens, states and messages).
5. Optional, in `docs/assets/`: logo files, photography, brand copy, license documents.

First message to send to the agent:

"Read `AGENTS.md`, then `docs/pearlians_technical_logical_system_scope.md` completely, then `docs/PEARLIANS_BUILD_BLUEPRINT.md` completely, then `docs/UX_FLOW.md` completely. Do not write code yet. Reply with: (1) a one-page summary of the product in your own words, (2) any contradictions or gaps you found between the two documents beyond those the blueprint already resolves, (3) your plan for Phase 0 and the questions you need answered. Wait for my approval before starting Phase 0."
