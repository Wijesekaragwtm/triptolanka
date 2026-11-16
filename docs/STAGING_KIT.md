# TripToLanka Staging Verification Kit (docs/STAGING_KIT.md)

> **Audience:** System Owner & Lead Database Administrator  
> **Safety Guarantees:** Zero destructive operations on production. Scripts abort unconditionally if hostname, database name, username, or `STAGING_CONFIRM` contains production keywords (`prod`, `production`, `live`, `main-db`, `triptolanka-prod`).  
> **Structure:**  
> - **PART A: Database Check Only** (Run this first: create project, connect, run verification, inspect outputs, seed mock data, clean up).  
> - **PART B: Staging Site (Netlify, DNS, Variables, Gateways)** (Execute only after Part A passes completely).

---

# PART A: Database Check Only (Run This First)

Follow these exact steps in order. Part A involves **only** the staging Supabase PostgreSQL database. There is no dependency on Netlify, DNS, PayHere sandbox, or Resend for this phase.

---

### Step 1: Create Staging Supabase Project & Obtain Connection String

1. In the Supabase Dashboard, create an isolated staging project (e.g. `triptolanka-staging`).
2. Navigate to project **Connect** (or **Project Settings** -> **Database**).
3. Select the **Session Pooler** tab (IPv4, Port 5432).
   > [!IMPORTANT]
   > **Do not alter the pooler host or region string.** Copy the exact connection string from your Supabase Connect dialog.  
   > The string matches the shape:
   > ```text
   > postgresql://postgres.<project-ref>:[YOUR-PASSWORD]@<host>.<region>.pooler.supabase.com:5432/postgres
   > ```
   > Insert only your database password into `[YOUR-PASSWORD]`. Do not touch the host or region.

> [!WARNING]
> **Password Special Characters & URL Encoding:**  
> If the database password contains reserved URI characters (`@`, `#`, `/`, `:`, `?`, `%`), it will break the PostgreSQL connection string parser unless properly URL-encoded.  
> **Recommendation:** Set a staging database password containing **only alphanumeric characters** (letters `a-z`, `A-Z` and digits `0-9`, e.g. minimum 24 random characters) to eliminate escaping issues entirely.

---

### Step 2: Set PowerShell Environment Variables

Open a fresh PowerShell terminal. Replace `<project-ref>` and `<password>` with your staging credentials:

```powershell
# 1. Set Staging Confirmation Ref (Matches the project ref in your database URL)
$env:STAGING_CONFIRM = "<project-ref>"

# 2. Set Staging Database Session Pooler URL (Password will never be logged by the script)
$env:DATABASE_URL = "postgresql://postgres.<project-ref>:<password>@<host>.<region>.pooler.supabase.com:5432/postgres"
```

---

### Step 3: Execute Authoritative Staging Verification Suite

Run the automated verification suite against real Postgres:

```powershell
node scripts/verify-staging-postgres.mjs
```

#### What Success Looks Like:
The script applies and verifies checksums for **all 16 migrations** (`001_initial_schema.sql` through `016_mock_tokens_store.sql`), records them in `public.schema_migrations_ledger`, and executes **13 real PostgreSQL security, trigger, RLS, and concurrency checks** (Tests 1 through 13). (Ledger checks 13–16 are **FUTURE** for Migration 017 and are not part of this run).

The script emits exactly **14 `[PASS]` lines** in the exact output order below, followed by the completion banner, and exits with code `0`:

```text
=== TRIPTOLANKA REAL POSTGRESQL STAGING VERIFICATION SUITE ===
[TARGET] host=<host>.<region>.pooler.supabase.com:5432 database=postgres projectRef=<project-ref> (password redacted)
[PASS] Migrations 001 through 016 verified (16 migrations applied and recorded in public.schema_migrations_ledger).
[PASS] Test 1: pg_advisory_xact_lock serialized concurrent claims (1 succeeded, 1 rejected with ..., total ADMIN rows = 1).
[PASS] Test 3: confirm_payhere_webhook_tx rolled back cleanly on exception.
[PASS] Test 2: Parallel duplicate webhooks returned ["ALREADY_PROCESSED","PROCESSED_OK"] (idempotent).
[PASS] Test 4: Forged UPDATE of role, status, mfa_enabled, and session_version by authenticated role blocked (rolled back cleanly).
[PASS] Test 5: check_and_increment_rate_limit enforced cap (2 allowed, 3rd blocked) and cleanup_expired_rate_limits deleted 1 expired row(s).
[PASS] Test 6: Parallel guest token claim race serialized by PRIMARY KEY (1 claimed, 1 rejected with GUEST_TOKEN_ALREADY_USED).
[PASS] Test 7: Two-Customer RLS isolation on public.tours verified (Customer A and B cannot read or mutate each other's tours).
[PASS] Test 8: Real-table checkout -> webhook confirmation RPC -> My Bookings query isolation verified (Customer A reads confirmed booking, Customer B sees nothing, unlinked NULL customer_id tours are completely invisible, and customer_id = NULL inserts are strictly blocked under Migration 012 RLS).
[PASS] Test 9: Concurrent balance attempts serialized cleanly by pg locks; both captured in DB (total captured = 3, sum = $1700, overpayment preserved for refund).
[PASS] Test 10: Duplicate IPN returned ALREADY_PROCESSED with idempotent: true; exactly one payment record captured.
[PASS] Test 11: Card balance arriving after wire captured cleanly (total captured: $1500 on $1000 tour; money retained in ledger, overpayment queued for refund).
[PASS] Test 12: Website Manager permission hardening, atomic functions & two-customer chauffeur isolation verified.
[PASS] Test 13: public.mock_outbox_messages RLS verified (customer & anon read blocked).
=== ALL REAL POSTGRESQL VERIFICATION TESTS PASSED ===
[CLEANUP] All staging verification test rows removed cleanly.
```
*Process exits with code `0`.*

#### What Partial Failure Looks Like:
If any check fails, the script logs an error identifying the failing test or migration, halts immediately, triggers the cleanup block, and exits with code `1`:
```text
[FAIL] <Error description or PostgreSQL code>
[CLEANUP] All staging verification test rows removed cleanly.
```
**What to send back if a failure occurs:**
Send back the exact console output with any database password or secret token redacted.

---

### Step 4: Seed Mock Dataset & Query Counts

With `$env:STAGING_CONFIRM` and `$env:DATABASE_URL` still active in the same PowerShell window, set mock mode and staging environment:

```powershell
$env:APP_ENV = "staging"
$env:MOCK_MODE = "true"

node scripts/seed-mock-data.mjs
```

> [!IMPORTANT]
> **Safety Refusal Invariant:**  
> The seeder refuses unconditionally if `APP_ENV === "production"` or if `DATABASE_URL` contains any production indicator (`prod`, `production`, `live`, `main-db`, `triptolanka-prod`).

Next, run a count query against staging PostgreSQL (via Supabase SQL Editor or `psql`):

```sql
SELECT
  (SELECT count(*) FROM public.users) AS users_count,
  (SELECT count(*) FROM public.tours) AS tours_count,
  (SELECT count(*) FROM public.hotels) AS hotels_count,
  (SELECT count(*) FROM public.tour_stops) AS tour_stops_count,
  (SELECT count(*) FROM public.payments) AS payments_count,
  (SELECT count(*) FROM public.influencers) AS influencers_count,
  (SELECT count(*) FROM public.mock_outbox_messages) AS mock_outbox_count;
```

#### Exact Expected Row Counts After Seed & Gap Analysis:
The mock seeder (`scripts/seed-mock-data.mjs`) writes the following structured entities:
- **`public.users`:** Exactly **5** mock personas using real schema roles:
  - 1 `ADMIN` (`mock.admin@example.com`)
  - 1 `CUSTOMER` (`mock.traveler@example.com`)
  - 1 `HOTEL_OWNER` (`mock.partner.hotel@example.com`)
  - 1 `VEHICLE_OWNER` (`mock.driver@example.com`)
  - 1 `INFLUENCER` (`mock.influencer@example.com`)
- **`public.tours`:** Exactly **7** bookings across each status lifecycle:
  - 1 `DRAFT` (`MOCK-DRAFT-01`, $1,450 USD, $0 paid)
  - 1 `PAID_LOCKED` (`MOCK-PAID-02`, $2,800 USD, $840 paid)
  - 1 `IN_PROGRESS` (`MOCK-PROG-03`, $3,500 USD, $3,500 paid)
  - 1 `COMPLETED` (`MOCK-COMP-04`, $3,100 USD, $3,100 paid)
  - 1 `CANCELLED` (`MOCK-CANC-05`, $2,400 USD, $0 paid)
  - 1 `OVERPAID` (`MOCK-OVERPAID-06`, $2,000 USD, $2,500 paid)
  - 1 `REFUNDED` (`MOCK-REFUNDED-07`, $2,200 USD, $0 paid)
- **`public.hotels`:** **0** (Catalog hotels reside in seed SQL `supabase/seed/seed.sql`; the mock script does not write accommodation base rows). **[SPEC GAP: Marked against docs/MOCK_DATA.md]**
- **`public.tour_stops`:** **0** (Mock bookings store itineraries in JSONB payloads; no individual relational rows). **[SPEC GAP: Marked against docs/MOCK_DATA.md]**
- **`public.payments`:** **0** (Mock bookings store `amount_paid_usd` directly on `public.tours`; standalone payment gateway ledger rows are not created by the mock script). **[SPEC GAP: Marked against docs/MOCK_DATA.md]**
- **`public.influencers`:** **0** relational rows (The influencer referral code `MOCKISLAND50` is evaluated in-memory by `validateReferralCode` in `src/lib/settlement/referrals-reviews.ts`).
- **`public.mock_outbox_messages`:** **0** initially (Table created by Migration 015; populated dynamically during simulated email/SMS runs).

> [!CAUTION]
> **Discrepancy Reporting Rule:**  
> If any row count differs from this list, **do not attempt to fix or insert rows by hand**. A count mismatch indicates a seed script failure or schema constraint conflict: capture the query output, report it as a failure, and stop.

---

### Step 5: Mock References & Production Invariant (MOCK-02)

- **Mock Reference Format:** Seeded mock bookings use references of the format `MOCK-DRAFT-01`, `MOCK-PAID-02`, etc.
- **Production Reference Format:** The authoritative booking reference format is `TL-YYYY-XXXX` (defined in `src/config/brand.ts`).
- **How Verify & Validation Treat Mock References:**
  - `isValidBookingRef(ref)` enforces `^TL-\d{4}-[A-Za-z0-9_-]{3,32}$` (strictly matching configured `booking_ref_prefix`). References starting with `MOCK-` or legacy prefixes are rejected by the strict validator.
  - In `MOCK_MODE=true` (staging/demo only), `/verify/[ref]` intercepts `MOCK-` references to render synthetic test confirmation letters.
  - In `APP_ENV=production`, `MOCK_MODE` is strictly barred by `src/server/env.ts` (causing a fatal boot error if enabled). Therefore, `MOCK-` references **cannot appear or be verified in production**.

---

### Step 6: Staging Database Isolation, Re-Seed & Reset Procedure

> [!WARNING]
> **Staging Contains Mock Data; Production Must Be Separate:**  
> The staging database now contains mock accounts and synthetic bookings. **A production database project must be created separately and must NEVER be seeded with mock data.**

#### Re-Seed and Reset Procedure for Staging (Foreign-Key Respecting Deletes):
If staging needs to be reset back to a clean state for re-testing, execute the following SQL statements in exact foreign-key order:

```sql
-- Run in Supabase SQL Editor on Staging ONLY:
-- 1. Truncate mock outbox messages (child table)
TRUNCATE TABLE public.mock_outbox_messages CASCADE;

-- 2. Delete child assignments and confirmation records referencing mock tours
DELETE FROM public.tour_chauffeur_assignments WHERE tour_id IN (SELECT id FROM public.tours WHERE reference LIKE 'MOCK-%');
DELETE FROM public.tour_partner_confirmations WHERE tour_id IN (SELECT id FROM public.tours WHERE reference LIKE 'MOCK-%');
DELETE FROM public.invoices WHERE tour_id IN (SELECT id FROM public.tours WHERE reference LIKE 'MOCK-%');
DELETE FROM public.payments WHERE tour_id IN (SELECT id FROM public.tours WHERE reference LIKE 'MOCK-%');

-- 3. Delete mock tours (parent of above, child of users)
DELETE FROM public.tours WHERE reference LIKE 'MOCK-%';

-- 4. Delete mock personas (parent table)
DELETE FROM public.users WHERE email LIKE 'mock.%@example.com';
```

After running the clean reset, re-seed:
```powershell
node scripts/seed-mock-data.mjs
```

---

### Step 7: Terminal Hygiene & Secret Clean Up

1. **Remove secrets from the active PowerShell environment:**
   ```powershell
   Remove-Item Env:\DATABASE_URL
   Remove-Item Env:\STAGING_CONFIRM
   Remove-Item Env:\APP_ENV
   Remove-Item Env:\MOCK_MODE
   ```

2. **PowerShell History Caution & Options:**
   > [!NOTE]
   > Executing `Remove-Item (Get-PSReadLineOption).HistorySavePath` deletes your **entire persistent PowerShell history file**, not just this session's commands.
   
   **Choose one of these two options:**
   - **Option A (Narrower / Recommended):** Clear only the current session buffer and close the PowerShell window:
     ```powershell
     Clear-History
     exit
     ```
   - **Option B (Complete Wipe):** If you prefer to scrub the saved history file completely:
     ```powershell
     Clear-History
     Remove-Item (Get-PSReadLineOption).HistorySavePath -ErrorAction SilentlyContinue
     exit
     ```

3. **Never paste command lines containing passwords into any chat or document.**

---

# PART B: Staging Site (Netlify, DNS, Variables, Gateways)

> [!IMPORTANT]
> **DO THIS ONLY AFTER PART A PASSES COMPLETELY.**  
> Do not configure Netlify or point DNS records until the staging database has been verified with zero errors.

---

### Step 1: Configure Staging Subdomain & DNS (Owner Manual Action)
- **Subdomain Routing:** In Netlify Domain Management for the staging site, add the custom domain `staging.triptolanka.lk`.
- **DNS Records:** Netlify will display the exact CNAME record required. Create this record at your DNS registrar.
- **Robots / Indexing Policy:** Ensure `APP_ENV=staging` is set. The application automatically injects `X-Robots-Tag: noindex, nofollow` on all responses and returns a disallow-all `robots.txt` rule (`disallow: /`), preventing search engine crawlers from indexing staging.

---

### Step 2: Environment Variables Catalog for Staging Site

Set the following environment variables in the Netlify Staging Site UI (**Site configuration** -> **Environment variables**):

```powershell
# Core:
NODE_ENV                       # 'production'
APP_ENV                        # 'staging'
SITE_URL                       # 'https://staging.triptolanka.lk'
NEXT_PUBLIC_SITE_URL           # 'https://staging.triptolanka.lk'
ENABLE_LOCAL_PERSISTENCE_FALLBACK # 'false'
MOCK_MODE                      # 'false' (or 'true' for mock demo validation)
DEMO_PASSPHRASE                # Secure passphrase for demo-gate

# Public Support Contact Info (Item 7):
NEXT_PUBLIC_SUPPORT_EMAIL      # Real working email or LEAVE BLANK in staging. Never use example.com (production boot guard refuses example.com). Never assume a mailbox works until DNS and Resend are verified.
NEXT_PUBLIC_SUPPORT_PHONE      # Real working phone number or LEAVE BLANK in staging.

# Supabase (Isolated Staging Project):
NEXT_PUBLIC_SUPABASE_URL       # Staging Supabase project URL (https://<project-ref>.supabase.co)
NEXT_PUBLIC_SUPABASE_ANON_KEY  # Staging Supabase anon key
SUPABASE_SERVICE_ROLE_KEY      # Staging Supabase service role key (Secret, Functions scope only)

# Database Connection (Item 8):
DATABASE_URL                   # Staging Supabase session pooler URL.
                               # SCOPE: Functions/Runtime ONLY (Uncheck 'Builds').
                               # In Netlify UI, mark as 'Secret' so it is masked from view.

# Security Secrets (Functions scope only):
PII_ENCRYPTION_KEY             # 32+ byte AES-256-GCM staging key
SESSION_HMAC_SECRET            # 32+ byte staging session secret
QR_HMAC_SECRET_V1              # 32+ byte staging QR secret

# Gateways:
PAYHERE_MERCHANT_ID            # PayHere Sandbox Merchant ID
PAYHERE_MERCHANT_SECRET        # PayHere Sandbox Secret
PAYHERE_MODE                   # 'sandbox'
ADMIN_ALERT_EMAIL              # Staging admin alert email address

# Routing Note (Item 6):
# Leave ALLOW_OSRM_DEMO_SERVER UNSET in staging and production.
# The OSRM public demo server is rate-limited and unreliable for production.
# Keep unset until the owner selects a routing engine (precomputed matrix recommended).
```

---

### Step 3: Payment Gateway Sandbox & Email Verification
- **PayHere Sandbox:** In the PayHere Merchant Portal Sandbox, set `notify_url` to `https://staging.triptolanka.lk/api/webhooks/payhere`.
- **Resend Email:** Verify domain `staging.triptolanka.lk` or use a verified test sender.

---

### Step 4: Verification Checklist & What to Send Back

When reporting staging site execution, paste only the following redacted output:
- [ ] **Part A Output**: The 14 `[PASS]` lines and final `=== ALL REAL POSTGRESQL VERIFICATION TESTS PASSED ===`.
- [ ] **Part A Mock Seed Query**: Row counts from `SELECT count(*) FROM ...` for users, tours, hotels, tour_stops, payments, influencers, and mock_outbox.
- [ ] **Part B Authenticated 404 Guard**: Verify via `curl -i` that a signed-in `ADMIN` session requesting `/admin/styleguide` on the deployed staging instance returns an HTTP 404 (via `notFound()`).
- [ ] **Execution Duration**: e.g., `Total duration: 12.8s`.

---

# Section: If Something Fails (Migration Failure Protocol & Troubleshooting)

### Migration Failure & Drift Table (Migrations 014 to 016)

| Error Emitted by Script | Cause / Failing Condition | What to Send Me | Exact Fix Protocol |
| :--- | :--- | :--- | :--- |
| `Missing migration file: supabase/migrations/...` | File was renamed or deleted locally. | Console output line. | Check git working tree status; restore file if accidentally moved. |
| `APPEND-ONLY MIGRATION VIOLATION: ... checksum mismatch` | Local migration SQL text was edited, changing its SHA-256 hash. | Console output showing expected vs actual SHA-256. | **Migrations 001–013 are FROZEN and must never be edited.** If 014–016 were edited locally before being applied anywhere, restore the original text or update the ledger entry with owner approval. |
| `DRIFT DETECTED: ... was already applied with sha256=..., but local file has sha256=...` | The database has already recorded one hash in `schema_migrations_ledger`, but the local file has different contents. | Output showing both hashes. | **Rule:** If a migration has been applied anywhere, **never mutate it in-place**. Create a new forward migration (`017_*.sql`). If 014–016 failed on its very first run and was not committed to the ledger, the candidate file may be corrected. |
| `error: syntax error at or near "..."` during `Applying supabase/migrations/014...` | Candidate migration 014 contains SQL syntax incompatibility with real Postgres. | Exact SQL error message, line number, and error code. | Agent will propose a clean SQL patch to `014_admin_bookings_console.sql` for your approval before re-running. |
| `error: relation "..." already exists` (`42P07`) | Pre-existing partial table in staging. | Name of failing relation. | Agent will review whether `CREATE TABLE IF NOT EXISTS` or clean staging reset is needed. |

> [!IMPORTANT]
> **Protocol on Failure:**  
> When a failure occurs, do not attempt manual ad-hoc database edits. Send the exact console output (with password redacted). I will propose the exact fix for your approval before any code or migration changes are made.

---

### Common Connection Failure Messages

| Error Message / Code | Root Cause | Exact Remediation Step |
| :--- | :--- | :--- |
| `getaddrinfo ENOTFOUND db.<project-ref>.supabase.co` or `ETIMEDOUT` | **Direct host IPv6 lookup failure:** Direct Supabase endpoints (`db.<ref>.supabase.co`) resolve only over IPv6. | Switch connection string to the **IPv4 Supabase Session Pooler**:<br>`$env:DATABASE_URL = "postgresql://postgres.<project-ref>:<password>@<host>.<region>.pooler.supabase.com:5432/postgres"`<br>Verify port is `5432` (session mode). |
| `password authentication failed for user "postgres"` (`28P01`) | **Incorrect Database Password / Unencoded Special Characters:** Mangled password from `@`, `#`, `/`, `:`. | Reset password in Supabase Dashboard. Use an **alphanumeric-only** password. |
| `[SAFETY CHECK] Target rejected: Ref mismatch` / `SAFETY VIOLATION` | **Project Ref Mismatch:** `$env:STAGING_CONFIRM` does not match the ref in `$env:DATABASE_URL`. | Ensure `$env:STAGING_CONFIRM` is set to the exact alphanumeric ref string present in your connection URL. |
| `type "..." does not exist` / `extension "..." is not available` (`42704`) | **Missing PostgreSQL Extension:** Required extensions not enabled. | In Supabase Dashboard, toggle `uuid-ossp` and `pgcrypto` to enabled under **Database** -> **Extensions**. |
| `permission denied for schema public` (`42501`) | **Insufficient Role Privileges:** Using `anon` or `service_role` instead of `postgres`. | Ensure connection user is `postgres.<project-ref>`. Migrations require table ownership. |
