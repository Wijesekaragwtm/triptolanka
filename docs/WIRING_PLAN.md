# WIRING_PLAN.md: Architecture & Implementation Plan for Unwired Platform Portals

This document defines the schema, data writers, event pipelines, external dependencies, and implementation roadmap for the platform portals and backend operational modules, strictly following the owner's DECISIONS block and Launch Minimum sequencing.

---

## 1. Owner Decisions Block: Launch Minimum Sequencing & Post-Launch Order

### Launch Minimum Sequencing (in strict execution order):
1. **(a) Admin Bookings Console & Operations**: Live operations cockpit for bookings list with filters and search, booking detail, manual confirmation entry with audit log, driver and vehicle assignment, cancellation with policy refund tier, refunds and manual payments, and masked dispatch sheets.
2. **(b) Balance Payment Flow**: Second-tranche payment workflow allowing 30% deposit travelers to settle the remaining 70% balance via PayHere or bank transfer.
3. **(c) Finance Ledger Writer (OI-E)**: Deterministic accounting transaction writer recording exact partner liabilities, driver batta, permit costs, and realized Pearlians profit.
4. **(d) Railway Ticket Reminder Queue (`/admin/railway`)**: 30-day SLR window tracking, PNR/seat recording, and customer fallback preference processing.
5. **(e) Confirmation PDF**: Digital PDF generation for confirmed itineraries, only if THE SPEC requires it for launch.

### Features Deferred / Gated After Launch:
- **Influencer Program (`/influencer` & Creator Signup)**: Strictly hidden behind a feature flag (`FEATURE_INFLUENCERS_ENABLED=false`) in production until the financial ledger writer (c) is fully operational and verified. Commission is strictly 30% of Pearlians' realized margin.
- **Gallery Manager**: Deferred to post-launch administrative catalog tooling.
- **Hero Video & Humanize Work**: Deferred to post-launch UX polish phase.
- **Dedicated Partner Self-Service Portals (`/partner/hotel`, `/partner/vehicle`)**: Operational dispatch at launch runs via automated Resend reservation emails, driver dispatch sheets, and public voucher verification (`/verify/[ref]`). Dedicated partner PWA dashboards are scheduled post-launch.
- **Executive Visual Statistics (`/admin/statistics`)**: Financial reporting at launch is satisfied by `/admin/finance` real ledger tables and plain, ADMIN-only, audit-logged CSV exports.

---

## 2. Launch Classification Matrix

| Portal Page | Primary Role | Data Tables / Backing Entity | Launch Classification | Estimated Effort |
|---|---|---|---|---|
| **`/admin` Operations & Bookings** | `ADMIN`, `WEBSITE_MANAGER` | `tours`, `payments`, `passengers`, `audit_logs` | **Launch Minimum (a)** | 3 days |
| **Balance Payment Flow** | `CUSTOMER` | `tours`, `payments`, `processed_webhook_events` | **Launch Minimum (b)** | 1.5 days |
| **Finance Ledger Writer (OI-E)** | `ADMIN` (System) | `partner_ledger_entries`, `tours`, `payments` | **Launch Minimum (c)** | 2 days |
| **`/admin/railway`** (Railway Queue) | `ADMIN`, `WEBSITE_MANAGER` | `tours`, `itinerary_days`, `railway_ticket_claims` | **Launch Minimum (d)** | 2 days |
| **Confirmation PDF** | `CUSTOMER`, `ADMIN` | `tours`, `passengers` | **Launch Minimum (e)** (If required by SPEC) | 1 day |
| **`/influencer`** (Affiliate Dashboard) | `INFLUENCER`, `ADMIN` | `influencer_codes`, `influencer_referrals`, `payout_requests` | **Feature-Flagged** (Hidden until ledger writer verified) | 2 days |
| **`/partner/hotel`** (Hotel Partner Portal) | `HOTEL_OWNER`, `ADMIN` | `hotel_partners`, `hotel_allotments`, `hotel_reservations` | **After Launch** (Resend email dispatch at launch) | 3 days |
| **`/partner/vehicle`** (Chauffeur Portal) | `VEHICLE_OWNER`, `ADMIN` | `vehicle_partners`, `chauffeur_duties`, `passengers` | **After Launch** (Exportable dispatch sheet at launch) | 3 days |
| **`/admin/statistics`** (Financial Intelligence) | `ADMIN` strictly | `payments`, `partner_ledger_entries`, `tours` | **After Launch** (`/admin/finance` plain CSV suffices) | 2 days |
| **`/admin/influencers`** (Creator Management) | `ADMIN`, `WEBSITE_MANAGER` | `users`, `influencer_codes`, `audit_logs` | **After Launch / Post-Ledger** | 1.5 days |

---

## 2. Launch Minimum Live Operations Specifications

### 2.1 Admin Bookings & Live Operations Console
- **Purpose**: Operational control for the first live bookings handled by Pearlians staff.
- **Components & Actions**:
  - **Bookings List**: Comprehensive list with status filters, date range, search by booking reference, traveler name, or chauffeur.
  - **Booking Detail Screen**: Full itinerary, traveler headcount, masked passenger details, payment timeline, and status audit history.
  - **Partner Confirmation Recording**: Staff records manual hotel and vehicle confirmations (via WhatsApp or phone call) with a mandatory typed note and append-only audit log.
  - **Fleet & Chauffeur Assignment**: Assign a specific vehicle and licensed chauffeur guide to a booking.
  - **Cancellation Processing**: Computes cancellation refund tier from the database (`cancellation_policy`) and records customer refund or credit.
  - **Manual Payment Recording**: Record verified bank wire transfers or physical cash payments against a booking with reference ID and proof document.
  - **Exportable Dispatch Sheet**: Generates operational dispatch sheets for drivers and hotels (masked, zero extraneous PII).
- **Backing Tables**: `public.tours`, `public.payments`, `public.passengers`, `public.audit_logs`.

### 2.2 Balance Payment Flow
- **Purpose**: Enables travelers with a 30% deposit booking to settle the remaining 70% balance online.
- **Workflow**:
  - Second PayHere payment transaction linked to the existing `tours.id`.
  - Automated balance reminder schedule per THE SPEC Section 8.5 (e.g., T-30 days prior to departure).
  - Alternative option to display official bank transfer instructions (BOC / Commercial Bank accounts) with reference format.
- **Backing Tables**: `public.tours`, `public.payments`, `public.processed_webhook_events`.

### 2.3 Finance Ledger Writer (OI-E)
- **Purpose**: Automated background writer recording exact partner liabilities and net Pearlians profit per THE SPEC Section 6.6 and `docs/FINANCE_LEDGER_DESIGN.md`.
- **Rule**: `NetPearliansProfit = CustomerPaidTotal - (Sum HotelNetPayout + Sum VehicleNetPayout + Sum DWC_And_RailwayPermitCosts + Sum DriverBattaPayout)`.
- **Snapshotting**: Stores realized platform margin snapshot for influencer attribution.
- **Backing Tables**: `public.partner_ledger_entries`, `public.tours`.

### 2.4 Sri Lanka Railways (SLR) Queue (`/admin/railway`)
- **Purpose**: Tracks scenic train legs (Kandy -> Nanu Oya / Ella) that enter the SLR 30-day ticket booking window.
- **Workflow**:
  - Filters tours departing in `NOW() + 31 days`.
  - Clerk records official SLR ticket serial numbers and PNR via "Mark Booked" dialog.
- **Backing Tables**: `public.tours`, `public.itinerary_days`, `public.railway_ticket_claims`.

---

## 3. Secondary & After-Launch Portals

### 3.1 Influencer Program (`/influencer` & `/admin/influencers`)
- **Launch Policy**: Influencer registration and the `/influencer` navigation link are **hidden behind a feature flag (`FEATURE_INFLUENCERS_ENABLED=false`)** in production until the financial ledger writer (2.3) is verified.
- **Commission Rule**: Strictly **30% of Pearlians' realized platform margin** per `docs/V2_CHANGE_PROMPT.md` (no arbitrary commission basis point overrides).
- **Management Console**: PR-G6 search, approve, decline, suspend, block, unblock, and delete creator affiliate accounts.

### 3.2 Hotel Partner Portal (`/partner/hotel`)
- **Launch Minimum Fallback**: Automated reservation dispatch via **Resend** (using `RESEND_API_KEY` and `EMAIL_FROM`) to hotel reservations inboxes; reception verifies guest QR vouchers via public `/verify/[ref]`.
- **After Launch**: Dedicated `/partner/hotel` authenticated portal with real-time room allotment calendar.

### 3.3 Chauffeur Portal (`/partner/vehicle`)
- **Launch Minimum Fallback**: Admin exports digital PDF driver dispatch sheet with masked passenger details and emergency contact; chauffeur receives itinerary via WhatsApp.
- **After Launch**: Dedicated PWA portal with duty milestone buttons.

### 3.4 Executive Statistics (`/admin/statistics`)
- **Launch Minimum Fallback**: `/admin/finance` provides the exact ledger table and plain, admin-only, audit-logged CSV export for accounting reconciliation.
- **After Launch**: Interactive visual charts and route-by-route margin breakdown.
