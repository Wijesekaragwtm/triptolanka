# Production Database Plan (`docs/PRODUCTION_DB_PLAN.md`)

**Target Audience:** System Owner / DevOps  
**Repository:** `pearlians`  
**Migrations Range:** `001_initial_schema.sql` through `010_users_column_privileges_and_guest_tokens.sql`  

> [!IMPORTANT]
> **Owner Decision Gate:** Please confirm whether **Path A** (no production Supabase project exists yet) or **Path B** (a production Supabase project already exists with schema/data) applies before any production database migration is executed.

---

## Production Database Migration Protocol (Manual Execution Only)

> [!IMPORTANT]
> **No Automated Migration Pipeline:** Netlify does not execute database migrations, and no automated CI/CD migration pipeline exists. Database migrations are applied manually by the System Owner or Lead DBA before application deployment.

### Exact Step-by-Step Manual Production Migration Procedure:

1. **Pre-Migration Production Backup:**
   - In the Supabase Dashboard for the production project, navigate to **Database** -> **Backups**.
   - Create a manual point-in-time backup snapshot before applying any SQL file.

2. **Sequential Manual Execution (Supabase CLI or SQL Editor):**
   - Apply migrations sequentially, one at a time, strictly in numeric order (`001_initial_schema.sql` through `016_mock_tokens_store.sql`).
   - Never skip files or reorder execution.

3. **Checksum Verification & Ledger Recording:**
   - Verify that each file's SHA-256 matches the Authoritative Ledger below.
   - Record applied migrations in `public.schema_migrations_ledger`.

4. **Verify Application Readiness:**
   - Execute the pre-deploy assertion block before deploying the web application.

---

## Authoritative Migration Ledger (`supabase/migrations/`)

Migrations are **strictly append-only**. Every migration file, its exact SHA-256 checksum, and its one-line summary taken directly from the SQL header:

| Order | Migration File | SHA-256 Checksum | One-Line Summary (from SQL Header) |
| :--- | :--- | :--- | :--- |
| `001` | `001_initial_schema.sql` | `3b6439698d2e3ccdad015a93db33d054024d8934d28d118be4f25f228ac49dde` | `PEARLIANS DMC ERP: SCHEMA DEFINITIONS, ENUMS, EXTENSIONS & CORE TABLES` |
| `002` | `002_blueprint_tables.sql` | `3a54dc273d216c59d051d132d34702601a64f8585664ecee0659269e05575fae` | `PEARLIANS DMC ERP: BLUEPRINT A 4.5 OPERATIONAL & FINANCIAL TABLES` |
| `003` | `003_triggers_views_procedures.sql` | `a118dea77ef60094f3d545efaf0d67d2a11e664b793e40664544ae9e5702faa4` | `PEARLIANS DMC ERP: VIEWS, TRIGGERS & PROCEDURES` |
| `004` | `004_rls_policies.sql` | `4e36beab692a83ee968fd6d8d9f707ceeeee5902da50c92fefc7092184459a5f` | `PEARLIANS DMC ERP: ROW-LEVEL SECURITY (RLS) POLICIES` |
| `005` | `005_security_hardening.sql` | `9a106519ecf568803ef9c6f7f30a4988f6d23ca680a1081e40f5c1da40b69392` | `PEARLIANS DMC ERP: PRODUCTION SECURITY & PERFORMANCE HARDENING` |
| `006` | `006_v2_marketplace.sql` | `61be85674cba88a8164aa2d5c0bbec248ab4144b7a05aa6ee93e6b305a343dfe` | `Migration 006: Pearlians V2 Tourism Marketplace Architecture (OSC-1 through OSC-8, DEC-010, DEC-011)` |
| `007` | `007_processed_webhook_events.sql` | `7f6d4b9f2d945153454e100b508d0057ee3e37f38feb859d058d519783271386` | `Migration 007: processed_webhook_events Idempotency, RLS & Atomic Security` |
| `008` | `008_atomic_webhook_and_auth_hardening.sql` | `c6dd587de3349b3f2fd0b566b5f6a4f25e795f67de5bbdc4bc8cc65f8f242390` | `Migration 008: Atomic Webhook Transaction RPC, MFA Staff Hardening & Serverless State Persistence` |
| `009` | `009_bootstrap_session_and_alerts.sql` | `02004f91b08d38e99e6c4757388165688d1785d2856419d2bf85fce9aac56525` | `Migration 009: Database-Backed Admin Bootstrap, Session Revocation, Serverless Rate Limiting & Alert Resolution` |
| `010` | `010_users_column_privileges_and_guest_tokens.sql` | `b7c252a5b14d5530b26735b796751d7223684e538928b988fb530d201f3a540a` | `Migration 010: Column-Level Privileges, Sensitive-Column Trigger on public.users, and Database-Backed Single-Use Guest Checkout Token Binding` |

---

## How Migrations Are Applied in Order Exactly Once

Two complementary mechanisms ensure migrations `001` through `010` are applied in deterministic order and never re-executed or drifted:

1. **Supabase CLI (`supabase db push` / `supabase_migrations.schema_migrations`):**
   - When linked via `supabase link --project-ref <ref>`, the Supabase CLI tracks applied migration filenames in `supabase_migrations.schema_migrations` and applies only unapplied files in lexical order (`001` -> `010`).
2. **Database Ledger Table (`public.schema_migrations_ledger`):**
   - Both `scripts/verify-staging-postgres.mjs` and the SQL ledger block below maintain `public.schema_migrations_ledger(filename TEXT PRIMARY KEY, sha256 TEXT NOT NULL, applied_at TIMESTAMPTZ)`.
   - Before applying any migration, the script computes the file's SHA-256 hash, checks `public.schema_migrations_ledger`, skips files already recorded with a matching SHA-256, and aborts immediately if any previously applied file's SHA-256 differs.

---

## Path A: No Production Supabase Project Exists Yet (Greenfield Production Setup)

Use **Path A** if no production Supabase database has been created yet (or if an empty project is being provisioned from scratch).

### Step A1 — Create Production Supabase Project & Configure Backups
1. In the Supabase Dashboard, create a new project (`triptolanka-production`) in the target region (e.g., `ap-south-1` Mumbai or `ap-southeast-1` Singapore for lowest latency to Sri Lanka).
2. Enable **Daily Automated Backups** (and Point-in-Time Recovery if on Pro plan) under **Database -> Backups**.
3. Record `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and the **Session Pooler** `DATABASE_URL` (port `5432`, IPv4+IPv6 compatible).

### Step A2 — Create Ledger Table & Apply Migrations `001` through `010` in Order
1. Create the migration ledger table in the Supabase SQL Editor:
   ```sql
   CREATE TABLE IF NOT EXISTS public.schema_migrations_ledger (
     filename TEXT PRIMARY KEY,
     sha256 TEXT NOT NULL,
     applied_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
   );
   ```
2. Apply migrations `001_initial_schema.sql` through `010_users_column_privileges_and_guest_tokens.sql` in exact numerical order (`001` -> `002` -> `003` -> `004` -> `005` -> `006` -> `007` -> `008` -> `009` -> `010`), followed by `supabase/seed/seed.sql` for baseline destinations, currencies, settings, and cancellation policy tiers.
3. Record the applied checksums in `public.schema_migrations_ledger`:
   ```sql
   INSERT INTO public.schema_migrations_ledger (filename, sha256) VALUES
     ('supabase/migrations/001_initial_schema.sql', '3b6439698d2e3ccdad015a93db33d054024d8934d28d118be4f25f228ac49dde'),
     ('supabase/migrations/002_blueprint_tables.sql', '3a54dc273d216c59d051d132d34702601a64f8585664ecee0659269e05575fae'),
     ('supabase/migrations/003_triggers_views_procedures.sql', 'a118dea77ef60094f3d545efaf0d67d2a11e664b793e40664544ae9e5702faa4'),
     ('supabase/migrations/004_rls_policies.sql', '4e36beab692a83ee968fd6d8d9f707ceeeee5902da50c92fefc7092184459a5f'),
     ('supabase/migrations/005_security_hardening.sql', '9a106519ecf568803ef9c6f7f30a4988f6d23ca680a1081e40f5c1da40b69392'),
     ('supabase/migrations/006_v2_marketplace.sql', '61be85674cba88a8164aa2d5c0bbec248ab4144b7a05aa6ee93e6b305a343dfe'),
     ('supabase/migrations/007_processed_webhook_events.sql', '7f6d4b9f2d945153454e100b508d0057ee3e37f38feb859d058d519783271386'),
     ('supabase/migrations/008_atomic_webhook_and_auth_hardening.sql', 'c6dd587de3349b3f2fd0b566b5f6a4f25e795f67de5bbdc4bc8cc65f8f242390'),
     ('supabase/migrations/009_bootstrap_session_and_alerts.sql', '02004f91b08d38e99e6c4757388165688d1785d2856419d2bf85fce9aac56525'),
     ('supabase/migrations/010_users_column_privileges_and_guest_tokens.sql', 'b7c252a5b14d5530b26735b796751d7223684e538928b988fb530d201f3a540a')
   ON CONFLICT (filename) DO NOTHING;
   ```

### Step A3 — Run Read-Only Inspection & Assertion Queries
1. Execute `scripts/inspect-production-schema.sql` in the SQL Editor and verify every row in Result Sets 1–5 reports `PRESENT` and Result Set 7 shows `authenticated` has `UPDATE` only on the 11 non-sensitive profile columns of `public.users`.
2. Execute the pre-deploy `DO $$ ... END $$;` assertion block from `docs/DEPLOY_RUNBOOK.md` Section 3.

### Step A4 — Bootstrap Initial ADMIN & Lock Down Bootstrap Variables
1. Deploy the production build once staging sign-off is complete.
2. Complete the one-time owner ADMIN bootstrap (`POST /api/auth/bootstrap` with verified `ADMIN_BOOTSTRAP_EMAIL` OTP), set the admin password via Supabase Auth Admin API, and enroll TOTP MFA (`POST /api/auth/mfa`) + save the 8 single-use recovery codes.
3. Immediately unset `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PHONE` from Netlify environment variables.

---

## Path B: Production Supabase Project Already Exists with Data (In-Place Upgrade)

Use **Path B** if a production Supabase project already exists and holds live or pre-seeded data.

### Step B1 — Take a Full Database Backup Before Any DDL
1. Trigger a manual snapshot in **Supabase Dashboard -> Database -> Backups** (or run `pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > triptolanka_pre_hotfix5_backup.dump`).
2. Verify the backup file or snapshot status is `COMPLETED` before proceeding.

### Step B2 — Run Read-Only Schema Inspection (`scripts/inspect-production-schema.sql`)
1. Open the Supabase SQL Editor and run `scripts/inspect-production-schema.sql` (100% read-only `SELECT` statements; performs zero writes).
2. Inspect the 8 result sets to determine which migrations (`001` through `010`) are already present:
   - **Result Set 1 (`expected_tables`):** Reports `PRESENT` or `MISSING` (and `rls_enabled`) for all 54 tables mapped to migrations `001`, `002`, `006`, `007`, `008`, `009`, and `010`.
   - **Result Set 2 (`expected_views`):** Reports `PRESENT` or `MISSING` for `tour_days`, `hotel_partner_arrivals`, and `vehicle_partner_assignments` (`003`/`005`).
   - **Result Set 3 (`expected_columns`):** Reports `PRESENT` or `MISSING` for columns added in `006` (`attractions.options_model`), `008` (`users.mfa_enabled`, `totp_secret_encrypted`, `recovery_codes_hash`), and `009` (`users.session_version`, `mfa_enrollment_token_hash`, `mfa_enrollment_token_expires_at`, `payment_mismatch_alerts.resolution_*`).
   - **Result Set 4 (`expected_functions`):** Reports `PRESENT` or `MISSING` for all 16 functions/RPCs (`003`–`010`).
   - **Result Set 5 (`expected_triggers`):** Reports `PRESENT` or `MISSING` for all 6 triggers (`003`, `005`, `010`).
   - **Result Set 6 (`pg_policies`):** Lists all active RLS policies in `public`.
   - **Result Set 7 (`column_privileges` on `public.users`):** Shows whether Migration `010` column-level `REVOKE UPDATE` / `GRANT UPDATE` has been applied.
   - **Result Set 8 (`ledger_table`):** Shows whether `public.schema_migrations_ledger` or `supabase_migrations.schema_migrations` exists.

### Step B3 — Compare & Apply Only Missing Migrations in Numerical Order
1. Based on the `MISSING` rows from Step B2, identify the lowest unapplied migration number $N \in \{1..10\}$.
2. Apply only the unapplied migration files from $N$ through `010` in strict ascending order in the Supabase SQL Editor. (All migrations `006`–`010` use `IF NOT EXISTS` / `CREATE OR REPLACE` / `DROP TRIGGER IF EXISTS` guards for safe idempotent execution, but must still be applied in order.)
3. Create/update `public.schema_migrations_ledger` with the SHA-256 checksums of all applied migrations `001`–`010`.

### Step B4 — Post-Migration Verification & Existing Staff MFA Check
1. Re-run `scripts/inspect-production-schema.sql` and confirm zero `MISSING` items across Result Sets 1–5.
2. Run the assertion query in `docs/DEPLOY_RUNBOOK.md` Section 3 (`Migrations 007, 008, 009, and 010 verified successfully`).
3. If `public.users` already has `ADMIN` or `WEBSITE_MANAGER` rows with `mfa_enabled = false`, those accounts will not be locked out on sign-in; instead, `POST /api/auth/session` will require a second-factor email OTP (`POST /api/auth/mfa?action=SEND_ENROLLMENT_PROOF`) to complete TOTP MFA enrollment on their next login.
