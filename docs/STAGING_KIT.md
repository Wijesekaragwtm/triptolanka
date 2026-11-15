# TripToLanka Staging Verification Kit (docs/STAGING_KIT.md)

> **Audience:** System Owner & Lead Database Administrator  
> **Target:** Real Staging Supabase PostgreSQL Instance (IPv4 Session Pooler Port 5432)  
> **Migration Status:**  
> - **MIGRATIONS 001 TO 013 FROZEN** (Applied or about to be applied; never edit).  
> - **MIGRATIONS 014 TO 016 AND MOCK SEED ARE UNVERIFIED ON REAL POSTGRESQL** (Provisional candidate migrations created locally; they must be verified on a real PostgreSQL staging instance before production promotion).  
> **Safety Guarantees:** Zero destructive operations on production. Script aborts unconditionally if hostname, database name, or `STAGING_CONFIRM` contains production keywords (`prod`, `production`, `live`, `main-db`, `triptolanka-prod`).

---

## 1. Prerequisites & Staging Environment Setup (Step Order)

Follow this exact step order when configuring and testing the staging environment:

1. **Step 1A: Configure Staging Subdomain (`staging.triptolanka.lk`) & Netlify Settings (Owner Manual Action):**
   - **Subdomain Routing:** In Netlify Domain Management for the staging site, add the custom domain `staging.triptolanka.lk`.
   - **DNS Records:** Netlify will display the exact CNAME record required (pointing to the staging Netlify site). Copy and create this record at your DNS registrar. Do not guess or hardcode IP targets.
   - **Robots / Indexing Policy:** Ensure `APP_ENV=staging` is set. When `APP_ENV=staging`, the application automatically injects `X-Robots-Tag: noindex, nofollow` on all responses and returns a disallow-all `robots.txt` rule (`disallow: /`), preventing search engine crawlers from indexing staging.
   - **Mock Mode & Demo Gate Configuration:**
     - Set `MOCK_MODE=true` (or `false` when testing real database flow).
     - Set `DEMO_PASSPHRASE` in Netlify environment variables (never committed) to protect staging from unauthorized public access.
   - **Payment Gateway Sandbox:**
     - Configure `PAYHERE_MODE=sandbox`.
     - In the PayHere Merchant Portal Sandbox, set or verify `notify_url` allows `https://staging.triptolanka.lk/api/webhooks/payhere`.
   - **Email Sender Verification:**
     - Configure `RESEND_API_KEY` for staging. Ensure sending address is configured to use the verified sending domain or a test sender.
   - **Environment Variables Catalog for Staging:**
     Set the following environment variables in the Netlify Staging Site UI (**Site configuration** -> **Environment variables**) with scopes set to **Builds** and **Functions**:
   ```powershell
   # Variable Names to Configure in Netlify Staging Site Settings:
   # Core:
   NODE_ENV                       # 'production'
   APP_ENV                        # 'staging'
   SITE_URL                       # 'https://staging.triptolanka.lk'
   NEXT_PUBLIC_SITE_URL           # 'https://staging.triptolanka.lk'
   ENABLE_LOCAL_PERSISTENCE_FALLBACK # 'false'
   MOCK_MODE                      # 'false' (or 'true' for mock validation)
   DEMO_PASSPHRASE                # Secure passphrase for demo-gate
   NEXT_PUBLIC_SUPPORT_EMAIL      # Staging support email (e.g. support@triptolanka.lk)
   NEXT_PUBLIC_SUPPORT_PHONE      # Staging support phone
   
   # Supabase (Isolated Staging Project):
   NEXT_PUBLIC_SUPABASE_URL       # Staging Supabase project URL
   NEXT_PUBLIC_SUPABASE_ANON_KEY  # Staging Supabase anon key
   SUPABASE_SERVICE_ROLE_KEY      # Staging Supabase service role key (Never commit)
   DATABASE_URL                   # Staging Supabase pooler URL (Functions only)
   
   # Security:
   PII_ENCRYPTION_KEY             # 32+ byte AES-256-GCM staging key (Never commit)
   SESSION_HMAC_SECRET            # 32+ byte staging session secret (Never commit)
   QR_HMAC_SECRET_V1              # 32+ byte staging QR secret (Never commit)
   
   # Gateways:
   PAYHERE_MERCHANT_ID            # PayHere Sandbox Merchant ID
   PAYHERE_MERCHANT_SECRET        # PayHere Sandbox Secret (Never commit)
   PAYHERE_MODE                   # 'sandbox'
   ADMIN_ALERT_EMAIL              # Staging admin alert email address
   ALLOW_OSRM_DEMO_SERVER         # 'true' (if testing routing with OSRM demo server)
   ```

2. **Step 1B: Local PowerShell Environment Setup for Database Verification:**
   Run these exact PowerShell commands in your local terminal. Replace `<staging-project-ref>` and `<db-password>` with your staging Supabase database credentials.

   > [!IMPORTANT]
   > **Use Supabase Session Pooler (Port 5432):**  
   > Direct database hosts (`db.<project-ref>.supabase.co`) resolve exclusively via IPv6. If your network or Windows host does not have full IPv6 transit, use the Supabase Session Pooler URL (`aws-0-<region>.pooler.supabase.com:5432/postgres`) to connect over IPv4.

   ```powershell
   # 1. Set Staging Confirmation Ref (Minimum 6 characters matching the project ref in your database URL)
   $env:STAGING_CONFIRM = "<staging-project-ref>"

   # 2. Set Staging Database Pooler URL (Password will never be logged or printed by the script)
   $env:DATABASE_URL = "postgresql://postgres.<staging-project-ref>:<db-password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
   ```

3. **Step 1C: Clean Up Secrets After Staging Run:**
   Immediately after the staging database check completes, remove `DATABASE_URL` and `STAGING_CONFIRM` from your local PowerShell session:
   ```powershell
   Remove-Item Env:\DATABASE_URL
   Remove-Item Env:\STAGING_CONFIRM
   ```

---

## 2. Step 1: Apply Migrations 001 to 014 to Staging

If migrations have not yet been applied, apply them in order via Supabase CLI or SQL editor:
- `supabase/migrations/001_initial_schema.sql` (FROZEN)
- `supabase/migrations/002_blueprint_tables.sql` (FROZEN)
- `supabase/migrations/003_triggers_views_procedures.sql` (FROZEN)
- `supabase/migrations/004_rls_policies.sql` (FROZEN)
- `supabase/migrations/005_security_hardening.sql` (FROZEN)
- `supabase/migrations/006_v2_marketplace.sql` (FROZEN)
- `supabase/migrations/007_processed_webhook_events.sql` (FROZEN)
- `supabase/migrations/008_atomic_webhook_and_auth_hardening.sql` (FROZEN)
- `supabase/migrations/009_bootstrap_session_and_alerts.sql` (FROZEN)
- `supabase/migrations/010_users_column_privileges_and_guest_tokens.sql` (FROZEN)
- `supabase/migrations/011_tours_performance_indexes.sql` (FROZEN)
- `supabase/migrations/012_strict_customer_insert_rls.sql` (FROZEN)
- `supabase/migrations/013_website_manager_pii_policy.sql` (FROZEN)
- `supabase/migrations/014_admin_bookings_console.sql` (Candidate / Provisional)

---

## 3. Step 2: Execute Authoritative Staging Verification Suite

Run the automated verification suite against real Postgres:

```powershell
node scripts/verify-staging-postgres.mjs
```

### Expected Output Summary
The script will perform 12 rigorous real-Postgres security and concurrency tests:
```text
[SAFETY CHECK] Target verified: host=aws-0-ap-south-1.pooler.supabase.com, db=postgres, ref=<staging-project-ref> (PASSED)
[MIGRATIONS LEDGER] Verified applied migrations integrity (001 - 013 FROZEN; 014 Candidate).
[TEST 1] Parallel claim_admin_bootstrap_tx race serialization (PASSED)
[TEST 2] Parallel duplicate webhook delivery idempotency (PASSED)
[TEST 3] Atomic webhook rollback on amount mismatch / error (PASSED)
[TEST 4] Forged UPDATE of role, status, mfa_enabled blocked under authenticated (PASSED)
[TEST 5] Serverless rate limiting check_and_increment_rate_limit & cleanup (PASSED)
[TEST 6] Guest checkout single-use token claim serialization (PASSED)
[TEST 7] Two-Customer RLS isolation on public.tours (PASSED)
[TEST 8] Real-table checkout -> webhook confirmation RPC -> My Bookings query isolation (PASSED)
[TEST 9] Concurrent balance payments on same booking serialized cleanly (PASSED)
[TEST 10] Duplicate IPN webhook idempotency (ALREADY_PROCESSED) (PASSED)
[TEST 11] Overpayment retention (Wire first, then Card balance) in ledger (PASSED)
[TEST 12] Website Manager permission hardening, atomic functions & two-customer chauffeur isolation (PASSED)
```

---

## 4. Short Checklist of What to Send Back (Redacted Output Only)

When reporting staging execution results, paste only the following redacted output:

- [ ] **Safety Check Line**: Confirm host verified and production keywords rejected:
  `[SAFETY CHECK] Target verified: host=aws-0-ap-south-1.pooler.supabase.com, db=postgres, ref=REDACTED`
- [ ] **Migration Checksum Status**: Confirm 14 migrations verified or list any mismatch:
  `[MIGRATIONS LEDGER] Verified 14 applied migrations with SHA-256 integrity`
- [ ] **Tests 1 to 12 Status**: Confirm all 12 staging database tests completed with ZERO errors.
- [ ] **Mock Seed Verification Status (`scripts/seed-mock-data.mjs`)**:
  - *Explicit Note:* The mock seed script `scripts/seed-mock-data.mjs` has only been verified via dry-run and has NOT yet been run against a live PostgreSQL instance.
  - Execute `node scripts/seed-mock-data.mjs` against staging PostgreSQL.
  - Query and verify exact row counts:
    - `SELECT count(*) FROM public.users;`
    - `SELECT count(*) FROM public.tours;`
    - `SELECT count(*) FROM public.hotels;`
    - `SELECT count(*) FROM public.tour_stops;`
    - Confirm all seeded statuses match expected operational states.
- [ ] **NEEDS STAGING RUN Item - `/admin/styleguide` Authenticated 404 Guard**:
  Verify via `curl -i` that a signed-in `ADMIN` session requesting `/admin/styleguide` on the deployed staging instance returns an HTTP 404 (via `notFound()`) and not an HTTP 200 or redirect loop.
- [ ] **Elapsed Execution Time**: e.g., `Total duration: 14.2s`.

> [!NOTE]
> The verification script **never prints connection strings, passwords, or customer PII**. You do not need to scrub passwords or secret tokens because none are ever output by the script.

---

## 5. What to Do When a Check Fails (Troubleshooting Guide)

If any migration or verification test fails during staging execution:

### 5.1 Common Failure Messages & Exact Remediation Steps

| Error Message / Code | Root Cause | Exact Remediation Step |
| :--- | :--- | :--- |
| `getaddrinfo ENOTFOUND db.<project-ref>.supabase.co` or `ETIMEDOUT` | **Direct host IPv6 lookup failure:** Direct Supabase endpoints (`db.<ref>.supabase.co`) resolve only over IPv6. Many local ISPs, cellular tethering, and Windows default stacks lack IPv6 transit. | Switch connection string to the **IPv4 Supabase Session Pooler**:<br>`$env:DATABASE_URL = "postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"`<br>Verify port is `5432` (session mode) and not `6543` (transaction mode without prepared statements). |
| `password authentication failed for user "postgres"` (`28P01`) | **Incorrect Database Password:** The password entered in `$env:DATABASE_URL` does not match the database password set during Supabase project creation. | In your Supabase Dashboard, navigate to **Project Settings** -> **Database** -> **Database password** and reset the password if forgotten. Update `$env:DATABASE_URL` with the new password. |
| `[SAFETY CHECK] Target rejected: Ref mismatch` / `SAFETY VIOLATION` | **Project Ref Mismatch:** `$env:STAGING_CONFIRM` does not match the project reference parsed from `$env:DATABASE_URL`. | Ensure `$env:STAGING_CONFIRM` is set to the exact alphanumeric ref string (e.g. `xyzabc12345`) present in your database connection URL. |
| `type "..." does not exist` / `extension "..." is not available` (`42704`) | **Missing PostgreSQL Extension:** Required extensions (`uuid-ossp`, `pgcrypto`) were not enabled prior to migration execution. | In Supabase Dashboard, go to **Database** -> **Extensions** and toggle `uuid-ossp` and `pgcrypto` to enabled, or execute `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE EXTENSION IF NOT EXISTS "pgcrypto";` in the SQL Editor. |
| `permission denied for schema public` (`42501`) | **Insufficient Role Privileges:** Attempting migration or admin setup using `anon` or `service_role` connection instead of `postgres` administrative role. | Ensure the connection string user is `postgres.<project-ref>`. Migrations require table ownership and DDL privileges. |

### 5.2 Failure Protocol & Migration Discipline

1. **DO NOT Edit Applied Migrations (001 to 013):**
   - Migrations `001` through `013` are frozen. Never modify their SQL text or re-order them.
2. **Capture the Full Error Details:**
   - **PostgreSQL Error Code:** e.g., `42501` (insufficient_privilege), `42P01` (undefined_table), `23505` (unique_violation), `40001` (serialization_failure), or `P0001` (raise_exception).
   - **Failing SQL Statement:** Exact query that threw the error.
   - **PostgreSQL Error Message & Context:** Full error message emitted by Postgres.
3. **Migration 014 versus Post-Staging Fixes:**
   - If Migration `014` failed during syntax evaluation or initial apply, the fix can be applied to `014_admin_bookings_console.sql` before final staging sign-off.
   - Once Migration `014` is applied to staging/production, **any subsequent fix must become `015_*.sql` onward**. Never mutate an already-applied migration in-place.

---

## 6. FUTURE: Staging PostgreSQL Cases for Double-Entry Ledger (Migration 017)

When Migration 017 is built after real-Postgres staging verification of Migrations 001–016 passes, the following test cases must be added to `scripts/verify-staging-postgres.mjs`:

### [TEST 13] Migration 017 Schema & Double-Entry Constraints (FUTURE)
- Verify `partner_ledger_entries` double-entry schema:
  - Columns present: `posting_group_id`, `reversal_of_group_id`, `posting_category`, `direction`, `amount_cents`, `currency`, `exchange_rate_lkr`, `idempotency_key`.
  - Assert `CHECK (amount_cents > 0)` rejects negative or zero posting amounts.
  - Assert `CHECK (direction IN ('DEBIT', 'CREDIT'))` rejects invalid direction values.

### [TEST 14] Zero-Sum Posting Group Balance Invariant (FUTURE)
- Execute `execute_tour_completion_ledger(p_tour_id)` on a completed synthetic booking.
- Run database verification query:
  ```sql
  SELECT
    posting_group_id,
    SUM(CASE WHEN direction = 'DEBIT' THEN amount_cents ELSE 0 END) AS total_debits,
    SUM(CASE WHEN direction = 'CREDIT' THEN amount_cents ELSE 0 END) AS total_credits
  FROM public.partner_ledger_entries
  WHERE tour_id = $1
  GROUP BY posting_group_id;
  ```
- Assert `total_debits == total_credits` with exactly zero cents discrepancy.

### [TEST 15] Append-Only Trigger & Service Role Privilege Restriction (FUTURE)
- Attempt an `UPDATE` on a committed `partner_ledger_entries` row using the Supabase `service_role` client.
- Assert operation aborts with PostgreSQL error `P0001: SECURITY VIOLATION: partner_ledger_entries is strictly append-only.`
- Attempt a `DELETE` on a committed row. Assert identical `P0001` failure.
- Verify that `TRUNCATE` is revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`.

### [TEST 16] Partner RLS Masked View Isolation (FUTURE)
- Authenticate as a synthetic `HOTEL_OWNER` partner (`auth.uid() = hotel_partner_id`).
- Query `view_partner_disbursements`:
  - Assert partner can read only their own hotel accrual and payout rows.
  - Assert partner CANNOT read any customer prepayments, vehicle payouts, permit pass-throughs, or platform margin recognition.
- Query base table `partner_ledger_entries`:
  - Assert query returns 0 rows or is blocked by RLS.
- Authenticate as `WEBSITE_MANAGER`:
  - Assert query to `view_admin_finance_ledger` and `partner_ledger_entries` fails closed with permission denied.
