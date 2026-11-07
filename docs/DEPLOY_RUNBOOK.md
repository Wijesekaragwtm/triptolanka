# Production Deployment Runbook

**Target Audience:** System Owner / DevOps  
**Repository:** `pearlians`  
**Deploy Host:** Netlify (`https://pearlians.netlify.app` | Expected Site ID: `a4815b8a-9e18-4ef2-a23f-63552905718a`)  
**Database:** Supabase PostgreSQL (Database migrations `007_processed_webhook_events.sql`, `008_atomic_webhook_and_auth_hardening.sql`, `009_bootstrap_session_and_alerts.sql`)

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
2. **APPLY MIGRATIONS:** Apply migrations `007_processed_webhook_events.sql`, `008_atomic_webhook_and_auth_hardening.sql`, and `009_bootstrap_session_and_alerts.sql` sequentially in Supabase SQL Editor.
3. **VERIFY DATABASE OBJECTS:** Run the read-only SQL check query (Section 3) to prove all required tables, columns, indexes, and RPC functions exist.
4. **VERIFY APPLICATION QUALITY GATES:** Export `NETLIFY_SITE_ID=a4815b8a-9e18-4ef2-a23f-63552905718a` and run `npm run pre-deploy` on a clean `main` branch.
5. **DEPLOY APPLICATION:** Trigger deployment via Netlify CLI (`npx netlify deploy --build --prod --site a4815b8a-9e18-4ef2-a23f-63552905718a`).
6. **POST-BOOTSTRAP HARDENING:** Once the owner creates the initial ADMIN account, immediately remove `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` from Netlify environment variables.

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
- Hardens `public.users` RLS and trigger protection (`trg_protect_user_sensitive_columns`) so non-admin users cannot update their own `role`, `status`, `mfa_enabled`, `totp_secret_encrypted`, `recovery_codes_hash`, `session_version`, `linked_hotel_id`, or `linked_vehicle_id`.
- Creates table `public.admin_bootstrap_otps` (`id UUID PRIMARY KEY`, `identifier TEXT`, `code_hash TEXT`, `channel TEXT CHECK (channel IN ('EMAIL', 'SMS'))`, `expires_at TIMESTAMPTZ`, `attempts INTEGER DEFAULT 0`, `max_attempts INTEGER DEFAULT 5`, `verified BOOLEAN DEFAULT false`, `created_at`, `updated_at`) with index `idx_bootstrap_otps_identifier`, RLS enabled, and access restricted to `service_role`.
- Creates table `public.serverless_rate_limits` (`key TEXT PRIMARY KEY`, `count INTEGER DEFAULT 1`, `window_start TIMESTAMPTZ`, `expires_at TIMESTAMPTZ`) with index `idx_rate_limits_exp`, RLS enabled, and access restricted to `service_role`.
- Creates RPC function `public.check_and_increment_rate_limit(p_key TEXT, p_max_requests INT, p_window_seconds INT)` with 1% probabilistic cleanup (`IF random() < 0.01`) and `FOR UPDATE` row locking, plus deterministic cleanup function `public.cleanup_expired_rate_limits() RETURNS INT`.
- Alters `public.payment_mismatch_alerts` to add `resolution_action TEXT`, `resolution_reason TEXT`, `resolved_by UUID REFERENCES public.users(id)`, and `resolved_at TIMESTAMPTZ`.
- Inserts `'deposit_threshold_percent'` (`'30'::jsonb`) into `public.app_settings` (`ON CONFLICT (key) DO NOTHING`).
- Creates RPC function `public.claim_admin_bootstrap_tx(p_email TEXT, p_phone TEXT, p_full_name TEXT, p_email_code TEXT, p_phone_code TEXT DEFAULT NULL)` (no password hash parameter; passwords are set exclusively via Supabase Auth Admin API after the DB lock succeeds) using `pg_advisory_xact_lock(hashtext('pearlians_admin_bootstrap_mutex'))`.
- Replaces `public.confirm_payhere_webhook_tx` so it reads `deposit_threshold_percent` dynamically from `public.app_settings` and evaluates cumulative USD cents (`v_total_paid_usd_cents >= v_deposit_threshold_cents`).

---

## 3. Read-Only SQL Check Query (Prove Migrations 007, 008, 009 Objects Exist)

Run this SQL block in the Supabase SQL Editor before deploying application code:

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

  -- 6. Check RPC functions (008 & 009)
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

  -- 7. Check app_settings seed for deposit_threshold_percent (009)
  IF NOT EXISTS (
    SELECT 1 FROM public.app_settings WHERE key = 'deposit_threshold_percent'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: app_settings deposit_threshold_percent is missing!';
  END IF;
END $$;

SELECT 'Migrations 007, 008, and 009 verified successfully' AS verification_status;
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

## 8. Real PostgreSQL Staging Verification Suite (Hotfix-3 Item 5)

Local `npm run test:db` runs against `pg-mem@3.0.14` (an in-memory SQL AST emulator), which verifies table DDL, check constraints, and masked views, while stripping PL/pgSQL RPC bodies, `pg_advisory_xact_lock`, and PostgreSQL Row-Level Security (RLS).

Before deploying to production, run `scripts/verify-staging-postgres.mjs` against your staging Supabase PostgreSQL database (`STAGING_DATABASE_URL`) to verify migrations `001`–`009`, advisory lock concurrency, atomic webhook RPC rollback, and RLS / column-privilege enforcement on a real PostgreSQL engine:

```bash
STAGING_DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[STAGING-PROJECT-REF].supabase.co:5432/postgres" \
  node scripts/verify-staging-postgres.mjs
```
