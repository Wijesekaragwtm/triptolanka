# Double-Entry Partner Payout and Margin Ledger Architecture Design Note
**Document:** `docs/LEDGER_WRITER_DESIGN.md`  
**Status:** REVISED ARCHITECTURAL DESIGN NOTE — APPROVED DESIGN BASIS (BUILDING GATED ON STAGING VERIFICATION)  
**Spec References:** THE SPEC §6.6 (lines 193–196), Blueprint §4.5, §11 (Phase 8), `docs/FINANCE_LEDGER_DESIGN.md`  
**Brand & System Constraints:** Company is `TripToLanka`; domain is `triptolanka.lk`; booking reference prefix is `TL`; all test fixtures and mock data strictly on `example.com`.

---

## 1. Executive Summary & Spec Alignment

This design note specifies the double-entry accounting ledger architecture for partner cost accruals and platform margin recognition in TripToLanka DMC ERP.

### 1.1 Verbatim Spec Citation & Line References
From `docs/pearlians_technical_logical_system_scope.md` (lines 193–196):
```
193:### 6.6 Supplier Payout & Net Pearlians Profit Ledger
194:For every confirmed booking, the backend computes and stores the internal financial ledger:
195:$$\text{NetPearliansProfit} = \text{CustomerPaidTotal} - \left( \sum \text{HotelNetPayout} + \sum \text{VehicleNetPayout} + \sum \text{DWC\_And\_RailwayPermitCosts} + \sum \text{DriverBattaPayout} \right)$$
196:
```
Context lines 188–192:
```
188:   * **Option B: $100\%$ Upfront Full Payment Plan ($5\%$ Sequential Discount):**
189:     * The $5\%$ full-payment discount is applied sequentially to the post-group-discount amount (resulting in an effective combined discount of $1 - (0.85 \times 0.95) = 19.25\%$, never a flat $20\%$):
190:       $$\text{FinalTourTotal} = \text{round}(\text{AfterGroupDiscount} \times 0.95 - \text{PromoDiscount})$$
191:       $$\text{AmountDueNow} = \text{FinalTourTotal}, \quad \text{BalanceDueLater} = 0$$
192:
```

### 1.2 Elimination of "Escrow" Terminology
THE SPEC §6.6 defines no "escrow" concept. In commercial and accounting reality, funds collected from travelers are customer advance prepayments held by the company prior to tour fulfillment. Accordingly, this design strictly eliminates the word "escrow" and uses standard, legally accurate accounting categories:
- `CUSTOMER_PREPAYMENTS`: Customer prepayment liability (cash received for tours not yet delivered).
- `PARTNER_PAYABLES`: Amounts owed to hotels, vehicle owners, activity guides, and statutory permit authorities.
- `RECOGNIZED_MARGIN`: Platform operating margin recognized upon tour fulfillment.
- `REFUND_PAYABLES`: Amounts owed back to customer upon cancellation or adjustment.
- `OVERPAYMENT_PAYABLES`: Excess funds captured requiring customer refund.

---

## 2. Double-Entry Accounting Framework & Posting Categories

Every posting in the ledger belongs to an atomic posting group identified by a unique `posting_group_id` (UUID).

### 2.1 The Zero-Sum Invariant
$$\sum \text{Debits} - \sum \text{Credits} = 0 \quad (\text{in integer cents, exactly } 0\text{ cents discrepancy permitted})$$
No posting group may commit to the database if the sum of debits does not equal the sum of credits.

### 2.2 Internal Posting Categories (Not Accounting Codes)
> [!NOTE]
> The names below represent internal posting categories within TripToLanka's application domain, NOT a standardized Chart of Accounts. Numbered account codes (such as `2010`, `4010`) have been removed; final account codes and balance-sheet mapping will be determined by the system owner's chartered accountant (see OQ-L1).

| Internal Posting Category | Classification | Normal Balance | Description |
| :--- | :--- | :---: | :--- |
| `CASH_GATEWAY_CLEARING` | Asset | Debit | Cash received via PayHere gateway clearing account. |
| `CASH_OPERATING_BANK` | Asset | Debit | Commercial operating bank account (LKR / USD). |
| `CUSTOMER_PREPAYMENTS` | Liability | Credit | Customer prepayment liability (unearned revenue) for tours not yet delivered. |
| `HOTEL_PAYABLES` | Liability | Credit | Accrued wholesale amounts owed to boutique hotel partners. |
| `VEHICLE_PAYABLES` | Liability | Credit | Accrued transport amounts owed to vehicle/chauffeur partners. |
| `PERMIT_PASS_THROUGH_PAYABLES` | Liability | Credit | Statutory permit fees owed to DWC / Central Cultural Fund / Sri Lanka Railways. |
| `DRIVER_BATTA_PAYABLES` | Liability | Credit | Overnight batta allowances owed to chauffeurs when staying away from home base without quarters. |
| `CREATOR_COMMISSION_PAYABLES` | Liability | Credit | Affiliate commissions owed to influencers. |
| `CUSTOMER_REFUND_PAYABLES` | Liability | Credit | Approved refunds queued for gateway or bank dispatch. |
| `OVERPAYMENT_PAYABLES` | Liability | Credit | Excess funds received queued for customer return. |
| `RECOGNIZED_TRIPTOLANKA_MARGIN` | Revenue | Credit | Operating gross margin recognized upon tour fulfillment (before gateway fees). |
| `CANCELLATION_FEE_REVENUE` | Revenue | Credit | Retained cancellation charges per active policy tiers. |
| `GATEWAY_PROCESSING_FEES` | Expense | Debit | Merchant processing fees deducted by PayHere (posted upon statement reconciliation). |

---

## 3. Events Table & Exact Double-Entry Postings

All amounts are stored as strictly positive integer cents (`amount_cents BIGINT CHECK (amount_cents > 0)`). Debits and Credits are explicit.

| Event | Triggering Action & Spec Basis | Posting Group Entries (Internal Category & Direction) | Exact Amount Calculation (Integer Cents) | Spec Basis / Authority |
| :--- | :--- | :--- | :--- | :--- |
| **E1: Deposit Paid** | PayHere webhook confirms deposit (`PAID_LOCKED`) | • **Debit** `CASH_GATEWAY_CLEARING`<br>• **Credit** `CUSTOMER_PREPAYMENTS` | Locked deposit cents (e.g. 30% of contract total). Example: $360.00 = 36,000¢. | SPEC §6.5 & Blueprint §4.5 |
| **E2: Balance Paid** | PayHere webhook or staff wire confirms remaining 70% | • **Debit** `CASH_GATEWAY_CLEARING`<br>• **Credit** `CUSTOMER_PREPAYMENTS` | Remaining balance cents (e.g. 70% of contract total). Example: $840.00 = 84,000¢. | SPEC §6.5 & Blueprint §4.5 |
| **E3: Overpayment Captured** | Webhook amount exceeds remaining balance | • **Debit** `CASH_GATEWAY_CLEARING`<br>• **Credit** `OVERPAYMENT_PAYABLES` | Exact excess cents ($Received - RemainingBalance$). Tour status remains locked; refund task created. | Hotfix-3 Item 6 / Admin review queue |
| **E4: Tour Completed (Fulfillment)** | Tour end date reached in Asia/Colombo + zero open alerts for tour | • **Debit** `CUSTOMER_PREPAYMENTS` (Total Paid)<br>• **Credit** `HOTEL_PAYABLES` ($\sum \text{HotelNet}$)<br>• **Credit** `VEHICLE_PAYABLES` ($\sum \text{VehicleNet}$)<br>• **Credit** `PERMIT_PASS_THROUGH_PAYABLES` ($\sum \text{Permits}$)<br>• **Credit** `DRIVER_BATTA_PAYABLES` ($\sum \text{DriverBatta}$)<br>• **Credit** `CREATOR_COMMISSION_PAYABLES` ($\text{CreatorCommission}$)<br>• **Credit** `RECOGNIZED_TRIPTOLANKA_MARGIN` (Residual) | Sourced directly from immutable `tours.pricing_snapshot_json`:<br>• Hotel net: Contracted rate $\times$ nights.<br>• Vehicle net: Daily rate $\times$ days.<br>• Permits: Face value pass-through.<br>• Driver batta: Nights away from home base without quarters $\times$ rate.<br>• Creator commission: `commission_percent`% of margin.<br>• Realized margin: Prepayment minus sum of partner costs and commission. | SPEC §6.6 (lines 193–196) & `src/lib/pricing.ts` |
| **E5: Cancellation with Refund** | Customer cancels tour before start date | • **Debit** `CUSTOMER_PREPAYMENTS` (Total Paid)<br>• **Credit** `CUSTOMER_REFUND_PAYABLES` (Refund Cents)<br>• **Credit** `CANCELLATION_FEE_REVENUE` (Retained Cents) | Refund cents computed by active cancellation policy tiers. If policy is missing/placeholder, function FAILS CLOSED. | Blueprint §4.3 & `lib/cancellation` |
| **E6: Operator / Force Majeure Cancellation** | Operator or safety failure cancels tour | • **Debit** `CUSTOMER_PREPAYMENTS` (Total Paid)<br>• **Credit** `CUSTOMER_REFUND_PAYABLES` (100% of Paid) | Exactly 100% of customer funds received (0% cancellation fee retained). | DEC-014, Blueprint §4.3 item 7 |
| **E7: Partial Refund (Admin Adjustment)** | Staff dispute resolution (e.g. room downgrade) | • **Debit** `HOTEL_PAYABLES` (or `RECOGNIZED_TRIPTOLANKA_MARGIN`)<br>• **Credit** `CUSTOMER_REFUND_PAYABLES` | Approved adjustment cents. Reverses partner accrual or platform margin as specified. | SPEC §6.6 & Admin console |
| **E8: Partner Payout Dispatched** | Admin confirms batch bank payout | • **Debit** `HOTEL_PAYABLES` (or `VEHICLE_PAYABLES`)<br>• **Credit** `CASH_OPERATING_BANK` | Total net payout cents for partner in batch. Accrual rows marked `SETTLED`. | SPEC §6.6 |
| **E9: Gateway Fee Reconciled** | Staff reconciles actual PayHere settlement report | • **Debit** `GATEWAY_PROCESSING_FEES`<br>• **Credit** `CASH_GATEWAY_CLEARING` | Exact actual fee deducted by PayHere (NEVER an assumed formula). | Reconciled statement entry |
| **E10: Influencer Commission Dispatched** | Post-tour hold days elapsed without dispute | • **Debit** `CREATOR_COMMISSION_PAYABLES`<br>• **Credit** `CASH_OPERATING_BANK` | Accrued affiliate commission cents transferred to creator. | V2 Change Prompt & SPEC §6.6 |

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

### 4.3 Driver Batta Overnight Conditions (Item 4)
- Driver batta is **NOT accrued for every tour or every night**.
- **Accrual Condition:** Batta liability is accrued only when both conditions hold:
  1. The tour stop involves an overnight stay away from the chauffeur's home base destination hub.
  2. The assigned hotel catalog record confirms `has_driver_quarters = false`.
- **Unconfirmed Quarters Policy:** If `has_driver_quarters` is `null` or unconfirmed, the system **does NOT accrue batta** automatically. Instead, it raises a flag on the booking in the admin review queue for staff to confirm with the hotel prior to completion.
- When accrued, the rate is fetched from `app_settings.driver_batta_usd_per_night` (default `$15.00` = 1,500 cents, ASSUMPTION). Every driver batta accrual row records the producing rule in its `metadata_json` (e.g. `{"rule": "OVERNIGHT_NO_QUARTERS", "stop_day": 2, "hotel_id": "..."}`).

### 4.4 Currency Conversion & FX Rate Source (Item 5)
- All contract pricing is in USD.
- **Fail-Safe Settings Invariant:** Payout settings default to **`UNSET`**:
  - `app_settings.payout_currency`: Default `UNSET` (`NEEDS OWNER INPUT`).
  - `app_settings.payout_frequency`: Default `UNSET` (`NEEDS OWNER INPUT`).
  - `app_settings.fx_rate_source`: Default `UNSET` (`NEEDS OWNER INPUT`).
- **Execution Guard:** Partner payout dispatch functions **strictly refuse to execute** while any of these three settings remain `UNSET`. No default value may cause funds to be paid out.
- **PayHere Transaction Rate Status:** Marked strictly as **`UNVERIFIED`** (not confirmed that PayHere reports an FX rate on all settlement payloads) and is NOT offered as a default.

### 4.5 Policy Dependency & Fail-Closed Guard (Item 6)
- The cancellation ledger functions depend strictly on the active, approved cancellation policy in `cancellation_policies` and `cancellation_policy_tiers`.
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

## 5. Append-Only Immutability, Privilege Reality & Monitoring Controls (Items 1 & 2)

### 5.1 Privilege Boundaries & Superuser Reality
1. **Table Owner & Superuser Reality:**
   - In PostgreSQL and Supabase, the table owner role (`postgres`, which runs database migrations) retains intrinsic superuser/ownership privileges that `REVOKE` statements cannot strip.
   - Specifically, the `postgres` role retains the capability to drop triggers, disable triggers (`ALTER TABLE ... DISABLE TRIGGER`), or execute direct modifications if an administrator connects directly with superuser credentials.
   - **Accepted Residual Risk:** This risk is explicitly accepted as an operational reality of relational database engines. It is mitigated by strict access separation (migration credentials are used only in CI/CD migrations, never in runtime application serverless functions) and continuous monitoring queries.
2. **Service Role (`service_role`) Boundaries:**
   - On Supabase, the `service_role` credential used by backend serverless functions bypasses Row-Level Security (`BYPASSRLS`), but it does **NOT** bypass standard SQL table privileges (`GRANT` / `REVOKE`).
   - By executing `REVOKE UPDATE, DELETE, TRUNCATE ON public.partner_ledger_entries FROM service_role;`, backend application functions cannot execute an `UPDATE`, `DELETE`, or `TRUNCATE` even if compromised.
3. **What the Staging Verification Check Must & Cannot Prove:**
   - **Must Prove:** The staging check in `scripts/verify-staging-postgres.mjs` connecting via the runtime `service_role` executes an `UPDATE`, `DELETE`, and `TRUNCATE` against a committed row and proves all three are **strictly rejected** by PostgreSQL (with error `42501 insufficient_privilege` or `P0001 trigger violation`).
   - **Cannot Prove:** It cannot prove that a database administrator using the `postgres` migration password cannot bypass the trigger, as the table owner cannot be stripped of ownership rights by SQL grants.

### 5.2 Defense-in-Depth Layered Controls
1. **Trigger Layer:** `trg_protect_partner_ledger` executes `prevent_ledger_mutation()` on any `UPDATE` or `DELETE`, applying across all standard roles.
2. **Restricted Grants Layer:** `REVOKE UPDATE, DELETE, TRUNCATE ON public.partner_ledger_entries FROM PUBLIC, anon, authenticated, service_role;`
3. **Monitoring Query Layer (No False Alarms on Gaps):**
   - *Sequence Gap Reality:* In PostgreSQL, sequence values generated by `BIGSERIAL` / sequences advance even when transactions rollback. A gap-detection query would raise false alarms on standard aborted or failed transactions.
   - *Accurate Integrity Monitoring:* The monitoring query performs:
     1. **Per-Posting-Group Zero-Sum Balance:** Asserts $\sum \text{Debits} - \sum \text{Credits} = 0$ for every `posting_group_id`.
     2. **Group Reference Integrity:** Asserts that every reversal row's `reversal_of_group_id` references a valid, existing `posting_group_id`.
     3. **Orphan Row Check:** Asserts that no ledger row exists with a null or unlinked `tour_id` or `posting_group_id`.
   - *Optional Hash Chain Evaluation:*
     - A cryptographic hash chain (where row $N$ stores $\text{HMAC}(\text{Row}_{N-1}\text{.hash} \parallel \text{Row}_N\text{.data})$) guarantees cryptographic ordering.
     - *Design Decision:* We adopt an **append-only SHA-256 entry hash** (`entry_hash = SHA256(previous_hash || entry_seq || posting_group_id || account || direction || amount_cents || created_at)`) for ledger rows. This provides tamper-evidence against out-of-band row tampering by superusers without adding concurrency lock bottlenecks.
4. **Reversal Protocol:** Corrections operate strictly via reversing posting groups (`reversal_of_group_id`) inverting debits and credits while referencing the original group. Historical rows are never modified.

---

## 6. Access Control & Strict Masked Views (Item 9)

Per **THE SPEC §6.6 (line 192)** and Blueprint §5: Partners and influencers must never see gross customer receipts, overall tour totals, platform margins, or other partners' commercial figures.

### 6.1 Database Security Architecture
- **Admin View:** `view_admin_finance_ledger` (Unmasked ledger accessible strictly by `ADMIN` role).
- **Partner Masked View (`view_partner_disbursements`):**
  - Accessible to `HOTEL_OWNER` and `VEHICLE_OWNER`.
  - Filtered by `WHERE partner_id = auth.uid()`.
  - Exposes only: `id`, `entry_seq`, `booking_ref`, `category`, `direction`, `amount_cents`, `currency`, `exchange_rate_lkr`, `reconciliation_status`, `created_at`.
  - Excludes all gross receipts, customer names, platform margins, and other partners' rows.
- **Influencer Masked View (`view_influencer_commissions`):**
  - Filtered by `WHERE partner_id = auth.uid()`.
  - Exposes only creator's own accrued and dispatched affiliate commissions.
- **Website Manager Access:** `WEBSITE_MANAGER` has **zero access** to `partner_ledger_entries`, financial views, or `/admin/finance`. Access attempts fail closed with HTTP 403.

---

## 7. Ledger Tables Relationship & Migration 017 DDL

### 7.1 Relationship to Existing Migration 002 Table
In `supabase/migrations/002_blueprint_tables.sql` (lines 220–232), a legacy single-entry table was defined:
```sql
CREATE TABLE IF NOT EXISTS partner_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  entity_type entity_type NOT NULL,
  entity_id UUID NOT NULL,
  tour_id UUID REFERENCES tours(id) ON DELETE SET NULL,
  type ledger_type NOT NULL,
  usd_amount NUMERIC(10,2) NOT NULL,
  status VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
  eligible_on DATE NOT NULL,
  batch_id UUID REFERENCES partner_payout_batches(id),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
```

**Architectural Choice for Migration 017:**
To maintain strict double-entry integrity without floating-point numbers (`NUMERIC(10,2)`):
- There is **ONE append-only double-entry postings table** in the system.
- Migration 017 upgrades the existing table structure by adding the necessary double-entry columns (or creating `public.financial_ledger_entries` while retiring the legacy table), ensuring zero data loss and strictly append-only DDL:
  - Adds: `posting_group_id UUID NOT NULL`, `reversal_of_group_id UUID`, `posting_category VARCHAR(64) NOT NULL`, `direction VARCHAR(6) NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT'))`, `amount_cents BIGINT NOT NULL CHECK (amount_cents > 0)`, `exchange_rate_lkr NUMERIC(12, 4) NOT NULL`, `idempotency_key VARCHAR(128) NOT NULL UNIQUE`.
  - Never mutates migrations `001` through `016`.

---

## 8. Golden Vectors for the Ledger (Exact Cents Verification)

Every vector satisfies $\sum \text{Debits} = \sum \text{Credits}$ exactly:

### Vector GL-01: Standard 7-Day Ceylon Tour (Solo Traveler)
- **Gross Tour Total:** $1,200.00 (120,000¢)
- **Deposit Paid (30%):** Debit `CASH_GATEWAY_CLEARING` 36,000¢ | Credit `CUSTOMER_PREPAYMENTS` 36,000¢.
- **Balance Paid (70%):** Debit `CASH_GATEWAY_CLEARING` 84,000¢ | Credit `CUSTOMER_PREPAYMENTS` 84,000¢.
- **Tour Completion Posting Group:**
  - Debit `CUSTOMER_PREPAYMENTS`: 120,000¢
  - Credit `HOTEL_PAYABLES`: 45,000¢ (Heritance Kandalama)
  - Credit `VEHICLE_PAYABLES`: 32,000¢ (Chauffeur Sedan)
  - Credit `PERMIT_PASS_THROUGH_PAYABLES`: 11,000¢ (Sigiriya + DWC)
  - Credit `DRIVER_BATTA_PAYABLES`: 4,500¢ (3 nights away from base confirmed no quarters @ $15)
  - Credit `RECOGNIZED_TRIPTOLANKA_MARGIN`: 27,500¢
  - *Sum Debits = 120,000¢ | Sum Credits = 45,000 + 32,000 + 11,000 + 4,500 + 27,500 = 120,000¢ (Zero discrepancy).*

### Vector GL-02: Overpayment Scenario
- **Contract Total:** $1,000.00 (100,000¢) | Paid $300.00 deposit. Remaining balance: $700.00 (70,000¢).
- **Customer mistakenly sends:** $850.00 (85,000¢).
- **Posting Group:**
  - Debit `CASH_GATEWAY_CLEARING`: 85,000¢
  - Credit `CUSTOMER_PREPAYMENTS`: 70,000¢ (Satisfies balance)
  - Credit `OVERPAYMENT_PAYABLES`: 15,000¢ ($150.00 held for refund)
  - *Sum Debits = 85,000¢ | Sum Credits = 70,000 + 15,000 = 85,000¢.*

### Vector GL-03: Partial Refund (50% Cancellation Tier)
- **Customer Paid Total:** $1,000.00 (100,000¢ in `CUSTOMER_PREPAYMENTS`).
- **Cancellation 18 Days Prior:** Active policy specifies 50% refund.
- **Posting Group:**
  - Debit `CUSTOMER_PREPAYMENTS`: 100,000¢
  - Credit `CUSTOMER_REFUND_PAYABLES`: 50,000¢ (Owed back to traveler)
  - Credit `CANCELLATION_FEE_REVENUE`: 50,000¢ (Retained by TripToLanka)
  - *Sum Debits = 100,000¢ | Sum Credits = 50,000 + 50,000 = 100,000¢.*

### Vector GL-04: Multi-Currency Payment (Test Fixture Rate)
- **Contract Total:** $500.00 (50,000¢).
- **Payment Capture:** LKR 155,000 at **TEST FIXTURE RATE** $1.00 = 310.0000$ LKR per USD (not a real market rate).
- **Posting Group:**
  - Debit `CASH_GATEWAY_CLEARING`: 50,000¢ (USD) with `exchange_rate_lkr = 310.0000` (TEST FIXTURE RATE).
  - Credit `CUSTOMER_PREPAYMENTS`: 50,000¢ (USD) with `exchange_rate_lkr = 310.0000` (TEST FIXTURE RATE).
  - *Subsequent fluctuations in market LKR rates have 0% effect on the ledger.*

---

## 9. Comprehensive Open Questions for System Owner

| Ref | Topic | Question for System Owner / Accountant | Safe Default (ASSUMPTION) | Classification |
| :---: | :--- | :--- | :--- | :---: |
| **OQ-L1** | **Customer Prepayments Presentation** | How does your chartered accountant require customer prepayments to be presented on the balance sheet (current liability vs. client funds held)? | **ASSUMPTION:** Presented as `CUSTOMER_PREPAYMENTS` (Current Liability: Unearned Revenue). | **NEEDS OWNER INPUT** |
| **OQ-L2** | **Partner Payout Schedule** | What is the operational payout frequency for local hotel and vehicle partners (weekly on Friday vs. bi-weekly vs. monthly)? | **ASSUMPTION:** `app_settings.payout_frequency = 'UNSET'` (payout functions refuse to run until configured). | **NEEDS OWNER INPUT** |
| **OQ-L3** | **Partner Payout Currency** | Do local Sri Lankan partners receive settlement transfers in LKR or USD? | **ASSUMPTION:** `app_settings.payout_currency = 'UNSET'` (payout functions refuse to run until configured). | **NEEDS OWNER INPUT** |
| **OQ-L4** | **Exchange Rate Source** | What is the authoritative exchange rate source for locking booking rates (e.g. Central Bank of Sri Lanka daily mid-rate vs. manual rate with effective date)? | **ASSUMPTION:** `app_settings.fx_rate_source = 'UNSET'` (UNVERIFIED that PayHere reports a rate; refuse run until configured). | **NEEDS OWNER INPUT** |
| **OQ-L5** | **Influencer Commission Hold Days** | How many days after tour completion must creator commissions be held before payout (e.g. 3 days vs. 14 days vs. 30 days)? | **ASSUMPTION:** `app_settings.influencer_payout_hold_days = 3` (configurable by ADMIN). | **NEEDS OWNER INPUT** |
| **OQ-L6** | **Gateway Fee Absorption on Cancellation** | When a customer cancels voluntarily, is the non-refundable gateway processing fee (~3.2%) absorbed by TripToLanka or deducted from the refund? | **ASSUMPTION:** TripToLanka absorbs for force majeure; customer absorbs for voluntary cancellation. | **NEEDS OWNER INPUT** |
| **OQ-L7** | **Driver Batta Allowance Rate** | Is the chauffeur batta allowance strictly $15/night flat across all vehicle classes, or tiered by vehicle size? | **ASSUMPTION:** `app_settings.driver_batta_usd_per_night = 15` ($15.00/night flat). | **NEEDS OWNER INPUT** |
| **OQ-L8** | **Partial Cancellation Affiliate Treatment** | When a tour is cancelled inside a partial refund tier, does the influencer receive a commission on the retained cancellation fee? | **ASSUMPTION:** Commission is paid strictly as $30\% \times \text{RetainedMargin}$, never on refunded funds. | **NEEDS OWNER INPUT** |

---

## 10. Staging Prerequisite & Execution Gates

> [!IMPORTANT]
> **Prerequisite Gate:** Migration 017 builds upon migrations `014`–`016`, which are currently **`UNVERIFIED ON REAL POSTGRESQL`**. Building Migration 017, its database functions, and integration tests is strictly gated on the staging PostgreSQL run passing. If the staging run forces structural edits to `014`–`016` before they are applied anywhere, Migration 017 specifications will be updated accordingly.

- **Status:** APPROVED AS DESIGN BASIS.
- **Execution Rule:** Zero code, zero migrations, zero backend routes built in this step. Halting execution for system owner direction.
