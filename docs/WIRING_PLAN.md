# WIRING_PLAN.md: Architecture & Implementation Plan for Unwired Platform Portals

This document defines the schema, data writers, event pipelines, external dependencies, and implementation roadmap for the 6 unwired or partially unwired portals identified in the platform inventory (`docs/OPEN_ITEMS.md`).

---

## 1. Executive Summary & Classification Matrix

| Portal Page | Primary Role | Data Tables / Backing Entity | Launch Classification | Estimated Effort |
|---|---|---|---|---|
| **`/admin/railway`** (Railway Queue) | `ADMIN`, `WEBSITE_MANAGER` | `tours`, `itinerary_days`, `railway_ticket_claims` | **Launch Minimum** | 2 days |
| **`/partner/hotel`** (Hotel Partner Portal) | `HOTEL_OWNER`, `ADMIN` | `hotel_partners`, `hotel_allotments`, `hotel_reservations` | **After Launch** (Manual voucher email fallback at launch) | 3 days |
| **`/partner/vehicle`** (Chauffeur Portal) | `VEHICLE_OWNER`, `ADMIN` | `vehicle_partners`, `chauffeur_duties`, `passengers` | **After Launch** (Chauffeur PDF dispatch sheet fallback at launch) | 3 days |
| **`/influencer`** (Affiliate Dashboard) | `INFLUENCER`, `ADMIN` | `influencer_codes`, `influencer_referrals`, `payout_requests` | **Launch Minimum** (Affiliate tracking & link generation) | 1.5 days |
| **`/admin/statistics`** (Financial Intelligence) | `ADMIN` strictly | `payments`, `partner_ledger_entries`, `tours` | **After Launch** (Read-only `/admin/finance` suffices for launch) | 2 days |
| **`/admin/influencers`** (Creator Management) | `ADMIN`, `WEBSITE_MANAGER` | `users`, `influencer_codes`, `audit_logs` | **Launch Minimum** (Approval toggle & commission override) | 1 day |

---

## 2. Detailed Technical Specifications per Portal

### 2.1 `/admin/railway` — Sri Lanka Railways (SLR) Observation Saloon Queue
- **Purpose**: Tracks scenic train bookings (e.g. Kandy -> Nanu Oya / Ella) that enter the SLR 30-day ticket booking window.
- **Backing Tables**:
  - `public.tours` (read tour start date, customer reference)
  - `public.itinerary_days` (read day index where `transport_mode = 'train'`)
  - `public.railway_ticket_claims` (append-only table recording PNR booking reference, seat numbers, class, booking clerk user ID, timestamp)
- **Writers**:
  - Customer checkout / customization wizard writes `transport_mode = 'train'` in itinerary JSON.
  - Admin/Website Manager clerk clicks "Mark Booked" and inputs official SLR ticket numbers into `railway_ticket_claims`.
- **Events & State Machine**:
  - `T-31 Days`: Tour enters "Queue Active" state.
  - `T-30 Days 07:00 IST`: Window opens at SLR ticketing counter / Mobitel / Dialog railway portal.
  - `TICKET_ACQUIRED`: Admin records ticket serial number; tour status updates to `TRAIN_TICKETS_SECURED`.
  - `TICKET_FAILED`: Admin triggers alternative private air-conditioned coach transfer with traveler notification.
- **External Dependencies**: Sri Lanka Railways government ticketing window (30-day strict advance purchase rule).
- **Launch Minimum Scope**: Queue view filtering tours departing in `NOW() + 31 days` with manual "Mark Booked" dialog storing PNR and seat list.

---

### 2.2 `/partner/hotel` — Hotel Partner Allotment & Check-In Portal
- **Purpose**: Enables SLTDA-registered boutique hotels to view incoming Pearlians guests, confirm room allotments, and verify cryptographic traveler vouchers.
- **Backing Tables**:
  - `public.hotel_partners` (hotel name, district, contact, linked `user_id`)
  - `public.hotel_allotments` (room categories, contracted rates, cutoff dates)
  - `public.hotel_reservations` (booking ref, check-in date, check-out date, meal plan [BB/HB/FB], chauffeur quarters status)
- **Writers**:
  - PayHere confirmed webhook initiates reservation row creation.
  - Hotel manager clicks "Confirm Allocation" or "Report No-Show".
- **Events & State Machine**:
  - `TOUR_PAID_LOCKED` -> Sends automated voucher email with QR code to hotel front desk.
  - `VOUCHER_SCANNED` -> Hotel scans traveler QR code at reception; checks HMAC signature against `/api/vouchers/verify`.
  - `CHECKOUT_COMPLETE` -> Reservation marked complete, unlocks payout row in `partner_ledger_entries`.
- **External Dependencies**: Hotel front-desk mobile connectivity or email dispatch.
- **Launch Minimum vs After Launch**:
  - **Launch Minimum**: Automated PDF voucher and reservation dispatch via SendGrid to the hotel reservations inbox; reception verifies via public `/verify/[ref]` QR scan.
  - **After Launch**: Dedicated `/partner/hotel` authenticated portal with real-time room allotment calendar.

---

### 2.3 `/partner/vehicle` — Chauffeur & Fleet Dispatch Portal
- **Purpose**: Chauffeurs view daily itineraries, flight arrival tracking (BIA Colombo), encrypted guest contact details, and emergency SOS routing.
- **Backing Tables**:
  - `public.vehicle_partners` (vehicle category, plate number, chauffeur name, license number, linked `user_id`)
  - `public.chauffeur_duties` (assigned tour ID, start date, end date, daily allowance / batta status)
  - `public.passengers` (masked passport details, flight number, paging board name)
- **Writers**:
  - Admin fleet manager assigns vehicle/chauffeur in `/admin`.
  - Chauffeur taps "Arrived BIA", "Guest Picked Up", "Day 1 Complete".
- **Events & State Machine**:
  - `ASSIGN_DRIVER` -> Dispatches SMS/WhatsApp notification with duty summary.
  - `FLIGHT_LANDED` -> Telemetry check via FlightAware or BIA schedule.
  - `DUTY_COMPLETE` -> Prompts traveler feedback and tip flow in `/account/tours/[id]/feedback`.
- **External Dependencies**: Twilio / Mobitel SMS gateway; WhatsApp business notifications.
- **Launch Minimum vs After Launch**:
  - **Launch Minimum**: Admin exports digital PDF driver dispatch sheet with verified emergency contacts; chauffeur receives automated WhatsApp itinerary.
  - **After Launch**: Dedicated progressive web app (PWA) portal `/partner/vehicle` with milestone check-in buttons.

---

### 2.4 `/influencer` — Influencer Affiliate Dashboard
- **Purpose**: Creators and travel influencers track customized referral links (`pearlians.com/?ref=CREATOR`), attributed visits, confirmed bookings, and earned commissions (default 3%).
- **Backing Tables**:
  - `public.influencer_codes` (creator user_id, referral_code, custom_slug, commission_rate_bps)
  - `public.influencer_referrals` (visitor IP hash, cookie session ID, attribution timestamp)
  - `public.tours` (attributed `referral_code`, `gross_total_usd`)
  - `public.influencer_payouts` (payout request ID, amount cents, status [PENDING, PAID])
- **Writers**:
  - Client visitor middleware / cookie parser writes attributed session on arrival.
  - Checkout webhook records attributed revenue.
  - Influencer clicks "Request Payout" when balance exceeds threshold (e.g. $100 USD).
- **Events & State Machine**:
  - `VISIT_ATTRIBUTED` -> 30-day attribution cookie set.
  - `TOUR_COMPLETED` -> Commission converts from "Pending Tour Completion" to "Cleared for Payout".
- **External Dependencies**: Cookie attribution compliance, Wise / Bank wire transfer for foreign creators.
- **Launch Minimum Scope**: Fully wired affiliate link card with clipboard copy, real-time query of attributed bookings from `public.tours`, and transparent commission calculation.

---

### 2.5 `/admin/statistics` — Executive Financial Intelligence
- **Purpose**: Executive analytics tracking gross merchandise value (GMV), net Pearlians operating margins, average booking value, cancellation ratios, and route profitability.
- **Backing Tables**:
  - `public.payments` (aggregate gross USD receipts)
  - `public.partner_ledger_entries` (aggregate cost of goods sold: hotels, fleet, permits, batta)
  - `public.tours` (route frequency, cancellation stats)
- **Writers**:
  - Automated database view / materialized view `financial_statistics_daily` refreshed every midnight Colombo time.
- **Events**:
  - Nightly reporting cron job.
- **External Dependencies**: None (purely internal database aggregation).
- **Launch Minimum vs After Launch**:
  - **Launch Minimum**: `/admin/finance` provides the exact ledger and raw signed CSV export for accounting reconciliation.
  - **After Launch**: Interactive visual charts and route-by-route margin breakdown on `/admin/statistics`.

---

### 2.6 `/admin/influencers` — Creator & Affiliate Management Console
- **Purpose**: Administrators approve creator applications, adjust individual commission rates (2% to 6%), generate custom promo slugs, and review payout requests.
- **Backing Tables**:
  - `public.users` (where `role = 'INFLUENCER'`)
  - `public.influencer_codes`
  - `public.audit_logs` (recording all commission overrides)
- **Writers**:
  - Admin toggles status (`ACTIVE`, `SUSPENDED`).
  - Admin updates commission basis points with mandatory typed audit reason.
- **Events**:
  - Immediate webhook / cache purge of affiliate code rules.
- **External Dependencies**: None.
- **Launch Minimum Scope**: List of registered influencer accounts, inline toggle for approval, and commission rate adjustment.

---

## 3. Recommended Phasing & Decision Stop

1. **Phase 3 Polish (Current)**:
   - Focus on **Genesis Design Migration (Item 3)** for all public and admin pages.
   - Deploy **Launch Minimums**: `/admin/railway` queue and `/influencer` affiliate tracking.
2. **Phase 4 (Partner Portals & Operations)**:
   - Wire `/partner/hotel` and `/partner/vehicle` with database-backed check-in and dispatch.
   - Implement nightly ledger rollup for `/admin/statistics`.
