# ADMIN_BOOKINGS_DESIGN.md: Admin Bookings & Live Operations Console Architecture

This document provides the authoritative technical design, screen specifications, data flow, RBAC matrix, and testing plan for **Admin Bookings Console & Live Operations**, incorporating all owner-approved decisions.

---

## 1. Executive Summary & Operational Scope

The Admin Bookings Console is the primary operational cockpit for TripToLanka operations staff (`ADMIN` and `WEBSITE_MANAGER`) to manage live bookings from deposit checkout through active tour completion. It bridges customer bookings with field suppliers (chauffeur guides, boutique hotels, wildlife safari jeeps, and Sri Lanka Railways).

At launch, automated partner self-service portals (`/partner/hotel`, `/partner/vehicle`) are deferred. All supplier confirmations, driver assignments, and bank wire verifications are handled through this console with mandatory atomic audit logging.

---

## 2. Screen Specifications & User Workflows

### 2.1 `/admin/bookings` — Bookings Operations Console
- **Summary Metrics Strip**:
  - Active Bookings Count (Deposit Paid / Fully Paid)
  - Pending Supplier Confirmations (Hotels / Fleet unconfirmed)
  - Train Legs Entering 30-Day Window (Linked to `/admin/railway`)
  - Active On-Island Tours (In-Transit today)
- **Search & Filter Controls**:
  - Text search: Booking reference (`PL-2026-XXXX`), chauffeur name, or booking ref + last 4 digits of phone number (blind index is NOT built; avoids dedicated secret key rotation/backfill).
  - Status filter: `ALL`, `DRAFT`, `PAID_LOCKED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`.
  - Payment filter: `ALL`, `UNPAID`, `DEPOSIT_PAID`, `FULLY_PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`.
  - Date filter: Arrival / Departure date range selector.
  - Quick views: "Arriving Next 7 Days", "Needs Chauffeur Assignment", "Awaiting Bank Transfer", "Overdue Balance Payments".
- **Bookings Table**:
  - Columns: Booking Ref, Dates & Duration, Pax (Adults/Kids), Route Waypoints, Chauffeur Status, Hotel Status, Payment Status (Gross / Paid / Balance), Primary Action.
  - Pagination: 25 rows per page, server-side paginated and indexed via `idx_tours_status_start_date`.
  - Progressive Enhancement: HTML link rows (`<a href="/admin/bookings/[id]">`) functional without client JavaScript.

### 2.2 `/admin/bookings/[id]` — Booking Operational Detail & Dispatch
- **Section A: Journey Status & Operational Controls**:
  - Primary status badge (`StatusChip`), start/end dates, total days, passenger headcount.
  - Status mutation dropdown: Strictly restricted to `ADMIN` (THE SPEC §3.1 line 37).
  - `WEBSITE_MANAGER` sees status badge in read-only mode and cannot mutate tour lifecycle status.
  - Status mutation requires a typed justification reason ($\ge 10$ chars) and writes an atomic audit log entry.
- **Section B: Traveler Profile & Contact (RBAC Gated with Click-to-Reveal)**:
  - Policy read dynamically per request from `public.app_settings(website_manager_pii_policy)`:
  - `ADMIN`: Lead traveler full name, email, WhatsApp phone, nationality, dietary flags, emergency contact JSON, flight arrival number, paging board text.
  - `WEBSITE_MANAGER` (`OPERATIONAL_COORDINATION`):
    - Lead traveler full name is **visible** for airport paging board and flight greetings.
    - WhatsApp phone is **click-to-reveal**: initially rendered masked (`+94 ••• ••••`). Clicking opens a one-tap reason picker (`airport_pickup`, `hotel_check`, `emergency`, `other`). Selecting a reason reveals the phone and writes an immediate forensic row to `public.audit_logs`.
    - Customer personal email, passport details, and profit margins are **strictly stripped**.
    - Override actions require a typed reason ($\ge 10$ chars).
- **Section C: Fleet & Chauffeur Assignment**:
  - Accessible to both `ADMIN` and `WEBSITE_MANAGER` (THE SPEC §3.1 line 40).
  - Automated constraint checks (THE SPEC §5.1 CAP rules):
    - Vehicle capacity check: Passenger seats $\ge$ adult + child headcount; luggage capacity $\ge$ large bags + cabin bags. Displays warning or blocks assignment if violated.
    - Overlapping tour check: Blocks assignment if the driver or vehicle has another tour or partner blackout date on any overlapping day.
    - Validity check: Verifies driver commercial chauffeur license and vehicle passenger insurance coverage remain valid through `tour.end_date`.
    - Special requirements: Flags child safety seat requirement and driver foreign language proficiencies.
  - Assignment button triggers atomic RPC `assign_chauffeur_guide_tx` with optimistic concurrency check.
- **Section D: Accommodation & Room Manifest**:
  - Night-by-night schedule showing date, destination, hotel name, room category, meal plan (`bb`, `hb`, `fb`), and driver quarters requirement.
  - Partner Confirmation Modal:
    - Input: Confirmation method (`PHONE`, `WHATSAPP`, `EMAIL`).
    - Input: Hotel reservations officer name / confirmation code.
    - Input: Staff notes (e.g. "Confirmed by Mr. Gamage at reservations, interconnected rooms guaranteed").
    - Action: Calls atomic RPC `record_partner_confirmation_tx` inserting into `tour_partner_confirmations` (INSERT-ONLY table) and `audit_logs` in a single transaction.
- **Section E: Payment Ledger & Manual Wire Recording**:
  - Financial summary: Gross Tour Total, Amount Paid, Remaining Balance Due.
  - Payment transaction history table: Date, Gateway (`PAYHERE`, `STRIPE`, `BANK_TRANSFER`), Gateway Ref, Amount (USD/LKR), Status (`PENDING`, `CAPTURED`, `REFUNDED`).
  - "Record Manual Bank Wire" button (ADMIN only):
    - Input: Currency, Wire Amount, Bank Account (BOC / Commercial Bank), Bank Reference, Value Date.
    - Non-USD Wires: Rule for converting non-USD wire to contract USD amount uses the locked FX rate at time of checkout quotation (NEEDS OWNER INPUT, default: same locked-rate rule as card payments).
    - Wire Proof Upload: Private file upload (reusing private storage bucket and magic-byte inspection; never a public link).
    - Threshold & Hold Rule: Amount must meet or exceed deposit threshold ($\ge 30\%$) to transition booking from `DRAFT` to `PAID_LOCKED`. Below deposit threshold, booking stays unconfirmed in `"awaiting bank transfer"` state (`status = 'DRAFT'`) with hold duration configured in `app_settings` (default: 72 hours; ASSUMPTION).
    - High-Value Wire Rule: Above an `app_settings` amount (`wire_manual_threshold_cents`, default: `$5,000.00` USD), a wire requires a fresh MFA code, a typed reason ($\ge 20$ characters), proof, and an alert email to `ADMIN_ALERT_EMAIL`. An optional second-approver setting activates *only if* more than one ADMIN exists in `users` (since the owner is currently the sole administrator, no blocking dual-approval state is created).
- **Section F: Cancellation & Refund Processing (ADMIN only)**:
  - Dynamic cancellation tiers loaded from the database (`public.cancellation_policies` and `public.cancellation_policy_tiers`), editable by ADMIN at any time. Numbers are never hardcoded in client or server logic (DB seed defaults: $\ge 30$d: 100%, 15–29d: 50%, 7–14d: 25%, 0–6d: 0%). Whole calendar days in `Asia/Colombo`.
  - Golden vectors: Day 0 (day of arrival), tier edges (14, 15, 29, 30, 59, 60 days prior), and one day either side.
  - Non-refundable pass-through deduction (THE SPEC §6.5 & §8.5): Non-refundable pass-through costs (wildlife statutory permits and purchased SLR railway tickets) are strictly deducted from the refund pool before applying percentage.
  - Refund Execution Methods:
    - `PAYHERE_REFUND`: Card reversal executed via PayHere Merchant Portal (`merchant.payhere.lk`), recorded with PayHere Refund ID (`PH-REF-XXXXX`).
    - `BANK_TRANSFER_REFUND`: Outgoing international SWIFT wire executed from corporate bank account, recorded with MT103 reference.
  - TripToLanka-Initiated Cancellation (Supplier failure, force majeure, safety): Refund all funds received per THE SPEC and the cancellation policy; refund timing stated strictly as "per PayHere or your bank" unless sourced. Zero invented guarantees or turnaround estimates.
  - Traveler Views: Clean status projections in traveler portal (`CANCELLED`, `PARTIALLY_REFUNDED`, `REFUNDED`), with Resend notification emails for each.
- **Section G: Operational Dispatch Sheets & Printing**:
  - Support contact: Uses support number from `app_settings.operations_support_phone` (never hardcoded "24/7 hotline").
  - Generated on demand, zero disk persistence, rate-limited and audit-logged.
  - Hotel rooming lists include only the guest names the hotel requires.
  - Printed strictly in Light theme via `@media print`.

---

## 3. Lifecycle Status Model & Allowed Transitions

### 3.1 Exact Database Enum Definitions (from `001_initial_schema.sql`)
1. **`tour_status` (Lifecycle State)**:
   - `DRAFT`: Initial itinerary draft, inventory soft-hold, or awaiting bank transfer.
   - `PAID_LOCKED`: Deposit threshold reached ($\ge 30\%$), inventory locked, supplier confirmations and chauffeur assignments enabled.
   - `IN_PROGRESS`: Tour is actively underway on the island.
   - `COMPLETED`: Tour has concluded. Ready for post-tour supplier settlement.
   - `CANCELLED`: Tour cancelled by customer or TripToLanka.
2. **`payment_status` (Financial State)**:
   - `UNPAID`: Zero payments recorded.
   - `DEPOSIT_PAID`: Deposit threshold satisfied ($\ge 30\%$), outstanding balance remains.
   - `FULLY_PAID`: 100% of tour gross total received.
   - `PARTIALLY_REFUNDED`: Partial refund issued per cancellation policy.
   - `REFUNDED`: 100% full refund issued.

### 3.2 Allowed Transitions & Authority Rules
| Current Status | Target Status | Authorized Role | Pre-conditions & Side Effects |
| :--- | :--- | :---: | :--- |
| `DRAFT` | `PAID_LOCKED` | `SYSTEM` / `ADMIN` | Triggered by PayHere webhook or admin manual bank wire confirmation crossing deposit threshold ($\ge 30\%$). Locks inventory, issues booking reference, unlocks assignment engine. |
| `DRAFT` | `CANCELLED` | `ADMIN` / `SYSTEM` | Expired hold duration (72h bank wire / 15m card) or customer cancellation. Releases soft inventory holds. |
| `PAID_LOCKED` | `IN_PROGRESS` | `ADMIN` only | Arrival date reached (`CURRENT_DATE >= start_date`). Chauffeur guide must be assigned. Staff note required. |
| `IN_PROGRESS` | `COMPLETED` | `ADMIN` only | Departure date reached (`CURRENT_DATE >= end_date`). **Stays disabled** until the finance ledger writer exists, and then must run supplier settlement and ledger accruals in the same transaction. |
| `PAID_LOCKED` | `CANCELLED` | `ADMIN` only | Customer or TripToLanka cancellation. Computes cancellation tiers, executes refund, invalidates vouchers/letters with VOID watermark. |
| `IN_PROGRESS` | `CANCELLED` | `ADMIN` only | Force majeure / emergency mid-tour curtailment. Requires fresh MFA and typed justification. |

> [!IMPORTANT]
> Per THE SPEC §3.1 line 37: Only `ADMIN` can change lifecycle status or override `PAID_LOCKED`. `WEBSITE_MANAGER` cannot change tour status.

---

## 4. Database Protection, Schemas & Append-Only Migration 014

### 4.1 Schema Additions (in Migration 014)
```sql
-- 1. Optimistic Concurrency and Operational Fields on public.tours
ALTER TABLE public.tours
  ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS assigned_vehicle_id UUID REFERENCES public.vehicles(id),
  ADD COLUMN IF NOT EXISTS assigned_chauffeur_id UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS operational_notes TEXT,
  ADD COLUMN IF NOT EXISTS chauffeur_batta_paid BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS awaiting_wire_hold_expires_at TIMESTAMPTZ;

-- 2. Performance & Search Indexes
CREATE INDEX IF NOT EXISTS idx_tours_status_start_date ON public.tours(status, start_date);
CREATE INDEX IF NOT EXISTS idx_tours_assigned_chauffeur ON public.tours(assigned_chauffeur_id) WHERE assigned_chauffeur_id IS NOT NULL;

-- 3. Supplier Confirmations (INSERT-ONLY table)
CREATE TABLE IF NOT EXISTS public.tour_partner_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE RESTRICT,
  supplier_type TEXT NOT NULL CHECK (supplier_type IN ('HOTEL', 'VEHICLE', 'ACTIVITY', 'RAILWAY')),
  supplier_id UUID,
  confirmation_method TEXT NOT NULL CHECK (confirmation_method IN ('PHONE', 'WHATSAPP', 'EMAIL', 'API')),
  contact_person TEXT NOT NULL,
  reference_code TEXT,
  notes TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  confirmed_by_user_id UUID NOT NULL REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- RLS: Staff can SELECT and INSERT only. UPDATE and DELETE are strictly FORBIDDEN.
ALTER TABLE public.tour_partner_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY confirmations_select_staff ON public.tour_partner_confirmations
  FOR SELECT USING (auth.role() = 'authenticated' AND EXISTS (
    SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('ADMIN', 'WEBSITE_MANAGER')
  ));

CREATE POLICY confirmations_insert_staff ON public.tour_partner_confirmations
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND EXISTS (
    SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('ADMIN', 'WEBSITE_MANAGER')
  ));

REVOKE UPDATE, DELETE ON public.tour_partner_confirmations FROM authenticated, anon, public;

-- 5. Masked Projection View for Website Manager
CREATE OR REPLACE VIEW public.v_tours_website_manager AS
  SELECT
    t.id,
    t.booking_ref,
    t.status,
    t.payment_status,
    t.payment_plan,
    t.gross_total_usd,
    t.amount_paid_usd,
    t.balance_due_usd,
    t.start_date,
    t.end_date,
    t.total_days,
    t.adults,
    t.children,
    t.assigned_chauffeur_id,
    t.assigned_vehicle_id,
    t.operational_notes,
    t.created_at,
    t.updated_at,
    t.version,
    -- PII Masking: Lead Name Full, Contact Masked by default
    u.full_name AS lead_traveler_name,
    NULL::TEXT AS customer_email,
    NULL::TEXT AS customer_phone,
    t.pickup_address
  FROM public.tours t
  LEFT JOIN public.users u ON t.customer_id = u.id;
```

### 4.2 Exact `audit_logs` Schema Alignment
The actual schema of `public.audit_logs` from `001_initial_schema.sql` is:
- `id`: UUID (Primary Key)
- `actor_user_id`: UUID (Staff or Customer User ID)
- `booking_ref`: TEXT (Tour Reference e.g. `PL-2026-XXXX`)
- `action_type`: TEXT NOT NULL (e.g. `STATUS_MUTATION`, `PHONE_CLICK_TO_REVEAL`, `PARTNER_CONFIRMED`, `MANUAL_WIRE_RECORDED`)
- `description`: TEXT NOT NULL (Human-readable summary and staff typed reason)
- `ip_address`: TEXT
- `gps_coordinates`: TEXT
- `metadata_json`: JSONB NOT NULL DEFAULT `'{}'::jsonb` (Contains previous/new state, idempotency key, financial details)
- `created_at`: TIMESTAMPTZ NOT NULL DEFAULT `NOW()`

### 4.3 Atomic Mutation Stored Procedures
All staff mutations execute via dedicated PostgreSQL RPC functions:
1. `admin_update_tour_status_tx(p_tour_id, p_expected_version, p_new_status, p_reason)`:
   - Validates `p_expected_version = tours.version` (optimistic concurrency).
   - Validates role is `ADMIN`.
   - Mutates `tours.status`, increments `tours.version`.
   - Inserts row into `public.audit_logs` in the SAME transaction.
2. `record_partner_confirmation_tx(p_tour_id, p_supplier_type, p_method, p_contact, p_ref, p_notes, p_idempotency_key)`:
   - Inserts into `tour_partner_confirmations` with unique idempotency check.
   - Inserts row into `public.audit_logs`.
3. `record_manual_bank_wire_tx(p_tour_id, p_expected_version, p_amount_usd, p_currency, p_fx_rate, p_fx_source, p_bank_ref, p_proof_storage_path, p_reason)`:
   - Enforces unique `(p_tour_id, p_bank_ref)`.
   - Enforces optimistic concurrency on `tours.version`.
   - Updates `tours.amount_paid_usd` and transitions to `PAID_LOCKED` if deposit threshold met.
   - Inserts payment row into `public.payments` and forensic row into `public.audit_logs`.

---

## 5. Role-Based Access Control (RBAC) Matrix

| Feature / Data Field | `ADMIN` | `WEBSITE_MANAGER` | `CUSTOMER` | `PARTNERS` |
| :--- | :---: | :---: | :---: | :---: |
| View Bookings List (`/admin/bookings`) | **Full** | **Full (Masked Projections)** | Self only | Self assignments only |
| Mutate Tour Lifecycle Status | **Allowed** | **BLOCKED (Read-only)** | Blocked | Blocked |
| Lead Traveler Name | **Full** | **Full (`OPERATIONAL_COORDINATION`)** | Self only | Paging board only |
| Traveler WhatsApp Phone | **Full** | **Click-to-Reveal (One-tap Audit)** | Self only | Blocked |
| Traveler Personal Email & Passport | **Full** | **STRIPPED (`undefined`)** | Self only | Blocked |
| Assign Fleet / Chauffeur Guide | **Allowed** | **Allowed** | Blocked | Blocked |
| Record Partner Confirmations | **Allowed** | **Allowed** | Blocked | Blocked |
| Record Manual Bank Wire | **Allowed (with MFA)** | **BLOCKED** | Blocked | Blocked |
| Execute Cancellation & Financial Refund | **Allowed (with MFA)** | **BLOCKED** | Request only | Blocked |
| Mark Tour `COMPLETED` | **Disabled until Ledger Writer** | **BLOCKED** | Blocked | Blocked |
| Export Masked Dispatch Sheet | **Allowed** | **Allowed** | Blocked | Blocked |

---

## 6. Financial Rules, Thresholds & Balance Calculations

1. **Balance Due Date & Overdue Handling (THE SPEC §6.2)**:
   - Balance due date is strictly **30 days prior to tour start date** (`start_date - 30 days`).
   - Balance due amount is dynamically computed: $\text{Gross Total USD} - \text{Amount Paid USD}$.
   - Overdue view filters bookings where `CURRENT_DATE > (start_date - 30 days)` and `balance_due_usd > 0`. Triggers operational alert, no auto-cancellation.
2. **Deposit Threshold & Awaiting Bank Transfer State (Q3)**:
   - Wire payments below `app_settings.deposit_threshold_percent` (30%) leave booking in `DRAFT` ("awaiting bank transfer").
   - Wire hold duration: configured in `app_settings.bank_wire_hold_duration_hours` (default: **72 hours**; ASSUMPTION).
3. **Chauffeur Batta Rule (Q4)**:
   - Accrues in ledger at **$15 USD per night** (configurable in `app_settings.chauffeur_batta_usd_per_night`).
   - Applies **only when the driver stays overnight away from the home base**. Home-base nights accrue $0 batta.

---

## 7. Testing Strategy

1. **Real-Postgres Tests (`supabase/tests/admin_bookings_db.test.ts`)**:
   - Atomic transaction test: Proves status update rolls back if audit log insert fails.
   - Optimistic concurrency: Proves concurrent update with stale version throws conflict.
   - Idempotency test: Duplicate partner confirmation key throws conflict.
   - Insert-only enforcement: Attempt to update or delete from `tour_partner_confirmations` fails with permission denied.
   - Masked view: Queries `v_tours_website_manager` and proves email and phone are stripped.
2. **Unit Tests (`tests/unit/admin_bookings_operations.test.ts`)**:
   - Access control: Proves `WEBSITE_MANAGER` cannot change status or record payments.
   - Click-to-reveal: Proves revealing phone generates an immediate audit log entry.
   - Dual timezones (`TZ=UTC` and `TZ=Asia/Colombo`): Asserts cancellation tier boundaries on day 0, tier edges (14, 15, 29, 30, 59, 60), and one day either side.
   - Pass-through deductions: Asserts statutory permits and bought train tickets are deducted before refund calculation.
   - Vehicle capacity (CAP): Asserts passenger and luggage over-capacity warnings.
3. **E2E Playwright Tests (`tests/e2e/admin-bookings.spec.ts`)**:
   - Admin logs in, verifies booking metrics, searches booking, assigns driver, records wire payment.
   - Website Manager logs in, navigates to booking detail, clicks to reveal WhatsApp with one-tap reason, asserts status dropdown is disabled.

---

## 8. Owner Decisions Summary

| # | Topic | Owner Decision Applied |
| :-: | :--- | :--- |
| **Q1** | **Manager PII Policy** | `OPERATIONAL_COORDINATION`. Full lead traveler name visible; WhatsApp is click-to-reveal with one-tap reason written to audit log. Typed reason only for overrides. Dynamic lookup from `app_settings(website_manager_pii_policy)`. |
| **Q2** | **Refund & Wire Verification** | Single admin with fresh MFA, typed reason ($\ge 20$ chars), proof, and alert email to `ADMIN_ALERT_EMAIL` above `app_settings` threshold. Second-approver is an optional setting activating only when multiple admins exist. |
| **Q3** | **Unconfirmed Wire State** | Wire below deposit threshold stays unconfirmed in `"awaiting bank transfer"` (`status = 'DRAFT'`) with 72-hour hold duration setting in `app_settings` (ASSUMPTION). |
| **Q4** | **Chauffeur Batta** | Accrues in ledger at $15/night only when driver stays overnight away from home base, editable in `app_settings`. |
| **Q5** | **Lead Name Search** | Blind index is **NOT BUILT**. Dedicated secret (`BLIND_INDEX_SECRET_KEY`) with key rotation/backfill presents operational overhead without customer benefit. Operational search uses Booking Ref (`PL-2026-XXXX`) or Booking Ref + last 4 digits of phone number. |
