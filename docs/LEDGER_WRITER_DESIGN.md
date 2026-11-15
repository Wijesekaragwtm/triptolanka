# Double-Entry Partner Payout and Margin Ledger Architecture Design Note
**Document:** `docs/LEDGER_WRITER_DESIGN.md`  
**Status:** REVISED ARCHITECTURAL DESIGN NOTE — PENDING OWNER APPROVAL (NO CODE BUILT YET)  
**Spec References:** THE SPEC §6.6 (lines 193–197), Blueprint §4.5, §11 (Phase 8), `docs/FINANCE_LEDGER_DESIGN.md`  
**Brand & System Constraints:** Company is `TripToLanka`; domain is `triptolanka.lk`; booking reference prefix is `TL`; all test fixtures and mock data strictly on `example.com`.

---

## 1. Executive Summary & Spec Alignment

This design note specifies the double-entry accounting ledger architecture for partner cost accruals and platform margin recognition in TripToLanka DMC ERP.

### Spec Citation:
> `docs/pearlians_technical_logical_system_scope.md`:
> ```
> 193:### 6.6 Supplier Payout & Net Pearlians Profit Ledger
> 194:For every confirmed booking, the backend computes and stores the internal financial ledger:
> 195:$$\text{NetPearliansProfit} = \text{CustomerPaidTotal} - \left( \sum \text{HotelNetPayout} + \sum \text{VehicleNetPayout} + \sum \text{DWC\_And\_RailwayPermitCosts} + \sum \text{DriverBattaPayout} \right)$$
> ```

### Removal of "Escrow" Terminology:
THE SPEC §6.6 defines no "escrow" concept. In commercial and accounting reality, funds collected from travelers are customer advance prepayments held by the company prior to tour fulfillment. Accordingly, this design strictly eliminates the word "escrow" and uses standard, legally accurate double-entry accounting terminology:
- `CUSTOMER_PREPAYMENT_LIABILITY`: Unearned revenue (cash received for tours not yet delivered).
- `PARTNER_PAYABLE_LIABILITY`: Amounts owed to hotels, vehicle owners, activity guides, and statutory permit authorities.
- `RECOGNIZED_MARGIN`: Platform operating margin recognized upon tour fulfillment.
- `REFUND_LIABILITY`: Amounts owed back to customer upon cancellation or adjustment.
- `OVERPAYMENT_LIABILITY`: Excess funds captured requiring customer refund.

---

## 2. Double-Entry Accounting Ledger Framework

Every posting in the ledger belongs to an atomic posting group identified by a unique `posting_group_id` (UUID).

### 2.1 The Zero-Sum Invariant
$$\sum \text{Debits} - \sum \text{Credits} = 0 \quad (\text{in integer cents, exactly } 0\text{ cents discrepancy permitted})$$
No posting group may commit to the database if the sum of debits does not equal the sum of credits.

### 2.2 Account Chart

| Account Name | Classification | Normal Balance | Description |
| :--- | :--- | :---: | :--- |
| `1010_CASH_GATEWAY_CLEARING` | Asset | Debit | Cash received via PayHere gateway clearing account. |
| `1020_CASH_OPERATING_BANK` | Asset | Debit | Commercial operating bank account (LKR / USD). |
| `2010_CUSTOMER_PREPAYMENTS` | Liability | Credit | Unearned customer revenue for tours not yet delivered. |
| `2020_HOTEL_PAYABLES` | Liability | Credit | Accrued wholesale amounts owed to boutique hotel partners. |
| `2030_VEHICLE_PAYABLES` | Liability | Credit | Accrued transport amounts owed to vehicle/chauffeur partners. |
| `2040_PERMIT_PASS_THROUGH_PAYABLES` | Liability | Credit | Statutory permit fees owed to DWC / Central Cultural Fund / Sri Lanka Railways. |
| `2050_DRIVER_BATTA_PAYABLES` | Liability | Credit | Overnight batta allowances owed to chauffeurs. |
| `2060_CREATOR_COMMISSION_PAYABLES` | Liability | Credit | Affiliate commissions owed to influencers. |
| `2070_CUSTOMER_REFUND_PAYABLES` | Liability | Credit | Approved refunds queued for gateway or bank dispatch. |
| `2080_OVERPAYMENT_PAYABLES` | Liability | Credit | Excess funds received queued for customer return. |
| `4010_RECOGNIZED_TRIPTOLANKA_MARGIN` | Revenue | Credit | Operating gross margin recognized upon tour fulfillment. |
| `4020_CANCELLATION_FEE_REVENUE` | Revenue | Credit | Retained cancellation charges per active policy tiers. |
| `5010_GATEWAY_PROCESSING_FEES` | Expense | Debit | Merchant processing fees deducted by PayHere (posted upon reconciliation). |

---

## 3. Events Table & Exact Ledger Entries

All amounts are stored as strictly positive integer cents (`amount_cents BIGINT CHECK (amount_cents > 0)`). Debits and Credits are explicit.

| Event | Triggering Action & Spec Basis | Posting Group Entries (Exact Accounts & Direction) | Exact Amount Calculation (Integer Cents) | Spec Basis / Authority |
| :--- | :--- | :--- | :--- | :--- |
| **E1: Deposit Paid** | PayHere webhook confirms deposit (`PAID_LOCKED`) | • **Debit** `1010_CASH_GATEWAY_CLEARING`<br>• **Credit** `2010_CUSTOMER_PREPAYMENTS` | Locked deposit cents (e.g. 30% of contract total). Example: $360.00 = 36,000¢. | SPEC §6.5 & Blueprint §4.5 |
| **E2: Balance Paid** | PayHere webhook or staff wire confirms remaining 70% | • **Debit** `1010_CASH_GATEWAY_CLEARING`<br>• **Credit** `2010_CUSTOMER_PREPAYMENTS` | Remaining balance cents (e.g. 70% of contract total). Example: $840.00 = 84,000¢. | SPEC §6.5 & Blueprint §4.5 |
| **E3: Overpayment Captured** | Webhook amount exceeds remaining balance | • **Debit** `1010_CASH_GATEWAY_CLEARING`<br>• **Credit** `2080_OVERPAYMENT_PAYABLES` | Exact excess cents ($Received - RemainingBalance$). Tour status remains locked; refund task created. | Hotfix-3 Item 6 / Admin review queue |
| **E4: Tour Completed (Fulfillment)** | Tour end date reached in Asia/Colombo + zero open alerts for tour | • **Debit** `2010_CUSTOMER_PREPAYMENTS` (Total Paid)<br>• **Credit** `2020_HOTEL_PAYABLES` ($\sum \text{HotelNet}$)<br>• **Credit** `2030_VEHICLE_PAYABLES` ($\sum \text{VehicleNet}$)<br>• **Credit** `2040_PERMIT_PASS_THROUGH_PAYABLES` ($\sum \text{Permits}$)<br>• **Credit** `2050_DRIVER_BATTA_PAYABLES` ($\sum \text{DriverBatta}$)<br>• **Credit** `2060_CREATOR_COMMISSION_PAYABLES` ($\text{CreatorCommission}$)<br>• **Credit** `4010_RECOGNIZED_TRIPTOLANKA_MARGIN` (Residual) | Sourced directly from immutable `tours.pricing_snapshot_json`:<br>• Hotel net: Contracted rate $\times$ nights.<br>• Vehicle net: Daily rate $\times$ days.<br>• Permits: Face value pass-through.<br>• Driver batta: Nights away from home base without quarters $\times$ rate.<br>• Creator commission: `commission_percent`% of margin.<br>• Realized margin: Prepayment minus sum of partner costs and commission. | SPEC §6.6 (lines 193–197) & `src/lib/pricing.ts` |
| **E5: Cancellation with Refund** | Customer cancels tour before start date | • **Debit** `2010_CUSTOMER_PREPAYMENTS` (Total Paid)<br>• **Credit** `2070_CUSTOMER_REFUND_PAYABLES` (Refund Cents)<br>• **Credit** `4020_CANCELLATION_FEE_REVENUE` (Retained Cents) | Refund cents computed by active cancellation policy tiers. If policy is missing/placeholder, function FAILS CLOSED. | Blueprint §4.3 & `lib/cancellation` |
| **E6: Operator / Force Majeure Cancellation** | Operator or safety failure cancels tour | • **Debit** `2010_CUSTOMER_PREPAYMENTS` (Total Paid)<br>• **Credit** `2070_CUSTOMER_REFUND_PAYABLES` (100% of Paid) | Exactly 100% of customer funds received (0% cancellation fee retained). | DEC-014, Blueprint §4.3 item 7 |
| **E7: Partial Refund (Admin Adjustment)** | Staff dispute resolution (e.g. room downgrade) | • **Debit** `2020_HOTEL_PAYABLES` (or `4010_RECOGNIZED_TRIPTOLANKA_MARGIN`)<br>• **Credit** `2070_CUSTOMER_REFUND_PAYABLES` | Approved adjustment cents. Reverses partner accrual or platform margin as specified. | SPEC §6.6 & Admin console |
| **E8: Partner Payout Dispatched** | Admin confirms batch bank payout | • **Debit** `2020_HOTEL_PAYABLES` (or `2030_VEHICLE_PAYABLES`)<br>• **Credit** `1020_CASH_OPERATING_BANK` | Total net payout cents for partner in batch. Accrual rows marked `SETTLED`. | SPEC §6.6 |
| **E9: Gateway Fee Reconciled** | Staff reconciles actual PayHere settlement report | • **Debit** `5010_GATEWAY_PROCESSING_FEES`<br>• **Credit** `1010_CASH_GATEWAY_CLEARING` | Exact actual fee deducted by PayHere (NEVER an assumed formula). | Reconciled statement entry |
| **E10: Influencer Commission Dispatched** | Post-tour hold days elapsed without dispute | • **Debit** `2060_CREATOR_COMMISSION_PAYABLES`<br>• **Credit** `1020_CASH_OPERATING_BANK` | Accrued affiliate commission cents transferred to creator. | V2 Change Prompt & SPEC §6.6 |

---

## 4. Specific Business Rules & Operational Safeguards

### 4.1 Influencer Commission Settings (Item 2)
- Rate and hold period are **NOT hardcoded**:
  - `app_settings.influencer_commission_percent`: Default `30` (ASSUMPTION, editable by ADMIN with audit log).
  - `app_settings.influencer_payout_hold_days`: Default `3` calendar days post-tour completion (ASSUMPTION, editable by ADMIN with audit log).
- Commission is calculated strictly from platform realized margin:
  $$\text{CommissionCents} = \text{round}\left(\text{RealizedMarginCents} \times \frac{\text{influencer\_commission\_percent}}{100}\right)$$
- If a customer cancels inside a partial refund tier, commission is adjusted strictly against the retained margin.

### 4.2 Gateway Processing Fees Policy (Item 3)
- **Zero Assumed Deduction:** `src/lib/pricing.ts` and the completion ledger do NOT deduct an assumed percentage (e.g. 3.2%).
- Margin at tour completion is recorded and displayed as **"Platform Margin (before gateway fees)"**.
- Actual gateway fees are recorded strictly upon receipt of reconciled PayHere settlement data via `E9: Gateway Fee Reconciled`.
- The Admin Finance view explicitly displays: *"Platform Margin (before gateway fees) — Final net margin is recognized after PayHere settlement reconciliation."*

### 4.3 Driver Batta Overnight Calculation (Item 4)
- Driver batta is **NOT accrued for every tour or every night**.
- **Accrual Condition:** Batta liability is accrued only when all three conditions hold:
  1. The tour stop involves an overnight stay away from the chauffeur's home base destination hub.
  2. The assigned hotel catalog record confirms `has_driver_quarters = false` (or is unconfirmed).
  3. The daily batta rate is fetched from `app_settings.driver_batta_usd_per_night` (default `$15.00` = 1,500 cents, ASSUMPTION).
- Every driver batta accrual row records the producing rule in its `metadata_json` (e.g. `{"rule": "OVERNIGHT_NO_QUARTERS", "stop_day": 2, "hotel_id": "..."}`).

### 4.4 Currency Conversion & FX Rate Source (Item 5)
- All contract pricing is in USD.
- FX rates are **NOT assumed from CBSL or any specific source as a hardcoded fact**.
- Controlled by database configuration in `app_settings`:
  - `app_settings.payout_currency`: Default `'LKR'` (ASSUMPTION, `NEEDS OWNER INPUT`).
  - `app_settings.payout_frequency`: Default `'WEEKLY_FRIDAY'` (ASSUMPTION, `NEEDS OWNER INPUT`).
  - `app_settings.fx_rate_source`: Default `'PAYHERE_TRANSACTION_RATE'` (locked rate returned by the payment gateway at payment capture time, ASSUMPTION, `NEEDS OWNER INPUT`). Alternatively, staff can configure `'MANUAL_RATE'` with explicit effective dates.
- The locked rate is saved in `tours.exchange_rate_lkr` and propagated to every ledger posting group.

### 4.5 Policy Dependency & Fail-Closed Guard (Item 6)
- The cancellation ledger functions (`execute_cancellation_ledger`) depend strictly on the active, approved cancellation policy in `cancellation_policies` and `cancellation_policy_tiers`.
- **Fail-Closed Invariant:** If `app_settings.cancellation_policy_status = 'PLACEHOLDER'`, or if no active tiers exist in the database:
  - The cancellation ledger function **refuses execution** and throws PostgreSQL exception `P0001: CANCELLATION_POLICY_UNAVAILABLE`.
  - An alert row is written to `payment_mismatch_alerts` with reason `CANCELLATION_BLOCKED_UNPUBLISHED_POLICY`.
  - Zero invented numbers or arbitrary percentages are ever posted.

### 4.6 Tour `COMPLETED` Guard & Staff Override Boundaries (Item 7)
- **Eligibility Guard:** A tour can transition to `COMPLETED` and fire ledger accruals only when:
  1. $\text{CalendarDate}_{\text{Asia/Colombo}}(\text{now()}) \ge \text{tour.end\_date}$.
  2. Zero unresolved alerts exist in `payment_mismatch_alerts` scoped strictly to that specific `tour_id` (`WHERE tour_id = p_tour_id AND status = 'OPEN'`). Alerts for other tours do not block completion.
- **Blocked State Resolution:** If a tour is blocked by an open alert (e.g. overpayment, underpayment, currency mismatch), staff must first resolve the alert in `/admin/alerts` (via `CONFIRM_MANUALLY`, `REFUND`, or `DISMISS`) before completion can proceed.

---

## 5. Append-Only Immutability & Reversal Mechanics (Item 10)

The ledger table `partner_ledger_entries` is strictly append-only:
1. **Trigger Protection for All Roles:**
   - The PostgreSQL trigger `trg_protect_partner_ledger` executes `prevent_ledger_mutation()`.
   - The trigger applies before `UPDATE` or `DELETE` to **ALL roles, including `service_role`, `postgres`, and `authenticated`**.
2. **Protection from `TRUNCATE`:**
   - `REVOKE TRUNCATE ON public.partner_ledger_entries FROM public, anon, authenticated, service_role;`
3. **Reversal & Correction Protocol:**
   - If a transaction must be corrected or reversed, the system writes a **new reversing posting group**:
     - `reversal_of_group_id`: References the original `posting_group_id`.
     - Inverts all entries (debits become credits, credits become debits) with identical amounts in integer cents.
     - Sets original and reversing entries' reconciliation status to `'REVERSED'`.
     - Never mutates historical rows.

---

## 6. Access Control & Strict Masked Views (Item 9)

Per **THE SPEC §6.6 (line 192)** and Blueprint §5: Partners and influencers must never see gross customer receipts, overall tour totals, platform margins, or other partners' commercial figures.

### 6.1 Database Security Architecture
```sql
-- Revoke base table access
REVOKE ALL ON public.partner_ledger_entries FROM anon, authenticated;

-- Admin View: Full Unmasked Ledger (ADMIN role only)
CREATE VIEW public.view_admin_finance_ledger AS
SELECT * FROM public.partner_ledger_entries;

-- Partner Masked View: Own Payables Only (HOTEL_OWNER & VEHICLE_OWNER)
CREATE VIEW public.view_partner_disbursements AS
SELECT
  id,
  entry_seq,
  booking_ref,
  entry_type,
  direction,
  amount_cents,
  currency,
  exchange_rate_lkr,
  reconciliation_status,
  created_at
FROM public.partner_ledger_entries
WHERE partner_id = auth.uid()
  AND entry_type IN ('HOTEL_COST_ACCRUAL', 'VEHICLE_COST_ACCRUAL', 'PARTNER_PAYOUT_DISPATCHED', 'ACCRUAL_LIABILITY_SETTLED');

-- Influencer Masked View: Own Affiliate Commissions Only
CREATE VIEW public.view_influencer_commissions AS
SELECT
  id,
  entry_seq,
  booking_ref,
  amount_cents,
  currency,
  reconciliation_status,
  created_at
FROM public.partner_ledger_entries
WHERE partner_id = auth.uid()
  AND entry_type IN ('CREATOR_COMMISSION_ACCRUAL', 'CREATOR_COMMISSION_DISPATCHED');
```

- **Website Manager Access:** `WEBSITE_MANAGER` has **zero access** to `partner_ledger_entries`, financial views, or `/admin/finance`. Access attempts fail closed with HTTP 403.

---

## 7. Migration 017 DDL Outline

```sql
-- supabase/migrations/017_double_entry_finance_ledger.sql
-- Strictly append-only. Migrations 001-016 remain frozen.

CREATE TYPE public.ledger_account AS ENUM (
  '1010_CASH_GATEWAY_CLEARING',
  '1020_CASH_OPERATING_BANK',
  '2010_CUSTOMER_PREPAYMENTS',
  '2020_HOTEL_PAYABLES',
  '2030_VEHICLE_PAYABLES',
  '2040_PERMIT_PASS_THROUGH_PAYABLES',
  '2050_DRIVER_BATTA_PAYABLES',
  '2060_CREATOR_COMMISSION_PAYABLES',
  '2070_CUSTOMER_REFUND_PAYABLES',
  '2080_OVERPAYMENT_PAYABLES',
  '4010_RECOGNIZED_TRIPTOLANKA_MARGIN',
  '4020_CANCELLATION_FEE_REVENUE',
  '5010_GATEWAY_PROCESSING_FEES'
);

CREATE TABLE public.partner_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_seq BIGSERIAL UNIQUE,
  posting_group_id UUID NOT NULL,
  reversal_of_group_id UUID REFERENCES public.partner_ledger_entries(id),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE RESTRICT,
  booking_ref VARCHAR(64) NOT NULL,
  account public.ledger_account NOT NULL,
  partner_id UUID REFERENCES public.partners(id) ON DELETE RESTRICT,
  direction VARCHAR(6) NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  exchange_rate_lkr NUMERIC(12, 4) NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  reconciliation_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_TOUR_COMPLETION',
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger preventing UPDATE, DELETE, and TRUNCATE
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'SECURITY VIOLATION: partner_ledger_entries is strictly append-only. UPDATE and DELETE are prohibited.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_protect_partner_ledger
BEFORE UPDATE OR DELETE ON public.partner_ledger_entries
FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

REVOKE TRUNCATE ON public.partner_ledger_entries FROM PUBLIC, anon, authenticated, service_role;
```

---

## 8. Golden Vectors for the Ledger (Exact Cents Verification)

Every vector satisfies $\sum \text{Debits} = \sum \text{Credits}$ exactly:

### Vector GL-01: Standard 7-Day Ceylon Tour (Solo Traveler)
- **Gross Tour Total:** $1,200.00 (120,000¢)
- **Deposit Paid (30%):**
  - Debit `1010_CASH_GATEWAY_CLEARING`: 36,000¢
  - Credit `2010_CUSTOMER_PREPAYMENTS`: 36,000¢
- **Balance Paid (70%):**
  - Debit `1010_CASH_GATEWAY_CLEARING`: 84,000¢
  - Credit `2010_CUSTOMER_PREPAYMENTS`: 84,000¢
- **Tour Completion Posting Group:**
  - Debit `2010_CUSTOMER_PREPAYMENTS`: 120,000¢
  - Credit `2020_HOTEL_PAYABLES`: 45,000¢ (Heritance Kandalama)
  - Credit `2030_VEHICLE_PAYABLES`: 32,000¢ (Chauffeur Sedan)
  - Credit `2040_PERMIT_PASS_THROUGH_PAYABLES`: 11,000¢ (Sigiriya + DWC)
  - Credit `2050_DRIVER_BATTA_PAYABLES`: 4,500¢ (3 nights @ $15)
  - Credit `4010_RECOGNIZED_TRIPTOLANKA_MARGIN`: 27,500¢
  - *Sum Debits = 120,000¢ | Sum Credits = 45,000 + 32,000 + 11,000 + 4,500 + 27,500 = 120,000¢ (Zero discrepancy).*

### Vector GL-02: Overpayment Scenario
- **Contract Total:** $1,000.00 (100,000¢) | Paid $300.00 deposit. Remaining: $700.00 (70,000¢).
- **Customer mistakenly sends:** $850.00 (85,000¢ via card).
- **Posting Group:**
  - Debit `1010_CASH_GATEWAY_CLEARING`: 85,000¢
  - Credit `2010_CUSTOMER_PREPAYMENTS`: 70,000¢ (Satisfies balance)
  - Credit `2080_OVERPAYMENT_PAYABLES`: 15,000¢ ($150.00 overpayment held for refund)
  - *Sum Debits = 85,000¢ | Sum Credits = 70,000 + 15,000 = 85,000¢.*

### Vector GL-03: Partial Refund (50% Cancellation Tier)
- **Customer Paid Total:** $1,000.00 (100,000¢ in `2010_CUSTOMER_PREPAYMENTS`).
- **Cancellation 18 Days Prior:** Active policy specifies 50% refund.
- **Posting Group:**
  - Debit `2010_CUSTOMER_PREPAYMENTS`: 100,000¢
  - Credit `2070_CUSTOMER_REFUND_PAYABLES`: 50,000¢ (Owed back to traveler)
  - Credit `4020_CANCELLATION_FEE_REVENUE`: 50,000¢ (Retained by TripToLanka)
  - *Sum Debits = 100,000¢ | Sum Credits = 50,000 + 50,000 = 100,000¢.*

### Vector GL-04: Multi-Currency Payment (LKR Display Conversion)
- **Contract Total:** $500.00 (50,000¢).
- **PayHere Capture:** LKR 155,000 at locked exchange rate $1.00 = 310.0000$ LKR.
- **Posting Group:**
  - Debit `1010_CASH_GATEWAY_CLEARING`: 50,000¢ (USD) with `exchange_rate_lkr = 310.0000`.
  - Credit `2010_CUSTOMER_PREPAYMENTS`: 50,000¢ (USD) with `exchange_rate_lkr = 310.0000`.
  - *Subsequent fluctuations in market LKR rates have 0% effect on the ledger.*

---

## 9. Comprehensive Open Questions for System Owner

| Ref | Topic | Question for System Owner / Accountant | Safe Default (ASSUMPTION) | Classification |
| :---: | :--- | :--- | :--- | :---: |
| **OQ-L1** | **Customer Prepayments Presentation** | How does your chartered accountant require customer prepayments to be presented on the balance sheet (current liability vs. client funds held)? | **ASSUMPTION:** Presented as `2010_CUSTOMER_PREPAYMENTS` (Current Liability: Unearned Revenue). | **NEEDS OWNER INPUT** |
| **OQ-L2** | **Partner Payout Schedule** | What is the operational payout frequency for local hotel and vehicle partners (weekly on Friday vs. bi-weekly vs. monthly)? | **ASSUMPTION:** Default `app_settings.payout_frequency = 'WEEKLY_FRIDAY'`. | **NEEDS OWNER INPUT** |
| **OQ-L3** | **Partner Payout Currency** | Do local Sri Lankan partners receive settlement transfers in LKR or USD? | **ASSUMPTION:** Default `app_settings.payout_currency = 'LKR'`, converted at locked booking exchange rate. | **NEEDS OWNER INPUT** |
| **OQ-L4** | **Exchange Rate Source** | What is the authoritative exchange rate source for locking booking rates (PayHere transaction rate vs. Central Bank of Sri Lanka daily mid-rate)? | **ASSUMPTION:** Default `app_settings.fx_rate_source = 'PAYHERE_TRANSACTION_RATE'`. | **NEEDS OWNER INPUT** |
| **OQ-L5** | **Influencer Commission Hold Days** | How many days after tour completion must creator commissions be held before payout (e.g. 3 days vs. 14 days vs. 30 days)? | **ASSUMPTION:** Default `app_settings.influencer_payout_hold_days = 3`. | **NEEDS OWNER INPUT** |
| **OQ-L6** | **Gateway Fee Absorption on Cancellation** | When a customer cancels voluntarily, is the non-refundable gateway processing fee (~3.2%) absorbed by TripToLanka or deducted from the refund? | **ASSUMPTION:** TripToLanka absorbs for force majeure; customer absorbs for voluntary cancellation. | **NEEDS OWNER INPUT** |
| **OQ-L7** | **Driver Batta Allowance Rate** | Is the chauffeur batta allowance strictly $15/night across all vehicle classes, or tiered by vehicle size? | **ASSUMPTION:** Default `app_settings.driver_batta_usd_per_night = 15` ($15.00/night flat). | **NEEDS OWNER INPUT** |
| **OQ-L8** | **Partial Cancellation Affiliate Treatment** | When a tour is cancelled inside a partial refund tier, does the influencer receive a commission on the retained cancellation fee? | **ASSUMPTION:** Commission is paid strictly as $30\% \times \text{RetainedMargin}$, never on refunded funds. | **NEEDS OWNER INPUT** |

---

## 10. Status & Scope Declaration

- **Design Only:** No code, tables, functions, or migration files have been written.
- **Blockers Preserved:** Migrations `014`–`016` remain marked as `UNVERIFIED ON REAL POSTGRESQL` and block production.
- **Awaiting Approval:** Halting execution for system owner review of `docs/LEDGER_WRITER_DESIGN.md`.
