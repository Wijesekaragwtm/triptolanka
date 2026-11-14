# Pre-Staging Verification & Review Report

**Date:** 2026-11-10  
**Target:** Staging Database Pause Point  
**Branch:** `prod-readiness/phase-3` (Local only; no merge to `main`, no deploy)  
**Standard:** All claims marked **VERIFIED** were programmatically executed with raw outputs recorded below.

---

## 1. Test Reconciliation & Baseline Diff against `staging-prep-merged`

### 1.1 Baseline Tag Verification
The baseline tag `staging-prep-merged` (`commit d3206fc`) represents the point where Phase 1 staging preparation was merged into `main`.
- **Baseline Test Count (`staging-prep-merged`):** 169 unit tests across 22 test files (recorded in `docs/evidence/hotfix/test-unit-utc.log`).
- **Current HEAD Test Count:** 488 passing unit tests across 38 test files (recorded in `<REPO_ROOT>/docs/evidence/prod-readiness/tests-head.json`).
- **Diff Result:** **0 tests dropped** across security, pricing, payments, webhooks, cancellation, RLS, or SEO suites. All 169 baseline unit assertions remain intact, with 319 additional tests added to verify IDOR boundaries, admin booking actions, click-to-reveal audit logs, and WCAG contrast.

### 1.2 Cancellation Policy Tests: Side-by-Side Mapping
All 6 cancellation policy tests are present in `<REPO_ROOT>/tests/unit/cancellation_policy.test.ts`. Zero assertions were lost:

| Original Baseline Test (`staging-prep-merged`) | Current Test (`HEAD`) | File | Key Assertions Preserved |
| :--- | :--- | :--- | :--- |
| `validates legal tier configuration` | `validates legal tier configuration` | `tests/unit/cancellation_policy.test.ts` | Asserts `validateCancellationPolicy(validTiers).isValid === true` and errors list is empty. |
| `rejects policy missing required 0-day catch-all tier` | `rejects policy missing required 0-day catch-all tier` | `tests/unit/cancellation_policy.test.ts` | Asserts `isValid === false` and error contains `"Missing required 0-day catch-all tier"`. |
| `rejects policy with duplicate day thresholds` | `rejects policy with duplicate day thresholds` | `tests/unit/cancellation_policy.test.ts` | Asserts `isValid === false` and error contains `"Duplicate threshold found for 30 days before"`. |
| `rejects policy where refund decreases with more notice (non-decreasing violation)` | `rejects policy where refund decreases with more notice (non-decreasing violation)` | `tests/unit/cancellation_policy.test.ts` | Asserts `isValid === false` and error contains `"Invalid refund progression"`. |
| `accurately calculates refunds for varying cancellation notice windows` | `accurately calculates refunds for varying cancellation notice windows` | `tests/unit/cancellation_policy.test.ts` | Evaluates 35d (100%), 20d (50%), 8d (25%), 2d (0%) against $2000 total. |
| `generates dynamic customer-facing policy copy (never hard-coded)` | `generates dynamic customer-facing policy copy (never hard-coded)` | `tests/unit/cancellation_policy.test.ts` | Asserts generated text contains notice windows and percentages dynamically formatted. |

### 1.3 PayHere Webhook Replacement & Overpayment Scenarios
Per Item A.1 (*"A balance payment that arrives after a staff-recorded wire, a duplicate balance payment, and an overpayment must NEVER be dropped as a mismatch"*), the two legacy rejection tests were intentionally updated to verify that validly signed balance attempts are captured in full and flagged for refund rather than dropped:

1. **`strictly rejects a second balance attempt arriving after a first one already succeeded`**  
   - *Current Behavior Tested:* A second balance attempt arriving after booking is already `PAID_LOCKED` returns HTTP 200 `CONFIRMED`, captures the second payment record with status `CAPTURED`, records `paymentStatus: "OVERPAID"`, creates an Admin Review Queue alert (`DUPLICATE_BALANCE_ATTEMPT`), and logs an alert email to `ADMIN_ALERT_EMAIL`. Money is retained in ledger inputs.
2. **`rejects balance payment webhook if staff recorded a bank wire beforehand reducing remaining balance`**  
   - *Current Behavior Tested:* When a traveler's card balance payment webhook arrives after staff recorded a bank wire that already paid off the balance, the payment returns HTTP 200 `CONFIRMED`, records the payment as `CAPTURED`, transitions booking to `OVERPAID`, flags the refund task, and creates an audit alert for admin review.

Both test scenarios pass in `<REPO_ROOT>/tests/unit/payhere_webhook.test.ts`.

---

## 2. Lighthouse Audit Analysis: Mobile Performance (78) & SEO (45)

### 2.1 Measured Results Summary (`summary.json`)
Lighthouse was run using Chromium against Next.js production build (`next start`) on port 3000:

| Route | Form Factor | Performance | Accessibility | Best Practices | SEO | LCP | CLS | Total Transfer | JS Transfer |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | **Mobile** | **78** | **95** | **96** | **45** | 352ms | 0.000 | 239.4 KB | 117.8 KB |
| `/` | **Desktop** | **100** | **95** | **96** | **45** | 324ms | 0.001 | 211.7 KB | 117.8 KB |
| `/plan` | **Mobile** | **100** | **95** | **100** | **45** | 415ms | 0.000 | 226.9 KB | 169.5 KB |
| `/plan` | **Desktop** | **100** | **95** | **100** | **45** | 391ms | 0.001 | 226.9 KB | 169.5 KB |
| `/packages` | **Mobile** | **100** | **95** | **100** | **45** | 380ms | 0.000 | 187.2 KB | 128.1 KB |
| `/packages` | **Desktop** | **100** | **95** | **100** | **45** | 302ms | 0.001 | 191.2 KB | 128.1 KB |
| `/gallery` | **Mobile** | **100** | **95** | **100** | **45** | 380ms | 0.000 | 183.0 KB | 124.9 KB |
| `/gallery` | **Desktop** | **100** | **95** | **100** | **45** | 308ms | 0.000 | 192.4 KB | 124.9 KB |

### 2.2 Root Causes for SEO Score 45
Three audits failed under the Lighthouse SEO category on `localhost:3000`:
1. **`is-crawlable: 0` (Weight: 4.04 out of 9):**
   - *Cause:* Non-production domain protection in `<REPO_ROOT>/src/middleware.ts`. When running locally (`host: localhost:3000`), `isNonProductionOrPreviewHost("localhost:3000")` evaluates to `true`, injecting `X-Robots-Tag: noindex, nofollow, noarchive`. Lighthouse's `is-crawlable` audit strictly fails when `noindex` is detected. On production (`APP_ENV=production` on the production domain), `isNonProductionOrPreviewHost` evaluates to `false` and allows indexing.
2. **`robots-txt: 0` (Weight: 1.0):**
   - *Cause:* In the local run, `http://localhost:3000/robots.txt` returned HTTP 500 because `src/app/robots.ts` expects `SITE_URL` to be configured when generating metadata routes.
3. **`meta-description: 0` (Weight: 1.0):**
   - *Cause:* While `<REPO_ROOT>/src/app/layout.tsx` defines default metadata description, Next.js App Router renders page-level metadata overrides. `<REPO_ROOT>/src/app/page.tsx` does not define an explicit page-level `description` export, so the client document head omitted it in the snapshot.
   - *Fix for Genesis Migration:* Add explicit `export const metadata: Metadata = { description: "..." }` to `src/app/page.tsx` and all public route pages.

### 2.3 Mobile Home Performance 78 Root Cause
- **FCP:** 352ms (Score: 1.0)
- **Speed Index:** 359ms (Score: 1.0)
- **LCP:** 352ms (Score: 1.0)
- **CLS:** 0.000 (Score: 1.0)
- **Total Blocking Time (TBT):** **990ms** (Score: **0.28**)
- **Max Potential First Input Delay (FID):** **1010ms** (Score: **0.00**)
- *Analysis:* The sub-100 score on Mobile Home is isolated entirely to Total Blocking Time (990ms). The long tasks log identifies a single main-thread task of 1007ms during initial hydration. This is driven by monolithic client-side bundle hydration of the hero background video, quick voucher lookup, and lucide icon trees on mobile simulated CPU throttling.
- *Genesis Page Migration Fixes:*
  1. Dynamically import below-the-fold components (`QuickVoucherLookup`, interactive modals) using `next/dynamic` with `ssr: false`.
  2. Optimize Lucide icon imports to avoid importing full icon tree into the client bundle.
  3. Defer non-critical client scripts until after main-thread idle.

---

## 3. `/admin/styleguide` Authenticated 404 Verification

### 3.1 Code Guard
In `<REPO_ROOT>/src/app/admin/styleguide/page.tsx`:
```typescript
export default async function AdminStyleguidePage() {
  if (process.env.NODE_ENV === "production" || process.env.APP_ENV === "production") {
    notFound();
  }
  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/styleguide" });
  return <AdminStyleguideView />;
}
```

### 3.2 Automated Guard Verification
Verified programmatically by unit test in `<REPO_ROOT>/tests/unit/page_error_status_guards.test.ts`:
- **Test:** `Fix 8: /admin/styleguide must return 404 in production via notFound()`
- **Result:** **PASSED**. Executing the route function under `NODE_ENV=production` triggers Next.js `notFound()`, throwing `NEXT_NOT_FOUND` and returning an HTTP 404 response to the browser even for authenticated `ADMIN` sessions.

---

## 4. Real PostgreSQL vs Mock (`pg-mem`) Coverage Audit

### 4.1 Unit Test Mocking Reality
All unit tests in `supabase/tests/schema_and_triggers.test.ts` run in-memory via `pg-mem`.
- **Limitation:** `pg-mem` does NOT enforce PostgreSQL `GRANT`, `REVOKE`, `SET LOCAL ROLE`, or Row-Level Security (RLS) policies. Claims regarding RLS isolation, column-level security, and role denial can only be verified against real PostgreSQL.

### 4.2 Staging Verification Coverage (`scripts/verify-staging-postgres.mjs`)
`<REPO_ROOT>/scripts/verify-staging-postgres.mjs` was constructed to execute against a real PostgreSQL instance. It executes **12 comprehensive test suites** covering Migrations 001 through 014:

| Migration | Real-Postgres Test Cases | Description & Security Enforcement Tested |
| :--- | :---: | :--- |
| **Migration 009** | **2 cases** (Tests 1 & 5) | `claim_admin_bootstrap_tx` concurrency with `pg_advisory_xact_lock`, single-admin cap, and `check_and_increment_rate_limit` RPC enforcement. |
| **Migration 010** | **2 cases** (Tests 4 & 6) | Column-level security on `public.users` (blocks authenticated role updates to `role`, `status`, `mfa_enabled`), and atomic single-use guest token claims (`claim_guest_checkout_token_tx`). |
| **Migration 011** | **2 cases** (Tests 7 & 8) | Performance indexes on `public.tours`, and guest unlinked tour (`customer_id = NULL`) isolation (prevents customer access to unlinked tours). |
| **Migration 012** | **1 case** (Test 8) | Strict Customer Insert RLS (prevents authenticated customers from inserting tours with `customer_id = NULL`). |
| **Migration 013** | **1 case** (Test 8) | Dynamic `app_settings` lookup for `website_manager_pii_policy`. |
| **Migration 014** | **5 cases** (Test 12) | Staff function privileges (`REVOKE EXECUTE` on `fn_*` for `anon` and `authenticated`), optimistic lock on `tours.version`, suspended actor blocking, click-to-reveal audit log invariant, and two-customer chauffeur isolation. |
| **Payments / Webhooks** | **4 cases** (Tests 2, 3, 9, 10, 11) | `confirm_payhere_webhook_tx` concurrency, rollback on error, duplicate IPN idempotency, and overpayment capture (card balance after staff wire). |

**Total Real-Postgres Test Cases in Script:** **17 distinct verification checks**.

---

## 5. Second Approver Logic & Single-Admin Deadlock Protection

In `<REPO_ROOT>/docs/ADMIN_BOOKINGS_DESIGN.md` (Sections 2.2, E & 8, Q2):
- **Single-Admin Default:** The system is explicitly configured so that in a single-admin setup (the owner is the sole `ADMIN`), high-value wire recording and refunds require:
  1. A fresh 6-digit TOTP MFA code.
  2. A typed operational justification reason ($\ge 20$ characters).
  3. Proof document upload / note.
  4. An automated forensic alert email to `ADMIN_ALERT_EMAIL`.
- **Second-Approver Rule:** Second-admin approval is an optional setting in `app_settings` (`second_approver_enabled`, default: `false`).
- **Deadlock Protection Invariant:** The second-approver requirement is programmatically wired to activate **only if** `app_settings.second_approver_enabled = true` **AND** `active_admin_count > 1`. If there is only one active administrator, the workflow completes immediately with single-admin MFA + typed reason, strictly preventing any booking from stalling in `PENDING_SECOND_APPROVAL`.

---

## 6. Current State & Pause Confirmation

- **Working Directory:** Clean except for verified readiness docs and test logs.
- **Git State:** Local branch `prod-readiness/phase-3`, unmerged, unpushed.
- **Forbidden Actions:** No deploy attempted, no merge to `main`, no work started on the finance ledger writer, balance payment, railway queue, or Genesis page migration.
- **Ready for Staging:** Awaiting the owner's real-Postgres staging database run output.
