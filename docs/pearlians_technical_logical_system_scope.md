> [!NOTE]
> Historical file name. The company is TripToLanka. The design section of the Blueprint is superseded by Genesis; business logic in the spec remains the source of truth.

# PEARLIANS DMC ERP & TOURISM ENGINE: COMPLETE LOGICAL & TECHNICAL SPECIFICATION

## 1. SYSTEM OVERVIEW & BUSINESS OBJECTIVE
This system is an end-to-end Destination Management Company (DMC) Enterprise Resource Planning (ERP) and automated multi-stop tour booking engine tailored for Sri Lanka tourism operations. 

Unlike static package-booking websites, this system dynamically constructs, validates, prices, dispatches, and manages multi-stop island-wide itineraries starting from airport arrival (Bandaranaike International Airport - BIA, coordinates `lat: 7.1801, lng: 79.8841`, or a custom local hotel pickup) through every destination, activity tier, transport leg, hotel room configuration, and meal plan, all the way to departure drop-off.

It serves five distinct authenticated actor roles (`ADMIN`, `WEBSITE_MANAGER`, `CUSTOMER`, `HOTEL_OWNER`, `VEHICLE_OWNER`) and manages the complete lifecycle of a tour across four phases:
1. **Pre-Booking Configuration & Validation**
2. **Checkout, Payment Processing & Fleet/Room Dispatch**
3. **Pre-Arrival Compliance & Active Mid-Tour Operations**
4. **Post-Tour Financial Settlement, Chargeback Protection & Retention**

---

## 2. CORE TECHNICAL STACK & INFRASTRUCTURE ARCHITECTURE
* **Application Framework:** Next.js (React 18 + TypeScript), utilizing Next.js Server API Routes for webhook verification, cryptographic signing, and privileged server operations.
* **System of Record (Database & Auth):** Supabase (PostgreSQL + Supabase Auth + Row-Level Security (RLS) + Supabase Storage for document vaults). Includes a deterministic local persistence fallback (`localStorage` + `sessionStorage` sync queue with dirty-state flags) exclusively for local offline development when cloud environment variables are absent.
* **Routing & Geolocation Engine:** OSRM (Open Source Routing Machine) HTTP API (`router.project-osrm.org` or self-hosted instance) for multi-waypoint road distance ($\text{km}$) and driving duration ($\text{hours}$) computation, paired with an in-memory and session-level route cache keyed by coordinate strings and an `AbortController` for stale request cancellation.
* **Payment Gateways:**
  * **PayHere (Primary Sri Lankan Gateway):** Supports USD and LKR settlements, local and international Visa/Mastercard, and mobile wallets, verified via server-side `md5sig` webhook validation.
  * **Stripe Checkout (Secondary International Gateway):** Hosted redirect session supporting international cards and Apple/Google Pay, verified via server-side `stripe-signature` webhook validation.
  * **Offline SWIFT Wire Transfer & Tour Credit Engine:** Manual bank slip upload and credit-code ledger for high-ticket bookings.
* **Transactional Messaging:** Modular email dispatch (Resend / SendGrid / SMTP) with HTML escaping and WhatsApp deep-link / OTP verification hooks.
* **Offline & Edge Resilience:** Service Worker (`CacheStorage` / IndexedDB) caching confirmed tour manifests, cryptographic QR payloads, and emergency contact data so tourists retain full access inside national parks with zero cellular coverage.

---

## 3. ROLE-BASED ACCESS CONTROL (RBAC) & DATA ISOLATION MATRIX

Authorization is enforced via server-issued HttpOnly sessions and PostgreSQL Row-Level Security (RLS) policies (`auth.uid()` and `auth.jwt() ->> 'role'`). Client-side state is never trusted for privilege checks.

### 3.1 Role Definitions & Boundaries
1. **`ADMIN` (Superuser / System Owner):**
   * Full CRUD access to all catalog entities (`destinations`, `attractions`, `hotels`, `vehicles`, `route_pricing_matrix`, `seasonal_rules`, `promo_codes`).
   * Exclusive access to the **Master User Directory**: can inspect any user's full PII (passport, nationality, emergency contacts), create partner accounts, link a `HOTEL_OWNER` to a `hotel_id` or a `VEHICLE_OWNER` to a `vehicle_id`, change roles, reset passwords, and suspend accounts.
   * Exclusive access to the **Financial & Profit Margin Ledger**, payment gateway settings, refund processing, and overriding/unlocking `PAID_LOCKED` customer tours.
2. **`WEBSITE_MANAGER` (Operational & Catalog Manager):**
   * Full CRUD access to catalog entities (`destinations`, `attractions`, `hotels`, `vehicles`, `route_pricing_matrix`, `packages`, `reviews`).
   * Operational access to view bookings, manage the **30-Day Railway Ticket Reminder Queue**, and execute mid-tour backup vehicle or hotel reassignments.
   * **Hard Restrictions:** Cannot access the Master User Directory to elevate privileges, cannot delete `ADMIN` accounts, and cannot modify payment gateway keys or bank payout ledgers.
3. **`CUSTOMER` (Traveler / Lead Booker):**
   * Can create, modify, share, and save `DRAFT` tours.
   * Can execute checkout (30% deposit or 100% full payment) and settle remaining 70% balances online.
   * **Post-Payment Lock Rule:** Once a tour transitions to `DEPOSIT_PAID` or `FULLY_PAID` (`status = 'PAID_LOCKED'`), the customer is strictly blocked from mutating route stops, dates, hotels, or vehicles. Modifications require submitting an Admin Change Request ticket.
   * Strict RLS Self-Scope: Can only read/write their own `user_id` profile, their own `tours` records, and their own uploaded passport/flight documents.
4. **`HOTEL_OWNER` (Accommodation Partner):**
   * New partner registrations default to `status = 'PENDING_APPROVAL'` until verified (via SLTDA registration number) and linked to a specific `hotel_id` by an `ADMIN`.
   * Strict RLS Partner-Scope: Can only read `tour_days` records assigned to their `linked_hotel_id`.
   * **PII Masking Rule:** API projections for `HOTEL_OWNER` expose *only* Booking Reference, Lead Guest First Name, Passenger Headcount (Adults/Kids/Infants), Check-in/Check-out Dates, Expected Arrival Time (ETA), Room Type & Quantity, Bedding Configuration, Meal Plan (`bb`, `hb`, `fb`), Dietary/Allergy flags, Special Occasion flags, and Driver Quarters status. Customer billing addresses, emails, passport numbers, and total tour prices are stripped at the server level.
   * Can update room booking status (`PENDING` $\rightarrow$ `CONFIRMED` or `REJECTED_UNAVAILABLE`), manage daily room allotments, set blackout dates, and view their hotel payout ledger.
5. **`VEHICLE_OWNER` (Fleet Partner / Chauffeur):**
   * Registrations default to `PENDING_APPROVAL` until SLTDA/DWC license and insurance expiry dates are verified and linked to a `vehicle_id`.
   * Strict RLS Partner-Scope: Can only read tours/legs assigned to their `linked_vehicle_id`.
   * **PII Masking Rule:** Exposes *only* Booking Reference, Guest First Name, WhatsApp contact (when tour is active), Airport Pickup/Drop-off Dates & Exact Times, Flight Numbers, Airport Paging Board Name, Passenger & Luggage/Oversized Gear counts, Child Seat requirements, and the Day-by-Day Route & Attraction schedule.
   * Can confirm dispatch (`CONFIRMED` or `BREAKDOWN_REPORTED`), log live trip milestones (`ARRIVED_BIA`, `GUEST_PICKED_UP`, `STOP_COMPLETED`, `TOUR_COMPLETED`), set vehicle maintenance blackout dates, and view their transport payout + digital tip ledger.

---

## 4. "PLACE-FIRST" ROUTE ENGINE & AUTOMATED DURATION LOGIC

The system models tours as a sequence of **Geographical Stops (`TourStop[]`)** rather than static arbitrary days, dynamically computing how many days each stop requires.

### 4.1 Automatic Geographical Route Sorting (`route_order_index`)
* Every destination in the `destinations` table is assigned an integer `route_order_index` representing its logical progression along the Sri Lankan road network (e.g., `10: BIA/Negombo`, `20: Sigiriya`, `30: Trincomalee`, `40: Kandy`, `50: Nuwara Eliya/Ella`, `60: Udawalawe`, `70: Yala`, `80: Mirissa`, `90: Galle`).
* Whenever a customer adds or removes a destination stop, the engine automatically sorts the active `stops[]` array in ascending order of `route_order_index` to prevent geographical backtracking.
* **Proximity Recommendation Engine:** The system queries unselected destinations where $|\text{dest.route\_order\_index} - \text{activeStop.route\_order\_index}|$ is minimal to recommend logical adjacent stops along the active corridor.

### 4.2 Attraction Packages & Automated Days-Per-Stop Calculation
* Each Destination has multiple child **Attractions** (e.g., *Yala National Park*, *Sigiriya Rock Fortress*, *Temple of the Tooth*).
* Each Attraction has one or more selectable **Packages / Tiers**, each defining:
  * `duration_hours` (numeric, e.g., `4.5` for a half-day safari, `10.0` for a full-day safari)
  * `time_slot` (`DAWN_0530`, `AFTERNOON_1400`, `FULL_DAY_0530`, `FLEXIBLE`)
  * `price_per_adult_usd`, `price_per_child_usd`
  * Residency ticket fee tiers (`foreign_adult_fee`, `saarc_adult_fee`, `local_nic_fee`, `jeep_entrance_fee`)
* **Days Calculation Formula:**
  A standard touring day at a destination is defined as $8.0$ playable activity hours. For each Stop $i$, the system calculates the required stay duration in days ($\text{Days}_i$) as:
  $$\text{Days}_i = \max\left(1, \left\lceil \frac{\sum_{k \in \text{SelectedPackages}_i} \text{duration\_hours}_k}{8.0} \right\rceil\right)$$
* **Total Tour Duration & Date Propagation:**
  * $\text{TotalTourDays} = \sum_{i=1}^{M} \text{Days}_i$
  * Given `tour.startDate` ($D_0$), the check-in date for Stop $i$ is computed using pure timezone-safe calendar date arithmetic (avoiding UTC `toISOString()` offset shifts in `Asia/Colombo` UTC+5:30):
    $$\text{CheckInDate}_i = D_0 + \sum_{j=1}^{i-1} \text{Days}_j$$
    $$\text{CheckOutDate}_i = \text{CheckInDate}_i + \text{Days}_i$$

### 4.3 Multi-Waypoint OSRM Routing & Feasibility Validation
* The system constructs a semicolon-delimited coordinate string starting from the origin (`BIA` if `airportPickup === true`, else Stop 1) through all sorted stops (`Stop 1` $\rightarrow$ `Stop 2` $\rightarrow \dots \rightarrow$ `Stop M`) and back to `BIA` (if `airportDropoff === true`).
* It queries OSRM `/route/v1/driving/{coordinates}?overview=full&geometries=geojson` to extract:
  * Total road distance ($\text{km}$) and per-leg distance.
  * Total driving duration ($\text{hours}$) and per-leg driving time.
* **Route Feasibility Check:** If any single inter-stop transit leg exceeds $5.0\text{ hours}$ or $200\text{ km}$, the engine flags a `HIGH_TRANSIT_FATIGUE` warning and suggests inserting an intermediate stopover whose `route_order_index` lies between the two stops.

---

## 5. CAPACITY VALIDATION & HARD CHECKOUT BLOCKERS

The system enforces strict physical capacity constraints for both vehicles and hotel rooms. Checkout is programmatically locked if any constraint is violated.

### 5.1 Passenger & Age Bracket Definitions
* `Adults`: Age $12+$
* `Children`: Age $6\text{ to }11.99$ (charged at $50\%$ for meals and child-rated activities; occupies $1$ physical vehicle seat and $1$ hotel bed).
* `Infants`: Age $< 6$ (free park entry and free hotel baby crib sharing; occupies $1$ physical vehicle seat for legal safety compliance).

### 5.2 Vehicle Seat & Baggage Capacity Validation
* **Physical Seat Requirement:**
  $$\text{TotalSeatsNeeded} = \text{Adults} + \text{Children} + \text{Infants}$$
* **Provided Seats:**
  $$\text{TotalSeatsProvided} = \text{Vehicle.max\_passengers} \times \text{VehicleQuantity}$$
* **Luggage & Oversized Gear Validation:**
  $$\text{TotalLargeBagsNeeded} = \text{LargeSuitcasesCount} + (\text{HasOversizedGear} ? 2 : 0)$$
  $$\text{TotalBagsProvided} = \text{Vehicle.max\_luggage} \times \text{VehicleQuantity}$$
* **Validation Rule:** If $\text{TotalSeatsNeeded} > \text{TotalSeatsProvided}$ OR $\text{TotalLargeBagsNeeded} > \text{TotalBagsProvided}$, the system raises `VEHICLE_CAPACITY_EXCEEDED = true`.
* **Resolution Logic:** The customer must either switch to a vehicle category with higher `max_passengers`/`max_luggage` OR increment `VehicleQuantity` to $\left\lceil \frac{\text{TotalSeatsNeeded}}{\text{Vehicle.max\_passengers}} \right\rceil$.

### 5.3 Hotel Room Bed Capacity Validation
* **Physical Bed Requirement:**
  $$\text{TotalBedsNeeded} = \text{Adults} + \text{Children}$$
* **Provided Beds at Stop $i$:**
  $$\text{TotalBedsProvided}_i = \text{SelectedRoomType}_i.\text{max\_beds} \times \text{RoomQuantity}_i$$
* **Validation Rule:** For every Stop $i \in \{1..M\}$ where a hotel is selected (`hotelId !== 'own'`), if $\text{TotalBedsNeeded} > \text{TotalBedsProvided}_i$, the system raises `ROOM_CAPACITY_EXCEEDED = true` for Stop $i$.
* **Resolution Logic:** The customer must either upgrade to a larger room category (e.g., Family Suite) or increment `RoomQuantity` at Stop $i$ to $\left\lceil \frac{\text{TotalBedsNeeded}}{\text{SelectedRoomType}_i.\text{max\_beds}} \right\rceil$.

---

## 6. UNIFIED SERVER-SIDE PRICING & FINANCIAL ENGINE (`src/lib/pricing.ts`)

All pricing calculations are unified in a single deterministic module executed both for live client estimates and authoritative server-side checkout totals. Client-submitted price totals are never trusted during payment session creation.

### 6.1 Transport Pricing: Point-to-Point Matrix + Local Stay Days + Empty-Leg Relocation
1. **Whole-Tour vs. Per-Stop Mode:**
   * If `useWholeTourVehicle === true`, a single `VehicleType` and `VehicleQuantity` apply to all transit legs and local stay days.
   * If `useWholeTourVehicle === false`, each stop $i$ specifies its own `VehicleType_i` and `VehicleQuantity_i`.
2. **Point-to-Point Route Matrix Lookup:**
   * The database maintains a `route_pricing_matrix` table mapping `(origin_place_id, destination_place_id, vehicle_type) -> leg_rate_usd`.
   * For a sorted route $P_0 (\text{BIA}) \rightarrow P_1 \rightarrow P_2 \rightarrow \dots \rightarrow P_M \rightarrow P_{M+1} (\text{BIA})$:
     $$\text{TransitLegCost} = \sum_{i=0}^{M} \left( \text{MatrixRate}(P_i \rightarrow P_{i+1}, \text{VehicleType}_i) \times \text{VehicleQuantity}_i \right)$$
3. **Extra Local Stay Days Cost:**
   * When a stop $i$ requires $\text{Days}_i > 1$, the additional local touring days $(\text{Days}_i - 1)$ are billed at the destination's local daily rate for that vehicle type:
     $$\text{LocalStayTransportCost} = \sum_{i=1}^{M} \left( (\text{Days}_i - 1) \times \text{LocalDayRate}(P_i, \text{VehicleType}_i) \times \text{VehicleQuantity}_i \right)$$
4. **Scenic Train Empty-Leg Baggage Relocation Logic:**
   * If a customer selects `Scenic Train` (`train`) on a leg (e.g., Kandy $\rightarrow$ Ella), their heavy luggage still requires road transport by a chauffeur vehicle meeting them at the arrival station.
   * On any `train` leg, total leg cost equals:
     $$\text{TrainLegCost} = (\text{TrainTicketRate} \times (\text{Adults} + \text{Children})) + \text{BaggageRelocationVehicleRate}(P_{i-1} \rightarrow P_i)$$

### 6.2 Accommodation, Single/Triple Supplements, Seasonal Multipliers & Gala Dinners
For each Stop $i$ (spanning $\text{Nights}_i = \text{Days}_i$ nights):
1. **Base Room Rate Calculation:**
   * If $\text{Adults} === 1$ and $\text{Children} === 0$: applies `RoomType.single_room_rate_usd`.
   * Otherwise: applies `RoomType.double_room_rate_usd * RoomQuantity_i` plus `RoomType.extra_bed_supplement_usd` for any guest beyond $2 \times \text{RoomQuantity}_i$.
2. **Seasonal Multiplier:**
   * Each night's calendar date is checked against the `seasonal_pricing_rules` table (`PEAK`, `SHOULDER`, `LOW`). The nightly room rate is multiplied by `season.multiplier` (e.g., $1.25$ for Peak Dec 15 â€“ Jan 15 or Julyâ€“August Esala Perahera).
3. **Compulsory Holiday Gala Dinner Supplements:**
   * If any stay night at Stop $i$ falls on **December 24 (Christmas Eve)** or **December 31 (New Year's Eve)**, the hotel's mandatory gala dinner fee is automatically appended:
     $$\text{GalaSupplement}_i = \text{Hotel.gala\_fee\_usd} \times (\text{Adults} + 0.5 \times \text{Children})$$
4. **Meal Plan Cost:**
   $$\text{MealCost}_i = \text{Hotel.meal\_rate}(\text{MealPlan}_i) \times (\text{Adults} + 0.5 \times \text{Children}) \times \text{Nights}_i$$

### 6.3 Driver Accommodation Allowance (`Driver Batta`)
* In Sri Lanka, if a hotel does not provide free on-site driver quarters (`hotel.provides_driver_quarters === false`) and the customer has booked a chauffeured vehicle (`vehicle_type !== 'own'`), the pricing engine automatically adds the mandatory Driver Batta allowance:
  $$\text{DriverBattaCost}_i = \$15 \times \text{Nights}_i \times \text{VehicleQuantity}_i$$

### 6.4 Attraction Packages, Residency Tier Park Permits & Taxes
For each selected Attraction Package $k$ at Stop $i$:
* Based on the customer's selected `residencyTier` (`FOREIGN`, `SAARC`, `LOCAL_NIC`), the engine selects the corresponding park entry permit fee (`adult_fee`, `child_fee`):
  $$\text{PermitCost}_{i,k} = (\text{AdultPermitFee}(\text{tier}) \times \text{Adults}) + (\text{ChildPermitFee}(\text{tier}) \times \text{Children}) + (\text{JeepParkEntryFee} \times \text{SafariJeepCount})$$
* Plus the package activity add-on rate and applicable government tax percentage (`VAT/SSCL`).

### 6.5 Sequential Discounts, Promo Codes & Deposit Split
1. **Gross Subtotal & Discountable Commercial Subtotal (`DEC-012`):**
   $$\text{GrossSubtotal} = \text{TransportTotal} + \text{AccommodationTotal} + \text{MealTotal} + \text{DriverBattaTotal} + \text{AttractionAndPermitTotal}$$
   $$\text{DiscountableSubtotal} = \max(0, \text{GrossSubtotal} - \text{StatutoryPermitsTotal})$$
   *(Per Owner-Approved `DEC-012`, pass-through government DWC/CCF statutory permits are strictly exempt from promotional group discounts and voucher code deductions.)*
2. **Group Discount ($15\%$):**
   * If $(\text{Adults} + \text{Children}) > 5$ (no minimum day requirement):
     $$\text{GroupDiscountAmount} = \text{DiscountableSubtotal} \times 0.15$$
     $$\text{AfterGroupDiscount} = \text{GrossSubtotal} - \text{GroupDiscountAmount}$$
   * Else: $\text{AfterGroupDiscount} = \text{GrossSubtotal}$.
   * *(Subject to Profit Guard `DEC-012` / `E4`: promotional deductions are capped so platform margin does not fall below the configured minimum margin floor, default $10\%$.)*
3. **Promo Code / Referral Credit:**
   * Validated against `promo_codes` table (checking `is_active`, `expiry_date`, `max_uses`, and `min_spend_usd`).
4. **Payment Plan Calculation (Sequential Stacking â€” Never Flat Additive):**
   * **Option A: $30\%$ Advance Deposit Plan:**
     * $\text{FinalTourTotal} = \text{ round}(\text{AfterGroupDiscount} - \text{PromoDiscount})$
     * $\text{AmountDueNow} = \text{round}(\text{FinalTourTotal} \times 0.30)$
     * $\text{BalanceDueLater} = \text{FinalTourTotal} - \text{AmountDueNow}$
   * **Option B: $100\%$ Upfront Full Payment Plan ($5\%$ Sequential Discount):**
     * The $5\%$ full-payment discount is applied sequentially to the post-group-discount amount (resulting in an effective combined discount of $1 - (0.85 \times 0.95) = 19.25\%$, never a flat $20\%$):
       $$\text{FinalTourTotal} = \text{round}(\text{AfterGroupDiscount} \times 0.95 - \text{PromoDiscount})$$
       $$\text{AmountDueNow} = \text{FinalTourTotal}, \quad \text{BalanceDueLater} = 0$$

### 6.6 Supplier Payout & Net Pearlians Profit Ledger
For every confirmed booking, the backend computes and stores the internal financial ledger:
$$\text{NetPearliansProfit} = \text{CustomerPaidTotal} - \left( \sum \text{HotelNetPayout} + \sum \text{VehicleNetPayout} + \sum \text{DWC\_And\_RailwayPermitCosts} + \sum \text{DriverBattaPayout} \right)$$

---

## 7. PROGRESSIVE 4-STAGE DATA COLLECTION & AUTHENTICATION WORKFLOW

To prevent user drop-off while still capturing every legal and operational data point required in Sri Lanka, data collection is strictly partitioned across 4 chronological lifecycle stages:

### Stage 1: Anonymous Configuration Stage
* Collects only: `Adults`, `Children` (with individual child ages), `Infants`, `ResidencyTier` (`FOREIGN` | `SAARC` | `LOCAL_NIC`), selected `Stops[]`, `AttractionPackages[]` (with safari time slots), `VehicleType` & `Quantity`, and `Hotel` / `RoomType` / `RoomQuantity` / `MealPlan`.
* **Draft Serialization & Shareable Link:**
  * Users can generate a stateless shareable URL (`?draft=<base64_compressed_json>`) to share their exact configured itinerary with family/group members across devices prior to authentication.
  * When an unauthenticated user clicks **Proceed to Checkout**, the active `tourState` is serialized into `sessionStorage` (`pearlians_pending_tour`) so zero configuration state is lost during sign-in or registration.

### Stage 2: Authentication & WhatsApp OTP Verification Gate
* Triggered immediately prior to checkout if `currentUser === null`.
* Collects: `FullName`, `Email`, `WhatsAppPhone` (with international country code), `Password`, and `ConfirmPassword` (enforcing exact match and minimum entropy: $8+$ chars, uppercase, number, symbol).
* **WhatsApp 6-Digit OTP Verification:** Generates a time-bound 6-digit OTP sent to the user's WhatsApp number. The account is marked `phone_verified = true` upon valid code entry, and `pearlians_pending_tour` is automatically restored and bound to `user.id`.
* Also supports **1-Click OAuth (Google / Apple)** and **Guest Magic-Link Lookup** (`BookingRef + Email`) for viewing or paying balances without a password.

### Stage 3: Checkout Logistics & Payment Execution
* Collects only logistics required to lock inventory and size vehicles/rooms:
  1. `TourStartDate` (with automatic blackout-date validation against all selected hotels and vehicle fleet availability).
  2. `PickupMode` (`BIA_AIRPORT` vs. `LOCAL_COLOMBO_NEGOMBO_HOTEL` with hotel address) and `DropoffMode`.
  3. `LargeSuitcasesCount`, `CabinBagsCount`, and `OversizedGearFlags` (`SURFBOARDS`, `CAMERA_TRIPODS`, `GOLF_BAGS`).
  4. `BeddingPreference` (`KING`, `TWIN`, `TRIPLE`, `INTERCONNECTING`), `ChildCotRequest`, `SpecialOccasionFlag` (`HONEYMOON`, `ANNIVERSARY`, `BIRTHDAY`, `BABYMOON`), `DietaryFlags[]` (`VEGAN`, `VEGETARIAN`, `HALAL`, `KOSHER`, `GLUTEN_FREE`, `NUT_ALLERGY`, `SEAFOOD_ALLERGY`, `LACTOSE_INTOLERANT`), `MobilityNotes`, and `GuideLanguagePreference`.
  5. Mandatory legal consent checkbox (`Terms`, `Privacy Policy`, and `Tiered Cancellation Policy`).
* **Group Split-Billing Option:** Allows a group of $N$ travelers to split `AmountDueNow` into $N$ individual payment links (`BookingRef-SPLIT-1..N`). The tour transitions to `PAID_LOCKED` once the primary deposit threshold is met.

### Stage 4: Post-Payment Pre-Arrival Onboarding Checklist (Customer Dashboard)
* Unlocked *after* payment is confirmed so checkout remains under 60 seconds:
  1. **Per-Passenger Wildlife & Train Permit Manifest:** Collects `FullLegalName`, `PassportOrNICNumber` (encrypted at rest via `pgcrypto`), `Nationality`, `DateOfBirth`, and `PassportBioPageScanUpload` for every individual traveler $1..N$ (mandatory for DWC safari permits and Sri Lanka Railways seat reservations).
  2. **Flight & Welcome Logistics:** `ArrivalFlightNumber` (e.g., `UL 504`), `ExactArrivalTime`, `DepartureFlightNumber`, `ExactDepartureTime`, `AirportPagingBoardName`, and `TouristSIMRequestToggle`.
  3. **Emergency Next-of-Kin Contact:** `Name`, `Relationship`, and `EmergencyPhone`.

---

## 8. AUTOMATED DISPATCH, INVENTORY LOCKING & OPERATIONAL WORKFLOWS

### 8.1 Concurrency-Safe Inventory Verification & Auto-Fleet Dispatch
When a payment webhook (`PayHere` or `Stripe`) confirms payment:
1. **Idempotency & Signature Check:** The server verifies the webhook cryptographic signature and checks `processed_webhook_events` to prevent duplicate execution.
2. **Row-Level Inventory Lock:** Within a PostgreSQL transaction (`SELECT ... FOR UPDATE`), the server verifies room allotment and vehicle availability across all stay dates.
3. **Automatic Vehicle Fleet Assignment:**
   * Since customers select a *Vehicle Category* (e.g., `Luxury A/C Van`) rather than a specific vehicle unit, the server queries the `vehicles` table for active, verified vehicles of that category that have zero overlapping `PAID_LOCKED` bookings and zero `partner_blackout_dates` across `[startDate, endDate]`.
   * It assigns the required quantity of available `vehicle_id`s to the tour and sets their dispatch status to `PENDING_PARTNER_CONFIRMATION`.
4. **Partner Notification & Rejection/Reassignment Loop:**
   * The assigned `HOTEL_OWNER`(s) and `VEHICLE_OWNER`(s) receive instant manifest notifications on their dashboards.
   * If a partner clicks `CONFIRM`, status updates to `CONFIRMED`.
   * If a partner clicks `REPORT_UNAVAILABLE / BREAKDOWN`, the booking is flagged in red on the `ADMIN` and `WEBSITE_MANAGER` dashboards, triggering the **1-Click Backup Vehicle / Alternative Hotel Reassignment Engine** without canceling the customer's locked tour.

### 8.2 30-Day Sri Lanka Railway Ticket Advance Window Queue
* Sri Lanka Railways opens reserved seat bookings (e.g., Kandy to Ella 1st Class Observation Saloon) strictly **30 days prior to the travel date**.
* If a confirmed booking includes a `train` leg whose date is $> 30\text{ days}$ in the future:
  * The leg is marked `train_ticket_status = 'WAITING_30_DAY_WINDOW'`.
  * The system schedules an automated alert in the Admin/Website Manager **Railway Ticket Queue** at $\text{TrainLegDate} - 31\text{ days}$ with the passenger passport manifest and the customer's selected fallback preference (`1st Class A/C` $\rightarrow$ `2nd Class Reserved` $\rightarrow$ `Private Scenic Road Transfer`).

### 8.3 Cryptographic QR Voucher & Chargeback Proof Pack
* Upon payment, the system generates a real scannable QR code encoding a HMAC-SHA256 signed verification URL:
  `https://pearlians.lk/verify/{bookingRef}?sig={hmac_signature}`
* **Field Verification & Fraud Proof Logging:**
  * When the chauffeur at BIA Airport or the hotel receptionist scans the customer's QR code, `/verify/{bookingRef}` validates the HMAC signature against the server and displays live database status (`FULLY_PAID` or `DEPOSIT_PAID` with exact balance due, passenger count, and assigned vehicle/hotel).
  * Every QR scan and driver milestone click (`ARRIVED_BIA`, `GUEST_PICKED_UP`, `STOP_COMPLETED`, `TOUR_COMPLETED`) writes an immutable record to `audit_logs` containing `timestamp`, `actor_user_id`, `ip_address`, and `gps_coordinates`.
  * This log bundle exports as a **Stripe/PayHere Chargeback Dispute Proof Pack**, proving physical service delivery.

### 8.4 Active Mid-Tour Crisis & SOS Protocol
* During the active tour window (`startDate <= today <= endDate`):
  * **Customer SOS Endpoint:** Captures the tourist's live browser GPS coordinates, dispatches a high-priority alert to `ADMIN` and the assigned chauffeur, and provides direct dial triggers for Sri Lanka Tourist Police (`1912`) and Suwa Seriya Ambulance (`1990`).
  * **Weather / Drought Park Closure Swap:** Allows `ADMIN` or `WEBSITE_MANAGER` to swap a closed park (e.g., Yala Block 1 drought closure) for an alternative park (e.g., Udawalawe or Wilpattu), automatically recalculating permit fees and updating the driver and customer manifests in real time.

### 8.5 Post-Tour Settlement, Invoicing, Tipping & Retention
1. **Automated Invoicing:**
   * `DEPOSIT_PAID` ($30\%$): Generates a downloadable **Pro-Forma Invoice & Deposit Receipt**.
   * `FULLY_PAID` ($100\%$): Generates a sequential **Commercial Tax Invoice** detailing accommodation, transport, permits, taxes, and discounts.
2. **70% Balance Settlement:** Customers on the $30\%$ deposit plan can pay their remaining $70\%$ balance online at any time via their dashboard or guest magic-link, transitioning the booking to `FULLY_PAID`.
3. **Digital Chauffeur Tipping Ledger:** Upon tour completion, customers can submit a digital tip via card, which is credited directly to the assigned `VEHICLE_OWNER`'s payout ledger.
4. **Verified Review & Referral Engine:** Unlock a post-tour rating and wildlife photo submission workflow (moderated by `ADMIN` / `WEBSITE_MANAGER` before public publication) and issue a personal referral code (`Give $50, Get $50`) tracked in `promo_codes`.

---

## 9. COMPLETE RELATIONAL DATABASE SCHEMA OVERVIEW (POSTGRESQL + RLS)

1. **`users`**: `id` (UUID, FK to `auth.users`), `email`, `full_name`, `phone`, `phone_verified`, `avatar_url`, `role` (`ADMIN` | `WEBSITE_MANAGER` | `CUSTOMER` | `HOTEL_OWNER` | `VEHICLE_OWNER`), `status` (`ACTIVE` | `PENDING_APPROVAL` | `SUSPENDED`), `linked_hotel_id`, `linked_vehicle_id`, `sltda_or_brn_number`, `residency_tier`, `nationality`, `passport_or_nic_encrypted`, `dietary_flags[]`, `emergency_contact_json`, `preferred_currency`, `preferred_theme`, `created_at`.
2. **`destinations`**: `id`, `slug`, `name`, `tag`, `emoji`, `route_order_index` (INT, indexed), `lat`, `lng`, `cover_image`, `gallery_images[]`, `short_description`, `full_description`, `best_months[]`, `monsoon_advisory`, `difficulty_rating`, `terrain_type`, `local_extra_day_vehicle_rates_json`, `packing_tips[]`, `is_active`.
3. **`attractions`**: `id`, `destination_id` (FK), `name`, `category_tag`, `emoji`, `cover_image`, `gallery_images[]`, `description`, `opening_hours`, `dress_code_advisory`, `foreign_adult_fee_usd`, `foreign_child_fee_usd`, `saarc_adult_fee_usd`, `saarc_child_fee_usd`, `local_nic_fee_usd`, `jeep_entrance_fee_usd`, `packages_json[]` (`{ id, name, duration_hours, time_slots[], price_addon_usd, inclusions[] }`).
4. **`hotels`**: `id`, `destination_id` (FK), `owner_user_id` (FK), `name`, `tier`, `cover_image`, `gallery_images[]`, `check_in_time`, `check_out_time`, `reception_phone`, `amenities[]`, `provides_driver_quarters` (BOOLEAN), `meal_rates_json` (`{ bb, hb, fb }`), `christmas_gala_fee_usd`, `nye_gala_fee_usd`, `room_types_json[]` (`{ id, name, max_beds, max_adults, max_children, single_rate_usd, double_rate_usd, extra_bed_rate_usd, total_allotment, photos[] }`).
5. **`vehicles`**: `id`, `owner_user_id` (FK), `name`, `vehicle_type` (`jeep` | `van` | `car` | `bus` | `train` | `own`), `exterior_photo`, `interior_photos[]`, `max_passengers` (INT), `max_luggage` (INT), `max_cabin_bags` (INT), `features[]`, `driver_name`, `driver_photo`, `driver_phone`, `languages_spoken[]`, `experience_years`, `sltda_license_no`, `plate_number`, `insurance_expiry_date`, `is_active`.
6. **`route_pricing_matrix`**: `id`, `origin_place_id`, `destination_place_id`, `car_rate_usd`, `van_rate_usd`, `jeep_rate_usd`, `bus_rate_usd`, `train_baggage_transfer_rate_usd`, UNIQUE(`origin_place_id`, `destination_place_id`).
7. **`seasonal_pricing_rules`**: `id`, `name`, `start_date`, `end_date`, `multiplier` (NUMERIC), `applies_to` (`HOTEL` | `VEHICLE` | `ALL`).
8. **`partner_blackout_dates`**: `id`, `entity_type` (`HOTEL` | `VEHICLE`), `entity_id`, `room_type_id` (nullable), `blocked_date`, `reason`.
9. **`tours` (Master Bookings)**: `id`, `booking_ref` (UNIQUE), `customer_id` (FK), `status` (`DRAFT` | `PAID_LOCKED` | `IN_PROGRESS` | `COMPLETED` | `CANCELLED`), `payment_status` (`UNPAID` | `DEPOSIT_PAID` | `FULLY_PAID` | `REFUNDED`), `payment_plan` (`DEPOSIT_30` | `FULL_100`), `gateway_used` (`PAYHERE` | `STRIPE` | `WIRE_TRANSFER`), `gross_total_usd`, `discount_total_usd`, `net_total_usd`, `amount_paid_usd`, `balance_due_usd`, `estimated_net_profit_usd`, `start_date`, `end_date`, `total_days`, `adults`, `children`, `child_ages[]`, `infants`, `residency_tier`, `use_whole_tour_vehicle`, `whole_tour_vehicle_type`, `whole_tour_vehicle_qty`, `pickup_mode`, `pickup_address`, `dropoff_mode`, `large_suitcases`, `cabin_bags`, `oversized_gear[]`, `bedding_pref`, `dietary_flags[]`, `special_occasion`, `guide_language`, `arrival_flight_no`, `arrival_time`, `departure_flight_no`, `departure_time`, `paging_board_name`, `passengers_manifest_encrypted_json`, `qr_hmac_signature`, `created_at`.
10. **`tour_stops` (Itinerary Stops)**: `id`, `tour_id` (FK), `stop_index`, `destination_id` (FK), `calculated_days`, `check_in_date`, `check_out_date`, `selected_attraction_packages_json[]`, `custom_place_notes`, `vehicle_type`, `vehicle_qty`, `assigned_vehicle_ids[]`, `vehicle_dispatch_status`, `hotel_id` (FK), `room_type_id`, `room_qty`, `meal_plan`, `hotel_confirmation_status`, `train_ticket_status`.
11. **`promo_codes`**: `id`, `code` (UNIQUE), `discount_percent`, `discount_flat_usd`, `min_spend_usd`, `max_uses`, `used_count`, `expiry_date`, `is_active`.
12. **`reviews`**: `id`, `tour_id` (FK), `customer_id` (FK), `destination_id` (FK), `rating` (1â€“5), `comment`, `photo_urls[]`, `status` (`PENDING` | `APPROVED` | `HIDDEN`), `created_at`.
13. **`audit_logs` (Immutable Forensic Log)**: `id`, `actor_user_id`, `booking_ref`, `action_type`, `description`, `ip_address`, `gps_coordinates`, `metadata_json`, `created_at`.