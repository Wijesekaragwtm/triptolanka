# Double-Entry Partner Payout and Margin Ledger Architecture Design Note
**Document:** `docs/LEDGER_WRITER_DESIGN.md`  
**Status:** DESIGN ONLY — PENDING OWNER APPROVAL (NO CODE BUILT YET)  
**Spec References:** THE SPEC §6.6 (Financial Settlement, Escrow Custody & Partner Payouts), Blueprint §4.5, §11 (Phase 8), `docs/FINANCE_LEDGER_DESIGN.md`  
**Brand & System Constraints:** Company is `TripToLanka`; domain is `triptolanka.lk`; booking reference prefix is `TL`; all test fixtures and mock data strictly on `example.com`.

---

## 1. Executive Summary & Purpose

This design note specifies the deterministic, double-entry financial accounting ledger for TripToLanka DMC ERP. As defined in **THE SPEC §6.6**, TripToLanka operates as a licensed Destination Management Company (DMC), holding fiduciary custody over traveler expedition funds in escrow until statutory fulfillment.

No speculative financial logic, client-side sums, floating-point arithmetic, or arbitrary demo figures exist in production paths. All financial events write immutable ledger records in integer cents ($1.00 = 100\text{ cents}$) locked to frozen pricing snapshots produced by `src/lib/pricing.ts`.

---

## 2. Ledger Architecture & Event Money Flows

The system maintains a double-entry ledger where every business event creates balanced or explicit debit/credit accounting entries (`direction IN ('DEBIT', 'CREDIT')`). The accounting identity is:

$$\text{NetTripToLankaProfit} = \text{CustomerPaidTotal} - \left(\sum \text{HotelNetPayout} + \sum \text{VehicleNetPayout} + \sum \text{StatutoryPermitCosts} + \sum \text{DriverBattaPayout} + \sum \text{GatewayFees} + \sum \text{InfluencerCommissions}\right)$$

### 2.1 Complete Lifecycle Events Table

All amounts are stored as non-negative integer cents (`amount_cents BIGINT CHECK (amount_cents > 0)`).

| Event | Triggering Action | Ledger Entry Types Written | Direction | Account / Counterparty | Exact Amount Calculation (Integer Cents) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **E1: Deposit Paid** | PayHere webhook confirms deposit (`PAID_LOCKED`) | `CUSTOMER_PAYMENT_CAPTURED`<br>`ESCROW_FUNDS_HELD` | CREDIT<br>DEBIT | Customer Escrow Custody Account | Locked deposit amount (e.g. 30% or $300.00 = 30,000 cents). |
| **E2: Balance Paid** | PayHere webhook or staff wire confirms balance | `CUSTOMER_PAYMENT_CAPTURED`<br>`ESCROW_FUNDS_HELD` | CREDIT<br>DEBIT | Customer Escrow Custody Account | Remaining tour balance (e.g. 70% or $700.00 = 70,000 cents). |
| **E3: Overpayment Alert** | Webhook amount exceeds remaining balance | `OVERPAYMENT_REVIEW_ESCROW` | CREDIT | Admin Overpayment Holding | Exact excess amount ($Received - RemainingBalance$). Tour status remains locked; refund task created. |
| **E4: Customer Cancellation** | Traveler cancels prior to tour commencement | `CUSTOMER_REFUND_DISPATCHED`<br>`CANCELLATION_FEE_RECOGNITION`<br>`ESCROW_RELEASE` | DEBIT<br>CREDIT<br>CREDIT | Customer / TripToLanka Cancellation Income | Refund tier % applied to paid funds. TripToLanka retains cancellation fee portion. |
| **E5: Force Majeure / Operator Cancellation** | Operator or safety failure cancels tour | `CUSTOMER_REFUND_DISPATCHED`<br>`ESCROW_RELEASE` | DEBIT<br>CREDIT | Customer Bank / Card | 100% of all paid funds received (0% fee retained). |
| **E6: Partial Refund (Admin Adjustment)** | Dispute resolution, hotel room downgrade | `DISPUTE_REFUND_DISPATCHED`<br>`PARTNER_LIABILITY_REDUCTION` | DEBIT<br>CREDIT | Customer / Offending Partner | Approved adjustment cents. Reverses partner accrual proportionately. |
| **E7: Tour Completed** | Tour end date reached + admin/driver completion | `HOTEL_COST_ACCRUAL`<br>`VEHICLE_COST_ACCRUAL`<br>`ACTIVITY_COST_ACCRUAL`<br>`DRIVER_BATTA_ACCRUAL`<br>`GATEWAY_FEE_DEDUCTION`<br>`CREATOR_COMMISSION_ACCRUAL`<br>`NET_MARGIN_RECOGNITION` | DEBIT<br>DEBIT<br>DEBIT<br>DEBIT<br>DEBIT<br>DEBIT<br>CREDIT | Hotel Partner Accounts<br>Vehicle Fleet Accounts<br>DWC / Railway Pass-Through<br>Chauffeur Account<br>PayHere Interchange<br>Influencer Commission Escrow<br>TripToLanka Operational Operating Margin | Sourced directly from immutable `tours.pricing_snapshot_json`:<br>• Hotel net: Contracted rate $\times$ nights.<br>• Vehicle net: Daily rate $\times$ days.<br>• Permits: Exact face value without markup.<br>• Driver batta: Nights without driver quarters $\times$ $15.<br>• Gateway fee: Exact fee deducted by PayHere.<br>• Influencer commission: 30% of platform realized margin.<br>• Operating margin: Remainder. |
| **E8: Partner Payout Dispatched** | Weekly/Monthly payout batch confirmed | `PARTNER_PAYOUT_DISPATCHED`<br>`ACCRUAL_LIABILITY_SETTLED` | DEBIT<br>CREDIT | Commercial Bank / LankaPay / Partner | Sum of accrued net amounts for partner in batch. Accrual rows marked `SETTLED`. |
| **E9: Influencer Commission Settled** | 30-day post-tour hold expires without chargeback | `CREATOR_COMMISSION_DISPATCHED` | DEBIT | Influencer Bank / Wise Account | Accrued commission released to creator. |

---

## 3. Database Schema, Functions & Migration 017

In accordance with the append-only rule, migrations `001` through `016` are frozen. All new ledger tables, enums, triggers, and RPC procedures will be introduced in:
`supabase/migrations/017_double_entry_finance_ledger.sql`.

### 3.1 DDL Specification

```sql
-- 1. Create Enums
CREATE TYPE public.ledger_entry_type AS ENUM (
  'CUSTOMER_PAYMENT_CAPTURED',
  'ESCROW_FUNDS_HELD',
  'OVERPAYMENT_REVIEW_ESCROW',
  'CUSTOMER_REFUND_DISPATCHED',
  'CANCELLATION_FEE_RECOGNITION',
  'DISPUTE_REFUND_DISPATCHED',
  'HOTEL_COST_ACCRUAL',
  'VEHICLE_COST_ACCRUAL',
  'ACTIVITY_COST_ACCRUAL',
  'DRIVER_BATTA_ACCRUAL',
  'GATEWAY_FEE_DEDUCTION',
  'CREATOR_COMMISSION_ACCRUAL',
  'NET_MARGIN_RECOGNITION',
  'PARTNER_PAYOUT_DISPATCHED',
  'ACCRUAL_LIABILITY_SETTLED',
  'CREATOR_COMMISSION_DISPATCHED'
);

-- 2. Partner Ledger Entries Table (Append-Only)
CREATE TABLE public.partner_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_seq BIGSERIAL UNIQUE,
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE RESTRICT,
  booking_ref VARCHAR(64) NOT NULL,
  partner_id UUID REFERENCES public.partners(id) ON DELETE RESTRICT,
  partner_type VARCHAR(32) CHECK (partner_type IN ('HOTEL', 'VEHICLE', 'ACTIVITY', 'INFLUENCER', 'TRIPTOLANKA', 'PAYMENT_GATEWAY', 'CUSTOMER')),
  entry_type public.ledger_entry_type NOT NULL,
  direction VARCHAR(6) NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  exchange_rate_lkr NUMERIC(12, 4) NOT NULL,
  payment_attempt_id UUID REFERENCES public.payment_attempts(id),
  payout_batch_id UUID, -- Links to future partner_payout_batches
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  reconciliation_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_TOUR_COMPLETION' CHECK (reconciliation_status IN ('PENDING_TOUR_COMPLETION', 'ELIGIBLE_FOR_PAYOUT', 'BATCHED', 'SETTLED', 'REVERSED', 'HELD_REVIEW')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indices for rapid reconciliation and audit
CREATE INDEX idx_ledger_tour ON public.partner_ledger_entries(tour_id);
CREATE INDEX idx_ledger_partner_status ON public.partner_ledger_entries(partner_id, reconciliation_status);
CREATE INDEX idx_ledger_created ON public.partner_ledger_entries(created_at);

-- 3. Immutability Trigger (Prevent Update / Delete)
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'SECURITY VIOLATION: partner_ledger_entries is strictly append-only. UPDATE and DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_protect_partner_ledger
BEFORE UPDATE OR DELETE ON public.partner_ledger_entries
FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();
```

### 3.2 Transaction Boundaries & Atomic Postgres Functions

Every ledger write occurs within a single atomic PostgreSQL transaction alongside its corresponding `audit_logs` record. All functions run with `SECURITY DEFINER` and are executable strictly by the database `service_role` (never by `anon` or authenticated customers).

#### Function 1: `public.record_payment_ledger_entry`
- **Purpose:** Executed atomically by the PayHere webhook handler upon payment capture.
- **Actions:**
  1. Verifies `idempotency_key` (derived from `payhere_payment_id` or `wire_reference`).
  2. Inserts `CUSTOMER_PAYMENT_CAPTURED` (CREDIT) and `ESCROW_FUNDS_HELD` (DEBIT).
  3. Records locked exchange rate and currency.
  4. Appends audit log row.

#### Function 2: `public.execute_tour_completion_ledger`
- **Purpose:** Executed when tour transitions to `COMPLETED`.
- **Actions:**
  1. Row-locks tour with `SELECT * FROM public.tours WHERE id = p_tour_id FOR UPDATE`.
  2. Asserts status was `ACTIVE` or `PAID_LOCKED` and start/end dates have elapsed in `Asia/Colombo`.
  3. Parses immutable `pricing_snapshot_json`.
  4. Verifies pricing snapshot HMAC hash against server signature.
  5. Inserts accrual entries (`HOTEL_COST_ACCRUAL`, `VEHICLE_COST_ACCRUAL`, `ACTIVITY_COST_ACCRUAL`, `DRIVER_BATTA_ACCRUAL`, `CREATOR_COMMISSION_ACCRUAL`).
  6. Computes exact `NET_MARGIN_RECOGNITION` cents and writes margin credit row.
  7. Updates tour status to `COMPLETED`.
  8. Emits audit log entry with actor ID and completion timestamp.

#### Function 3: `public.execute_cancellation_ledger`
- **Purpose:** Executed when tour is cancelled by customer or operator.
- **Actions:**
  1. Computes refund cents from cancellation policy tiers (or 100% for force majeure).
  2. Inserts `CUSTOMER_REFUND_DISPATCHED` (DEBIT).
  3. If cancellation fee applies, inserts `CANCELLATION_FEE_RECOGNITION` (CREDIT).
  4. Marks any existing accruals for that tour as `REVERSED`.
  5. Updates tour status to `CANCELLED`.
  6. Emits audit log entry.

### 3.3 RLS & Grants (Zero Customer/Partner Writes)
- `partner_ledger_entries`:
  - `ALTER TABLE public.partner_ledger_entries ENABLE ROW LEVEL SECURITY;`
  - `REVOKE ALL ON public.partner_ledger_entries FROM anon, authenticated;`
  - `GRANT SELECT ON public.partner_ledger_entries TO authenticated;` (via RLS policy: `ADMIN` can read all; `HOTEL_OWNER` and `VEHICLE_OWNER` can read only rows matching their own `partner_id` where `reconciliation_status != 'HELD_REVIEW'`).
  - `GRANT ALL ON public.partner_ledger_entries TO service_role;`
  - Zero direct `INSERT`, `UPDATE`, or `DELETE` grants to any client role.

---

## 4. Tour `COMPLETED` Lifecycle & Downstream Triggers

A tour cannot be prematurely completed. The transition to `COMPLETED` is guarded by deterministic business logic:

```mermaid
flowchart TD
    A["Active Tour Progression"] --> B{"Current Time in Asia/Colombo >= Tour End Date?"}
    B -- No --> C["Transition Rejected (HTTP 400: TOUR_NOT_YET_ENDED)"]
    B -- Yes --> D{"Any Open Disputes or Unresolved Alerts?"}
    D -- Yes --> E["Transition Blocked (Admin Review Queue Alert)"]
    D -- No --> F["Admin or Lead Chauffeur Confirms Service Delivery"]
    F --> G["ATOMIC TRANSACTION: execute_tour_completion_ledger()"]
    G --> H["Write All Partner Cost Accruals (Integer Cents)"]
    G --> I["Write NetTripToLankaProfit Margin Entry"]
    G --> J["Set Tour Status to COMPLETED"]
    G --> K["Append Entry to audit_logs"]
    G --> L["Enqueue Traveler Post-Trip Review Invitation Email"]
    G --> M["Start 30-Day Escrow Timer for Influencer Commission Release"]
```

### Triggers Fired on `COMPLETED`:
1. **Ledger Accruals:** Supplier liabilities become fixed and status becomes `ELIGIBLE_FOR_PAYOUT`.
2. **Review Invitation Dispatch:** Transactional email scheduled to traveler via Resend (delayed 24 hours post-trip).
3. **Influencer Hold Timer:** Creator commission remains in `CREATOR_COMMISSION_ACCRUAL` for 30 calendar days to protect against delayed credit card chargebacks.

---

## 5. Currency Conversion & Refund Reversals

### 5.1 Currency Conversion Invariants
- **Contract Currency:** USD is the sole contract currency.
- **Locked Exchange Rate:** When a traveler pays in LKR (or other display currency), the exact exchange rate returned by PayHere (or CBSL reference rate at payment time) is permanently locked into `tours.exchange_rate_lkr` and `partner_ledger_entries.exchange_rate_lkr`.
- **Partner Settlements:** Sri Lankan partners (hotels, chauffeurs, DWC permits) are settled in LKR at the locked rate or their agreed LKR contract rate, eliminating foreign exchange drift risk for TripToLanka.

### 5.2 Refund & Partial Refund Reversal Mechanics
- **Full Reversal:**
  - Upon 100% force majeure cancellation, an offsetting entry `CUSTOMER_REFUND_DISPATCHED` is written with amount equal to the cumulative customer credits.
  - No partner cost accruals are generated.
- **Partial Reversal (Tiered Cancellation):**
  - Example: 50% refund on a $1,000 tour ($500 refunded, $500 retained).
  - Entry 1: `CUSTOMER_REFUND_DISPATCHED` (DEBIT $500).
  - Entry 2: `CANCELLATION_FEE_RECOGNITION` (CREDIT $500).
  - Entry 3: Offsetting entries reversing any preliminary partner holds.
- **Idempotency:** Every refund entry references the original `payment_attempt_id` and has an idempotency key formatted as `tl-refund-{orderId}-{attemptId}-{reason}`.

---

## 6. Admin Finance Console (`/admin/finance`) & Reconciliation

The Admin Finance console must be migrated from hardcoded mock values to authoritative database-backed aggregation.

### 6.1 UI & Aggregation Requirements
- **Live Ledger Metrics:**
  - `Gross Tour Revenue (USD)`: $\sum$ `amount_cents` for `CUSTOMER_PAYMENT_CAPTURED`.
  - `Total Partner Liabilities (USD)`: $\sum$ `amount_cents` for unpaid accruals.
  - `Realized Net TripToLanka Margin (USD)`: $\sum$ `amount_cents` for `NET_MARGIN_RECOGNITION`.
  - `Escrow Funds in Custody (USD)`: Current active tour customer payments pending completion.
- **Honest Empty State:** When zero bookings or ledger rows exist, render:
  > *"No financial transactions recorded yet. Active settlements will appear here as bookings complete."*
  Zero invented graphs, zero fake revenue counters.
- **Genesis Design Compliance:** Fully styled using Genesis Design tokens (`bg-surface`, `text-ink`, `border-muted/15`, `font-sans`, `font-mono` for currency figures).

### 6.2 CSV Export Specifications
The console will feature a rate-limited, audit-logged CSV export endpoint (`GET /api/admin/finance/export`):
- **Headers:** `EntrySeq,TimestampUtc,BookingRef,PartnerName,PartnerType,EntryType,Direction,AmountCents,AmountFormattedUSD,ExchangeRateLKR,ReconciliationStatus,IdempotencyKey`
- **Security:** Requires active `ADMIN` role session with MFA verification; logs request to `audit_logs`.

### 6.3 PayHere Gateway Reconciliation
- Nightly or weekly reconciliation report comparing PayHere captured settlement reports against `CUSTOMER_PAYMENT_CAPTURED` rows.
- Highlights:
  - Gateway fee variance (> 1 cent discrepancy).
  - Any captured charge with missing webhook receipt (`ORPHAN_PAYMENT`).
  - Chargeback or disputed transaction flags.

---

## 7. Test Plan & Golden Vectors

### 7.1 Automated Unit Tests (`tests/unit/finance_ledger.test.ts`)
- **T1: Mathematical Zero-Sum Balance:** Asserts that across any completed booking, Gross Revenue equals the sum of all itemized partner payouts, pass-through fees, gateway charges, commissions, and realized net margin.
- **T2: Append-Only Trigger Enforced:** Proves that `UPDATE` or `DELETE` on `partner_ledger_entries` raises an unhandled exception.
- **T3: Idempotency Re-execution:** Proves that re-executing `execute_tour_completion_ledger` with the same tour ID refuses duplicate row creation.
- **T4: Multi-Currency Exchange Rate Lock:** Verifies that a fluctuating LKR/USD rate after checkout has zero effect on the locked ledger entries.
- **T5: Negative & Zero Amount Rejection:** Verifies `CHECK (amount_cents > 0)` constraint blocks zero or negative transfers.

### 7.2 Staging Verification Script Additions (`scripts/verify-staging-postgres.mjs`)
- Case 13: Verifies Migration 017 applies cleanly, triggers are active, and RLS blocks unauthenticated access.
- Case 14: Simulates a complete synthetic booking lifecycle (Deposit -> Balance -> Tour Completed -> Partner Payout) and verifies ledger row integrity.
- Case 15: Verifies that attempting an SQL `UPDATE` on a ledger row aborts with PostgreSQL error `P0001`.

### 7.3 Golden Vectors for the Ledger (Exact Cents Verification)

| Vector | Description | Gross Paid | Hotel Net | Vehicle Net | Permits | Driver Batta | PayHere Fee (3.2%) | Influencer (30% Margin) | Net TripToLanka Margin |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **GL-01** | Standard 7-Day Ceylon Tour (Solo Traveler) | $1,200.00 (120,000¢) | $450.00 (45,000¢) | $320.00 (32,000¢) | $110.00 (11,000¢) | $45.00 (4,500¢) | $38.40 (3,840¢) | $0.00 (0¢) | **$236.60 (23,660¢)** |
| **GL-02** | 5-Day Wildlife Expedition with Influencer Ref | $2,000.00 (200,000¢) | $800.00 (80,000¢) | $400.00 (40,000¢) | $180.00 (18,000¢) | $30.00 (3,000¢) | $64.00 (6,400¢) | $157.80 (15,780¢) | **$368.20 (36,820¢)** |
| **GL-03** | 30-Day Prior Cancellation (100% Refund Tier) | $600.00 (60,000¢) | $0.00 (0¢) | $0.00 (0¢) | $0.00 (0¢) | $0.00 (0¢) | Net absorpt. | $0.00 (0¢) | **$0.00 (0¢)** |

---

## 8. Launch Scope: Manual vs. Automated Boundaries

To protect capital and ensure zero runaway automated bank transfers at launch:

| Operational Dimension | Launch Implementation (Phase 8 / Go-Live) | Future Phase Automation |
| :--- | :--- | :--- |
| **Ledger Accrual Writing** | **Fully Automated:** Postgres trigger/function on `COMPLETED`. | Fully Automated. |
| **Margin Recognition** | **Fully Automated:** Computed from immutable pricing snapshot. | Fully Automated. |
| **Dispute Hold Trigger** | **Fully Automated:** Blocks accrual release if open review alert. | Fully Automated. |
| **Partner Bank Payouts** | **MANUAL WITH STEP-UP AUTH:** Admin exports approved batch CSV and executes bank transfers via commercial online banking. | Automated direct LankaPay / Wise API batch dispatch. |
| **Refund Execution** | **MANUAL WITH STEP-UP AUTH:** Admin verifies refund request and triggers PayHere refund API with password confirmation. | Automated gateway refund triggers for standard policy windows. |
| **Gateways Reconciliation** | **MANUAL:** Weekly CSV reconciliation between PayHere portal export and database ledger. | Automated nightly webhook/API settlement reconciliation job. |

---

## 9. Open Questions & Safe Assumptions

| Ref | Topic | Question for System Owner | Safe Default (ASSUMPTION) | Impact if Changed |
| :---: | :--- | :--- | :--- | :--- |
| **OQ-F1** | **Gateway Fee Absorption on Cancellation** | When a customer cancels for a 100% refund, does TripToLanka absorb the non-refundable ~3.2% credit card gateway processing fee, or is it deducted from the refund? | **ASSUMPTION:** TripToLanka absorbs the gateway fee for force majeure cancellations, but deducts actual incurred payment gateway interchange on voluntary customer cancellations. | Requires policy wording update in `docs/policies`. |
| **OQ-F2** | **Driver Batta Calculation when Hotel Unspecified** | If a boutique hotel's driver quarters status is not yet audited in the database, should the system assume quarters are provided or accrue the $15/night batta? | **ASSUMPTION:** Conservative fail-safe: accrue $15/night driver batta liability by default unless hotel explicitly confirms driver quarters exist. | Protects driver welfare; prevents unpaid chauffeur expense disputes. |
| **OQ-F3** | **Influencer Commission Retention on Partial Refund** | If a traveler cancels inside a partial refund tier (e.g. 50% refund), is the influencer's commission reduced by 50% or completely forfeited? | **ASSUMPTION:** Per SPEC §6.6 and G22: Influencer commission is calculated strictly on the net retained platform margin ($30\% \times \text{RetainedMargin}$). | Prevents paying affiliate commissions on refunded funds. |
| **OQ-F4** | **Partner Payout Schedule & Currency** | Are local hotel and vehicle partners paid weekly or monthly, and in USD or LKR? | **ASSUMPTION:** Weekly batch every Friday, settled in LKR converted at the locked CBSL exchange rate recorded at booking confirmation. | Standardizes accounting ledger payout batch cadence. |

---

## 10. Implementation Safeguards & Next Steps

1. **No Code Built in this Turn:** This document is purely architectural design. No migrations, server functions, or page modifications have been implemented.
2. **Readiness Blockers Maintained:** Real PostgreSQL verification for migrations `014`–`016` remains marked unverified and blocks production launch.
3. **Owner Review:** Awaiting system owner feedback and approval of `docs/LEDGER_WRITER_DESIGN.md` before creating Migration 017 or implementing the ledger engine.
