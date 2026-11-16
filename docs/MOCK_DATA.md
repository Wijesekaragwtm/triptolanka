# Deterministic Mock Dataset Specification

This document details the mock data topology available in `MOCK_MODE` (when `APP_ENV !== "production"`).
It allows comprehensive user-journey verification across traveler booking, partner operations, driver dispatch, and admin command console without real financial or personal data.

---

## 1. Safety Invariants & Execution Boundaries

- **Production Refusal:** The seeder (`scripts/seed-mock-data.mjs`) strictly halts and exits with code 1 if `APP_ENV === "production"`.
- **Database URL Refusal:** The script refuses execution if `DATABASE_URL` references production host strings or production credentials.
- **Credential Storage:** Non-production passwords are generated or sourced from `DEV_TEST_PASSWORD` (defaults to `MockPass123!Secure`).
- **Data Isolation:** All mock entities are stamped with explicit `MOCK` flags or identifiers.

---

## 2. Seeded User Personas

| Role | Email | Display Name | Purpose |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `mock.admin@example.com` | Mock Admin Operator | Full command center access, cancellations, refunds, settings. |
| `CUSTOMER` | `mock.traveler@example.com` | Sarah Mock-Traveler | Lead guest for multi-stop custom tours and itinerary checkout. |
| `PARTNER` | `mock.partner.hotel@example.com` | Mock Hotelier Ceylon | Accommodation partner viewing masked voucher check-ins. |
| `DRIVER` | `mock.driver@example.com` | Kamal Mock-Chauffeur | Chauffeur viewing daily pickup legs and dispatch itinerary. |
| `INFLUENCER` | `mock.influencer@example.com` | Elena Island Wanderer | Creator portal with referral code `MOCKISLAND50`. |

---

## 3. Seeded Booking Status Topology

Every core lifecycle status is represented in the mock database:

1. **`DRAFT` (`MOCK-DRAFT-01`):** Custom 7-day tour created, pricing calculated ($1,450 USD), awaiting initial deposit.
2. **`PAID_LOCKED` (`MOCK-PAID-02`):** 9-day cultural triangle tour with 30% advance deposit paid ($840 USD of $2,800 USD).
3. **`IN_PROGRESS` (`MOCK-PROG-03`):** 11-day active grand island tour, currently traveling on day 6.
4. **`COMPLETED` (`MOCK-COMP-04`):** 10-day completed tour with settled driver tips and archived voucher.
5. **`CANCELLED` (`MOCK-CANC-05`):** Cancelled tour with deterministic cancellation fee calculation applied.
6. **`OVERPAID` (`MOCK-OVERPAID-06`):** Booking flagged with an intentional $500 overpayment, generating an admin refund task.
7. **`REFUNDED` (`MOCK-REFUNDED-07`):** Fully refunded tour with logged audit trail and credit ledger reversal.

---

## 4. Influencer & Partner Configuration

- **Influencer Code:** `MOCKISLAND50` ($50 guest discount, 10% commission rate, 8 completed referrals).
- **Hotel Partner:** Kandy Boutique Villa with verified room categories (Deluxe Garden Suite).
- **Chauffeur Partner:** Standard Saloon Sedan & Luxury Van with SLTDA tourist chauffeur accreditation.

---

## 5. Command to Reset and Reseed

To reset and seed the mock dataset in local development or staging:

```bash
npm run seed:mock
# or
node scripts/seed-mock-data.mjs
```


---

## 6. Target Mock Dataset Requirements for Upcoming System Phases (Item 4 Target)

The initial mock dataset seeded 5 user personas and 7 booking lifecycle records. To fully exercise upcoming operational phases without manual database inserts, the seeder (`scripts/seed-mock-data.mjs`) must be expanded in the next implementation step to populate the following relational rows:

### 1. Ledger Writer & Financial Payout Verification (Migration 017)
- **`public.payments`:**
  - Seed deposit payment records for `MOCK-PAID-02` ($840 USD PayHere credit card capture).
  - Seed full settlement payments for `MOCK-PROG-03` ($3,500 USD) and `MOCK-COMP-04` ($3,100 USD).
  - Seed split payments on `MOCK-OVERPAID-06` (Wire transfer $2,000 USD + Card balance $500 USD) to test overpayment liability handling.
  - Seed refund ledger rows on `MOCK-REFUNDED-07` ($2,200 USD refund reversal).
- **`public.invoices`:**
  - Seed matching tax invoices with deterministic invoice numbers (`TL-INV-2026-0001` through `TL-INV-2026-0004`) to test customer portal invoice downloads.

### 2. Balance Payment Workflow & Webhook Tests
- **`public.split_payment_links`:**
  - Seed an active balance payment link for `MOCK-PAID-02` ($1,960 USD remaining balance) with secure token and expiration timestamp.
  - Seed an expired link to test link regeneration and security re-validation.

### 3. Railway Operations & Queue Console (`/admin/railway`)
- **`public.railway_bookings`:**
  - Seed 3 train booking requests:
    1. Kandy to Ella (Observation Saloon, 2 passengers, Status: `PENDING_OPENING`)
    2. Nanu Oya to Ella (First Class AC, 4 passengers, Status: `SECURED`)
    3. Colombo to Kandy (Second Class Reserved, 2 passengers, Status: `WAITLISTED`)

### 4. Partner Portals (Hotelier & Chauffeur Dashboards)
- **`public.hotels` & `public.hotel_room_types`:**
  - Seed 3 authentic partner boutique hotels:
    1. *Kandy Boutique Villa* (linked to `mock.partner.hotel@example.com`, Deluxe Garden Suite, $180/night)
    2. *Sigiriya Rock Forest Pavilion* (Fictional cultural triangle eco-sanctuary partner, Superior Room, $220/night)
    3. *Galle Lighthouse Heritage Villa* (Fictional South coast partner, Ocean Suite, $250/night)
- **`public.tour_partner_confirmations`:**
  - Seed confirmation status checklists for `MOCK-PAID-02` and `MOCK-PROG-03` across hotels and activity suppliers.
- **`public.tour_chauffeur_assignments` & `public.vehicles`:**
  - Seed vehicle record: Luxury Van (Toyota HiAce Super GL, WP-ND-8899) linked to `mock.driver@example.com`.
  - Seed active chauffeur assignment on `MOCK-PROG-03` with pickup notes and daily legs.
- **`public.tour_stops`:**
  - Seed relational tour stop legs for `MOCK-PAID-02` and `MOCK-PROG-03` linking hotels, attractions, and transit milestones.

### 5. Creator Affiliate Dashboard (`/influencer`)
- **`public.influencers` & `public.influencer_attributions`:**
  - Insert relational row in `public.influencers` for `Elena Island Wanderer` (linked to `mock.influencer@example.com`, code `MOCKISLAND50`, public ID `INF-00101`).
  - Seed 8 attribution records in `public.influencer_attributions` (6 completed, 1 active, 1 expired).
  - Seed 6 commission records in `public.influencer_commissions` totaling $950 USD earned, with 1 pending payout request of $300 USD in `public.influencer_payouts`.

*Note: This target topology will be implemented as part of the Phase 3 feature steps after staging database sign-off. Do not build yet.*
