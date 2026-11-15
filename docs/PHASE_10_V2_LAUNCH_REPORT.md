> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS V2 MARKETPLACE: PHASE 10 LAUNCH PACKAGE & REPORT

**Release Version:** v2.0.0-marketplace  
**Target Environment:** Netlify Production (`https://pearlians.netlify.app`)  
**Site ID:** `a4815b8a-9e18-4ef2-a23f-63552905718a`  
**Date:** 2026-11-04  
**Author:** Antigravity AI Engineering Team  

---

## 1. Changelog (v2.0.0 Release Notes)

### 1.1 Architecture & Role Foundations (`OSC-1`, `OSC-2`)
- **Sixth Role (`INFLUENCER`):** Added creator affiliate role to HMAC session manager (`src/lib/auth/session.ts`) and RBAC database policies (`006_v2_marketplace.sql`).
- **Enrolment Chooser:** Redesigned `/auth/sign-up` to provide a luxury role picker for `Traveler`, `Hotel Partner`, `Vehicle Partner`, and `Creator & Affiliate Partner`. Administrative roles (`ADMIN`, `WEBSITE_MANAGER`) are strictly excluded.
- **One-Time Admin Bootstrap (`OSC-2`):** Implemented server bootstrap route (`/api/auth/bootstrap`) gated by `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PHONE`, and `ADMIN_BOOTSTRAP_SECRET`, requiring TOTP MFA setup and permanently self-disabling upon completion.
- **Negative Security Suite:** Added automated privilege escalation and token tampering tests (`tests/unit/auth_escalation_negative.test.ts`).

### 1.2 Design System & Homepage Video (`DEC-011`, `WS9`)
- **Homepage Ambient Hero Video:** Added `HeroBackgroundVideo` component with low-signal detection (`saveData`, `2g`, `3g`), reduced motion preference respect, play/pause accessibility toggle, and WCAG 2.2 AA text contrast gradient overlay.
- **Voucher Quick Lookup:** Integrated interactive voucher lookup on the homepage for travelers and partner operators.
- **Shared Dashboard Shell:** Unified desktop sidebar and mobile bottom tab navigation across all 6 roles with full theme switching (Light / Dark).

### 1.3 Pricing Engine v2 (`OSC-3`, `OSC-4`, `OSC-5`, `FIND-15`, `E4`)
- **Platform Markup (Default 30%):** Added partner net pricing calculations with automatic platform markup; partner rates and platform margins are completely hidden from partner extranets.
- **Per-Leg Transport Toggle:** Default "Use one vehicle for the whole trip" ON; when OFF, travelers select independent transport modes per leg (Vehicle category, Mountain Train + luggage van, or Own Transport at $0).
- **Automated Room Allocation:** Removed manual bedding preference dropdown in checkout; room counts and bed layouts are automatically computed from guest headcount and room capacities (`autoAllocateRooms`).
- **Residency Fee Tiers (`FIND-07`):** Foreign ($36), SAARC ($18), and Local NIC (LKR 1,500 / $5).
- **Pass-Through Statutory Tax Exemption (`FIND-15` / `E3`):** Department of Wildlife Conservation (DWC) and Central Cultural Fund (CCF) permits are strictly exempt from group promotional discounts.
- **Profit Guard (`E4`):** Enforces a minimum 10% platform margin safety floor against stacked promotional discounts.

### 1.4 Partner Extranet Portals (Phases 5 & 8)
- **Fleet Portal (`/partner/vehicle`):** Added Chauffeur Home Base settings (60km radius, empty return surcharge, standby rate) and Route Net Pricing table with automatic platform markup.
- **Hotel Extranet (`/partner/hotel`):** Added Room Types, Bed Configurations, Single/Double rates, extra bed supplements, compulsory holiday gala dinner fees, and chauffeur quarters indicator.

### 1.5 Creator & Influencer Affiliate Program (`OSC-7`, `WS7`)
- **Attribution Router (`/r/[code]`):** Edge router sets 30-day first-party cookie (`tl_ref_code`) and redirects to target landing page.
- **Creator Dashboard (`/influencer`):** Unique referral link sharing, QR card, real-time KPI metrics (Clicks, Conversions, Commission, Balance), and 1-tap payout request.
- **Admin Influencer Manager (`/admin/influencers`):** Creator roster, link performance, attributed booking ledger, and 1-tap payout approvals.

### 1.6 Official Documents & Operations Intelligence (`WS5`, `WS6`, `WS8`, `WS9`)
- **Branded A4 Tour Confirmation Letter (`WS6`):** Printable and downloadable A4 document with official SLTDA accreditation (`License # SLTDA/SQA/PRO/01294`), honest status wording ("Booking received, awaiting supplier confirmation" vs "Confirmed"), room allocations, per-leg transport, QR voucher with HMAC signature, dynamic cancellation policy summary, and zero forbidden PII (no passport/NIC).
- **Traveler Dashboard (`/account`, `WS9`):** Confirmed journey overview, assigned chauffeur card with direct WhatsApp link, room allocation summary, and 24/7 concierge and emergency hotlines.
- **Visual Guides (`WS5`):** Public `/gallery` and rich destination guides (`/places/sigiriya`, `kandy`, `nuwara-eliya`, `yala`, `galle`) with 1-click "Add to Tour" button.
- **Financial Intelligence (`WS8`):** Executive financial flow dashboard (`/admin/statistics`) breakdown of GMV, net hotelier payouts, fleet settlements, pass-through taxes, realized platform margin, and audited CSV export.

---

## 2. Pre-Launch Checklist

| Category | Verification Item | Status | Notes / Owner Actions |
|---|---|---|---|
| **Security** | Zero hardcoded production secrets in codebase | **CHECKED** | Verified via `.env.example` and static analysis |
| **Security** | Passport & NIC data strictly encrypted (AES-256-GCM) | **CHECKED** | Server encryption helper + `assertNoForbiddenPII` guard |
| **Security** | Negative authorization & privilege escalation suite | **CHECKED** | 3/3 tests pass in `auth_escalation_negative.test.ts` |
| **Security** | Production boot refuses local-storage fallback | **CHECKED** | Enforced in `src/server/env.ts` |
| **Pricing** | Golden Vectors G1 to G22 verified | **CHECKED** | All 22 vectors pass in `vitest` |
| **Pricing** | Pass-through statutory fees exempt from discounts | **CHECKED** | Verified in `pricing_v2_marketplace.test.ts` (G21) |
| **Pricing** | Profit Guard margin safety floor active | **CHECKED** | Verified in `pricing_v2_marketplace.test.ts` (G22) |
| **Legal** | Cancellation policy text read from DB policy engine | **CHECKED** | Verified via `generateCustomerPolicyText` |
| **Legal** | Official SLTDA accreditation displayed | **CHECKED** | License # SLTDA/SQA/PRO/01294 on all public pages and A4 PDFs |
| **Portals** | All 6 role dashboards styled and functional | **CHECKED** | Light/dark mode tested in `DashboardShell` |
| **Affiliate** | 30-day first-party attribution cookie active | **CHECKED** | Tested in `/r/[code]` route |
| **Docs** | Branded A4 Confirmation Letter layout and print styles | **CHECKED** | Tested in `confirmation_letter.test.ts` and `@media print` |
| **External** | PayHere Merchant ID & Secret configured in Netlify env | **OWNER ACTION** | Owner supplies live PayHere credentials in Netlify |
| **External** | Supabase Production Project connection pooler strings | **OWNER ACTION** | Owner provides production Supabase database URL |
| **External** | WhatsApp Cloud API token (optional) | **OWNER ACTION** | Optional provider hook; fallback to wa.me deep links |

---

## 3. Netlify Deployment Guide & Environment Variables

### 3.1 Netlify Build Settings
- **Base directory:** (root)
- **Build command:** `npm run build`
- **Publish directory:** `.next`
- **Plugins:** `@netlify/plugin-nextjs`

### 3.2 Environment Variable Keys (Names Only — Never Log Secrets)
The following environment variables must be configured in the Netlify site settings (`https://app.netlify.com/sites/pearlians/configuration/env`):

```bash
# Server Runtime Environment
NODE_ENV="production"
APP_ENV="production"
NEXT_PUBLIC_APP_URL="https://pearlians.netlify.app"

# Cryptographic & Session Secrets
SESSION_SECRET="<generate-64-byte-hex-secret>"
VOUCHER_SIGNING_SECRET="<generate-64-byte-hex-secret>"
ENCRYPTION_KEY_BASE64="<generate-32-byte-base64-key>"

# Admin One-Time Bootstrap Credentials (OSC-2)
ADMIN_BOOTSTRAP_EMAIL="admin@pearlians.com"
ADMIN_BOOTSTRAP_PHONE="+94770090000"
ADMIN_BOOTSTRAP_SECRET="<high-entropy-one-time-bootstrap-secret>"

# Supabase Production Database & Auth
NEXT_PUBLIC_SUPABASE_URL="https://<project-ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<production-anon-key>"
SUPABASE_SERVICE_ROLE_KEY="<production-service-role-key>"
DATABASE_URL="postgresql://postgres:<password>@db.<project-ref>.supabase.co:6543/postgres?pgbouncer=true"

# PayHere Production Payment Gateway (USD & LKR)
PAYHERE_MERCHANT_ID="<production-merchant-id>"
PAYHERE_MERCHANT_SECRET="<production-merchant-secret>"
PAYHERE_MODE="live"
```

---

## 4. Monitoring Plan & First-Week Watchlist

1. **PayHere Webhook Verification:**
   - Monitor `POST /api/webhooks/payhere` logs for MD5 signature verification successes.
   - Alert threshold: Any HTTP 400 signature mismatch triggers immediate alert.
2. **Partner Confirmation SLA (4-Hour Window):**
   - Track hotel and vehicle partner response times from the Admin Command Center (`/admin`).
   - Partner escalation triggers automated notification if pending after 3 hours.
3. **Railway 30-Day Queue Alerts (`OPS-06`):**
   - Check `/admin/railway` daily at 08:00 Asia/Colombo for Sri Lanka Railways booking window opening.
4. **Platform Realized Margin & Profit Guard Health:**
   - Audit weekly CSV export in `/admin/statistics` to ensure realized platform margin stays above target (30% gross, >10% net after promotions).
5. **Influencer Payout Reconciliation:**
   - Review pending creator payout queue in `/admin/influencers` on a weekly schedule.

---

## 5. Remaining Risks & Mitigations

| Risk | Likelihood | Impact | Built-in Mitigation |
|---|---|---|---|
| **Low-bandwidth traveler mobile connections** | Moderate | Low | Hero background video automatically disables on slow connections (`saveData`, `2g`, `3g`) with lightweight static pearl background fallback. |
| **Chauffeur vehicle breakdown mid-tour** | Low | Moderate | 1-click chauffeur dispatch reassignment in vehicle portal with real-time ETA update to traveler dashboard. |
| **Partner overbooking during peak seasons** | Low | High | Row locks (`SELECT ... FOR UPDATE`) in PostgreSQL prevent double allotment; 15-minute soft hold before checkout lock. |
| **Sri Lanka Railways saloon ticket availability** | Moderate | Moderate | Automated observation saloon queue with fallback to chauffeur baggage relocation van + 1st class air-conditioned express cars. |
