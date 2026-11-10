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
| `ADMIN` | `mock.admin@pearlians.demo` | Mock Admin Operator | Full command center access, cancellations, refunds, settings. |
| `CUSTOMER` | `mock.traveler@pearlians.demo` | Sarah Mock-Traveler | Lead guest for multi-stop custom tours and itinerary checkout. |
| `PARTNER` | `mock.partner.hotel@pearlians.demo` | Mock Hotelier Ceylon | Accommodation partner viewing masked voucher check-ins. |
| `DRIVER` | `mock.driver@pearlians.demo` | Kamal Mock-Chauffeur | Chauffeur viewing daily pickup legs and dispatch itinerary. |
| `INFLUENCER` | `mock.influencer@pearlians.demo` | Elena Island Wanderer | Creator portal with referral code `MOCKISLAND50`. |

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
