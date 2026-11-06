# Production Deployment Runbook

**Target Audience:** System Owner / DevOps  
**Repository:** `pearlians`  
**Deploy Host:** Netlify (SSR + Serverless Functions + Next.js Runtime)  
**Database:** Supabase PostgreSQL

---

## 1. Pre-Deployment Quality Gate Check

Before triggering any production deployment, you must verify that all automated gates pass on a clean working tree from the `main` branch:

```bash
# 1. Ensure you are on the main branch
git checkout main
git pull origin main

# 2. Run automated pre-deploy verification
npm run pre-deploy
```

The `npm run pre-deploy` script verifies:
1. Active branch is strictly `main`.
2. Working tree is clean (zero uncommitted files).
3. `npm run lint` passes with `--max-warnings 0`.
4. `npm run typecheck` passes with zero TypeScript diagnostics.
5. `npm test` unit test suite passes 100% (20 test suites, 141 tests).
6. `npm run test:db` PostgreSQL schema, view, and trigger tests pass 100%.
7. `npm run build` production Next.js build succeeds with zero errors.

---

## 2. Production Database Migration (Step-by-Step)

Before deploying application code, apply the latest migrations to your Supabase PostgreSQL instance:

1. Open your **Supabase Dashboard** > **SQL Editor**.
2. Run `supabase/migrations/009_bootstrap_session_and_alerts.sql`.
   This migration:
   - Adds `users.session_version` for instant session revocation.
   - Creates `admin_bootstrap_otps` table for database-backed 10-minute OTP verification.
   - Creates `serverless_rate_limits` table with atomic RPC `check_and_increment_rate_limit`.
   - Adds `payment_mismatch_alerts` resolution columns (`resolution_action`, `resolution_reason`, `resolved_by`, `resolved_at`).
   - Seeds `app_settings` key `'deposit_threshold_percent'` (30%).
   - Installs `claim_admin_bootstrap_tx` RPC with `pg_advisory_xact_lock` for concurrency safety.
   - Installs dynamic `confirm_payhere_webhook_tx` RPC with dynamic deposit threshold and FX conversion.
3. Verify migration success by running:
```sql
SELECT value FROM public.app_settings WHERE key = 'deposit_threshold_percent';
-- Expected: 30
```

---

## 3. Netlify Environment Configuration

Confirm that all required runtime variables are set in Netlify (**Site configuration** > **Environment variables**):

| Variable Name | Required | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Enables production security guards |
| `NEXT_PUBLIC_SITE_URL` | `https://pearlians.com` | Authoritative base URL (no trailing slash) |
| `ENABLE_LOCAL_PERSISTENCE_FALLBACK` | `false` | Must be `false` (SYS-06 guard blocks boot otherwise) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase production API endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public Supabase client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Secure server-side service role key |
| `PII_ENCRYPTION_KEY` | Yes | 32-byte AES-256-GCM encryption key |
| `QR_HMAC_SECRET_V1` | Yes | 32-byte HMAC secret for QR voucher integrity |
| `SESSION_HMAC_SECRET` | Yes | Dedicated 32-byte secret for session cookies (never reused) |
| `ADMIN_ALERT_EMAIL` | Yes | Recipient for payment mismatch & security alerts |
| `PAYHERE_MERCHANT_ID` | Yes | PayHere merchant ID (`1211149` in sandbox; live ID in production) |
| `PAYHERE_MERCHANT_SECRET` | Yes | PayHere secret (never log or expose) |
| `PAYHERE_MODE` | Yes | Explicitly `sandbox` or `live` (no default allowed) |
| `RESEND_API_KEY` | Yes (if live) | Required when `PAYHERE_MODE=live` |
| `EMAIL_FROM` | Yes (if live) | Must match verified domain (e.g. `concierge@pearlians.com`) |

---

## 4. Production Deployment Execution

Deploy via Netlify Git continuous deployment (pushing to `main`), or manually via the Netlify CLI:

```bash
# Deploy to production with build execution
npx netlify deploy --build --prod
```

---

## 5. Post-Deployment Verification Checklist

1. **System Health:**  
   `GET https://pearlians.com/api/health` -> HTTP 200 `{ status: "ok" }`.
2. **Bootstrap Disabled Guard:**  
   `GET https://pearlians.com/api/auth/bootstrap` -> HTTP 404 (proves admin bootstrap is permanently closed).
3. **MFA Enforcement:**  
   Log in as staff member -> verify 6-digit TOTP challenge is strictly required.
4. **Customer Booking Flow:**  
   Load `/plan` -> test 5-step itinerary calculation -> verify live estimates match server quote.
5. **Security Headers:**  
   Verify `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy` are returned.
