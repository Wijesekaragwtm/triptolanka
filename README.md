# ðŸ˜ TripToLanka â€” Luxury Sri Lanka Safaris & Ceylon Expeditions

[![Next.js 14](https://img.shields.io/badge/Next.js-14.2-black?style=flat&logo=next.js)](https://nextjs.org/)
[![React 18](https://img.shields.io/badge/React-18.3-61dafb?style=flat&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Database-Supabase%20Postgres-3ecf8e?style=flat&logo=supabase)](https://supabase.com/)
[![Stripe](https://img.shields.io/badge/Payments-Stripe%20%2B%20PayHere-635bff?style=flat&logo=stripe)](https://stripe.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A production-ready, full-stack luxury safari exploration, dynamic route-building, and booking management platform designed for Udawalawe National Park and curated Ceylon expeditions across Sri Lanka. Built with **Next.js 14**, **React 18**, **TypeScript**, **Tailwind CSS**, **Supabase PostgreSQL** (with zero-config local storage fallback), **Stripe & PayHere gateways**, and **Resend / SendGrid transactional email dispatch**.

---

## ðŸ“– Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Key Features](#-key-features)
- [Repository Structure](#-repository-structure)
- [Prerequisites](#-prerequisites)
- [Local Quickstart](#-local-quickstart)
  - [1. Install Dependencies](#1-install-dependencies)
  - [2. Environment Configuration](#2-environment-configuration)
  - [3. Start Development Server](#3-start-development-server)
- [Database Setup (Supabase & Local Fallback)](#-database-setup-supabase--local-fallback)
- [Payment Gateways Setup (Stripe & PayHere)](#-payment-gateways-setup-stripe--payhere)
- [Transactional Email Setup](#-transactional-email-setup)
- [Seeded Demo Accounts (5-Role RBAC)](#-seeded-demo-accounts-5-role-rbac)
- [API & Service Layer Reference](#-api--service-layer-reference)
- [Business Logic & Pricing Rules](#-business-logic--pricing-rules)
- [Troubleshooting & FAQ](#-troubleshooting--faq)
- [License](#-license)

---

## ðŸŒŸ Overview

**TripToLanka** bridges discerning international wildlife enthusiasts with bespoke, naturalist-guided game drives and five-star heritage lodges across Sri Lanka (Udawalawe, Yala, Sigiriya, Ella, Mirissa, and Sinharaja).

The platform features:
- **10-Second Curated Booking Funnel**: 1-tap route presets ("3-Day Big Cats", "5-Day Wildlife & Coast", "7-Day Ceylon Loop") with instant state hydration.
- **Dynamic Itinerary & Route Builder**: Custom day-by-day stops, hotel choices, room categories, meal plans, and point-to-point transit legs.
- **Authoritative Mathematical Pricing Engine**: Real-time vehicle seat fit rules, room occupancy formulas, group discounts, and driver batta allowance calculations.
- **4-Stage Progressive Checkout**: Transparent passenger breakdown, accommodation addons, dual payment gateways (Stripe & PayHere), and instant digital confirmation.
- **5-Role Enterprise Workspaces**: Granular Role-Based Access Control (RBAC) with self-service dashboards for **Admin**, **Website Manager**, **Customer**, **Hotel Partner**, and **Safari Vehicle Fleet Dispatcher**.
- **Pre-Arrival Concierge & Digital Voucher Gatekeeper**: Stage 4 flight arrival manifest collection, WhatsApp verification, and tamper-proof QR code voucher validation.

---

## ðŸ— System Architecture

```
                               â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                               â”‚           Next.js 14 Client App              â”‚
                               â”‚  (React 18, Tailwind CSS, Plus Jakarta Sans) â”‚
                               â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                                      â”‚
                       â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                       â”‚                                                             â”‚
                       â–¼                                                             â–¼
        â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”                               â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
        â”‚    Next.js API Routes       â”‚                               â”‚     Client Service Layer    â”‚
        â”‚   (Node.js Serverless)      â”‚                               â”‚    (TypeScript dbService)   â”‚
        â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜                               â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                       â”‚                                                             â”‚
         â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”                                â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
         â–¼                           â–¼                                â–¼                             â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”       â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”          â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”      â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚    Stripe API     â”‚       â”‚    PayHere API    â”‚          â”‚  Supabase Cloud DB   â”‚      â”‚ Simulated Local DB   â”‚
â”‚ Checkout Sessions â”‚       â”‚ Sri Lanka Gateway â”‚          â”‚ (PostgreSQL 15 + RLS)â”‚      â”‚(LocalStorage / Cache)â”‚
â”‚ & Signed Webhook  â”‚       â”‚ (MD5 Hash Sign)   â”‚          â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜      â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜       â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜                     â”‚
         â”‚                                                            â–¼
         â–¼                                                 â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”                                      â”‚ Transactional Email  â”‚
â”‚  QR Gatekeeper    â”‚                                      â”‚ (Resend / SendGrid / â”‚
â”‚ Voucher Verifier  â”‚                                      â”‚  Console Dev Fallbackâ”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜                                      â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

### Tech Stack Breakdown

| Layer | Technologies | Details |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js 14.2 (Pages Router), React 18.3 | Server-rendered pages, static generation, and dynamic client controllers |
| **Styling & Design System** | Tailwind CSS 3.4, PostCSS, Custom Theme | Forest Green (`#07140B`) & Champagne Gold (`#D4AF37`) palette, Plus Jakarta Sans typography |
| **State Management** | React Context (`AuthContext`), React Hooks | Unidirectional data flow, local persistence, real-time recalculations |
| **Database & Auth** | Supabase (PostgreSQL 15) | 11 tables, UUID primary keys, Row-Level Security (RLS) policies, JSONB structures |
| **Local DB Fallback** | `src/services/dbService.ts` | Zero-dependency local development via LocalStorage & in-memory simulation |
| **Payment Gateways** | Stripe Checkout & PayHere (Sri Lanka) | Webhook verification (`checkout.session.completed`), 30% deposit or full pay |
| **Email Service** | Resend API, SendGrid API, Local Console | Modular transactional vouchers and booking confirmation dispatches |
| **Voucher Security** | Node.js `crypto` (SHA-256), `qrcode` | Tamper-proof digital vouchers with mobile-scannable QR verification |

---

## âœ¨ Key Features

### 1. 10-Second Curated Booking Funnel
First-time visitors can choose from pre-configured luxury safari presets directly from the Hero banner:
- **3-Day Big Cats**: Udawalawe elephant sanctuary + Yala leopard drives.
- **5-Day Wildlife & Coast**: Udawalawe, Yala, and Mirissa whale-watching coast.
- **7-Day Ceylon Loop**: Udawalawe, Yala, Ella tea hills, and Sigiriya Rock Fortress.
Tapping any preset deterministically hydrates party size, departure dates, room categories, and dedicated transport in under 10 seconds.

### 2. Multi-Destination Route & Stop Customizer
- Reorder and customize destinations with automated route sequencing.
- Choose between individual stop vehicles or a dedicated **Whole-Tour Chauffeur Vehicle** (Luxury 4x4 Jeep, High-Roof Van, or Executive Saloon).
- Switch hotel tiers (5-Star Boutique, Luxury Wildlife Lodge, Heritage Bungalow) and room types with live bed capacity validation.
- Select meal plans per day: Bed & Breakfast (`bb`), Half Board (`hb`), Full Board (`fb`), or Self-Catering.

### 3. Authoritative Pricing Engine (`src/lib/pricing.ts`)
- **Vehicle Seats**: Every physical traveler (adults + kids + infants) is assigned a dedicated vehicle seat.
- **Meal Pax**: Adults (1.0) and children (0.5); infants dine complimentary.
- **Room Count**: Automatically calculated as `Math.max(1, Math.ceil((adults + kids * 0.5) / 2))`.
- **Driver Batta**: An automated \$15/night allowance applied when using hired transport if the selected lodge lacks free chauffeur quarters.
- **Point-to-Point Route Matrix**: Calculates mileage transfer rates between consecutive destinations across Sri Lanka.
- **Automated Stop Days**: `CalculatedDays = Math.max(1, Math.ceil(attractionHours / 8))`.
- **Discounts**:
  - **15% Group Discount** automatically deducted when total party size exceeds 5 guests.
  - **5% Upfront Discount** on full balance payment, with an alternative **30% Deposit** checkout option.

### 4. 5-Role Granular RBAC & Partner Workspaces
- **Admin**: Complete platform control, financial audits, catalog updates, price overrides, and user directory.
- **Website Manager**: Operational oversight, booking manifest approvals, and verified guest review moderation.
- **Customer**: Manage personal expeditions, download digital vouchers, submit reviews, and complete pre-arrival concierge steps.
- **Hotel Owner**: Review incoming lodge reservations, verify guest arrival times, manage room inventories, and set blackout dates.
- **Vehicle Fleet Owner**: Track chauffeured vehicle assignments, update vehicle plate numbers, assign drivers, and manage fleet maintenance blocks.

### 5. Pre-Arrival Concierge & Gatekeeper Voucher Verification
- **Stage 4 Concierge**: Guests can record arrival/departure flight numbers, airport paging banner names, emergency contacts, bedding configurations (King vs. Twin), and special occasion requests (Honeymoon, Anniversary, Birthday).
- **QR Gatekeeper**: Every confirmed booking produces a cryptographic SHA-256 digital voucher. On-site park rangers and lodge concierges can scan the QR code to verify validity at `/verify/[bookingRef]`.

---

## ðŸ“‚ Repository Structure

```
udawalawe-safari-audit-production-readiness/
â”œâ”€â”€ frontend/                          # Next.js 14 Web Application
â”‚   â”œâ”€â”€ pages/
â”‚   â”‚   â”œâ”€â”€ api/
â”‚   â”‚   â”‚   â”œâ”€â”€ payments/
â”‚   â”‚   â”‚   â”‚   â”œâ”€â”€ create-session.ts  # Stripe & PayHere checkout session handler
â”‚   â”‚   â”‚   â”‚   â””â”€â”€ webhook.ts         # Stripe signed webhook receiver
â”‚   â”‚   â”‚   â”œâ”€â”€ health.ts              # API health & environment monitor
â”‚   â”‚   â”‚   â””â”€â”€ verify-voucher.ts      # Cryptographic voucher verifier
â”‚   â”‚   â”œâ”€â”€ payments/
â”‚   â”‚   â”‚   â”œâ”€â”€ cancel.js              # Checkout cancellation return page
â”‚   â”‚   â”‚   â””â”€â”€ success.js             # Checkout confirmation & voucher download
â”‚   â”‚   â”œâ”€â”€ verify/
â”‚   â”‚   â”‚   â””â”€â”€ [bookingRef].tsx       # Public QR code scan & voucher gatekeeper
â”‚   â”‚   â”œâ”€â”€ _app.js                    # Next.js root with Plus Jakarta Sans
â”‚   â”‚   â”œâ”€â”€ index.js                   # Main landing page mounting LuxuryTourApp
â”‚   â”‚   â”œâ”€â”€ privacy.tsx                # Privacy policy page
â”‚   â”‚   â”œâ”€â”€ refund-policy.tsx          # Refund & cancellation policy page
â”‚   â”‚   â””â”€â”€ terms.tsx                  # Terms of service page
â”‚   â”œâ”€â”€ public/                        # Static assets, branding, and icons
â”‚   â”œâ”€â”€ styles/
â”‚   â”‚   â””â”€â”€ globals.css                # Tailwind directives & .pearl-glass styles
â”‚   â”œâ”€â”€ next.config.js                 # Next.js configuration
â”‚   â”œâ”€â”€ tailwind.config.js             # Theme tokens (safari.dark, safari.gold, etc.)
â”‚   â”œâ”€â”€ postcss.config.js              # PostCSS plugins
â”‚   â”œâ”€â”€ .env.example                   # Frontend environment template
â”‚   â””â”€â”€ package.json                   # Frontend dependencies and run scripts
â”‚
â”œâ”€â”€ src/                               # Core Application & Business Logic
â”‚   â”œâ”€â”€ components/                    # React Component Library
â”‚   â”‚   â”œâ”€â”€ AdminUserDirectory.tsx     # Admin user and role management interface
â”‚   â”‚   â”œâ”€â”€ Calculator.tsx             # Sticky desktop quote card & MobileDrawer
â”‚   â”‚   â”œâ”€â”€ Carousel.tsx               # Touch-friendly horizontal destination cards
â”‚   â”‚   â”œâ”€â”€ CatalogModals.tsx          # Destination, hotel, and vehicle catalog modals
â”‚   â”‚   â”œâ”€â”€ CheckoutModal.tsx          # 4-stage progressive checkout sheet
â”‚   â”‚   â”œâ”€â”€ HeroQuickStart.tsx         # 1-tap curated presets & DWC metrics strip
â”‚   â”‚   â”œâ”€â”€ HeroVideoBackdrop.tsx      # Video hero background with fallback
â”‚   â”‚   â”œâ”€â”€ MapOverlay.tsx             # Interactive Sri Lanka expedition route map
â”‚   â”‚   â”œâ”€â”€ PortalModal.tsx            # Multi-role authentication & portal switcher
â”‚   â”‚   â”œâ”€â”€ PreArrivalConciergeCard.tsx# Arrival flight manifest & WhatsApp verification
â”‚   â”‚   â”œâ”€â”€ ProfileView.tsx            # Self-service customer & partner profile editor
â”‚   â”‚   â”œâ”€â”€ PublicPages.tsx            # Static legal, FAQ, and story modals
â”‚   â”‚   â”œâ”€â”€ RichEntityDetailModal.tsx  # Deep-dive destination & package detail view
â”‚   â”‚   â”œâ”€â”€ TourControlBar.tsx         # Day-by-day expedition schedule builder
â”‚   â”‚   â””â”€â”€ WholeTourVehicleModal.tsx  # Whole-tour dedicated vehicle picker
â”‚   â”œâ”€â”€ context/
â”‚   â”‚   â””â”€â”€ AuthContext.tsx            # Global auth state & demo user switching
â”‚   â”œâ”€â”€ data/
â”‚   â”‚   â””â”€â”€ catalog.ts                 # Authoritative catalog, hotels, vehicles & route matrix
â”‚   â”œâ”€â”€ hooks/
â”‚   â”‚   â””â”€â”€ usePerf.ts                 # Performance tracing & benchmark hook
â”‚   â”œâ”€â”€ lib/
â”‚   â”‚   â””â”€â”€ pricing.ts                 # Single authoritative mathematical pricing engine
â”‚   â”œâ”€â”€ services/
â”‚   â”‚   â”œâ”€â”€ dbService.ts               # Supabase client + LocalStorage simulation fallback
â”‚   â”‚   â””â”€â”€ emailService.ts            # Resend / SendGrid / Console email dispatcher
â”‚   â”œâ”€â”€ types/
â”‚   â”‚   â””â”€â”€ tour.ts                    # TypeScript domain interfaces & data contracts
â”‚   â””â”€â”€ App.tsx                        # Root LuxuryTourApp state and stage controller
â”‚
â”œâ”€â”€ docs/                              # Technical architecture, design & audit reports
â”œâ”€â”€ .env.example                       # Root environment variable template
â”œâ”€â”€ package.json                       # Monorepo root workspace commands
â”œâ”€â”€ supabase_schema.sql                # Complete Supabase PostgreSQL schema (11 tables + RLS)
â””â”€â”€ tsconfig.json                      # Monorepo TypeScript configuration
```

---

## ðŸ“‹ Prerequisites

Ensure your machine has the following installed:

- **Node.js** (v18.17.0 or higher) â€” [Download Node.js](https://nodejs.org/)
- **npm** (v9.0.0 or higher)
- *(Optional)* **Supabase Account** â€” for cloud database storage ([supabase.com](https://supabase.com))
- *(Optional)* **Stripe Account & Stripe CLI** â€” for live card processing ([stripe.com](https://stripe.com))
- *(Optional)* **Resend / SendGrid API Key** â€” for live transactional email delivery

> [!NOTE]
> **Zero External Dependency Mode**: You can run and test the complete platform locally **without** setting up Supabase, Stripe, or SendGrid accounts! The application automatically falls back to an in-memory/LocalStorage database, console payment sandbox, and dev console email logging.

---

## ðŸš€ Local Quickstart

### 1. Install Dependencies

Install all dependencies for the Next.js frontend and shared modules:

```bash
# From the project root
npm --prefix frontend install
```

### 2. Environment Configuration

Copy the example environment template to `.env.local` inside `frontend/`:

```bash
# On Linux / macOS
cp .env.example frontend/.env.local

# On Windows (PowerShell)
Copy-Item .env.example frontend/.env.local
```

The default values in `.env.example` allow the entire application to boot immediately with local simulated fallbacks:

```ini
# Application domain
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPPORT_EMAIL=hello@triptolanka.lk
NEXT_PUBLIC_ADMIN_EMAIL=admin@triptolanka.lk
NEXT_PUBLIC_ADMIN_PHONE=+94701775656

# Supabase (Leave empty for automatic local storage fallback)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Stripe (Leave empty or use sk_test_ for sandbox mode)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# PayHere (Default sandbox merchant ID: 1211111)
PAYHERE_MERCHANT_ID=1211111
PAYHERE_SECRET=sandbox_secret
PAYHERE_MODE=sandbox

# Transactional Email (Leave empty to log emails to console)
EMAIL_FROM=hello@triptolanka.lk
RESEND_API_KEY=
# SENDGRID_API_KEY=
```

### 3. Start Development Server

Run the development server from the project root:

```bash
npm run dev
```

Open your browser and navigate to:
ðŸ‘‰ **`http://localhost:3000`**

Verify API health at:
ðŸ‘‰ **`http://localhost:3000/api/health`**

---

## ðŸ—„ Database Setup (Supabase & Local Fallback)

### Mode A: Automatic Local Fallback (Default)

When `NEXT_PUBLIC_SUPABASE_URL` is omitted or empty, `src/services/dbService.ts` activates local browser storage. Destinations, hotels, vehicles, routes, bookings, audit logs, and demo users persist seamlessly across page reloads.

### Mode B: Supabase Cloud PostgreSQL

To persist data to a real Supabase cloud project:

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Paste and run the entire contents of [`supabase_schema.sql`](supabase_schema.sql).
   This script creates:
   - 11 core tables (`users`, `destinations`, `attractions`, `hotels`, `vehicles`, `route_pricing_matrix`, `tours`, `tour_days`, `partner_blackout_dates`, `audit_logs`, `reviews`).
   - Row-Level Security (RLS) policies isolating customer bookings, granting partner manifest visibility, and empowering administrators.
   - Fast lookups via compound indices on dates, emails, and booking references.
4. Copy your project URL and Anon key into `frontend/.env.local`:
   ```ini
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   ```
5. Restart `npm run dev`. The client now synchronizes directly with Supabase PostgreSQL!

---

## ðŸ’³ Payment Gateways Setup (Stripe & PayHere)

The platform supports both **Stripe Checkout** (international cards) and **PayHere** (Sri Lanka Central Bank-approved gateway supporting LKR, Genie, and local bank transfers).

### 1. Stripe Checkout & Local Webhooks

1. Obtain your Stripe test API keys from the [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys).
2. Add your keys to `frontend/.env.local`:
   ```ini
   STRIPE_SECRET_KEY=sk_test_51Pxxxxxxxxxxxxxxxxxxxxxx
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51Pxxxxxxxxxxxxxxxxxxxxxx
   ```
3. To test webhook events locally, install the [Stripe CLI](https://stripe.com/docs/stripe-cli) and forward events:
   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/payments/webhook
   ```
4. Copy the webhook signing secret (starting with `whsec_...`) into `frontend/.env.local`:
   ```ini
   STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxxxxxxx
   ```
5. Restart your development server. When a customer completes checkout, Stripe dispatches `checkout.session.completed`, locking the booking status to `PAID_LOCKED` and triggering digital voucher creation.

### 2. PayHere Sandbox Mode

PayHere sandbox mode is pre-configured with the default test merchant ID `1211111`. To test live payments, insert your production merchant ID and merchant secret into `frontend/.env.local`.

---

## ðŸ“§ Transactional Email Setup

TripToLanka uses a modular email service (`src/services/emailService.ts`) supporting **Resend**, **SendGrid**, and a development console fallback:

- **Resend**: Add `RESEND_API_KEY=re_xxxxxxxxxxxx` in `frontend/.env.local`.
- **SendGrid**: Add `SENDGRID_API_KEY=SG.xxxxxxxxxxxx` in `frontend/.env.local`.
- **Dev Fallback**: If no key is provided, emails are safely logged to your terminal console with complete recipient and subject details (`[EmailService:DEV_CONSOLE]`).

---

## ðŸ”‘ Seeded Demo Accounts (5-Role RBAC)

The application comes pre-loaded with 5 demo accounts. You can sign in using these credentials or use the **1-Click Quick-Fill Demo Switcher** inside the Sign In / Portal modal:

| Role | Email | Password | Primary Permissions & Workspace |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@triptolanka.lk` | `TripToLanka@2026` | Master admin dashboard: financial audit logs, booking manifests, catalog editing, user directories |
| **WEBSITE_MANAGER** | `operations@triptolanka.lk` | `TripToLanka@2026` | Operations desk: booking approvals, guest review moderation, partner inventory oversight |
| **CUSTOMER** | `guest@triptolanka.lk` | `TripToLanka@2026` | Customer portal: active bookings, voucher PDF/QR, Stage 4 Pre-Arrival Concierge, profile editing |
| **HOTEL_OWNER** | `gm@grandudawalawe.lk` | `TripToLanka@2026` | Hotel partner portal: Grand Udawalawe room manifests, arrival times, dietary alerts, blackout dates |
| **VEHICLE_OWNER** | `dispatch@safarijeeps.lk` | `TripToLanka@2026` | Transport fleet portal: Safari Jeep fleet manifests, chauffeur assignments, plate tracking |

> ðŸ’¡ **Quick Switcher**: Click the **User / Portal** icon in the navigation bar to open the authentication modal, then click any role badge to auto-fill the login credentials.

---

## ðŸ“¡ API & Service Layer Reference

### Next.js API Routes (`frontend/pages/api/`)

#### 1. Payment Session Creator
- **Endpoint**: `POST /api/payments/create-session`
- **Access**: Public / Authenticated
- **Payload**:
  ```json
  {
    "bookingRef": "PLN-2026-8842",
    "amount": 1250,
    "currency": "USD",
    "gateway": "STRIPE",
    "customerName": "Lady Kensington",
    "customerEmail": "guest@triptolanka.lk",
    "customerPhone": "+447700900412",
    "paymentOption": "FULL_100"
  }
  ```
- **Response**: Returns `{ ok: true, redirectUrl: "https://checkout.stripe.com/..." }` for Stripe, or signature parameters for PayHere.

#### 2. Stripe Webhook Receiver
- **Endpoint**: `POST /api/payments/webhook`
- **Access**: Stripe Signed Webhook
- **Headers**: `stripe-signature`
- **Action**: Validates signature, parses `checkout.session.completed`, marks the tour booking as `PAID_LOCKED`, records payment transaction, and dispatches the confirmation email.

#### 3. Voucher Gatekeeper Verification
- **Endpoint**: `POST /api/verify-voucher`
- **Access**: Public / Scanner
- **Payload**: `{ "bookingRef": "PLN-2026-8842" }`
- **Response**: Returns verified booking details, guest name, party size, payment status, and verification timestamp.

#### 4. System Health Check
- **Endpoint**: `GET /api/health`
- **Response**: `{ "status": "healthy", "service": "triptolanka-api", "timestamp": "...", "gateways": { ... } }`

---

## ðŸ’° Business Logic & Pricing Rules

All tour financial calculations are governed by the single authoritative engine in [`src/lib/pricing.ts`](src/lib/pricing.ts):

### Mathematical Formulation

$$\text{Subtotal} = \sum (\text{Day Subtotal}) + \text{Whole Tour Transport} + \text{Airport Transfers}$$

Where for each day:
$$\text{Day Subtotal} = \text{Transport Cost} + \text{Hotel Room Cost} + \text{Meal Cost} + \text{Driver Batta} + \text{Attraction Tickets}$$

### Rules Breakdown

1. **Physical Seat Fit (Zero Safety Compromise)**:
   $$\text{Total Seats} = \text{Adults} + \text{Kids} + \text{Infants}$$
   Every traveler requires a physical seat. If party size exceeds vehicle capacity, checkout is blocked until an additional vehicle or a larger fleet category is selected.

2. **MealPax & Hotel Room Occupancy**:
   $$\text{Meal Pax} = \text{Adults} + (\text{Kids} \times 0.5) \quad (\text{Infants dine free})$$
   $$\text{Rooms Needed} = \max\left(1, \left\lceil \frac{\text{Adults} + (\text{Kids} \times 0.5)}{2} \right\rceil\right)$$
   Solo travelers qualify for single-occupancy rates; triple sharing utilizes extra bed supplements.

3. **Driver & Chauffeur Batta Allowance**:
   An automated **\$15 per day** allowance is added whenever hired transport is active and the selected lodge lacks complimentary driver quarters (`hasFreeDriverQuarters === false`).

4. **Point-to-Point Route Matrix**:
   When using a dedicated Whole-Tour Chauffeur Vehicle, transit costs are calculated via the point-to-point matrix:
   $$\text{Transport Cost} = \left(\text{Leg}_{\text{BIA} \to D_1} + \sum_{i=1}^{n-1} \text{Leg}_{D_i \to D_{i+1}} + \text{Leg}_{D_n \to \text{BIA}} + \sum (\text{Retention Days} \times \text{Daily Rate})\right) \times \text{Vehicles}$$

5. **Discounts (Applied Sequentially)**:
   - **Group Discount (15%)**: Deducted automatically when $(\text{Adults} + \text{Kids}) > 5$.
   - **Upfront Full Payment Discount (5%)**: Applied to the post-group subtotal when paying in full at checkout.
   - **Deposit Option**: Guests can alternatively secure their booking with a **30% deposit**, paying the balance upon arrival.

---

## ðŸ›  Troubleshooting & FAQ

#### 1. Why does `npm run dev` fail to start?
Make sure you ran `npm --prefix frontend install` first to install the Next.js dependencies.

#### 2. Are Supabase or Stripe required for local development?
**No.** The application is built with zero-configuration development fallbacks. If credentials are empty, `dbService.ts` automatically switches to in-memory/LocalStorage mode, allowing full route planning, pricing calculations, and portal switching.

#### 3. How do I clear or reset local test bookings?
Open your browser Developer Tools (F12) -> Application -> Local Storage -> `http://localhost:3000`, and delete keys starting with `tl_db_`. Reloading the page will re-initialize the default demo data.

#### 4. How do I test the Stripe Webhook locally?
Use the Stripe CLI:
```bash
stripe listen --forward-to localhost:3000/api/payments/webhook
```
Copy the resulting secret into `frontend/.env.local` as `STRIPE_WEBHOOK_SECRET=whsec_...` and restart the dev server.

#### 5. How do I test digital voucher verification?
Navigate to `http://localhost:3000/verify/PLN-2026-8842` (or click "Verify Voucher" from any completed booking confirmation page) to preview the cryptographic gatekeeper check.

---

## ðŸ“„ License

This project is licensed under the MIT License â€” see the [LICENSE](LICENSE) file for details.
