# Production Deployment Runbook

**Target Audience:** System Owner / DevOps  
**Repository:** `pearlians`  
**Deploy Host:** Netlify (`https://pearlians.netlify.app` | Expected Site ID: `a4815b8a-9e18-4ef2-a23f-63552905718a`)  
**Database:** Supabase PostgreSQL (Database migrations `001_initial_schema.sql` through `010_users_column_privileges_and_guest_tokens.sql`)

> [!IMPORTANT]
> **Non-Negotiable Migration Rule:** Database migrations (`001` through `010`) are **strictly append-only**. Never edit a migration file that may already have been applied to any environment. Any new column grant, `REVOKE`, trigger, table, or RPC change must be added in a new higher-numbered migration file.

> [!WARNING]
> **High-Risk First Server-Side Deploy Warning:** The live site `pearlians.netlify.app` (`a4815b8a-9e18-4ef2-a23f-63552905718a`) currently serves an old static prototype (`7ddedbc...` from `Wijesekaragwtm/udawalawe-safari`) with **0 serverless functions and 0 edge functions**. The first deploy of this ERP codebase will be the **first server-side deploy on Netlify** (`@netlify/plugin-nextjs`, 8 dynamic API route handlers, 4 dynamic SSR routes, and 1 Next.js Edge Middleware). Treat this cutover as high-risk and complete the dedicated staging verification in Section 10 before touching production.

---

## 0. Authoritative Netlify Site Inventory & Pre-Remote Security Hygiene

### 0.1 Netlify Sites (Verified via Read-Only Project & Deploy Summaries)
All Netlify projects visible to the account (`teamId: 6ae811b4c5e1f3742683c78a`):

| Site Name | Site ID | Primary URL | Repo Link / Commit URL | `deploy_source` | Latest Deploy ID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`pearlians`** *(Target)* | `a4815b8a-9e18-4ef2-a23f-63552905718a` | `https://pearlians.netlify.app` | `https://github.com/Wijesekaragwtm/udawalawe-safari` (branch `main`, commit `7ddedbc...`) | `api` (`has_source_zip: true`) | `6aee09dd121950e485f2b66d` (published `2026-11-06T17:10:26.005Z`) |
| `thushann` | `ade522b3-137e-44c9-9fbb-59daea3cb6c3` | `https://<STAGING_SITE_SLUG>.netlify.app` | `https://github.com/Wijesekaragwtm/udawalawe-safari` (branch `main`, commit `7ddedbc...`) | `api` (`has_source_zip: true`) | `6ae81c636f975cfc969ab0f1` (published `2026-11-02T05:16:45.286Z`) |
| `resilient-khapse-d08dea` | `eb883096-1980-4682-afc6-cd901a73402d` | `https://resilient-khapse-d08dea.netlify.app` | `https://github.com/Wijesekaragwtm/udawalawe-safari` (branch `main`, commit `7ddedbc...`) | `api` (`has_source_zip: true`) | `6ae81c638ee70136e9f03705` (published `2026-11-02T05:16:07.004Z`) |

### 0.2 Legacy GitHub Repository & Key Rotation Audit (`Hotfix-5 Item 8`)
- **Action Required (`NEEDS OWNER INPUT`):** The legacy GitHub repository `https://github.com/Wijesekaragwtm/udawalawe-safari` (referenced by the historical Netlify uploads above) **must be checked by the owner** for:
  1. **Repository Visibility:** Confirm whether `Wijesekaragwtm/udawalawe-safari` is public or private, and make it private or archive it if no longer needed.
  2. **Committed Secrets / `.env` History:** Inspect its commit history for any committed `.env` files, Supabase keys, PayHere secrets, or API tokens.
  3. **Strict Non-Reuse & Rotation:** **Never reuse** any cryptographic secret, API key, or database credential from the old prototype repository. Rotate any key found in that repository immediately.

### 0.3 Git History Hygiene Before Adding Any Remote (`Hotfix-5 Item 9`, `Prod-Readiness Review`)
- This local repository currently has **no git remote** configured (`git remote -v` is empty), and the current working tree has **zero** occurrences of the local Windows username or user paths (enforced by `scripts/check-privacy-and-secrets-gate.mjs` and `tests/unit/evidence_privacy_gate.test.ts`).
- However, nine earlier local commits contain the Windows account name or user paths in file path strings inside historical reports, evidence, and logs:
  - `70d4e71`: `feat(prod-readiness): address review items 1-8`
  - `ea6a8d3`: `fix(readiness): address user review fixes 1-8`
  - `3536116`: `feat(account): PR-G7 real traveler bookings`
  - `81cc38e`: `feat(navigation): implement central role RBAC navigation`
  - `085b8e8`: `fix(security): append-only migration 010`
  - `4b24ffe`: `fix(security): complete hotfix-3 security`
  - `5bee1e8`: `fix(security): enforce fail-closed session lookup`
  - `f993830`: `chore: remove orphaned prototype files`
  - `036a6c5`: `chore: baseline repository state`
- **Mandatory Pre-Remote Gate (`NEEDS OWNER INPUT`):** Per owner instruction, local history is preserved as-is on local branches without rewriting history. Before adding any `git remote` or pushing this repository to GitHub/GitLab, the owner must decide whether to leave local history as-is (for a private repo) or scrub the Windows username and paths from git history using `git filter-repo --replace-text`. Never push to a public remote without running `git filter-repo`.

---

### 0.4 Demo Environment Gate & Staging Webhook Protection (MOCK-02, MOCK-03)

In staging or preview deployments running in `MOCK_MODE`:
1. **Application Demo Passphrase Gate (`DEMO_PASSPHRASE`):**
   - When `MOCK_MODE=true` and `DEMO_PASSPHRASE` is set in the environment (never committed), middleware intercepts visitor requests to pages and returns a redirect to `/demo-gate`.
   - Entering the correct shared passphrase sets the HTTP-only cookie `tl_demo_pass`, unlocking the application for demo testing.
   - All mock payment and mock outbox actions strictly require both a signed-in active user session AND this demo gate cookie.
2. **Netlify Site-Protection Password (Optional Platform Layer):**
   - In Netlify Dashboard: Go to **Site Configuration** > **Access Management** > **Site Protection**.
   - Under **Password protection**, enable "Require password" and supply a team staging password.
   - *Note on Webhook Delivery:* Because external PayHere servers cannot solve Netlify site-password forms, if Netlify-level password protection is enabled on a staging site, PayHere sandbox IPNs sent to `POST /api/webhooks/payhere` will be blocked by Netlify.
   - To keep PayHere Sandbox webhooks reachable while protecting the demo site, use the **application-level demo gate (`DEMO_PASSPHRASE`)** instead of full-site Netlify password gating. In this configuration:
     - All pages and UI actions require the demo passphrase cookie.
     - The real webhook route (`/api/webhooks/payhere`) remains publicly reachable for PayHere IPN notifications.
     - **Mock IPN Security Boundary:** An attacker discovering the public webhook endpoint cannot spoof payment confirmations using mock credentials because:
       a. In production, mock payloads are unconditionally rejected with HTTP 401.
       b. In staging, mock IPNs require both `MOCK_PAYHERE_SECRET` (kept private in server environment variables) AND a short-lived cryptographically signed token (`mock_token`) issued by the authenticated mock checkout gateway and bound to the specific payment attempt parameters (order ID, amount cents, currency, expiry). Replays or tampered tokens are rejected immediately.
       c. Real PayHere Sandbox IPNs continue to verify using the real merchant secret without requiring a mock token.

---


---

### 0.5 Key-Hygiene Protocol & Rotation Runbook

> [!CAUTION]
> **Key Exposure Rule:** Keys pasted into chat prompts, issue trackers, email, or tickets are **NOT** visible to local repository secret scans (`check-privacy-and-secrets-gate.mjs`) but are permanently stored in external conversation and server logs.
> - **Never paste live or staging secret keys, passwords, or connection strings into chats or prompt inputs.**
> - If any key or credential is typed or pasted into a chat, treat it as compromised and **rotate it immediately**.

#### Authoritative Key Inventory, Storage Location & Rotation Impact

| Secret Name | Where It Is Stored | How to Rotate | Rotation Impact & What It Breaks |
| :--- | :--- | :--- | :--- |
| **Supabase Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`) | Supabase Project Settings -> API Keys (Cloud); Netlify environment variables (server-only). | In Supabase Dashboard -> **Project Settings** -> **API**, scroll to "Project API keys", click **Generate new secret key** or **Roll key**. Update Netlify/local env vars and redeploy. | **Breaks backend RPCs, Auth Admin API, and server-side user resolution.** All in-flight server API requests fail with 401 until the new key is deployed to server runtime environment. Existing database rows, user accounts, and data remain intact. |
| **Supabase Publishable / Anon Key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Supabase Project Settings -> API Keys (Cloud); Netlify environment variables (inlined at build time into client JS). | In Supabase Dashboard -> **Project Settings** -> **API**, roll the publishable/anon key. Update Netlify/local env vars and **trigger a full build & deploy** (Next.js inlines `NEXT_PUBLIC_*` at build time). | **Breaks client-side Supabase authentication and client REST requests.** Unrebuilt client bundles will receive 401 Unauthorized until users load the freshly deployed JavaScript bundle. |
| **PostgreSQL Database Password** (`DATABASE_URL`) | Supabase Database Settings (Cloud); local staging script env var. | In Supabase Dashboard -> **Project Settings** -> **Database**, click **Reset database password**. Update pooler connection strings used by migration and verification scripts. | **Breaks direct CLI migration tools and verification scripts.** Does NOT break Next.js serverless functions if they connect via HTTP PostgREST, but breaks any persistent pooler connections until password string is updated. |
| **PayHere Merchant Secret** (`PAYHERE_MERCHANT_SECRET`) | PayHere Merchant Dashboard -> Settings; Netlify environment variables. | In PayHere Merchant Portal -> **Settings** -> **Domains & Credentials**, click **Generate new Secret**. Update `PAYHERE_MERCHANT_SECRET` in Netlify environment variables immediately. | **Breaks checkout payment hashes and webhook IPN verification.** In-flight customers on the PayHere checkout page will see payment signature errors; incoming IPN notifications signed with the old secret will fail hash verification and queue into admin mismatch alerts until the new secret is active. |
| **Resend API Key** (`RESEND_API_KEY`) | Resend Dashboard -> API Keys; Netlify environment variables. | In Resend Dashboard -> **API Keys**, create a new API key with sending permissions. Update Netlify env vars, then delete the old key in Resend. | **Breaks transactional email dispatch.** Confirmation letters, OTP emails, and admin alert emails will fail to send and queue in error logs until the new key is configured. Existing customer data is unaffected. |
| **Session HMAC Secret** (`SESSION_HMAC_SECRET`) | Netlify environment variables (server runtime only, min 32 bytes). | Generate a new 32+ character random secret (`openssl rand -base64 32`). Update `SESSION_HMAC_SECRET` in Netlify and restart/redeploy functions. | **Invalidates ALL active user sessions.** Every logged-in user (Admin, Staff, Customer) will immediately have their session cookie signature fail validation and will be forced to log in again. No user account data or passwords are lost. |
| **PII Encryption Key** (`PII_ENCRYPTION_KEY`) | Netlify environment variables (server runtime only, exactly 32 bytes / 256 bits). | **DO NOT ROTATE CASUALLY.** Rotating this key without a dedicated database re-encryption migration will **permanently corrupt existing encrypted data** (passport numbers, NIC numbers, and TOTP MFA secrets). To rotate safely: write and execute an offline script that reads rows with the old key, decrypts in memory, re-encrypts with the new key, updates the DB in one transaction, and then switches the environment variable. | **FATAL IF ROTATED UNMIGRATED.** If rotated in the environment without running a database re-encryption script, all existing customer passport numbers, encrypted NICs, and admin MFA TOTP secrets become permanently unreadable (decryption throws `BAD_DECRYPT`). |

---

## 0.6 Owner Domain, Infrastructure & Gateway Setup Checklist (All Steps Owned by Owner)

> [!IMPORTANT]
> The following steps are manual infrastructure configuration tasks that must be performed directly by the SYSTEM OWNER in their respective cloud and registrar dashboards. The AI agent cannot and will not execute these tasks.

### Checklist of Owner Actions:

- [ ] **1. Netlify Production Custom Domain (`triptolanka.lk`):**
  - **Action (Owner):** Log into Netlify Dashboard -> Select Production Site -> **Site Configuration** -> **Domain Management** -> **Custom domains** -> Click **Add a domain**.
  - Enter `triptolanka.lk`. Set `triptolanka.lk` as the primary apex domain.
  - Netlify displays the exact DNS records required for your specific site.
  - **Warning:** Do not use hardcoded IP addresses or CNAME targets from memory or third-party guides. Copy the exact records displayed in Netlify's domain management page.

- [ ] **2. DNS Records Configuration (At Domain Registrar / DNS Provider):**
  - **Action (Owner):** Create the DNS records (Apex A/ALIAS record and `www` CNAME record) exactly as provided by Netlify's domain management interface.
  - **WWW to Apex Redirect:** Handled automatically by Netlify once the apex and www domains are configured in Netlify's domain panel.

- [ ] **3. SSL / TLS Certificate Provisioning:**
  - **Action (Owner):** In Netlify Domain Management, click **Provision certificate** (Let's Encrypt) once DNS propagation completes.
  - **HSTS Policy:** Enable HSTS *only* after DNS and SSL stability are verified over several days.

- [ ] **4. Build Environment Configuration:**
  - **Action (Owner):** Set `SITE_URL=https://triptolanka.lk` and `NEXT_PUBLIC_SITE_URL=https://triptolanka.lk` in Netlify site environment variables before triggering any production build. Next.js inlines `NEXT_PUBLIC_*` at build time.

- [ ] **5. Supabase Auth Site URL & Redirect Whitelists:**
  - **Action (Owner):** In Supabase Dashboard -> **Authentication** -> **URL Configuration**:
    - Set **Site URL** to: `https://triptolanka.lk`
    - Add to **Redirect URLs**:
      - `https://triptolanka.lk/**`
      - `https://staging.triptolanka.lk/**`

- [ ] **6. Google & Apple Sign-In OAuth Redirection:**
  - **Action (Owner):** In Google Cloud Console (Credentials -> OAuth 2.0 Client IDs) and Apple Developer Console, update Authorized Redirect URIs to match your Supabase Auth callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) and client origin (`https://triptolanka.lk`).

- [ ] **7. PayHere Domain Registration & IPN Notification URL (`NEEDS OWNER INPUT`):**
  - **Action (Owner):** Log into PayHere Merchant Portal.
  - Confirm merchant domain approval and ensure `notify_url` allows `https://triptolanka.lk/api/webhooks/payhere`.
  - *Status:* `NEEDS OWNER INPUT` (exact domain whitelisting and IPN firewall requirements are to be confirmed in your PayHere merchant account).

- [ ] **8. Resend Sending Domain Verification (SPF, DKIM, DMARC):**
  - **Action (Owner):** In Resend Dashboard -> **Domains** -> Add `triptolanka.lk`.
  - Add the DNS records provided by Resend (DKIM CNAME, SPF TXT, DMARC TXT) at your DNS registrar.
  - Confirm status reaches `Verified` before sending production customer emails.

- [ ] **9. Staging Subdomain Isolation:**
  - **Action (Owner):** Host staging on an isolated subdomain (e.g. `staging.triptolanka.lk` or a private Netlify preview).
  - Staging automatically emits `X-Robots-Tag: noindex, nofollow` when `APP_ENV=staging`.

- [ ] **10. Old Netlify Prototype Site (`pearlians.netlify.app` Security Audit & Decommissioning):**
  - **Context:** The old prototype site (`pearlians.netlify.app`) is an earlier version of the web application that may contain the unpatched role-forgery vulnerability (fixed in this codebase via server-side session checks and migration 009/010) and may share API keys or credentials with production.
  - **Audit Checks to Perform (Owner):**
    1. Check whether `pearlians.netlify.app` environment variables or source bundles contain any current production Supabase project URL/keys (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`).
    2. Check whether it references live PayHere merchant credentials (`PAYHERE_MERCHANT_ID`, `PAYHERE_SECRET`).
    3. Check whether it shares Resend or SendGrid API keys with production.
  - **Remediation & Key Rotation (if keys were shared):**
    - If any current Supabase, PayHere, or Resend keys are present in that deployment or its GitHub repo (`Wijesekaragwtm/udawalawe-safari`), rotate those keys immediately in the respective provider dashboards before launching `triptolanka.lk`.
  - **Recommended Default Action:**
    - Do NOT point DNS to it. Keep it password-protected and `noindex`ed during migration, and take it completely offline (delete the Netlify site or unpublish) once the new site (`triptolanka.lk`) is live. Do not touch or modify it prior to completing these checks.

## 1. Authoritative Environment Variable Catalog (`Hotfix-5 Item 1`)

This table is the **single source of truth** synchronized with `ENV_VARIABLE_CATALOG` in `src/server/env.ts` and `.env.example` (enforced by automated test in `src/server/env.test.ts`).

> [!IMPORTANT]
> **Build-Time Environment Variables (`NEXT_PUBLIC_*`):**
> Next.js inlines variables prefixed with `NEXT_PUBLIC_*` (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CDN_URL`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_SUPPORT_PHONE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, etc.) directly into client JavaScript bundles at **build time**. Therefore, these variables **MUST be defined in the build environment before running `npm run build`** or triggering a deployment. Changing them at runtime after build does NOT update client-side code.

<!-- ENV_CATALOG_TABLE_START -->
| Variable Name | Requirement | Lifecycle | Environments | Description |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Execution mode: development, test, or production. |
| `APP_ENV` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Application environment tier ('production', 'staging', 'demo', 'development'). Required in production boot guard. Search engine indexing permitted only when APP_ENV=production and request host matches SITE_URL. |
| `MOCK_MODE` | `OPTIONAL` | `BUILD_AND_RUNTIME` | `PREVIEW_ONLY` | Explicit mock mode selector ('true' | 'false'). Permitted only when APP_ENV is development, staging, or demo. Production boot guard REFUSES if MOCK_MODE=true. |
| `DEMO_PASSPHRASE` | `OPTIONAL` | `RUNTIME_ONLY` | `PREVIEW_ONLY` | Application-level shared demo gate passphrase (never committed). Gating access in staging or demo before demo UI loads. |
| `MOCK_PAYHERE_SECRET` | `OPTIONAL` | `RUNTIME_ONLY` | `PREVIEW_ONLY` | Secret used to sign mock IPNs and verify them at /api/webhooks/payhere strictly in MOCK_MODE. |
| `SITE_URL` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Server-side canonical origin URL (defaults to NEXT_PUBLIC_SITE_URL or http://localhost:3000). |
| `NEXT_PUBLIC_SITE_URL` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Public canonical site URL embedded in metadata and PayHere return/notify URLs. |
| `NEXT_PUBLIC_CDN_URL` | `OPTIONAL` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Verified CDN origin URL (e.g., https://cdn.example.com); empty string uses relative local assets. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Verified customer concierge email address (required in production; must not be an example.com default). |
| `NEXT_PUBLIC_SUPPORT_PHONE` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Verified operations and emergency contact phone number (required in production). |
| `ENABLE_LOCAL_PERSISTENCE_FALLBACK` | `OPTIONAL` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Enables local persistence fallback in dev/test; strictly forbidden (fatal error) in production. |
| `NEXT_PUBLIC_BUILD_COMMIT_SHA` | `OPTIONAL` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Git commit SHA stamped at build time into GET /api/health. |
| `NEXT_PUBLIC_BUILD_TIMESTAMP` | `OPTIONAL` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | ISO-8601 UTC build timestamp stamped at build time into GET /api/health. |
| `HEALTH_INSPECT_SECRET` | `OPTIONAL` | `RUNTIME_ONLY` | `PREVIEW_ONLY` | Secret token (>= 16 chars) required via x-health-inspect-token header to enable GET /api/health?inspectHeaders=1 in production/staging; remove after header check. |
| `NEXT_PUBLIC_SUPABASE_URL` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Supabase project HTTPS URL (used by server REST/Auth calls and next/image remotePatterns). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `REQUIRED_PROD` | `BUILD_AND_RUNTIME` | `PROD_AND_PREVIEW` | Supabase anonymous public API key. |
| `SUPABASE_SERVICE_ROLE_KEY` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Supabase service_role secret key for server-only RPCs and Auth Admin API. |
| `DATABASE_URL` | `OPTIONAL` | `SCRIPT_ONLY` | `PROD_AND_PREVIEW` | Direct/pooler PostgreSQL connection string for CLI migration/verification scripts (use session pooler port 5432 if network lacks IPv6). |
| `SESSION_HMAC_SECRET` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | 32+ byte HMAC-SHA256 secret for signing session cookies. |
| `GUEST_CHECKOUT_HMAC_SECRET` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Optional dedicated HMAC key for guest checkout tokens (derives domain-separated key from SESSION_HMAC_SECRET if unset). |
| `PII_ENCRYPTION_KEY` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | 32+ byte AES-256-GCM secret key for encrypting passport/NIC numbers and TOTP secrets (do not rotate once data is stored). |
| `QR_HMAC_SECRET_V1` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Canonical HMAC-SHA256 secret for signing QR vouchers and A4 confirmation letters. |
| `ADMIN_BOOTSTRAP_EMAIL` | `CONDITIONAL_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Owner email required for one-time initial ADMIN bootstrap; remove after bootstrap completes. |
| `ADMIN_BOOTSTRAP_PHONE` | `CONDITIONAL_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Owner phone number required for one-time initial ADMIN bootstrap; remove after bootstrap completes. |
| `ADMIN_ALERT_EMAIL` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Recipient email address for forensic and payment mismatch security alerts. |
| `PAYHERE_MERCHANT_ID` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | PayHere Merchant ID (Sandbox Merchant ID in preview, Live Merchant ID in production). |
| `PAYHERE_MERCHANT_SECRET` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Canonical PayHere Merchant Secret used to sign checkout hashes and verify IPN md5sig. |
| `PAYHERE_MODE` | `REQUIRED_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Canonical PayHere environment selector: 'sandbox' (preview/staging) or 'live' (production). No default in production. |
| `FEATURE_STRIPE_ENABLED` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Set to 'true' to enable Stripe payment gateway. |
| `STRIPE_SECRET_KEY` | `CONDITIONAL_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Required when FEATURE_STRIPE_ENABLED=true. |
| `STRIPE_WEBHOOK_SECRET` | `CONDITIONAL_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Required when FEATURE_STRIPE_ENABLED=true. |
| `OSRM_BASE_URL` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | OSRM routing API base URL (defaults to https://router.project-osrm.org). In production, router.project-osrm.org is forbidden unless ALLOW_OSRM_DEMO_SERVER=true. |
| `ALLOW_OSRM_DEMO_SERVER` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Explicit override to permit public demo OSRM server (router.project-osrm.org) in production. |
| `RESEND_API_KEY` | `CONDITIONAL_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Resend transactional email API key (required in production when PAYHERE_MODE=live and for bootstrap email OTP). |
| `EMAIL_FROM` | `CONDITIONAL_PROD` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Canonical verified sender email address for Resend (required in production when PAYHERE_MODE=live). |
| `TWILIO_ACCOUNT_SID` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Optional Twilio Account SID for real production SMS OTP dispatch. |
| `TWILIO_AUTH_TOKEN` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Optional Twilio Auth Token for real production SMS OTP dispatch. |
| `TWILIO_FROM_PHONE` | `OPTIONAL` | `RUNTIME_ONLY` | `PROD_AND_PREVIEW` | Optional Twilio sender phone number for real production SMS OTP dispatch. |
| `NETLIFY_SITE_ID` | `PLATFORM_OR_SCRIPT` | `SCRIPT_ONLY` | `PROD_ONLY` | Required by scripts/pre-deploy-check.mjs (must equal a4815b8a-9e18-4ef2-a23f-63552905718a). |
| `STAGING_CONFIRM` | `PLATFORM_OR_SCRIPT` | `SCRIPT_ONLY` | `PREVIEW_ONLY` | Required by scripts/verify-staging-postgres.mjs; must match the staging Supabase project ref in DATABASE_URL. |
| `DEV_TEST_PASSWORD` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production test password override. |
| `DEV_TEST_TOTP_SECRET` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production test TOTP secret override. |
| `DEV_TEST_OTP_CODE` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production deterministic OTP override (impossible in production). |
| `DEV_SESSION_HMAC_SECRET` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production session HMAC secret fallback. |
| `DEV_PII_ENCRYPTION_KEY` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production PII encryption key fallback. |
| `DEV_QR_HMAC_SECRET` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production QR HMAC secret fallback. |
| `DEV_OTP_HMAC_SECRET` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production OTP HMAC secret fallback. |
| `DEV_PAYHERE_SECRET` | `DEV_TEST_ONLY` | `RUNTIME_ONLY` | `DEV_TEST_ONLY` | Non-production PayHere sandbox secret fallback. |
<!-- ENV_CATALOG_TABLE_END -->

---

## 2. Production Database Migrations & Checksum Ledger (`Hotfix-5 Item 2`)

> [!IMPORTANT]
> **No Automated Migration Pipeline:** Netlify does not execute database migrations, and no automated CI/CD migration pipeline exists. Database migrations are applied manually by the System Owner or Lead DBA before application deployment.
>
> ### Exact Manual Production Migration Protocol:
> 1. **Pre-Migration Snapshot:** In Supabase Dashboard, create a manual point-in-time backup snapshot.
> 2. **Sequential Manual Execution:** Apply migration files sequentially, one at a time, strictly in numeric order (`001_initial_schema.sql` through `016_mock_tokens_store.sql`) using the Supabase SQL Editor or Supabase CLI.
> 3. **Integrity & Checksum Verification:** Compute and verify SHA-256 checksums matching the Authoritative Ledger below.
> 4. **Pre-Deploy Assertions:** Execute Section 3 assertion block to verify zero missing tables or functions before deploying the application to Netlify.

See `docs/PRODUCTION_DB_PLAN.md` for full **Path A** (new project) and **Path B** (existing project with data) execution procedures.

| Order | File in `supabase/migrations/` | SHA-256 Checksum | One-Line Summary (from SQL Header) |
| :--- | :--- | :--- | :--- |
| `001` | `001_initial_schema.sql` | `3b6439698d2e3ccdad015a93db33d054024d8934d28d118be4f25f228ac49dde` | `TRIPTOLANKA DMC ERP: SCHEMA DEFINITIONS, ENUMS, EXTENSIONS & CORE TABLES` |
| `002` | `002_blueprint_tables.sql` | `3a54dc273d216c59d051d132d34702601a64f8585664ecee0659269e05575fae` | `TRIPTOLANKA DMC ERP: BLUEPRINT A 4.5 OPERATIONAL & FINANCIAL TABLES` |
| `003` | `003_triggers_views_procedures.sql` | `a118dea77ef60094f3d545efaf0d67d2a11e664b793e40664544ae9e5702faa4` | `TRIPTOLANKA DMC ERP: VIEWS, TRIGGERS & PROCEDURES` |
| `004` | `004_rls_policies.sql` | `4e36beab692a83ee968fd6d8d9f707ceeeee5902da50c92fefc7092184459a5f` | `TRIPTOLANKA DMC ERP: ROW-LEVEL SECURITY (RLS) POLICIES` |
| `005` | `005_security_hardening.sql` | `9a106519ecf568803ef9c6f7f30a4988f6d23ca680a1081e40f5c1da40b69392` | `TRIPTOLANKA DMC ERP: PRODUCTION SECURITY & PERFORMANCE HARDENING` |
| `006` | `006_v2_marketplace.sql` | `61be85674cba88a8164aa2d5c0bbec248ab4144b7a05aa6ee93e6b305a343dfe` | `Migration 006: TripToLanka V2 Tourism Marketplace Architecture (OSC-1 through OSC-8, DEC-010, DEC-011)` |
| `007` | `007_processed_webhook_events.sql` | `7f6d4b9f2d945153454e100b508d0057ee3e37f38feb859d058d519783271386` | `Migration 007: processed_webhook_events Idempotency, RLS & Atomic Security` |
| `008` | `008_atomic_webhook_and_auth_hardening.sql` | `c6dd587de3349b3f2fd0b566b5f6a4f25e795f67de5bbdc4bc8cc65f8f242390` | `Migration 008: Atomic Webhook Transaction RPC, MFA Staff Hardening & Serverless State Persistence` |
| `009` | `009_bootstrap_session_and_alerts.sql` | `02004f91b08d38e99e6c4757388165688d1785d2856419d2bf85fce9aac56525` | `Migration 009: Database-Backed Admin Bootstrap, Session Revocation, Serverless Rate Limiting & Alert Resolution` |
| `010` | `010_users_column_privileges_and_guest_tokens.sql` | `b7c252a5b14d5530b26735b796751d7223684e538928b988fb530d201f3a540a` | `Migration 010: Column-Level Privileges, Sensitive-Column Trigger on public.users, and Database-Backed Single-Use Guest Checkout Token Binding` |
| `011` | `011_tours_performance_indexes.sql` | `5519fa6c3d9da41180778593aec39d0fdaab551e917deaacca98f4a829661111` | `Migration 011: Tours Performance Indexes & Guest Booking Nullability (PR-G7, Items D, E, F)` |
| `012` | `012_strict_customer_insert_rls.sql` | `26a47793db5d220bf21f95ecf78975854420be75d238b02ff3b581f198b5de76` | `Migration 012: Strict Customer Insert RLS Hardening (User Review Fix 5)` |
| `013` | `013_website_manager_pii_policy.sql` | `7f17ecf9f5fdfa0eda4e37145b0279c6f107e24af1fc4a91ce40319688d6d8b5` | `Migration 013: Website Manager PII Policy Configuration in app_settings (Section 3.1 & Blueprint §4.11)` |
| `014` | `014_admin_bookings_console.sql` | `0d25022c31cf60e69a970c769a4b1d3dddc7ad7e322a11f85c685c986521fc9d` | `Migration 014: Candidate / Provisional (Migrations 001-013 are FROZEN; 014 may change after staging; post-staging changes become 015+)` |
| `015` | `015_mock_outbox.sql` | `51963007589084ae3f4f366a417af55a28231b94ac55f13f4add37da6480c687` | `Migration 015: Mock Mode Outbox Store (simulated communications store in MOCK_MODE)` |
| `016` | `016_mock_tokens_store.sql` | `b4a3e30256cfc2efa65fb75639cc2b29ab5233d5e47a3092fbb61f186a171fe6` | `Migration 016: Mock Payment Token Id Replay Store (database-backed replay store with expiry cleanup in MOCK_MODE)` |

---

## 3. Read-Only SQL Inspection & Pre-Deploy Assertion Query

1. **Full Inventory Inspection (`001`–`010`):** Run `scripts/inspect-production-schema.sql` in the Supabase SQL Editor. It executes pure read-only `SELECT` queries against `information_schema` and `pg_catalog` to report every table, view, column, function, policy, trigger, column-level privilege on `public.users`, and migration ledger table across migrations `001` to `010`.
2. **Strict Pre-Deploy Assertion Block (`007`–`010`):** Run this SQL block in the Supabase SQL Editor before deploying application code:

```sql
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'processed_webhook_events'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 007 FAILURE: public.processed_webhook_events table is missing!';
  END IF;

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

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'session_version'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: users.session_version column is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'admin_bootstrap_otps'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: public.admin_bootstrap_otps table is missing!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'serverless_rate_limits'
  ) THEN
    RAISE EXCEPTION 'MIGRATION 009 FAILURE: public.serverless_rate_limits table is missing!';
  END IF;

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

- **Session Validation:** Queries `users?select=...,session_version`; if missing, fails closed with HTTP `503 Service Unavailable`.
- **Admin Bootstrap:** Calls `claim_admin_bootstrap_tx`; if missing, fails closed with HTTP `403`.
- **Rate Limiting:** Calls `check_and_increment_rate_limit`; if missing in production, fails closed with HTTP `429`.
- **Guest Checkout Claims:** Calls `claim_guest_checkout_token_tx` and `guest_checkout_claims`; if missing or unreachable, fails closed with HTTP `503`.
- **PayHere Webhook:** Calls `confirm_payhere_webhook_tx`; if missing, returns HTTP `500` so PayHere retries after migration is applied.

---

## 5. Rollback Procedures

If a rollback of Migration `010` and `009` is required:
```sql
-- Rollback Migration 010 objects
DROP FUNCTION IF EXISTS public.claim_guest_checkout_token_tx(TEXT, TEXT, INT);
DROP TABLE IF EXISTS public.guest_checkout_claims;
DROP TRIGGER IF EXISTS users_protect_sensitive_columns ON public.users;
DROP FUNCTION IF EXISTS public.trg_users_protect_sensitive_columns();
GRANT UPDATE ON public.users TO authenticated;

-- Rollback Migration 009 objects
DROP FUNCTION IF EXISTS public.claim_admin_bootstrap_tx(TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.check_and_increment_rate_limit(TEXT, INT, INT);
DROP FUNCTION IF EXISTS public.cleanup_expired_rate_limits();
DROP TABLE IF EXISTS public.admin_bootstrap_otps;
DROP TABLE IF EXISTS public.serverless_rate_limits;
DELETE FROM public.app_settings WHERE key = 'deposit_threshold_percent';
ALTER TABLE public.payment_mismatch_alerts
  DROP COLUMN IF EXISTS resolution_action,
  DROP COLUMN IF EXISTS resolution_reason,
  DROP COLUMN IF EXISTS resolved_by,
  DROP COLUMN IF EXISTS resolved_at;
ALTER TABLE public.users
  DROP COLUMN IF EXISTS mfa_enrollment_token_hash,
  DROP COLUMN IF EXISTS mfa_enrollment_token_expires_at;
```

---

## 6. Pre-Deployment Quality Gate Check

```bash
git checkout main
export NETLIFY_SITE_ID=a4815b8a-9e18-4ef2-a23f-63552905718a
npm run pre-deploy
```

---

## 7. Session Cache Policy & Staging Latency Measurement

- **Admin & Money Actions Bypass Cache (`bypassCache: true`, 0ms Revocation Delay):** All `/admin/*`, `/api/admin/*`, `/api/auth/mfa`, `/api/auth/bootstrap`, `/api/checkout`, and `POST /api/vehicles` bypass the cache.
- **Non-Admin / Non-Money Read Routes (30-Second Cache):** `/account`, `/partner/*`, and `/influencer/*` use a 30s cache keyed to `(userId, session_version)`.
- **Staging Latency Verification:** Measure real Supabase REST lookup latency on the staging deployment (`GET /api/auth/session` with an active staff session) before production launch.

---

## 8. Real PostgreSQL Staging Verification Suite (`Hotfix-5 Item 3`)

`scripts/verify-staging-postgres.mjs` enforces strict staging safety guards:
1. Refuses to run unless `STAGING_CONFIRM` is set to the staging Supabase project ref (minimum 6 chars) **and** `DATABASE_URL` contains that exact ref.
2. Refuses if the host, database, username, or `STAGING_CONFIRM` matches any production pattern (`prod`, `production`, `live`).
3. Prints only `host`, `port`, `database`, and `projectRef` (never the connection string or password).
4. Cleans up all test rows in a `finally` block.
5. **IPv6 / Pooler Note:** Supabase direct hosts (`db.<ref>.supabase.co:5432`) are IPv6-only by default. If your network lacks IPv6, use the **Supabase Session Pooler** connection string (`postgresql://postgres.<ref>:[PASSWORD]@aws-0-<region>.pooler.supabase.com:5432/postgres`).

```bash
STAGING_CONFIRM="<staging-project-ref>" \
DATABASE_URL="postgresql://postgres.<staging-project-ref>:[PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" \
  node scripts/verify-staging-postgres.mjs
```

---

## 9. Client IP Header, Gated `inspectHeaders`, & Degraded Rate-Limit Mode (`Hotfix-5 Item 4`)

- **Normal `GET /api/health` Response:** Returns **only** `{ status: "ok", commitSha, buildTime }` and nothing else.
- **Gated `GET /api/health?inspectHeaders=1`:**
  - In production (`NODE_ENV=production`), `?inspectHeaders=1` is **disabled by default (`403 FORBIDDEN`)** unless `HEALTH_INSPECT_SECRET` (minimum 16 chars) is set in the environment **and** passed in the `x-health-inspect-token` request header (verified in constant time).
  - Never returns header values (returns sorted lowercase header names only).
  - **Mandatory Post-Check Cleanup:** Immediately unset/remove `HEALTH_INSPECT_SECRET` from the staging/production environment once the `x-nf-client-connection-ip` header check is complete.
- **Degraded Mode Residual Risk:** If `x-nf-client-connection-ip` is missing in production, identified callers (`ACCOUNT`, `TOKEN`, `BOOKING_REF`) remain isolated per identifier, while anonymous callers share `<endpoint>:degraded_anon_surge_cap` for that window.

---

## 10. Staging Environment Plan & Consolidated Checklist (`Hotfix-5 Items 5, 6 & 9`)

### 10.1 Staging Architecture & First Server-Side Deploy Risk Analysis (`Hotfix-5 Item 6`)
1. **CLI Draft Deploy Context:**
   - Per Netlify CLI documentation (`https://docs.netlify.com/cli/get-started/`, read `2026-11-07`), running `netlify deploy --build --context deploy-preview` (without `--prod`) builds and uploads a draft preview using the `deploy-preview` environment variable context, whereas `netlify deploy --build` without `--context` defaults to the CLI's default context (`production` or `dev` depending on CLI version — marked **`LIKELY`**).
2. **Recommendation — Separate Public Staging Site:**
   - Because `pearlians.netlify.app` is the live domain, we strongly recommend creating or using a **separate public Netlify staging site** (with its own staging Supabase project and zero production secrets) rather than relying on context separation inside the production site.
   - **Critical Webhook Constraint (Verified from Netlify Access Control docs, `https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/`, read `2026-11-07`):** *"Third-party webhooks (Slack, Stripe, etc.) cannot reach a private project — receiving webhooks requires the project to be public."* Enabling Netlify site-wide Password Protection or Private/Team-SSO project visibility on staging (such as `requiresSSOTeamLogin: true` currently on `thushann` and `resilient-khapse-d08dea`) **will block PayHere's server-to-server `notify_url` IPN POST with HTTP 401**. The staging site must have **Public** visibility while using `PAYHERE_MODE=sandbox` and staging-only credentials.
3. **Requirements & Risks for the First Server-Side Deploy on Netlify:**
   - **Plugin & Runtime:** `netlify.toml` specifies `command = "npm run build"`, `publish = ".next"`, and `[[plugins]] package = "@netlify/plugin-nextjs"` (OpenNext v5 adapter for Next.js 15.5.28).
   - **Serverless Functions Provisioned (8 API routes + 4 dynamic pages):** `/api/account/manifest`, `/api/admin/alerts`, `/api/auth/bootstrap`, `/api/auth/mfa`, `/api/auth/session`, `/api/checkout`, `/api/health`, `/api/vehicles`, `/api/webhooks/payhere`, plus `/account/tours/[id]`, `/account/tours/[id]/feedback`, `/places/[slug]`, `/verify/[ref]`.
   - **Edge Function Provisioned (Middleware):** `src/middleware.ts` compiles to `37.6 kB` (`build.log` line 75) and runs on Deno at the Netlify Edge. It uses Web Crypto (`crypto.subtle`) and `fetch` — zero Node-only modules are imported by `src/middleware.ts`.
   - **Identified Risks to Verify on Staging:**
     1. *Environment Variable Scope:* Runtime secrets (`SUPABASE_SERVICE_ROLE_KEY`, `SESSION_HMAC_SECRET`, `PII_ENCRYPTION_KEY`, `QR_HMAC_SECRET_V1`, `PAYHERE_MERCHANT_SECRET`, `RESEND_API_KEY`) must be set in the Netlify UI/API with both **Builds** and **Functions** scopes (variables in `netlify.toml` are not visible to Functions/Edge at runtime).
     2. *Cold-Start & Region RTT:* Netlify Functions default to `us-east-1` unless configured; measure RTT to the Supabase region via Step 6 below.

### 10.2 Consolidated Staging Checklist
- [ ] **Step 1 — Create Separate Public Staging Netlify Site & Staging Supabase Project (`NEEDS OWNER INPUT`):**
  - Create a **separate public Netlify site** (e.g. `triptolanka-staging` with its own `STAGING_NETLIFY_SITE_ID`).
  - Create a **separate staging Supabase project** and copy `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, the **Session Pooler** `DATABASE_URL` (port `5432`), and the project ref (`<staging-ref>`).
- [ ] **Step 2 — Apply Migrations `001`–`010` & Run Safe Real-Postgres Verification (`NEEDS STAGING RUN`):**
  - Run:
    ```bash
    STAGING_CONFIRM="<staging-ref>" \
    DATABASE_URL="postgresql://postgres.<staging-ref>:[PASSWORD]@aws-0-<region>.pooler.supabase.com:5432/postgres" \
      node scripts/verify-staging-postgres.mjs
    ```
  - Confirm output prints `[TARGET] host=... projectRef=<staging-ref> (password redacted)`, applies/verifies `001`–`010` in `public.schema_migrations_ledger` (with LF-normalized checksums), passes Tests 1–6, and prints `[CLEANUP] All staging verification test rows removed cleanly.`
- [ ] **Step 3 — Configure Staging Environment Variables on Dedicated Staging Netlify Site (`NEEDS OWNER INPUT`):**
  - **Deploy Context Invariant (Netlify CLI docs, `https://docs.netlify.com/cli/get-started/`, read 2026-11-07):**
    - Running `npx netlify deploy --build --prod --site <staging-site-id>` builds and deploys to the staging site using the **Production** context for that site.
    - Running `npx netlify deploy --build --context deploy-preview --site <staging-site-id>` uses the **Deploy Previews** context.
    - **Requirement:** In the Netlify dashboard under **Site Configuration > Environment Variables** on the dedicated staging site, set the staging variables with scope **All deploys** (or across both `Production` and `Deploy Previews` contexts) so that CLI builds in any mode resolve all required variables.
  - Set the staging variables:
    - `NODE_ENV=production`
    - `NEXT_PUBLIC_SITE_URL` / `SITE_URL` (`https://<staging-site>.netlify.app`)
    - `NEXT_PUBLIC_SUPABASE_URL`
    - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
    - `SUPABASE_SERVICE_ROLE_KEY`
    - `SESSION_HMAC_SECRET` (32+ bytes)
    - `PII_ENCRYPTION_KEY` (32+ bytes)
    - `QR_HMAC_SECRET_V1` (32+ bytes)
    - `ADMIN_BOOTSTRAP_EMAIL`
    - `ADMIN_BOOTSTRAP_PHONE`
    - `ADMIN_ALERT_EMAIL`
    - `PAYHERE_MERCHANT_ID` (PayHere Sandbox Merchant ID)
    - `PAYHERE_MERCHANT_SECRET` (PayHere Sandbox Secret)
    - `PAYHERE_MODE=sandbox`
    - `RESEND_API_KEY`
    - `EMAIL_FROM`
    - `HEALTH_INSPECT_SECRET` (temporary 16+ char secret for Step 5)
    - *(Optional if Twilio SMS is used)* `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_PHONE`
- [ ] **Step 4 — Run Staging Pre-Deploy Safety Check & Deploy Staging (`NEEDS OWNER INPUT`):**
  - Run the staging pre-deploy gate:
    ```bash
    STAGING_NETLIFY_SITE_ID="<staging-site-id>" \
    NETLIFY_SITE_ID="<staging-site-id>" \
      npm run pre-deploy:staging
    ```
    *(Confirms active branch is main, tree is clean, NETLIFY_SITE_ID matches STAGING_NETLIFY_SITE_ID and strictly refuses production site ID collision, then runs all gates).*
  - Deploy to the dedicated public staging site:
    ```bash
    npx netlify deploy --build --prod --site "<staging-site-id>"
    ```
    *(Or draft preview: `npx netlify deploy --build --context deploy-preview --site "<staging-site-id>"`).*
- [ ] **Step 4b — Run E2E Test Suite Against Deployed Staging URL (`NEEDS STAGING RUN`, OI-B):**
  - Run:
    ```bash
    E2E_BASE_URL="https://<staging-site>.netlify.app" npm run test:e2e
    ```
    *(Spawns no local webserver; executes all user journeys against the deployed staging site; enables the checkout journey with the PayHere portal step manual).*
- [ ] **Step 5 — Verify Version Stamp & Gated Request Header Inspection (`NEEDS STAGING RUN`):**
  1. Call `GET https://<staging-url>/api/health` -> confirm response has **only** `{ status: "ok", commitSha, buildTime }`.
  2. Call `GET https://<staging-url>/api/health?inspectHeaders=1` **without** token -> confirm HTTP `403 FORBIDDEN`.
  3. Call `GET https://<staging-url>/api/health?inspectHeaders=1` with header `x-health-inspect-token: <HEALTH_INSPECT_SECRET>` -> confirm `hasNetlifyClientIpHeader: true`, `observedHeaderNames` contains `"x-nf-client-connection-ip"`, and `degradedMissingIpCount: 0`.
  4. **Immediately remove `HEALTH_INSPECT_SECRET`** from the environment after this check (`NEEDS OWNER INPUT`).
- [ ] **Step 6 — Measure Real Session Validation Latency (`NEEDS STAGING RUN`):**
  - Measure 20 requests to `GET https://<staging-url>/api/auth/session` with an active staff session (`bypassCache: true`).
- [ ] **Step 7 — Verify Resend Sending Domain (`NEEDS OWNER INPUT`):**
  - Confirm SPF/DKIM records for `EMAIL_FROM` are `Verified` in Resend Dashboard.
- [ ] **Step 8 — First Admin Bootstrap (Email-Only OTP Supported) & MFA Enrollment (`NEEDS STAGING RUN`):**
  - Send email OTP to `ADMIN_BOOTSTRAP_EMAIL`, complete `POST /api/auth/bootstrap` with email `otpCode` alone (no `phoneOtpCode` required unless SMS is also tested), set password via Supabase Auth Admin API, and complete TOTP MFA enrollment (`POST /api/auth/mfa`).
- [ ] **Step 9 — Verify Recovery-Code Login & Regeneration (`NEEDS STAGING RUN`):**
  - Log in with one of the 8 single-use recovery codes, confirm replay is rejected, and regenerate codes.
- [ ] **Step 10 — Execute Real PayHere Sandbox Payment & IPN (`NEEDS STAGING RUN`):**
  - Complete a PayHere Sandbox checkout and confirm PayHere's IPN reaches `POST /api/webhooks/payhere` (public staging URL, not blocked by SSO/password) and transitions `processed_webhook_events.status = 'PROCESSED'`, `payments.status = 'CAPTURED'`, `tours.status = 'PAID_LOCKED'`, and issues an `invoices` row.
- [ ] **Step 10b — Webhook Correlation in "My Bookings" Portal (`PR-G7`, `NEEDS STAGING RUN`):**
  - Sign in to `https://<staging-url>/account` using the traveler account or email used during the Step 10 PayHere checkout.
  - Verify that the confirmed booking appears immediately under "My Sri Lanka Journeys" (`/account`) with status badge "Confirmed", correct gross total, amount paid, balance due, route destinations pills, and functional action links ("View Full Journey & Manifest", "Print Official A4 Letter").
  - Click "View Full Journey & Manifest" (`/account/tours/<booking-ref>`) -> verify expedition details load with stage 4 manifest.
  - Sign in as a different customer account -> verify querying `/account/tours/<first-booking-ref>` returns HTTP 404 Not Found (strict IDOR isolation on staging).
- [ ] **Step 11 — Post-Staging Cleanup (`NEEDS OWNER INPUT`):**
  - Remove `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PHONE`, and `HEALTH_INSPECT_SECRET`.
