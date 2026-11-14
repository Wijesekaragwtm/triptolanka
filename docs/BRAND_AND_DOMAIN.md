# Brand and Domain Change: TripToLanka (triptolanka.lk)

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-14  
**Status:** ACTIVE SPECIFICATION & ARCHITECTURAL INVARIANT  
**Branch:** `brand/triptolanka`  

---

## 1. Domain & Brand Architecture

### 1.1 Core Identity
- **Primary Apex Domain:** `triptolanka.lk`
- **WWW Behavior:** `www.triptolanka.lk` permanently redirects (301) to apex `https://triptolanka.lk`.
- **Staging / Preview Environment:** Isolated subdomain (e.g. `https://staging.triptolanka.lk` or Netlify preview deploy URL) with `X-Robots-Tag: noindex, nofollow`.
- **Display Brand Name:** `TripToLanka` *(ASSUMPTION: standard PascalCase display branding; awaiting final owner confirmation)*.
- **Short Name:** `TripToLanka`
- **Tagline Placeholder:** `"Authentic Sri Lanka journeys, thoughtfully curated."` *(Flagged as MOCK / PLACEHOLDER until owner supplies production marketing copy)*.
- **Legal Business Entity Name:** `[LEGAL NAME PLACEHOLDER]`.
- **Company Registration (BRN), TIN, SLTDA Tourism License:** Strictly hidden from public footers and legal notices in production until verified registration documents and numbers are supplied by owner.
- **Booking Reference Prefix:** `TL` (`setting booking_ref_prefix`, default `"TL"`, replacing historical `"PL"`). Format: `TL-YYYY-XXXX`.

---

## 2. Single Source of Truth (`src/config/brand.ts`)

All user-visible display names, contact endpoints, social placeholders, and legal notices derive from `src/config/brand.ts`.
- **Domain derivation:** Derived strictly from runtime `process.env.SITE_URL` or `process.env.NEXT_PUBLIC_SITE_URL`. No hardcoded domains in application source code.
- **Support & Concierge Contact:**
  - `NEXT_PUBLIC_SUPPORT_EMAIL`: e.g. `support@triptolanka.lk` (Marked `NEEDS OWNER INPUT` until DNS/Resend mailbox verification).
  - `NEXT_PUBLIC_SUPPORT_PHONE`: e.g. `+94 11 234 5678` (Marked `NEEDS OWNER INPUT`).

---

## 3. Strict Allow-List (What Must NOT Change)

The following internal, technical, cryptographic, or historical artifacts are explicitly excluded from renaming to preserve database integrity, session persistence, and audit fidelity:

| Component / Artifact | Allow-Listed Identifier | Operational Justification |
| :--- | :--- | :--- |
| **Applied Migrations** | `001_initial_schema.sql` through `013_*.sql` | Frozen append-only database migrations. Modifying applied migration files breaks SHA-256 ledger checksums. |
| **Database Tables & Views** | `tours`, `tour_stops`, `audit_logs`, `hotel_partner_arrivals`, `vehicle_partner_assignments` | PostgreSQL schema names must remain stable across codebases and backups. |
| **Database Columns** | `booking_ref`, `customer_id`, `gross_total_usd` | Relational table columns and foreign key references. |
| **Database Roles & Enums** | `ADMIN`, `TRAVELER`, `DRIVER`, `HOTEL_OWNER`, `VEHICLE_OWNER` | PostgREST RBAC roles and database ENUM types. |
| **Authentication Cookies** | `tl_session`, `tl_demo_pass` | **Cookie Rename Policy Decision:** Retaining cookie names prevents immediate mass sign-out of active operational sessions during deployment cutover. |
| **Local Storage Keys** | `tl_theme`, `tl_cart` | Preserves traveler UI preferences without client-side state corruption. |
| **Cryptographic Contexts** | Domain-separation strings in HMAC signatures | Modifying domain salt strings would immediately invalidate all issued QR verification codes and vouchers. |
| **Test Fixture IDs** | `PEARL-MASK-TEST`, `test-fixture-id` | Internal test database seeds and unit test mocks. |

---

## 4. Owner Runbook Steps (Manual Cloud Setup)

The following infrastructure tasks must be performed by the system owner in their respective dashboards:

### 4.1 Netlify Production Domain
1. In Netlify Dashboard: Go to **Site Configuration** > **Domain Management** > **Custom domains**.
2. Click **Add a domain**, enter `triptolanka.lk`.
3. Set `triptolanka.lk` as the primary domain; configure `www.triptolanka.lk` to redirect to apex.
4. **DNS Configuration:** Netlify will display the exact DNS records required for your account and site. Copy the records directly from Netlify's domain management interface; do not rely on static IP addresses or third-party targets.
5. Provision Netlify Managed SSL Certificate once DNS propagation completes.

### 4.2 Supabase Auth
1. Go to **Authentication** > **URL Configuration**.
2. Set **Site URL** to `https://triptolanka.lk`.
3. Add redirect URLs:
   - `https://triptolanka.lk/**`
   - `https://staging.triptolanka.lk/**`

### 4.3 PayHere Merchant Portal (`NEEDS OWNER INPUT`)
1. Log into PayHere Merchant Portal.
2. Confirm domain approval for `triptolanka.lk`.
3. Ensure `notify_url` allows `https://triptolanka.lk/api/webhooks/payhere`.
4. *Status:* `NEEDS OWNER INPUT` (confirm exact domain and IPN requirements in your PayHere merchant account).

### 4.4 Resend Email Verification
1. Log into Resend Dashboard > **Domains**.
2. Add `triptolanka.lk`.
3. Add the required DNS records (SPF `TXT`, DKIM `CNAME`, DMARC `TXT`) provided by Resend.
4. Verify domain status reaches `Verified` before sending production customer emails.

### 4.5 Old Netlify Prototype Site (`pearlians.netlify.app`)
- The old prototype site (`pearlians.netlify.app`) is a separate retired site and is NOT part of the DNS configuration for `triptolanka.lk`.
- Default recommendation: Leave it untouched, ensure it has `noindex`, and archive it when convenient. This is an owner decision.
