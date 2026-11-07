# Production Deployment Runbook

**Target Audience:** System Owner / DevOps  
**Repository:** `pearlians`  
**Deploy Host:** Netlify (`https://pearlians.netlify.app` | Expected Site ID: `a4815b8a-9e18-4ef2-a23f-63552905718a`)  
**Database:** Supabase PostgreSQL (Database migrations `001_initial_schema.sql` through `010_users_column_privileges_and_guest_tokens.sql`)

> [!IMPORTANT]
> **Non-Negotiable Migration Rule:** Database migrations (`001` through `010`) are **strictly append-only**. Never edit a migration file that may already have been applied to any environment. Any new column grant, `REVOKE`, trigger, table, or RPC change must be added in a new higher-numbered migration file.

---

## 0. Authoritative Netlify Site Inventory (Verified via Netlify MCP API)

All Netlify projects visible to the account (`teamId: 6ae811b4c5e1f3742683c78a`):

| Site Name | Site ID | Primary URL | Repo Link / Commit URL | `deploy_source` | Latest Deploy ID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`pearlians`** *(Target)* | `a4815b8a-9e18-4ef2-a23f-63552905718a` | `https://pearlians.netlify.app` | `https://github.com/Wijesekaragwtm/udawalawe-safari` (branch `main`, commit `7ddedbc...`) | `api` (`has_source_zip: true`) | `6aee09dd121950e485f2b66d` (published `2026-11-06T17:10:26.005Z`) |
| `thushann` | `ade522b3-137e-44c9-9fbb-59daea3cb6c3` | `https://thushann.netlify.app` | `https://github.com/Wijesekaragwtm/udawalawe-safari` (branch `main`, commit `7ddedbc...`) | `api` (`has_source_zip: true`) | `6ae81c636f975cfc969ab0f1` (published `2026-11-02T05:16:45.286Z`) |
| `resilient-khapse-d08dea` | `eb883096-1980-4682-afc6-cd901a73402d` | `https://resilient-khapse-d08dea.netlify.app` | `https://github.com/Wijesekaragwtm/udawalawe-safari` (branch `main`, commit `7ddedbc...`) | `api` (`has_source_zip: true`) | `6ae81c638ee70136e9f03705` (published `2026-11-02T05:16:07.004Z`) |

> **Correction Note:** The ID `ad7c1880-08c5-4209-8696-ef40a361a7cf` and deploy ID `69f8479c2cd160fd1ab3ca4a` referenced in an earlier summary do **not** exist in Netlify (`get-project` returns HTTP `404`). The authoritative site serving `pearlians.netlify.app` is **`a4815b8a-9e18-4ef2-a23f-63552905718a`**. `scripts/pre-deploy-check.mjs` refuses to run unless `NETLIFY_SITE_ID=a4815b8a-9e18-4ef2-a23f-63552905718a`.

---

## 1. Strict Execution Sequence

To prevent schema mismatch and runtime downtime, execute every production deployment in this exact order:

1. **BACK UP DATABASE:** Create a manual database backup/snapshot in Supabase Dashboard before executing any DDL.
2. **INSPECT EXISTING PRODUCTION SCHEMA (READ-ONLY):** Run `scripts/inspect-production-schema.sql` in the Supabase SQL Editor to list which objects from migrations `001` to `010` already exist (tables, views, columns, functions, policies, triggers, and column privileges on `public.users`).
3. **APPLY UNAPPLIED MIGRATIONS:** Apply unapplied migrations sequentially (`001` through `010`, specifically `007_processed_webhook_events.sql`, `008_atomic_webhook_and_auth_hardening.sql`, `009_bootstrap_session_and_alerts.sql`, and `010_users_column_privileges_and_guest_tokens.sql`) in Supabase SQL Editor.
4. **VERIFY DATABASE OBJECTS:** Re-run `scripts/inspect-production-schema.sql` and the assertion block (Section 3) to prove all required tables, columns, indexes, triggers, column privileges, and RPC functions exist.
5. **VERIFY APPLICATION QUALITY GATES:** Export `NETLIFY_SITE_ID=a4815b8a-9e18-4ef2-a23f-63552905718a` and run `npm run pre-deploy` on a clean `main` branch.
6. **DEPLOY APPLICATION:** Trigger deployment via Netlify CLI (`npx netlify deploy --build --prod --site a4815b8a-9e18-4ef2-a23f-63552905718a`).
7. **VERIFY DEPLOYED COMMIT & HEADERS:** Call `GET /api/health?inspectHeaders=1` on the deployed URL and verify `commitSha`, `buildTime`, and `hasNetlifyClientIpHeader: true`.
8. **POST-BOOTSTRAP HARDENING:** Once the owner creates the initial ADMIN account, immediately remove `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` from Netlify environment variables.

---

## 2. Production Database Migrations (Sequential Order)

Apply the exact migration files in `supabase/migrations/` in this sequence:

### Migration 007: `007_processed_webhook_events.sql`
- Creates table `processed_webhook_events` (`id UUID PRIMARY KEY`, `provider TEXT NOT NULL`, `event_id TEXT NOT NULL`, `payload_hash TEXT NOT NULL`, `received_at TIMESTAMPTZ`, `processed_at TIMESTAMPTZ`, `status TEXT DEFAULT 'SUCCESS' NOT NULL`).
- Creates unique index `idx_webhook_provider_event ON processed_webhook_events(provider, event_id)` to enforce idempotency per `(provider, event_id)`.
- Enables Row Level Security (`ALTER TABLE processed_webhook_events ENABLE ROW LEVEL SECURITY`) and creates policy `"Deny all public access to processed_webhook_events" FOR ALL TO public USING (false)` so only the server `service_role` can read or write.

### Migration 008: `008_atomic_webhook_and_auth_hardening.sql`
- Adds `'BLOCKED'` to enum `user_status` and `'INFLUENCER'` to enum `user_role` (`ADD VALUE IF NOT EXISTS`).
- Adds staff MFA columns on `users`: `mfa_enabled BOOLEAN DEFAULT FALSE NOT NULL`, `totp_secret_encrypted TEXT`, and `recovery_codes_hash TEXT[] DEFAULT '{}'::text[] NOT NULL`.
- Creates table `auth_lockouts` (`key TEXT PRIMARY KEY`, `failed_attempts INT`, `locked_until TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`), enables RLS, revokes `PUBLIC, anon, authenticated`, and grants `ALL` to `service_role`.
- Creates table `payment_mismatch_alerts` (`id UUID PRIMARY KEY`, `order_id TEXT NOT NULL`, `reason TEXT NOT NULL`, `details TEXT NOT NULL`, `resolved BOOLEAN DEFAULT FALSE NOT NULL`, `created_at TIMESTAMPTZ`), creates index `idx_payment_mismatch_order`, enables RLS, revokes `PUBLIC, anon, authenticated`, and grants `ALL` to `service_role`.
- Creates `SECURITY DEFINER` function `confirm_payhere_webhook_tx` which checks `processed_webhook_events` for idempotency, locks `public.payments` and `public.tours` `FOR UPDATE`, verifies currency and exact minor units, inserts/updates `processed_webhook_events` as `'RECEIVED'`, transitions `tours.status` to `'PAID_LOCKED'` when cumulative paid meets the 30% threshold, marks payment `'CAPTURED'`, increments `invoice_counters`, inserts into `invoices`, and marks the webhook event `'PROCESSED'`. Revokes execution from `PUBLIC, anon, authenticated` and grants `EXECUTE` to `service_role`.

### Migration 009: `009_bootstrap_session_and_alerts.sql`
- Alters `public.users` to add `session_version INTEGER NOT NULL DEFAULT 1`, `mfa_enrollment_token_hash TEXT`, and `mfa_enrollment_token_expires_at TIMESTAMPTZ`.
- Creates table `public.admin_bootstrap_otps` (`id UUID PRIMARY KEY`, `identifier TEXT`, `code_hash TEXT`, `channel TEXT CHECK (channel IN ('EMAIL', 'SMS'))`, `expires_at TIMESTAMPTZ`, `attempts INTEGER DEFAULT 0`, `max_attempts INTEGER DEFAULT 5`, `verified BOOLEAN DEFAULT false`, `created_at`, `updated_at`) with index `idx_bootstrap_otps_identifier`, RLS enabled, and access restricted to `service_role`.
- Creates table `public.serverless_rate_limits` (`key TEXT PRIMARY KEY`, `count INTEGER DEFAULT 1`, `window_start TIMESTAMPTZ`, `expires_at TIMESTAMPTZ`) with index `idx_rate_limits_exp`, RLS enabled, and access restricted to `service_role`.
- Creates RPC function `public.check_and_increment_rate_limit(p_key TEXT, p_max_requests INT, p_window_seconds INT)` with 1% probabilistic cleanup (`IF random() < 0.01`) and `FOR UPDATE` row locking, plus deterministic cleanup function `public.cleanup_expired_rate_limits() RETURNS INT`.
- Alters `public.payment_mismatch_alerts` to add `resolution_action TEXT`, `resolution_reason TEXT`, `resolved_by UUID REFERENCES public.users(id)`, and `resolved_at TIMESTAMPTZ`.
- Inserts `'deposit_threshold_percent'` (`'30'::jsonb`) into `public.app_settings` (`ON CONFLICT (key) DO NOTHING`).
- Creates RPC function `public.claim_admin_bootstrap_tx(p_email TEXT, p_phone TEXT, p_full_name TEXT, p_email_code TEXT, p_phone_code TEXT DEFAULT NULL)` (no password hash parameter; passwords are set exclusively via Supabase Auth Admin API after the DB lock succeeds) using `pg_advisory_xact_lock(hashtext('pearlians_admin_bootstrap_mutex'))`.
- Replaces `public.confirm_payhere_webhook_tx` so it reads `deposit_threshold_percent` dynamically from `public.app_settings` and evaluates cumulative USD cents (`v_total_paid_usd_cents >= v_deposit_threshold_cents`).

### Migration 010: `010_users_column_privileges_and_guest_tokens.sql`
- Replaces policy `users_update_own` on `public.users` with explicit `USING (auth.uid() = id) WITH CHECK (auth.uid() = id)`.
- Executes `REVOKE UPDATE ON public.users FROM PUBLIC, anon, authenticated;` and `GRANT UPDATE (full_name, phone, passport_or_nic_encrypted, preferred_language, updated_at) ON public.users TO authenticated;` so column-level privilege checks block `authenticated` users from updating `role`, `status`, `mfa_enabled`, `totp_secret_encrypted`, `recovery_codes_hash`, `session_version`, `mfa_enrollment_token_hash`, `mfa_enrollment_token_expires_at`, `linked_hotel_id`, or `linked_vehicle_id`.
- Creates defense-in-depth trigger `users_protect_sensitive_columns` (`public.trg_users_protect_sensitive_columns()`) on `public.users` which raises `INSUFFICIENT_PRIVILEGE: Modifying sensitive user security columns is restricted` if a non-admin caller attempts to modify any sensitive column.
- Creates table `public.guest_checkout_claims` (`guest_id TEXT PRIMARY KEY`, `booking_ref TEXT UNIQUE NOT NULL`, `created_at TIMESTAMPTZ`, `expires_at TIMESTAMPTZ`), enables RLS, and restricts access to `service_role`.
- Creates atomic RPC function `public.claim_guest_checkout_token_tx(p_guest_id TEXT, p_booking_ref TEXT, p_ttl_seconds INT DEFAULT 900)` which enforces single-use guest checkout token claims in PostgreSQL across all serverless instances.

---

## 3. Read-Only SQL Inspection & Check Queries (Migrations 001 to 010)

1. **Full Inventory Inspection (`001`–`010`):** Run `scripts/inspect-production-schema.sql` in the Supabase SQL Editor. It executes pure read-only `SELECT` queries against `information_schema` and `pg_catalog` to report every table, view, column, function, policy, trigger, and column-level privilege on `public.users` across migrations `001` to `010`.
2. **Strict Pre-Deploy Assertion Block (`007`–`010`):** Run this SQL block in the Supabase SQL Editor before deploying application code:

```sql
DO $$
BEGIN
  -- 1. Check processed_webhook_events (007)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'processed_webhook_events'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 007 FAILURE: public.processed_webhook_events table is missing!';
  END IF;

  -- 2. Check auth_lockouts & payment_mismatch_alerts (008)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'auth_lockouts'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 008 FAILURE: public.auth_lockouts table is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'payment_mismatch_alerts'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 008 FAILURE: public.payment_mismatch_alerts table is missing!';
  END IF;

  -- 3. Check users.session_version column (009)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'session_version'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: users.session_version column is missing!';
  END IF;

  -- 4. Check admin_bootstrap_otps table (009)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'admin_bootstrap_otps'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: public.admin_bootstrap_otps table is missing!';
  END IF;

  -- 5. Check serverless_rate_limits table and index (009)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'serverless_rate_limits'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: public.serverless_rate_limits table is missing!';
  END IF;

  -- 6. Check guest_checkout_claims table and trigger (010)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'guest_checkout_claims'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 010 FAILURE: public.guest_checkout_claims table is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.triggers 
    WHERE event_object_schema = 'public' AND event_object_table = 'users' AND trigger_name = 'users_protect_sensitive_columns'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 010 FAILURE: trigger users_protect_sensitive_columns on public.users is missing!';
  END IF;

  -- 7. Check RPC functions (008, 009, 010)
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'confirm_payhere_webhook_tx'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 008/009 FAILURE: confirm_payhere_webhook_tx function is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'claim_admin_bootstrap_tx'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: claim_admin_bootstrap_tx function is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'check_and_increment_rate_limit'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: check_and_increment_rate_limit function is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'cleanup_expired_rate_limits'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: cleanup_expired_rate_limits function is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'claim_guest_checkout_token_tx'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 010 FAILURE: claim_guest_checkout_token_tx function is missing!';
  END IF;

  -- 8. Check app_settings seed for deposit_threshold_percent (009)
  IF NOT EXISTS (
    SELECT 1 FROM public.app_settings WHERE key = 'deposit_threshold_percent'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: app_settings deposit_threshold_percent is missing!';
  END IF;
END $$;

SELECT 'Migrations 007, 008, 009, and 010 verified successfully' AS verification_status;
```

---

## 4. Application Behavior if Migrations Are Missing

If application code is deployed while Migration 009 (or 007/008) has not been applied:
- **Session Validation:** When `validateActiveUserSession` queries `users?select=...,session_version`, Supabase REST API returns HTTP 400 (`column users.session_version does not exist`). `resolveUserByEmailOrId` returns `{ status: "LOOKUP_FAILED", error: "DB_HTTP_400" }` and `validateActiveUserSession` fails closed with HTTP `503 Service Unavailable` across **all** roles (`ADMIN`, `WEBSITE_MANAGER`, `CUSTOMER`, `HOTEL_OWNER`, `VEHICLE_OWNER`, `INFLUENCER`).
- **Admin Bootstrap:** `POST /api/auth/bootstrap` calls RPC `claim_admin_bootstrap_tx`. If missing, the API fails closed with HTTP 403.
- **Rate Limiting:** In production, `checkRateLimitAsync` fails closed (returns `success: false`, HTTP 429) if `check_and_increment_rate_limit` is missing or unreachable.
- **PayHere Webhook:** If `processed_webhook_events` or `confirm_payhere_webhook_tx` returns HTTP 404, `executeAtomicWebhookConfirmation` throws `FAIL_CLOSED_WEBHOOK_TABLE_MISSING` and returns HTTP 500 so PayHere retries once the migration is applied.

---

## 5. Rollback Procedures

If a rollback of Migration 009 is required:
```sql
-- 1. Remove Migration 009 RPC functions and trigger
DROP TRIGGER IF EXISTS trg_users_protect_sensitive_columns ON public.users;
DROP FUNCTION IF EXISTS public.fn_protect_user_sensitive_columns();
DROP FUNCTION IF EXISTS public.claim_admin_bootstrap_tx(TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.check_and_increment_rate_limit(TEXT, INT, INT);
DROP FUNCTION IF EXISTS public.cleanup_expired_rate_limits();

-- 2. Drop Migration 009 rate limit and OTP tables
DROP TABLE IF EXISTS public.admin_bootstrap_otps;
DROP TABLE IF EXISTS public.serverless_rate_limits;

-- 3. Delete seeded app_settings row
DELETE FROM public.app_settings WHERE key = 'deposit_threshold_percent';

-- 4. Drop Migration 009 columns on payment_mismatch_alerts and users
ALTER TABLE public.payment_mismatch_alerts
  DROP COLUMN IF EXISTS resolution_action,
  DROP COLUMN IF EXISTS resolution_reason,
  DROP COLUMN IF EXISTS resolved_by,
  DROP COLUMN IF EXISTS resolved_at;

ALTER TABLE public.users
  DROP COLUMN IF EXISTS mfa_enrollment_token_hash,
  DROP COLUMN IF EXISTS mfa_enrollment_token_expires_at;
-- Note: users.session_version (DEFAULT 1) can be retained or dropped with:
-- ALTER TABLE public.users DROP COLUMN IF EXISTS session_version;
```

---

## 6. Pre-Deployment Quality Gate Check

Before deploying, verify that all automated gates pass on a clean working tree from `main` with `NETLIFY_SITE_ID` set to the expected site ID:

```bash
git checkout main
export NETLIFY_SITE_ID=a4815b8a-9e18-4ef2-a23f-63552905718a
npm run pre-deploy
```

The script strictly enforces:
1. Active branch must be `main` (fails on any other branch).
2. Working tree must be 100% clean (fails on uncommitted or untracked files).
3. `NETLIFY_SITE_ID` must match `a4815b8a-9e18-4ef2-a23f-63552905718a`.
4. `npm run lint` passes with `--max-warnings 0`.
5. `npm run typecheck` passes with zero diagnostics.
6. `npm test` unit test suite passes 100%.
7. `npm run test:db` PostgreSQL schema and trigger tests pass 100%.
8. `npm run build` production Next.js build succeeds with zero errors.


---

## 7. Session Cache Policy & Staging Latency Measurement (Hotfix-3 Item 8)

- **Admin & Money Actions Bypass Cache (`bypassCache: true`, 0ms Revocation Delay):**
  - All `/admin/*` pages, `/api/admin/*` endpoints (including alert listing and resolution), `/api/auth/mfa`, `/api/auth/bootstrap`, `/api/checkout`, and `POST /api/vehicles` pass `{ bypassCache: true }` to `validateActiveUserSession` so role changes, account blocks, and `session_version` increments take effect immediately (0ms delay).
- **Non-Admin / Non-Money Read Routes (30-Second Cache):**
  - Customer and partner read routes (`/account`, `/partner/*`, `/influencer/*`) use a 30-second in-memory cache keyed to `(userId, session_version)`.
  - On the same serverless instance, `invalidateUserCache()` evicts the entry immediately (0ms delay). Across separate serverless instances, the maximum revocation propagation delay for non-admin/non-money read routes is **up to 30 seconds**.
- **Staging Latency Verification:**
  - The local unit test (`tests/unit/session_latency_benchmark.test.ts`) is a **synthetic benchmark** using an in-process mocked `fetch` with a 15ms simulated RTT.
  - Before production launch, measure real end-to-end Supabase REST lookup latency on the staging deployment (`GET /api/auth/session` with an active staff session) to confirm p50/p95 round-trip time between Netlify Functions and the Supabase region.

---

## 8. Real PostgreSQL Staging Verification Suite (Hotfix-3 Item 5 & Hotfix-4 Item 2)

Local `npm run test:db` runs against `pg-mem@3.0.14` (an in-memory SQL AST emulator), which verifies table DDL, check constraints, and masked views, while stripping PL/pgSQL RPC bodies, `pg_advisory_xact_lock`, `GRANT`/`REVOKE`/`SET LOCAL ROLE`, and PostgreSQL Row-Level Security (RLS).

Before deploying to production, run `scripts/verify-staging-postgres.mjs` against your staging Supabase PostgreSQL database (`STAGING_DATABASE_URL`) to verify migrations `001`–`010`, advisory lock concurrency, atomic webhook RPC rollback, forged `UPDATE` rejection on `role`/`status`/`mfa_enabled`/`session_version` as `SET LOCAL ROLE authenticated`, rate-limit RPC + cleanup, and parallel single-use `claim_guest_checkout_token_tx` race protection on a real PostgreSQL engine:

```bash
STAGING_DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[STAGING-PROJECT-REF].supabase.co:5432/postgres" \
  node scripts/verify-staging-postgres.mjs
```

---

## 9. Client IP Header & Degraded Rate-Limit Mode Residual Risk (Hotfix-4 Item 3)

- **Primary Platform Header:** On Netlify Serverless/Edge Functions, Netlify injects `x-nf-client-connection-ip` with the TCP client IP (Netlify Docs: *Request headers — `x-nf-client-connection-ip`*, `https://docs.netlify.com/edge-functions/api/#request-headers`). In production, `getClientIp()` in `src/lib/security/client-ip.ts` trusts **only** `x-nf-client-connection-ip` and refuses spoofable `x-forwarded-for` and `x-real-ip`.
- **Staging Header Inspection:** Call `GET /api/health?inspectHeaders=1` on a Netlify preview deploy to inspect `observedHeaderNames` (sorted lowercase header **names** only, never values) and confirm `hasNetlifyClientIpHeader: true`.
- **Degraded Mode (When `x-nf-client-connection-ip` Is Missing in Production):**
  1. Increments `getDegradedMissingIpCount()` and emits a structured warning `[DEGRADED RATE-LIMIT ALERT] endpoint=<prefix> count=<n> mode=<ACCOUNT|TOKEN|BOOKING_REF|ANON_SURGE_CAP> headerNames=[...]`.
  2. Isolates callers by account identifier (`<endpoint>:acct:<email/id>`), token hash (`<endpoint>:tok:<sha256>`), or booking reference (`<endpoint>:ref:<bookingRef>`) whenever one is present, applying `conservativeCap`.
  3. For completely anonymous requests that carry no account identifier, token, or booking reference (e.g., `POST /api/auth/checkout-token`), applies a bounded endpoint surge cap (`<endpoint>:degraded_anon_surge_cap`).
  4. **Documented Residual Risk:** If `x-nf-client-connection-ip` is ever absent in production, authenticated/identified callers (`ACCOUNT`, `TOKEN`, `BOOKING_REF`) remain isolated per identifier, **but** a single anonymous actor can exhaust the shared anonymous surge cap (`<endpoint>:degraded_anon_surge_cap`) for other anonymous callers on that endpoint until the rate-limit window resets. Therefore, `hasNetlifyClientIpHeader: true` on `GET /api/health?inspectHeaders=1` is a mandatory staging gate before production cutover.

---

## 10. Consolidated Staging Pack Checklist (Hotfix-4 Item 9)

Execute and check off each step in order before any production deploy. Steps requiring owner credentials or dashboard access are marked `NEEDS OWNER INPUT` / `NEEDS STAGING RUN`:

- [ ] **Step 1 — Create Staging Supabase Project (`NEEDS OWNER INPUT`):**
  - Create a dedicated staging project in the Supabase Dashboard (separate from production).
  - Copy `STAGING_DATABASE_URL` (Direct Postgres URI, port `5432`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] **Step 2 — Apply Migrations `001`–`010` & Run Real-Postgres Verification (`NEEDS STAGING RUN`):**
  - Run:
    ```bash
    STAGING_DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[STAGING-REF].supabase.co:5432/postgres" \
      node scripts/verify-staging-postgres.mjs
    ```
  - **Expected Output:**
    - `[1/7] Applying migrations 001 through 010 and seed.sql...` (`OK: 001` through `010` + `seed.sql`)
    - `[2/7] Testing parallel claim_admin_bootstrap_tx (pg_advisory_xact_lock)...` -> `OK: Parallel bootstrap returned [ 'BOOTSTRAP_LOCKED', 'CREATED' ]`
    - `[3/7] Testing parallel duplicate confirm_payhere_webhook_tx...` -> `OK: Parallel webhook returned [ 'ALREADY_PROCESSED', 'CONFIRMED' ]`
    - `[4/7] Testing confirm_payhere_webhook_tx rollback on exception...` -> `OK: Webhook failure rolled back cleanly`
    - `[5/7] Testing column-level REVOKE UPDATE and trigger protection on public.users...` -> `OK: Forged UPDATE on role, status, mfa_enabled, and session_version all rejected.`
    - `[6/7] Testing check_and_increment_rate_limit and cleanup_expired_rate_limits...` -> `OK: Rate limit RPC enforced max_requests=2 and cleanup deleted expired rows.`
    - `[7/7] Testing parallel single-use claim_guest_checkout_token_tx race...` -> `OK: Parallel guest token claim returned [ 'ALREADY_USED', 'CLAIMED' ]`
    - `ALL REAL-POSTGRES STAGING VERIFICATIONS PASSED.`
- [ ] **Step 3 — Configure Exact Preview-Context Environment Variables (`NEEDS OWNER INPUT`):**
  - Set the following in Netlify Deploy Preview context:
    - `NEXT_PUBLIC_SUPABASE_URL`
    - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
    - `SUPABASE_SERVICE_ROLE_KEY`
    - `DATABASE_URL`
    - `SESSION_HMAC_SECRET` (minimum 32 bytes)
    - `PII_ENCRYPTION_KEY` (minimum 32 bytes)
    - `VOUCHER_SIGNING_SECRET` (minimum 32 bytes)
    - `PAYHERE_MERCHANT_ID` (PayHere Sandbox Merchant ID)
    - `PAYHERE_MERCHANT_SECRET` (PayHere Sandbox Secret)
    - `PAYHERE_SANDBOX=true`
    - `RESEND_API_KEY`
    - `RESEND_FROM_EMAIL`
    - `ADMIN_BOOTSTRAP_EMAIL`
    - `ADMIN_BOOTSTRAP_PHONE`
    - `OTP_PROVIDER=TEXTLK` (and `TEXTLK_API_KEY`, `TEXTLK_SENDER_ID` if SMS/WhatsApp OTP is enabled)
    - `NEXT_PUBLIC_SITE_URL` / `SITE_URL` (preview URL)
- [ ] **Step 4 — Deploy Preview (`NEEDS OWNER INPUT`):**
  - Deploy a non-production preview (`npx netlify deploy --build --site a4815b8a-9e18-4ef2-a23f-63552905718a` without `--prod`).
- [ ] **Step 5 — Verify Version Stamp & Request Header Names (`NEEDS STAGING RUN`):**
  - Request `GET https://<preview-url>/api/health?inspectHeaders=1`.
  - Confirm `commitSha` matches `git rev-parse HEAD`, `buildTime` is populated, `hasNetlifyClientIpHeader` is `true`, `observedHeaderNames` contains `"x-nf-client-connection-ip"`, and `degradedMissingIpCount` is `0`.
- [ ] **Step 6 — Measure Real Session Validation Latency (`NEEDS STAGING RUN`):**
  - Measure 20 requests to `GET https://<preview-url>/api/auth/session` with an active staff cookie (`bypassCache: true`) and confirm p50/p95 Supabase REST lookup latency.
- [ ] **Step 7 — Verify Resend Sending Domain (`NEEDS OWNER INPUT`):**
  - Confirm SPF/DKIM records for `RESEND_FROM_EMAIL` are `Verified` in the Resend Dashboard and test email delivery to `ADMIN_BOOTSTRAP_EMAIL`.
- [ ] **Step 8 — First Admin Bootstrap & MFA Enrollment (`NEEDS STAGING RUN`):**
  - Complete `POST /api/auth/bootstrap` (`action: "SEND_PROOF"` -> `action: "CLAIM"`), set initial password via Supabase Auth Admin API, complete TOTP MFA enrollment (`POST /api/auth/mfa`), and verify first login (`POST /api/auth/session`).
- [ ] **Step 9 — Verify Recovery-Code Login & Regeneration (`NEEDS STAGING RUN`):**
  - Log in using one of the 8 single-use recovery codes (`mode: "STAFF_LOGIN"` with `recoveryCode`), verify that re-using the same recovery code fails, and test recovery-code regeneration.
- [ ] **Step 10 — Execute Real PayHere Sandbox Payment & IPN (`NEEDS STAGING RUN`):**
  - Create a guest checkout draft (`POST /api/checkout`), complete a PayHere Sandbox payment, verify PayHere IPN delivery to `POST /api/webhooks/payhere`, and confirm in Supabase that `processed_webhook_events.status = 'PROCESSED'`, `payments.status = 'CAPTURED'`, `tours.status = 'PAID_LOCKED'`, and an `invoices` row is issued.
- [ ] **Step 11 — Post-Staging Cleanup (`NEEDS OWNER INPUT`):**
  - Remove `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` after bootstrap verification, and wipe test bookings/tokens in staging if re-running.
