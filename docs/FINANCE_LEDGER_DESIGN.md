# Finance Ledger Architecture & Partner Settlement Design (OI-E, SPEC 6.6)

## 1. Overview & Context

This design note specifies the double-entry accounting ledger architecture and downstream financial mechanics required for TripToLanka DMC ERP, in accordance with **SPEC Section 6.6 (Financial Settlement, Escrow Custody & Partner Payouts)**.

No speculative financial logic or demo figures exist in production paths. All settlements originate from immutable booking records, frozen pricing snapshots, and verified PayHere payment transactions.

---

## 2. Core Mathematical Definition: NetTripToLankaProfit

As defined in THE SPEC (Section 6.6), TripToLanka operates as a licensed Destination Management Company (DMC), holding fiduciary custody over traveler expedition funds until statutory fulfillment:

$$\text{NetTripToLankaProfit} = \text{GrossTourRevenue} - \text{StatutoryPassThrough} - \text{PartnerCostOfSales} - \text{PaymentGatewayFees} - \text{CreatorCommissions}$$

Where:
- **$\text{GrossTourRevenue}$**: Total contract value paid by the traveler in USD (recalculated authoritatively by `src/lib/pricing.ts`).
- **$\text{StatutoryPassThrough}$**: Exact statutory entrance fees pass-through with zero markup (Department of Wildlife Conservation permits, Central Cultural Fund UNESCO citadel entries, Sri Lanka Railways government tickets).
- **$\text{PartnerCostOfSales}$**: Contracted wholesale rates owed to verified suppliers:
  - Hotel Partners: Nightly room rate $\times$ nights $+$ contracted meal plan (BB, HB, FB).
  - Vehicle / Chauffeur Partners: Daily vehicle rate $\times$ tour days $+$ standardized chauffeur highway allowances.
  - Activity / Guide Providers: Licensed local site specialist fees.
- **$\text{PaymentGatewayFees}$**: Direct merchant processing cost (PayHere / Card network interchange: 2.8% to 3.4% + flat transaction charge).
- **$\text{CreatorCommissions}$**: Attributed influencer affiliate commission (configurable 2.0% - 5.0% of Net Platform Margin, never deducted from partner costs).

---

## 3. Database Architecture: `partner_ledger_entries`

An immutable, append-only double-entry financial ledger table that guarantees complete traceability from customer payment to final partner bank transfer:

```sql
CREATE TYPE public.ledger_entry_type AS ENUM (
  'CUSTOMER_PAYMENT_CAPTURED', -- Credit: Customer deposit or full payment locked
  'HOTEL_COST_ACCRUAL',        -- Debit: Hotel wholesale liability accrued
  'VEHICLE_COST_ACCRUAL',      -- Debit: Chauffeur / vehicle liability accrued
  'ACTIVITY_COST_ACCRUAL',     -- Debit: Statutory permit pass-through liability
  'GATEWAY_FEE_DEDUCTION',     -- Debit: Merchant gateway processing charge
  'CREATOR_COMMISSION_ACCRUAL',-- Debit: Influencer affiliate commission liability
  'NET_MARGIN_RECOGNITION',    -- Credit: Recognized TripToLanka DMC operating profit
  'PARTNER_PAYOUT_DISPATCHED', -- Debit: Bank transfer / Wise payout executed
  'REFUND_REVERSAL'            -- Credit/Debit: Pro-rated cancellation refund reversal
);

CREATE TABLE public.partner_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_seq BIGSERIAL UNIQUE,
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE RESTRICT,
  booking_ref VARCHAR(64) NOT NULL,
  partner_id UUID REFERENCES public.partners(id) ON DELETE RESTRICT,
  partner_type VARCHAR(32) CHECK (partner_type IN ('HOTEL', 'VEHICLE', 'ACTIVITY', 'INFLUENCER', 'PEARLIANS')),
  entry_type public.ledger_entry_type NOT NULL,
  direction VARCHAR(6) NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  exchange_rate_lkr NUMERIC(10, 4) NOT NULL,
  snapshot_hash VARCHAR(64) NOT NULL, -- SHA-256 hash of locked pricing snapshot
  payout_batch_id UUID REFERENCES public.partner_payout_batches(id),
  reconciliation_status VARCHAR(24) NOT NULL DEFAULT 'PENDING_TOUR_COMPLETION',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indices for rapid reconciliation and partner statement generation
CREATE INDEX idx_ledger_tour ON public.partner_ledger_entries(tour_id);
CREATE INDEX idx_ledger_partner ON public.partner_ledger_entries(partner_id, reconciliation_status);
CREATE INDEX idx_ledger_created ON public.partner_ledger_entries(created_at);
```

---

## 4. Immutable Pricing Snapshot Capture

To eliminate currency drift and downstream rate disputes:
1. When a booking transitions to `PAID_LOCKED` via verified PayHere webhook:
   - The authoritative pricing output from `src/lib/pricing.ts` is serialized into `tours.pricing_snapshot_json`.
   - The snapshot captures:
     - Contracted wholesale hotel rate per night and meal plan tier.
     - Contracted vehicle daily allowance and fuel base.
     - Central Bank of Sri Lanka (CBSL) indicative LKR/USD exchange rate at the exact timestamp.
     - Statutory permit fees itemized per traveler.
   - An HMAC-SHA256 signature is computed over the snapshot using the server `VOUCHER_SECRET` and stored in `tours.pricing_snapshot_hash`.
2. Any subsequent modification to partner master rates in the catalog has **zero retroactive effect** on confirmed bookings.

---

## 5. Downstream Financial Money Flows

```mermaid
flowchart TD
    A["Traveler Confirms & Pays via PayHere"] -->|"200 OK Webhook + Constant-Time HMAC"| B["tours Table: Status PAID_LOCKED"]
    B --> C["Pricing Snapshot Frozen (HMAC-SHA256)"]
    C --> D["Escrow Custody Account: Funds Held"]
    D --> E["Tour Progression (Asia/Colombo Calendar)"]
    E -->|"Chauffeur & Hotel Complete Service"| F["Tour Status: COMPLETED"]
    F --> G["Settlement Engine Triggered"]
    G --> H["Write partner_ledger_entries Accrual Rows"]
    H --> I["Compute NetTripToLankaProfit"]
    H --> J["Generate Weekly/Monthly Payout Batch"]
    J -->|"ADMIN Step-Up Approval (MFA)"| K["Bank Wire / SWIFT / LankaPay Transfer"]
    K --> L["Update Ledger: PARTNER_PAYOUT_DISPATCHED"]
    L --> M["Append Forensic Entry to public.audit_logs"]
```

### Lifecycle Phases:
1. **Payment Inflow & Escrow Custody**:
   - Customer payment arrives in USD via PayHere.
   - Funds are maintained in escrow custody; no partner payout may precede service execution.
2. **Tour Execution & Completion Trigger**:
   - Once the tour reaches its scheduled `end_date` and the traveler/chauffeur registers completion without open disputes, the tour transitions to `COMPLETED`.
3. **Ledger Accrual Execution**:
   - Settlement engine queries the immutable pricing snapshot.
   - Separate accrual rows are inserted into `partner_ledger_entries` for each hotel stay and chauffeur service duty.
4. **Partner Payout Batching**:
   - Every Friday, ADMIN views consolidated partner balances via `/admin/finance`.
   - Batch payout file is exported (signed, rate-limited, audit-logged).
   - Upon confirmed bank dispatch, entries transition to `SETTLED`.
5. **Auditing & Tamper Prevention**:
   - `partner_ledger_entries` is append-only. Updates and deletes are prohibited by database trigger.
   - Every payout dispatch and manual adjustment requires ADMIN step-up authentication and logs actor ID, IP address, timestamp, and justification to `audit_logs`.
