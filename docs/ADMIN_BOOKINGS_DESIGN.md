# ADMIN_BOOKINGS_DESIGN.md: Admin Bookings & Live Operations Console Architecture

This document provides the technical design, screen specifications, data flow, RBAC matrix, and testing plan for **Launch Minimum Step (a): Admin Bookings Console & Operations**, awaiting owner approval prior to implementation.

---

## 1. Executive Summary & Operational Scope

The Admin Bookings Console is the primary operational cockpit for Pearlians operations staff (`ADMIN` and `WEBSITE_MANAGER`) to manage live bookings from deposit checkout through active tour completion. It bridges customer bookings with field suppliers (chauffeur guides, boutique hotels, wildlife safari jeeps, and Sri Lanka Railways).

At launch, automated partner self-service portals (`/partner/hotel`, `/partner/vehicle`) are deferred. All supplier confirmations and bank wire verifications are handled through this console with mandatory append-only audit logging.

---

## 2. Screen Specifications & User Workflows

### 2.1 `/admin/bookings` — Bookings Operations Console
- **Summary Metrics Strip**:
  - Active Bookings Count (Deposit Paid / Fully Paid)
  - Pending Supplier Confirmations (Hotels / Fleet unconfirmed)
  - Train Legs Entering 30-Day Window (Linked to `/admin/railway`)
  - Active On-Island Tours (In-Transit today)
- **Search & Filter Controls**:
  - Text search: Booking reference (`PL-2026-XXXX`), lead guest name (unmasked for Admin, masked search for Manager), chauffeur name.
  - Status filter: `ALL`, `DRAFT`, `SOFT_HOLD`, `DEPOSIT_PAID`, `PAID_LOCKED` (`FULLY_PAID`), `ACTIVE_TOUR`, `COMPLETED`, `CANCELLED`.
  - Date filter: Arrival / Departure date range selector.
  - Quick views: "Arriving Next 7 Days", "Needs Chauffeur Assignment", "Overdue Balance Payments".
- **Bookings Table**:
  - Columns: Booking Ref, Dates & Duration, Pax (Adults/Kids), Route Waypoints, Chauffeur Status, Hotel Status, Payment Status (Gross / Paid / Balance), Primary Action.
  - Pagination: 25 rows per page, server-side paginated and indexed via `idx_tours_customer_status_date`.
  - Progressive Enhancement: HTML link rows (`<a href="/admin/bookings/[id]">`) functional without client JavaScript.

### 2.2 `/admin/bookings/[id]` — Booking Operational Detail & Dispatch
- **Section A: Journey Status & Expedition Controls**:
  - Primary status badge (`StatusChip`), start/end dates, total days, passenger headcount.
  - Status mutation dropdown (`PAID_LOCKED` $\rightarrow$ `ACTIVE_TOUR` $\rightarrow$ `COMPLETED`, or `CANCELLED`).
  - Mandatory confirmation modal on status change requiring a staff note.
- **Section B: Traveler Profile & Contact (RBAC Gated)**:
  - `ADMIN`: Lead traveler full name, email, WhatsApp phone, nationality, dietary flags, emergency contact JSON, flight arrival number, paging board text.
  - `WEBSITE_MANAGER`: Lead traveler first name only (`"Traveler A (Contact Masked)"`), email and phone completely stripped (`undefined`), airport paging board text and flight arrival details visible for dispatch.
- **Section C: Fleet & Chauffeur Assignment**:
  - Assigned vehicle class (e.g., Luxury Van - Toyota KDH 200) and registration number.
  - Assigned Chauffeur Guide: Selection dropdown from verified `VEHICLE_OWNER` accounts (`users.role = 'VEHICLE_OWNER' AND status = 'ACTIVE'`).
  - Assignment button writes chauffeur assignment to `tours.assigned_chauffeur_id` with audit log.
- **Section D: Accommodation & Room Manifest**:
  - Night-by-night schedule showing date, destination, hotel name, room category, meal plan (`bb`, `hb`, `fb`), and driver quarters requirement.
  - Partner Confirmation Log: Button "Record Hotel Confirmation" opening modal:
    - Input: Confirmation method (Phone call, WhatsApp, Email).
    - Input: Hotel reservations officer name / confirmation code.
    - Input: Staff notes (e.g., "Confirmed by Mr. Gamage at front desk, interconnected rooms guaranteed").
    - Action: Appends to `tour_partner_confirmations` and writes audit log.
- **Section E: Payment Ledger & Manual Wire Recording**:
  - Financial summary: Gross Tour Total, Amount Paid, Balance Due.
  - Payment transaction history table: Date, Gateway (`PAYHERE`, `STRIPE`, `BANK_TRANSFER`), Gateway Ref, Amount (USD/LKR), Status (`PENDING`, `CAPTURED`, `REFUNDED`).
  - "Record Manual Bank Wire" button (ADMIN only):
    - Input: Bank account (BOC / Commercial Bank), Transaction Ref, Amount in USD, Date, Optional slip upload link.
    - Action: Inserts row into `public.payments` with `status = 'CAPTURED'`, updates `tours.amount_paid_usd`, recalculates balance, and logs audit trail.
  - "Process Cancellation & Refund" button (ADMIN only):
    - Automated query to `cancellation_policy` table based on `NOW() - start_date`.
    - Displays applicable refund percentage (e.g. 100%, 75%, 50%, 0%) and exact dollar amount.
    - Staff records refund authorization code and selects: Cash Refund via PayHere, Bank Wire Refund, or Future Tour Credit Voucher.
- **Section F: Operational Dispatch Sheets & Printing**:
  - "Export Chauffeur Dispatch Sheet" button: Generates clean, printer-friendly A4 dispatch sheet containing pickup time, paging board name, flight number, daily stops, hotel names, and 24/7 hotline. Traveler personal email and billing amounts are strictly excluded.
  - "Export Hotel Rooming List" button: Generates rooming list with guest names, check-in/out, meal plans, and driver quarters requirement.

### 2.3 Manual Bank Payment Verification & Dual-Admin Approval (Item 8a)
- **Role Authority**: Strictly `ADMIN` only; `WEBSITE_MANAGER` and partner roles are completely blocked from seeing or invoking manual wire entry.
- **Verification Fields Recorded**:
  - Pearlians Receiving Bank Account (`BOC_CORP_USD` or `COMMERCIAL_BANK_LKR`).
  - Outgoing Bank Wire Reference / MT103 identifier.
  - Received Amount in USD (or converted LKR at locked FX rate).
  - Value Date funds credited to account.
  - Mandatory wire slip / bank statement excerpt proof URL or storage ref.
  - Submitting Admin User ID, Role, and timestamp.
- **Dual-Admin Threshold Rule (`app_settings`)**:
  - Setting key: `app_settings.dual_admin_wire_approval_threshold_usd` (default: `$5,000.00` USD, editable by ADMIN only).
  - **Single Admin Threshold ($< \$5,000$)**:
    - Submitting `ADMIN` records payment $\to$ status transitions immediately to `CAPTURED`.
    - Updates `tours.amount_paid_usd`, recomputes remaining balance, and transitions booking status to `PAID_LOCKED` if deposit threshold ($\ge 30\%$) is reached.
    - Appends entry to `public.audit_logs`: `action = 'MANUAL_WIRE_RECORDED'`, records who, when, bank ref, amount, proof URL.
  - **High-Value Threshold ($\ge \$5,000$)**:
    - Wire enters `PENDING_SECOND_APPROVAL` state. Booking remains in current state.
    - A second, distinct `ADMIN` (`approver_user_id != submitter_user_id`) must inspect the bank statement proof in `/admin/bookings/[id]` and approve.
    - Only upon second approval does status become `CAPTURED` and funds apply to `tours.amount_paid_usd`.
    - Audit log records both initiator and second approver.

### 2.4 Pearlians-Initiated Cancellation & 100% Full Refund Path (Item 8b)
- **Distinct from Customer-Initiated Cancellation**:
  - Customer cancellations follow the dynamic tiered refund matrix in `public.cancellation_policy` (e.g. 60+ days: 95%, 30–59 days: 70%, 15–29 days: 50%, 0–14 days: 0%).
  - Pearlians-initiated cancellations arise from:
    1. `SUPPLIER_UNAVAILABLE`: Key boutique hotel overbooking, licensed chauffeur guide sudden illness with no suitable class replacement.
    2. `FORCE_MAJEURE_WEATHER`: Extreme weather, severe landslides in tea country, national park closure.
    3. `SAFETY_DISPATCH_FAILURE`: Unforeseen transport infrastructure breakdown.
- **Guaranteed Full Refund Policy**:
  - In all Pearlians-initiated cancellations, the customer receives a **guaranteed 100% full refund** of all funds received (`amount_paid_usd`) with **zero cancellation fees or deductions**.
  - Alternative offer: Customer may optionally elect 100% tour credit plus a complimentary upgrade on future dates, but cash refund is their unconditional right.
- **Workflow & Audit Log**:
  - `ADMIN` selects "Pearlians Cancellation", chooses category (`SUPPLIER_UNAVAILABLE` / `FORCE_MAJEURE_WEATHER`), enters operational justification (>20 chars).
  - Status immediately transitions to `CANCELLED_BY_PEARLIANS`.
  - System schedules 100% refund voucher/remittance.
  - Audit log records initiator, cause, supplier involved, and 100% refund amount.
  - Triggers automated traveler email notification with apology, emergency liaison contact, and refund timeline.

### 2.5 Traveler Portal Views for Cancelled, Partially Refunded, and Fully Refunded (Item 8c)
In the traveler portal (`/account/tours` and `/account/tours/[id]`), the traveler's view adapts transparently with honest status indicators:
1. **`CANCELLED` State**:
   - Status Badge: `Cancelled` (muted gray neutral badge `StatusChip`).
   - Financial Panel: Displays Gross Tour Total, Total Amount Paid, Cancellation Fee Retained, and Net Refund Due.
   - Action Buttons: "Pay Balance" button is immediately hidden/disabled. "Request Tour Change" is disabled.
   - Letters & Vouchers: "Download Confirmation Letter" and "QR Voucher" are watermarked with an overlaid banner: `"VOID - BOOKING CANCELLED"`.
   - Download Action: Traveler can download a formal PDF "Cancellation & Settlement Statement".
2. **`PARTIALLY_REFUNDED` State**:
   - Status Badge: `Partially Refunded` (amber warning badge `StatusChip`).
   - Summary: Displays original amount paid, refund amount issued, and net amount retained.
   - Notice: "A refund of $X.XX USD has been issued to your original payment method on [date]. Expected turnaround: 3–5 business days for card gateways."
3. **`REFUNDED` (100% Fully Refunded) State**:
   - Status Badge: `Fully Refunded` (teal success badge `StatusChip`).
   - Summary: Displays full refund amount, gateway transaction reference, and settlement date.
   - Confirmation: "100% of your payment ($X.XX USD) has been returned. Reference: [REF]."

### 2.6 Refund Execution: PayHere Merchant Portal vs Manual Bank Wire (Item 8d)
- **A. Card Payments via PayHere Gateway**:
  - For payments originally captured via PayHere Visa/Mastercard:
  - Within gateway refund window (up to 90 days from transaction), refund is initiated in the **PayHere Merchant Portal** (`merchant.payhere.lk`).
  - Staff enters the original PayHere `payment_id` and authorized refund amount.
  - PayHere reverses the transaction directly to the customer's card issuing bank.
  - PayHere generates an official refund reference (`PH-REF-XXXXX`).
  - Staff logs into Pearlians Admin Console, enters `PH-REF-XXXXX`, and marks refund executed.
  - Pearlians `payments` table records row with `gateway = 'PAYHERE'`, `status = 'REFUNDED'`, `gateway_ref = 'PH-REF-XXXXX'`.
- **B. Manual Bank Wire Refunds**:
  - For bookings originally paid by international bank wire, or when card gateway window has elapsed:
  - Pearlians finance executes outgoing international SWIFT transfer from Bank of Ceylon / Commercial Bank corporate accounts.
  - Staff records: Beneficiary bank name, SWIFT BIC, customer IBAN/account number, bank MT103 reference, and SWIFT charges setting (`OUR` = Pearlians covers all transfer fees).
  - Pearlians `payments` table records row with `gateway = 'BANK_TRANSFER'`, `status = 'REFUNDED'`, `gateway_ref = MT103 reference`.
- **C. Financial Reconciliation**:
  - Weekly and monthly finance reconciliation compares corporate bank debit statements and PayHere merchant settlement statement against `public.payments` where `status = 'REFUNDED'`.
  - Any variance between bank statement debit and recorded refund triggers an alert in `/admin/alerts`.

---

## 3. Data Schema & Mutation Flow

### 3.1 Relevant Database Tables & Columns
```sql
-- public.tours (mutations by staff)
ALTER TABLE public.tours
  ADD COLUMN IF NOT EXISTS assigned_vehicle_id UUID REFERENCES public.vehicles(id),
  ADD COLUMN IF NOT EXISTS assigned_chauffeur_id UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS operational_notes TEXT,
  ADD COLUMN IF NOT EXISTS chauffeur_batta_paid BOOLEAN DEFAULT FALSE;

-- public.tour_partner_confirmations (audit of supplier confirmations)
CREATE TABLE IF NOT EXISTS public.tour_partner_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE CASCADE,
  supplier_type TEXT NOT NULL CHECK (supplier_type IN ('HOTEL', 'VEHICLE', 'ACTIVITY', 'RAILWAY')),
  supplier_id UUID,
  confirmation_method TEXT NOT NULL CHECK (confirmation_method IN ('PHONE', 'WHATSAPP', 'EMAIL', 'API')),
  contact_person TEXT NOT NULL,
  reference_code TEXT,
  notes TEXT NOT NULL,
  confirmed_by_user_id UUID NOT NULL REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- public.audit_logs (append-only system trail)
-- Already provisioned in Migration 009 with columns:
-- id, actor_user_id, actor_role, action, entity_type, entity_id, old_state_json, new_state_json, justification_reason, created_at
```

### 3.2 Audit Log Events
| Event Name | Trigger | Recorded Fields |
| :--- | :--- | :--- |
| `TOUR_STATUS_UPDATED` | Status dropdown change | `old_status`, `new_status`, `staff_note`, `tour_id` |
| `CHAUFFEUR_ASSIGNED` | Fleet assignment | `assigned_chauffeur_id`, `vehicle_id`, `tour_id` |
| `HOTEL_CONFIRMED` | Manual hotel confirmation | `supplier_id`, `confirmation_method`, `contact_person`, `notes` |
| `MANUAL_PAYMENT_RECORDED` | Bank wire entry | `payment_ref`, `usd_amount`, `bank_name`, `tour_id` |
| `CANCELLATION_PROCESSED` | Booking cancellation | `cancellation_tier`, `refund_amount_usd`, `refund_method`, `reason` |
| `DISPATCH_SHEET_EXPORTED` | Export click | `export_type` (`CHAUFFEUR`, `HOTEL`), `tour_id` |

---

## 4. Role-Based Access Control (RBAC) Matrix

Per THE SPEC §3.1 (lines 34–41) and §6.6 (lines 190–192):

| Feature / Data Field | `ADMIN` | `WEBSITE_MANAGER` | Unauthorized Roles (`CUSTOMER`, `PARTNERS`) |
| :--- | :---: | :---: | :---: |
| View Bookings List (`/admin/bookings`) | **Full** | **Full** | **Blocked (403 / Redirect)** |
| View Itinerary, Stops & Dates | **Full** | **Full** | Self-tour only / Blocked |
| Traveler Contact (Email & Phone) | **Full** | **STRIPPED (`undefined`)** | Blocked |
| Traveler Lead Name | **Full** | **Masked (`Traveler (Contact Masked)`)** | Blocked |
| Assign Fleet / Chauffeur | **Allowed** | **Allowed** | Blocked |
| Record Supplier Confirmations | **Allowed** | **Allowed** | Blocked |
| View Gross Total & Traveler Payments | **Full** | **Operational Totals Only** | Self-tour only |
| Record Manual Bank Wire Payment | **Allowed** | **Blocked** | Blocked |
| Process Cancellation & Financial Refund | **Allowed** | **Blocked** | Blocked |
| Export Masked Chauffeur Dispatch Sheet | **Allowed** | **Allowed** | Blocked |
| View Supplier Payout Margins & Net Profit | **Allowed** | **Blocked** | Blocked |

---

## 5. What Stays Manual at Launch (By Design)

To ensure operational safety and zero invented automation:
1. **Hotel Confirmations**: Pearlians operations clerk contacts hotel reservations by WhatsApp or telephone, verifies availability, and records the manual confirmation note in the console.
2. **Chauffeur Assignment**: Staff confirms chauffeur schedule, selects chauffeur from verified fleet roster, and sends dispatch itinerary via WhatsApp deep-link.
3. **Train Ticket Booking**: Staff monitors the 30-day SLR window in `/admin/railway`, acquires physical or electronic reserved tickets through the station or Mobitel, and inputs PNR serial numbers.
4. **Bank Wire Verification**: Staff checks Pearlians' corporate bank account (BOC / Commercial Bank) for incoming wire transfer funds before clicking "Record Manual Payment".
5. **Refund Remittance**: Actual banking or card refund is initiated in the PayHere Merchant Portal or bank web portal, with the transaction reference logged into the console.

---

## 6. Testing Strategy

1. **Unit Tests (`tests/unit/admin_bookings_operations.test.ts`)**:
   - Access control: `WEBSITE_MANAGER` blocked from manual payment recording and refund actions.
   - PII masking: `WEBSITE_MANAGER` receiving booking details gets stripped email/phone and masked lead guest name.
   - Dynamic cancellation tiers: Asserts correct refund calculation based on days prior to arrival.
   - Audit logging: Asserts every mutation writes an immutable record to `public.audit_logs`.
2. **E2E Playwright Tests (`tests/e2e/admin-bookings.spec.ts`)**:
   - Admin logs in, filters bookings by status, searches by reference.
   - Admin opens booking detail, records hotel confirmation note, and assigns chauffeur.
   - Website Manager logs in, navigates to booking detail, verifies contact PII is absent, and asserts financial payment buttons are hidden.

---

## 7. Decisions I Need from the Owner (Open Questions & Safe Defaults)

| # | Open Question | Safe Default Applied | Action Required |
| :-: | :--- | :--- | :--- |
| **Q1** | **Field Visibility for `WEBSITE_MANAGER`**: Does the manager see the lead traveler's full name and WhatsApp phone, or should all contact details be stripped? | **Safe Default (`OPERATIONAL_COORDINATION`)**: Manager sees the lead traveler's full name and WhatsApp phone for flight greeting and emergency dispatch. Customer email, passport numbers, and profit margin remain strictly stripped. Every view is audit-logged with a typed reason (>10 chars). | Confirm `OPERATIONAL_COORDINATION` vs `STRICT_ANONYMIZED`. |
| **Q2** | **Cancellation Policy Overrides**: Can an `ADMIN` override the computed refund tier (e.g. for compassionate or medical cancellations)? | **Safe Default**: `ADMIN` override is permitted only with a mandatory justification reason (>20 chars) recorded in append-only `public.audit_logs`. `WEBSITE_MANAGER` cannot override policies. | Confirm admin override policy. |
| **Q3** | **Manual Bank Wire Deposit Threshold**: When recording a bank wire payment, does any partial amount transition the booking to `PAID_LOCKED`? | **Safe Default**: Paid amount must meet or exceed `app_settings.deposit_threshold_percent` (default 30%) to transition from `DRAFT` to `PAID_LOCKED`. Lesser amounts remain in pending state. | Confirm partial wire threshold. |
| **Q4** | **Chauffeur Batta Settlement**: Should chauffeur daily subsistence/batta be recorded as a direct cash payout or an accrual in the supplier ledger? | **Safe Default**: Accrues as a liability in `public.partner_ledger_entries` for weekly/post-tour settlement, with a checkbox to mark immediate cash dispatch. | Confirm batta payout workflow. |
| **Q5** | **Dual-Admin Approval Threshold for Bank Wires (Item 8a)**: Above what incoming wire transfer amount is a second `ADMIN` verification mandatory? | **Safe Default**: `$5,000.00` USD stored in `app_settings.dual_admin_wire_approval_threshold_usd`. Wires $\ge \$5,000$ enter `PENDING_SECOND_APPROVAL` and require a second admin approval. | Confirm dual-admin wire threshold. |
| **Q6** | **Pearlians-Initiated Cancellation Compensation (Item 8b)**: Besides the guaranteed 100% full cash refund, what rebooking credit or compensation is offered for supplier failure? | **Safe Default**: 100% full cash refund guaranteed immediately; optional alternative is 100% tour credit towards rebooking plus complimentary room category upgrade on rescheduled dates. | Confirm supplier-failure customer compensation policy. |

---

## 8. Approval Gate

> [!IMPORTANT]
> This design note is submitted for owner review. No implementation code for the Admin Bookings Console will be written until this design is formally approved.
