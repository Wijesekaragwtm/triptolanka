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
The script executes 13 real PostgreSQL security, trigger, RLS, and concurrency checks. On success, it outputs the following lines and exits with code `0`:

```text
=== TRIPTOLANKA REAL POSTGRESQL STAGING VERIFICATION SUITE ===
[TARGET] host=<host>.<region>.pooler.supabase.com:5432 database=postgres projectRef=<project-ref> (password redacted)
[PASS] Migrations 001 through 010 verified and recorded in public.schema_migrations_ledger.
[PASS] Test 1: pg_advisory_xact_lock serialized concurrent claims (1 succeeded, 1 rejected with ..., total ADMIN rows = 1).
[PASS] Test 2: Parallel duplicate webhooks returned ["ALREADY_PROCESSED","PROCESSED_OK"] (idempotent).
[PASS] Test 3: confirm_payhere_webhook_tx rolled back cleanly on exception.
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
  (SELECT count(*) FROM public.tour_stops) AS tour_stops_count;
```

#### Expected Counts from docs/MOCK_DATA.md:
- **`public.users`:** 5 mock personas (`ADMIN`, `CUSTOMER`, `PARTNER`, `DRIVER`, `INFLUENCER`) matching `docs/MOCK_DATA.md` Section 2.
- **`public.tours`:** 7 distinct status lifecycle bookings (`MOCK-DRAFT-01`, `MOCK-PAID-02`, `MOCK-PROG-03`, `MOCK-COMP-04`, `MOCK-CANC-05`, `MOCK-OVERPAID-06`, `MOCK-REFUNDED-07`) matching `docs/MOCK_DATA.md` Section 3.
- **`public.hotels` & `public.tour_stops`:** Seeded catalog accommodation and route stops corresponding to the mock itineraries.

---

### Step 5: Terminal Hygiene & Secret Clean Up

1. **Remove secrets from the active PowerShell environment:**
   ```powershell
   Remove-Item Env:\DATABASE_URL
   Remove-Item Env:\STAGING_CONFIRM
   Remove-Item Env:\APP_ENV
   Remove-Item Env:\MOCK_MODE
   ```

2. **Clear PowerShell Command History:**
   To ensure the connection string with the password is not preserved in your local shell history file:
   ```powershell
   Clear-History
   Remove-Item (Get-PSReadLineOption).HistorySavePath -ErrorAction SilentlyContinue
   ```

3. **Close the Terminal Window:**
   Close the PowerShell session immediately after completion. Never paste command lines containing passwords into any chat or document.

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
- [ ] **Part A Output**: The 13 `[PASS]` lines and final `=== ALL REAL POSTGRESQL VERIFICATION TESTS PASSED ===`.
- [ ] **Part A Mock Seed Query**: Row counts from `SELECT count(*) FROM ...` for users, tours, hotels, and tour_stops.
- [ ] **Part B Authenticated 404 Guard**: Verify via `curl -i` that a signed-in `ADMIN` session requesting `/admin/styleguide` on the deployed staging instance returns an HTTP 404 (via `notFound()`).
- [ ] **Execution Duration**: e.g., `Total duration: 12.8s`.

---

# Appendix: Troubleshooting Guide

### Common Failure Messages & Exact Remediation Steps

| Error Message / Code | Root Cause | Exact Remediation Step |
| :--- | :--- | :--- |
| `getaddrinfo ENOTFOUND db.<project-ref>.supabase.co` or `ETIMEDOUT` | **Direct host IPv6 lookup failure:** Direct Supabase endpoints (`db.<ref>.supabase.co`) resolve only over IPv6. Many local ISPs, cellular tethering, and Windows default stacks lack IPv6 transit. | Switch connection string to the **IPv4 Supabase Session Pooler**:<br>`$env:DATABASE_URL = "postgresql://postgres.<project-ref>:<password>@<host>.<region>.pooler.supabase.com:5432/postgres"`<br>Verify port is `5432` (session mode) and not `6543` (transaction mode without prepared statements). |
| `password authentication failed for user "postgres"` (`28P01`) | **Incorrect Database Password / Unencoded Special Characters:** The password entered does not match or was mangled by unescaped `@`, `#`, `/`, `:`. | Reset password in Supabase Dashboard (**Project Settings** -> **Database**). Set an **alphanumeric-only** password (letters and digits only) to prevent URI encoding errors. |
| `[SAFETY CHECK] Target rejected: Ref mismatch` / `SAFETY VIOLATION` | **Project Ref Mismatch:** `$env:STAGING_CONFIRM` does not match the project reference parsed from `$env:DATABASE_URL`. | Ensure `$env:STAGING_CONFIRM` is set to the exact alphanumeric ref string present in your database connection URL. |
| `type "..." does not exist` / `extension "..." is not available` (`42704`) | **Missing PostgreSQL Extension:** Required extensions (`uuid-ossp`, `pgcrypto`) were not enabled prior to migration execution. | In Supabase Dashboard, go to **Database** -> **Extensions** and toggle `uuid-ossp` and `pgcrypto` to enabled, or execute `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE EXTENSION IF NOT EXISTS "pgcrypto";` in SQL Editor. |
| `permission denied for schema public` (`42501`) | **Insufficient Role Privileges:** Attempting migration or admin setup using `anon` or `service_role` connection instead of `postgres` administrative role. | Ensure the connection string user is `postgres.<project-ref>`. Migrations require table ownership and DDL privileges. |
