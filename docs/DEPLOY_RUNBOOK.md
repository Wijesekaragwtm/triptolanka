# Production Deployment Runbook

**Target Audience:** System Owner / DevOps  
**Repository:** `pearlians`  
**Deploy Host:** Netlify (SSR + Serverless Functions + Next.js Runtime)  
**Database:** Supabase PostgreSQL (Database migrations 007, 008, 009)

---

## 1. Strict Execution Sequence

To prevent schema mismatch and runtime downtime, execute every production deployment in this exact order:

1. **BACK UP DATABASE:** Create a manual database backup/snapshot in Supabase Dashboard before executing any DDL.
2. **APPLY MIGRATIONS:** Apply migrations `007`, `008`, and `009` sequentially in Supabase SQL Editor.
3. **VERIFY DATABASE OBJECTS:** Run the read-only SQL check query (Section 3) to prove all required tables, columns, indexes, and RPC functions exist.
4. **VERIFY APPLICATION QUALITY GATES:** Run `npm run pre-deploy` on a clean `main` branch.
5. **DEPLOY APPLICATION:** Trigger deployment via Netlify CLI (`npx netlify deploy --build --prod`).
6. **POST-BOOTSTRAP HARDENING:** Once the owner creates the initial ADMIN account, immediately remove `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` from Netlify environment variables.

---

## 2. Production Database Migrations (Sequential Order)

Apply the migrations in `supabase/migrations/` in this exact sequence:

### Migration 007: `007_payhere_webhook_and_security.sql`
- Creates base tables for append-only forensic audit logging (`public.audit_logs`).
- Creates table `public.payment_mismatch_alerts` for recording IPN mismatches with zero personal data.
- Configures RLS policies granting service_role exclusive access to audit logs and webhook events.

### Migration 008: `008_atomic_webhook_and_staff_totp.sql`
- Creates table `public.processed_webhook_events` with strict unique constraint `UNIQUE(provider, event_id)` to enforce webhook idempotency at the database level.
- Adds `mfa_enabled`, `totp_secret_encrypted`, and `recovery_codes_hash` to `public.users` for staff multi-factor authentication.
- Installs atomic PostgreSQL RPC `confirm_payhere_webhook_tx` which acquires row locks (`FOR UPDATE`), checks idempotency, updates payment status, confirms booking, and issues invoices in a single transaction.

### Migration 009: `009_bootstrap_session_and_alerts.sql`
- Adds `users.session_version` for instant session revocation across all devices.
- Creates `public.admin_bootstrap_otps` table for database-backed 10-minute OTP verification with attempt caps.
- Creates `public.serverless_rate_limits` table with `idx_rate_limits_exp` index.
- Installs `check_and_increment_rate_limit` RPC for atomic sliding-window rate limiting.
- Adds resolution tracking columns (`resolution_action`, `resolution_reason`, `resolved_by`, `resolved_at`) to `public.payment_mismatch_alerts`.
- Seeds `public.app_settings` key `'deposit_threshold_percent'` with value `30`.
- Installs `claim_admin_bootstrap_tx` RPC with `pg_advisory_xact_lock` to serialize concurrent bootstrap requests and guarantee that exactly one ADMIN account can ever be claimed.

---

## 3. Read-Only SQL Check Query (Prove Migration 009 Objects Exist)

Run this SQL block in the Supabase SQL Editor before deploying application code. It verifies all migration 009 objects in read-only mode and raises a descriptive exception if anything is missing:

```sql
DO $$
BEGIN
  -- 1. Check users.session_version column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'session_version'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: users.session_version column is missing!';
  END IF;

  -- 2. Check admin_bootstrap_otps table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'admin_bootstrap_otps'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: public.admin_bootstrap_otps table is missing!';
  END IF;

  -- 3. Check serverless_rate_limits table and index
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'serverless_rate_limits'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: public.serverless_rate_limits table is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE tablename = 'serverless_rate_limits' AND indexname = 'idx_rate_limits_exp'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: idx_rate_limits_exp index is missing!';
  END IF;

  -- 4. Check claim_admin_bootstrap_tx RPC function
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'claim_admin_bootstrap_tx'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: claim_admin_bootstrap_tx function is missing!';
  END IF;

  -- 5. Check check_and_increment_rate_limit RPC function
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'check_and_increment_rate_limit'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: check_and_increment_rate_limit function is missing!';
  END IF;

  -- 6. Check app_settings seed for deposit_threshold_percent
  IF NOT EXISTS (
    SELECT 1 FROM public.app_settings WHERE key = 'deposit_threshold_percent'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: app_settings deposit_threshold_percent is missing!';
  END IF;

  RAISE NOTICE 'SUCCESS: All Migration 009 objects are present and verified!';
END $$;

SELECT 'Migration 009 verified successfully' AS verification_status;
```

---

## 4. Application Behavior if Migration 009 is Missing

If application code is deployed while Migration 009 has not been applied:
- **Session Validation:** When `validateActiveUserSession` queries `users?select=...,session_version`, Supabase REST API returns HTTP 400 (`column users.session_version does not exist`). The server logs `Database user query error` and fails closed for staff accounts (`DB_UNREACHABLE_STAFF_FAIL_CLOSED`), preventing unauthorized access and clearly identifying the missing column. No silent lockout or credential compromise occurs.
- **Admin Bootstrap:** `POST /api/auth/bootstrap` calls RPC `claim_admin_bootstrap_tx`. If missing, the API returns HTTP 403 `BOOTSTRAP_FAILED: claim_admin_bootstrap_tx RPC missing in database`.
- **Rate Limiting:** `checkRateLimitAsync` catches the missing RPC error, logs it, and falls back to the in-memory sliding-window limiter without crashing the request.
- **Deposit Threshold:** If `app_settings` lacks `deposit_threshold_percent`, `confirm_payhere_webhook_tx` defaults safely to 30.

---

## 5. Rollback Procedures

All schema modifications in 009 (`users.session_version`) are non-destructive and backward compatible (default value 1).
If a rollback of 009 is required:
```sql
-- 1. Remove RPC functions
DROP FUNCTION IF EXISTS public.claim_admin_bootstrap_tx(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.check_and_increment_rate_limit(TEXT, INT, INT);

-- 2. Drop temporary rate limit and OTP tables
DROP TABLE IF EXISTS public.admin_bootstrap_otps;
DROP TABLE IF EXISTS public.serverless_rate_limits;

-- 3. Delete seeded app_settings row
DELETE FROM public.app_settings WHERE key = 'deposit_threshold_percent';

-- Note: Leave users.session_version in place to preserve column stability across code versions.
```

---

## 6. Pre-Deployment Quality Gate Check

Before deploying, verify that all automated gates pass on a clean working tree from `main`:

```bash
git checkout main
npm run pre-deploy
```

The script strictly enforces:
1. Active branch must be `main` (fails on any other branch).
2. Working tree must be 100% clean (fails on uncommitted files).
3. `npm run lint` passes with `--max-warnings 0`.
4. `npm run typecheck` passes with zero diagnostics.
5. `npm test` unit test suite passes 100% (20 test suites, 144 tests).
6. `npm run test:db` PostgreSQL schema and trigger tests pass 100%.
7. `npm run build` production Next.js build succeeds with zero errors.

---

## 7. Netlify Environment Configuration & Requirements

Confirm all required runtime variables are set in Netlify (**Site configuration** > **Environment variables**):

| Variable Name | Required | Description |
|---|---|---|
| `NODE_ENV` | `production` | Enables production security guards |
| `NEXT_PUBLIC_SITE_URL` | `https://pearlians.com` | Base site URL (no trailing slash) |
| `ENABLE_LOCAL_PERSISTENCE_FALLBACK` | `false` | Must be `false` (SYS-06 guard blocks boot otherwise) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase production API endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public Supabase client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side service role key |
| `PII_ENCRYPTION_KEY` | Yes | 32-byte AES-256-GCM encryption key |
| `QR_HMAC_SECRET_V1` | Yes | 32-byte HMAC secret for QR voucher integrity |
| `SESSION_HMAC_SECRET` | Yes | Dedicated 32-byte secret for session cookies (never reused) |
| `ADMIN_ALERT_EMAIL` | Yes | Recipient for payment mismatch & security alerts |
| `PAYHERE_MERCHANT_ID` | Yes | PayHere merchant ID (`1211149` in sandbox; live ID in production) |
| `PAYHERE_MERCHANT_SECRET` | Yes | PayHere secret (never log or expose) |
| `PAYHERE_MODE` | Yes | Explicitly `sandbox` or `live` |
| `RESEND_API_KEY` | Yes (if live) | Required when `PAYHERE_MODE=live` |
| `EMAIL_FROM` | Yes (if live) | Must match verified domain (e.g. `concierge@pearlians.com`) |
| `ADMIN_BOOTSTRAP_EMAIL` | Temporary | Used ONLY during initial bootstrap; remove immediately after creation |
| `ADMIN_BOOTSTRAP_PHONE` | Temporary | Used ONLY during initial bootstrap; remove immediately after creation |

> [!IMPORTANT]
> **Resend Sending Domain Requirement:** In production, Resend requires a verified custom domain with DNS records (SPF, DKIM, DMARC) configured. Sending from the default `@resend.dev` testing domain will only deliver emails to the account owner's email address and will fail for travelers or other staff.

> [!IMPORTANT]
> **Post-Bootstrap Secret Cleanup:** Once the initial ADMIN account has been claimed and MFA enrolled, immediately remove `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` from Netlify environment variables so the bootstrap credentials cannot be targeted by external requests.

---

## 8. Production Deployment Execution

Because Netlify Git Continuous Deployment is not linked (`deploy_source: cli`), deployments must be triggered manually via the Netlify CLI:

```bash
# Production deploy with serverless build execution
npx netlify deploy --build --prod
```

---

## 9. Post-Deployment Verification Checklist

1. **System Health:**  
   `GET https://pearlians.com/api/health` -> HTTP 200 `{ status: "ok" }`.
2. **Bootstrap Disabled Guard:**  
   `GET https://pearlians.com/api/auth/bootstrap` -> HTTP 404 (confirms admin bootstrap is permanently disabled).
3. **MFA Enforcement:**  
   Log in as staff member -> verify 6-digit TOTP challenge is strictly required.
4. **Customer Booking Flow:**  
   Load `/plan` -> test 5-step itinerary calculation -> verify live estimates match server quote.
