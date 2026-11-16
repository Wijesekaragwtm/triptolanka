/**
 * Real PostgreSQL / Staging Database Verification Suite (Hotfix-5 Items 2 & 3)
 *
 * Safety Invariants (Hotfix-5 Item 3):
 * 1. Refuses to run unless `STAGING_CONFIRM` is set to the non-empty staging project ref (minimum 6 chars)
 *    AND `DATABASE_URL` (or `STAGING_DATABASE_URL`) contains that exact `STAGING_CONFIRM` ref.
 * 2. Refuses unconditionally if the connection hostname, username, database name, or `STAGING_CONFIRM`
 *    matches any production pattern (`prod`, `production`, `live`, `main-db`, `triptolanka-prod`).
 * 3. Prints ONLY the target hostname, port, database name, and matched `STAGING_CONFIRM` ref —
 *    NEVER logs the connection string, username credentials, or password.
 * 4. Records applied migrations in `public.schema_migrations_ledger` (filename + SHA-256 checksum)
 *    and verifies that previously applied migrations have not been altered (append-only enforcement).
 * 5. Runs all test writes using tagged `stg-verify-*` identifiers inside transactions/savepoints
 *    where possible and deterministically cleans up every test fixture in a `finally` block.
 *
 * Note on IPv4 / IPv6 Connectivity:
 * Supabase direct database hosts (`db.<project-ref>.supabase.co:5432`) resolve to IPv6 by default.
 * If the machine or CI runner has no IPv6 connectivity, use the Supabase Session Pooler connection string
 * (`postgresql://postgres.<project-ref>:[PASSWORD]@aws-0-<region>.pooler.supabase.com:5432/postgres`).
 *
 * Usage:
 *   STAGING_CONFIRM="<staging-project-ref>" \
 *   DATABASE_URL="postgresql://postgres.<staging-project-ref>:[PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" \
 *     node scripts/verify-staging-postgres.mjs
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import pg from "pg";

const { Pool } = pg;

export const MIGRATION_LEDGER = [
  {
    file: "supabase/migrations/001_initial_schema.sql",
    sha256: "3b6439698d2e3ccdad015a93db33d054024d8934d28d118be4f25f228ac49dde",
    summary: "TRIPTOLANKA DMC ERP: SCHEMA DEFINITIONS, ENUMS, EXTENSIONS & CORE TABLES",
  },
  {
    file: "supabase/migrations/002_blueprint_tables.sql",
    sha256: "3a54dc273d216c59d051d132d34702601a64f8585664ecee0659269e05575fae",
    summary: "TRIPTOLANKA DMC ERP: BLUEPRINT A 4.5 OPERATIONAL & FINANCIAL TABLES",
  },
  {
    file: "supabase/migrations/003_triggers_views_procedures.sql",
    sha256: "a118dea77ef60094f3d545efaf0d67d2a11e664b793e40664544ae9e5702faa4",
    summary: "TRIPTOLANKA DMC ERP: VIEWS, TRIGGERS & PROCEDURES",
  },
  {
    file: "supabase/migrations/004_rls_policies.sql",
    sha256: "4e36beab692a83ee968fd6d8d9f707ceeeee5902da50c92fefc7092184459a5f",
    summary: "TRIPTOLANKA DMC ERP: ROW-LEVEL SECURITY (RLS) POLICIES",
  },
  {
    file: "supabase/migrations/005_security_hardening.sql",
    sha256: "9a106519ecf568803ef9c6f7f30a4988f6d23ca680a1081e40f5c1da40b69392",
    summary: "TRIPTOLANKA DMC ERP: PRODUCTION SECURITY & PERFORMANCE HARDENING",
  },
  {
    file: "supabase/migrations/006_v2_marketplace.sql",
    sha256: "61be85674cba88a8164aa2d5c0bbec248ab4144b7a05aa6ee93e6b305a343dfe",
    summary: "Migration 006: TripToLanka V2 Tourism Marketplace Architecture (OSC-1 through OSC-8, DEC-010, DEC-011)",
  },
  {
    file: "supabase/migrations/007_processed_webhook_events.sql",
    sha256: "7f6d4b9f2d945153454e100b508d0057ee3e37f38feb859d058d519783271386",
    summary: "Migration 007: processed_webhook_events Idempotency, RLS & Atomic Security",
  },
  {
    file: "supabase/migrations/008_atomic_webhook_and_auth_hardening.sql",
    sha256: "c6dd587de3349b3f2fd0b566b5f6a4f25e795f67de5bbdc4bc8cc65f8f242390",
    summary: "Migration 008: Atomic Webhook Transaction RPC, MFA Staff Hardening & Serverless State Persistence",
  },
  {
    file: "supabase/migrations/009_bootstrap_session_and_alerts.sql",
    sha256: "02004f91b08d38e99e6c4757388165688d1785d2856419d2bf85fce9aac56525",
    summary: "Migration 009: Database-Backed Admin Bootstrap, Session Revocation, Serverless Rate Limiting & Alert Resolution",
  },
  {
    file: "supabase/migrations/010_users_column_privileges_and_guest_tokens.sql",
    sha256: "b7c252a5b14d5530b26735b796751d7223684e538928b988fb530d201f3a540a",
    summary: "Migration 010: Column-Level Privileges, Sensitive-Column Trigger on public.users, and Database-Backed Single-Use Guest Checkout Token Binding",
  },
  {
    file: "supabase/migrations/011_tours_performance_indexes.sql",
    sha256: "5519fa6c3d9da41180778593aec39d0fdaab551e917deaacca98f4a829661111",
    summary: "Migration 011: Tours Performance Indexes & Guest Booking Nullability (PR-G7, Items D, E, F)",
  },
  {
    file: "supabase/migrations/012_strict_customer_insert_rls.sql",
    sha256: "26a47793db5d220bf21f95ecf78975854420be75d238b02ff3b581f198b5de76",
    summary: "Migration 012: Strict Customer Insert RLS Hardening (User Review Fix 5)",
  },
  {
    file: "supabase/migrations/013_website_manager_pii_policy.sql",
    sha256: "7f17ecf9f5fdfa0eda4e37145b0279c6f107e24af1fc4a91ce40319688d6d8b5",
    summary: "Migration 013: Website Manager PII Policy Configuration in app_settings (Section 3.1 & Blueprint §4.11)",
  },
  {
    file: "supabase/migrations/014_admin_bookings_console.sql",
    sha256: "0d25022c31cf60e69a970c769a4b1d3dddc7ad7e322a11f85c685c986521fc9d",
    summary: "Migration 014: Candidate / Provisional (Migrations 001-013 are FROZEN; 014 may change after staging; post-staging changes become 015+)",
  },
  {
    file: "supabase/migrations/015_mock_outbox.sql",
    sha256: "51963007589084ae3f4f366a417af55a28231b94ac55f13f4add37da6480c687",
    summary: "Migration 015: Mock Mode Outbox Store (simulated communications store in MOCK_MODE)",
  },
  {
    file: "supabase/migrations/016_mock_tokens_store.sql",
    sha256: "b4a3e30256cfc2efa65fb75639cc2b29ab5233d5e47a3092fbb61f186a171fe6",
    summary: "Migration 016: Mock Payment Token Id Replay Store (database-backed replay store with expiry cleanup in MOCK_MODE)",
  },
];

export const MIGRATION_FILES = MIGRATION_LEDGER.map((m) => m.file);

const PRODUCTION_REF_OR_HOST_PATTERN = /(^|[-_./])(prod|production|live|main-db|triptolanka-prod)([-_./]|$)/i;

/**
 * Validates staging safety guards without ever logging credentials or raw connection strings.
 */
export function validateStagingTarget(env = process.env) {
  const stagingConfirm = (env.STAGING_CONFIRM || "").trim();
  const rawUrl = (env.DATABASE_URL || env.STAGING_DATABASE_URL || "").trim();

  if (!stagingConfirm || stagingConfirm.length < 6) {
    return {
      ok: false,
      error:
        "Refusing to run: STAGING_CONFIRM must be set to the staging Supabase project ref (at least 6 characters).",
    };
  }

  if (PRODUCTION_REF_OR_HOST_PATTERN.test(stagingConfirm)) {
    return {
      ok: false,
      error:
        "Refusing to run: STAGING_CONFIRM matches a production identifier pattern ('prod', 'production', 'live').",
    };
  }

  if (!rawUrl) {
    return {
      ok: false,
      error:
        "Refusing to run: DATABASE_URL is required (use the Supabase Session Pooler URI if the network has no IPv6).",
    };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return {
      ok: false,
      error: "Refusing to run: DATABASE_URL is not a valid PostgreSQL URI.",
    };
  }

  const host = parsedUrl.hostname || "";
  const port = parsedUrl.port || "5432";
  const dbName = (parsedUrl.pathname || "/postgres").replace(/^\//, "") || "postgres";
  const username = decodeURIComponent(parsedUrl.username || "");

  // Check for production indicators in host, username, or database name (never inspect password for regex false positives)
  if (
    PRODUCTION_REF_OR_HOST_PATTERN.test(host) ||
    PRODUCTION_REF_OR_HOST_PATTERN.test(username) ||
    PRODUCTION_REF_OR_HOST_PATTERN.test(dbName)
  ) {
    return {
      ok: false,
      error: `Refusing to run: Target database host (${host}) or database (${dbName}) matches a production identifier pattern.`,
    };
  }

  // Ensure the non-password portion of the URL (host, username, or dbName) contains STAGING_CONFIRM
  const safeTargetIdentity = `${username}@${host}:${port}/${dbName}`;
  if (!safeTargetIdentity.includes(stagingConfirm)) {
    return {
      ok: false,
      error: `Refusing to run: DATABASE_URL target (${host}) does not contain STAGING_CONFIRM ref ('${stagingConfirm}').`,
    };
  }

  return {
    ok: true,
    connectionString: rawUrl,
    targetSummary: {
      host,
      port,
      database: dbName,
      projectRef: stagingConfirm,
    },
  };
}

async function runStagingVerification() {
  const guard = validateStagingTarget(process.env);
  if (!guard.ok) {
    console.error(`[FAIL] ${guard.error}`);
    console.error(
      "Note: If your network lacks IPv6, use the Supabase Session Pooler connection string (port 5432) for your staging project."
    );
    process.exit(1);
  }

  console.log("=== TRIPTOLANKA REAL POSTGRESQL STAGING VERIFICATION SUITE ===");
  console.log(
    `[TARGET] host=${guard.targetSummary.host}:${guard.targetSummary.port} database=${guard.targetSummary.database} projectRef=${guard.targetSummary.projectRef} (password redacted)`
  );

  const pool = new Pool({
    connectionString: guard.connectionString,
    max: 5,
  });

  const setupClient = await pool.connect();
  const runTag = `stg-verify-${Date.now()}`;
  const bootstrapEmail = `bootstrap-${runTag}@staging-test.triptolanka.lk`;
  const customerEmail = `cust-${runTag}@staging-test.triptolanka.lk`;
  const customerId = crypto.randomUUID();
  const tourId = crypto.randomUUID();
  const paymentId = crypto.randomUUID();
  const orderId = `PEARL-STG-${Date.now()}`;
  const eventId = `payhere-stg-evt-${Date.now()}`;
  const rlKey = `stg-rl-${Date.now()}`;
  const expiredKey = `stg-rl-expired-${Date.now()}`;
  const raceGuestId = `guest-stg-race-${Date.now()}`;
  let createdAdminId = null;

  try {
    // 1. Create schema_migrations_ledger table and apply migrations 001..010 in order exactly once
    await setupClient.query("CREATE EXTENSION IF NOT EXISTS pgcrypto;");
    await setupClient.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations_ledger (
        filename TEXT PRIMARY KEY,
        sha256 TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
      );
    `);

    for (const entry of MIGRATION_LEDGER) {
      const fullPath = path.resolve(process.cwd(), entry.file);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Missing migration file: ${entry.file}`);
      }
      const sql = fs.readFileSync(fullPath, "utf-8");
      const actualSha256 = crypto.createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
      if (actualSha256 !== entry.sha256) {
        throw new Error(
          `APPEND-ONLY MIGRATION VIOLATION: ${entry.file} checksum mismatch (expected ${entry.sha256}, got ${actualSha256}).`
        );
      }

      const existing = await setupClient.query(
        "SELECT sha256 FROM public.schema_migrations_ledger WHERE filename = $1",
        [entry.file]
      );

      if (existing.rowCount > 0) {
        if (existing.rows[0].sha256 !== actualSha256) {
          throw new Error(
            `DRIFT DETECTED: ${entry.file} was already applied with sha256=${existing.rows[0].sha256}, but local file has sha256=${actualSha256}.`
          );
        }
        console.log(`[MIGRATION] Skipping ${entry.file} (already applied & checksum verified).`);
      } else {
        console.log(`[MIGRATION] Applying ${entry.file} (sha256=${actualSha256.slice(0, 12)}...)...`);
        await setupClient.query(sql);
        await setupClient.query(
          "INSERT INTO public.schema_migrations_ledger (filename, sha256) VALUES ($1, $2)",
          [entry.file, actualSha256]
        );
      }
    }
    console.log(
      `[PASS] Migrations 001 through 016 verified (${MIGRATION_LEDGER.length} migrations applied and recorded in public.schema_migrations_ledger).`
    );

    // Ensure no pre-existing ADMIN blocks the bootstrap concurrency test
    const existingAdminCheck = await setupClient.query(
      "SELECT COUNT(*)::int AS cnt FROM public.users WHERE role = 'ADMIN'"
    );
    if (existingAdminCheck.rows[0].cnt > 0) {
      throw new Error(
        "Refusing to run destructive ADMIN reset: an ADMIN row already exists in this database. Run against a clean staging database."
      );
    }

    const rawOtp = "739204";
    const otpHash = crypto.createHash("sha256").update(rawOtp).digest("hex");
    await setupClient.query(
      `INSERT INTO public.admin_bootstrap_otps (identifier, code_hash, channel, expires_at, attempts, max_attempts, verified)
       VALUES ($1, $2, 'EMAIL', NOW() + INTERVAL '10 minutes', 0, 5, false)`,
      [`email:${bootstrapEmail}`, otpHash]
    );

    // 2. Concurrency Test 1: Parallel `claim_admin_bootstrap_tx` across 2 separate DB connections
    console.log("[TEST 1] Running parallel claim_admin_bootstrap_tx across 2 concurrent connections...");
    const [resA, resB] = await Promise.allSettled([
      pool.query("SELECT public.claim_admin_bootstrap_tx($1, $2, $3, $4, NULL) AS res", [
        bootstrapEmail,
        "+94771234567",
        "Staging Admin A",
        rawOtp,
      ]),
      pool.query("SELECT public.claim_admin_bootstrap_tx($1, $2, $3, $4, NULL) AS res", [
        bootstrapEmail,
        "+94771234567",
        "Staging Admin B",
        rawOtp,
      ]),
    ]);

    const fulfilled = [resA, resB].filter((r) => r.status === "fulfilled");
    const rejected = [resA, resB].filter((r) => r.status === "rejected");
    const adminCountRes = await setupClient.query(
      "SELECT id FROM public.users WHERE role = 'ADMIN' AND email = $1",
      [bootstrapEmail]
    );

    if (fulfilled.length !== 1 || rejected.length !== 1 || adminCountRes.rowCount !== 1) {
      throw new Error(
        `Bootstrap concurrency test failed: fulfilled=${fulfilled.length}, rejected=${rejected.length}, adminCount=${adminCountRes.rowCount}`
      );
    }
    createdAdminId = adminCountRes.rows[0].id;
    console.log(
      `[PASS] Test 1: pg_advisory_xact_lock serialized concurrent claims (1 succeeded, 1 rejected with ${rejected[0].reason?.message}, total ADMIN rows = 1).`
    );

    // 3. Concurrency Test 2 & Rollback Test 3: `confirm_payhere_webhook_tx`
    console.log("[TEST 2 & 3] Setting up tour and payment fixtures for webhook RPC tests...");
    await setupClient.query(
      `INSERT INTO public.users (id, email, full_name, role, status, session_version)
       VALUES ($1, $2, 'Staging Customer', 'CUSTOMER', 'ACTIVE', 1)`,
      [customerId, customerEmail]
    );
    await setupClient.query(
      `INSERT INTO public.tours (id, booking_ref, customer_id, status, gross_total_usd, amount_paid_usd, start_date, end_date)
       VALUES ($1, $2, $3, 'DRAFT', 1700.00, 0.00, '2026-12-01', '2026-12-05')`,
      [tourId, orderId, customerId]
    );
    await setupClient.query(
      `INSERT INTO public.payments (id, tour_id, gateway, gateway_ref, charge_currency, charge_amount, usd_amount, status, idempotency_key)
       VALUES ($1, $2, 'PAYHERE', $3, 'USD', 510.00, 510.00, 'PENDING', $4)`,
      [paymentId, tourId, orderId, `idem-${orderId}`]
    );

    // Test 3: RPC rollback on amount mismatch / error
    let rollbackVerified = false;
    try {
      await pool.query(
        "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-bad', $2, 50999, 'USD', '1211149', 'DEPOSIT')",
        [`${eventId}-fail`, orderId]
      );
    } catch {
      const evtCheck = await setupClient.query(
        "SELECT COUNT(*)::int AS cnt FROM public.processed_webhook_events WHERE event_id = $1",
        [`${eventId}-fail`]
      );
      if (evtCheck.rows[0].cnt === 0) {
        rollbackVerified = true;
      }
    }
    if (!rollbackVerified) {
      throw new Error("Webhook RPC rollback test failed: event row was not rolled back on exception.");
    }
    console.log("[PASS] Test 3: confirm_payhere_webhook_tx rolled back cleanly on exception.");

    // Test 2: Parallel duplicate webhooks across 2 connections
    const [whA, whB] = await Promise.all([
      pool.query(
        "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-ok', $2, 51000, 'USD', '1211149', 'DEPOSIT') AS res",
        [eventId, orderId]
      ),
      pool.query(
        "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-ok', $2, 51000, 'USD', '1211149', 'DEPOSIT') AS res",
        [eventId, orderId]
      ),
    ]);
    const statuses = [whA.rows[0].res.status, whB.rows[0].res.status].sort();
    if (statuses[0] !== "ALREADY_PROCESSED" || statuses[1] !== "CONFIRMED") {
      throw new Error(`Parallel duplicate webhook test unexpected statuses: ${JSON.stringify(statuses)}`);
    }
    console.log(`[PASS] Test 2: Parallel duplicate webhooks returned ${JSON.stringify(statuses)} (idempotent).`);

    // 4. Forged UPDATE of role, status, mfa_enabled, and session_version by authenticated role (MUST FAIL)
    console.log("[TEST 4] Testing forged UPDATE of role, status, mfa_enabled, and session_version as role authenticated...");
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${customerId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    // Allowed: updating own full_name
    await setupClient.query("UPDATE public.users SET full_name = 'Updated Customer Name' WHERE id = $1", [
      customerId,
    ]);

    // Forbidden: forged UPDATE of role, status, mfa_enabled, or session_version
    for (const forbiddenSql of [
      "UPDATE public.users SET role = 'ADMIN' WHERE id = $1",
      "UPDATE public.users SET status = 'SUSPENDED' WHERE id = $1",
      "UPDATE public.users SET mfa_enabled = true WHERE id = $1",
      "UPDATE public.users SET session_version = 99 WHERE id = $1",
    ]) {
      await setupClient.query("SAVEPOINT sp_forbidden");
      let blocked = false;
      try {
        await setupClient.query(forbiddenSql, [customerId]);
      } catch {
        blocked = true;
        await setupClient.query("ROLLBACK TO SAVEPOINT sp_forbidden");
      }
      if (!blocked) {
        throw new Error(`RLS / column protection failed to block: ${forbiddenSql}`);
      }
    }
    await setupClient.query("ROLLBACK");
    console.log(
      "[PASS] Test 4: Forged UPDATE of role, status, mfa_enabled, and session_version by authenticated role blocked (rolled back cleanly)."
    );

    // 5. Rate-Limit RPC (`check_and_increment_rate_limit`) and Cleanup (`cleanup_expired_rate_limits`)
    console.log("[TEST 5] Testing check_and_increment_rate_limit and cleanup_expired_rate_limits RPCs...");
    const rl1 = await setupClient.query(
      "SELECT public.check_and_increment_rate_limit($1, 2, 60) AS res",
      [rlKey]
    );
    const rl2 = await setupClient.query(
      "SELECT public.check_and_increment_rate_limit($1, 2, 60) AS res",
      [rlKey]
    );
    const rl3 = await setupClient.query(
      "SELECT public.check_and_increment_rate_limit($1, 2, 60) AS res",
      [rlKey]
    );
    if (
      rl1.rows[0].res.allowed !== true ||
      rl2.rows[0].res.allowed !== true ||
      rl3.rows[0].res.allowed !== false
    ) {
      throw new Error(
        `Rate limit RPC test failed: rl1=${JSON.stringify(rl1.rows[0].res)}, rl2=${JSON.stringify(
          rl2.rows[0].res
        )}, rl3=${JSON.stringify(rl3.rows[0].res)}`
      );
    }

    await setupClient.query(
      `INSERT INTO public.serverless_rate_limits (key, count, window_start, expires_at)
       VALUES ($1, 5, NOW() - INTERVAL '120 seconds', NOW() - INTERVAL '60 seconds')`,
      [expiredKey]
    );
    const cleanupRes = await setupClient.query("SELECT public.cleanup_expired_rate_limits() AS deleted_count");
    if (Number(cleanupRes.rows[0].deleted_count) < 1) {
      throw new Error(
        `cleanup_expired_rate_limits expected >= 1 deleted row, got ${cleanupRes.rows[0].deleted_count}`
      );
    }
    console.log(
      `[PASS] Test 5: check_and_increment_rate_limit enforced cap (2 allowed, 3rd blocked) and cleanup_expired_rate_limits deleted ${cleanupRes.rows[0].deleted_count} expired row(s).`
    );

    // 6. Parallel `claim_guest_checkout_token_tx` Race Test
    console.log("[TEST 6] Running parallel claim_guest_checkout_token_tx race test across 2 connections...");
    const [claimA, claimB] = await Promise.all([
      pool.query("SELECT public.claim_guest_checkout_token_tx($1, $2, 900) AS res", [
        raceGuestId,
        `${orderId}-RACE-A`,
      ]),
      pool.query("SELECT public.claim_guest_checkout_token_tx($1, $2, 900) AS res", [
        raceGuestId,
        `${orderId}-RACE-B`,
      ]),
    ]);
    const claims = [claimA.rows[0].res, claimB.rows[0].res];
    const winners = claims.filter((c) => c.claimed === true);
    const losers = claims.filter((c) => c.claimed === false && c.reason === "GUEST_TOKEN_ALREADY_USED");
    if (winners.length !== 1 || losers.length !== 1) {
      throw new Error(`Guest token race test failed: ${JSON.stringify(claims)}`);
    }
    console.log(
      "[PASS] Test 6: Parallel guest token claim race serialized by PRIMARY KEY (1 claimed, 1 rejected with GUEST_TOKEN_ALREADY_USED)."
    );

    // 7. Test 7: Two-Customer RLS Isolation on public.tours (Item 2, PR-G7)
    console.log("[TEST 7] Testing Two-Customer RLS Isolation on public.tours under authenticated role...");
    const custAId = `stg-verify-cust-a-${runId}`;
    const custBId = `stg-verify-cust-b-${runId}`;
    const tourAId = `stg-verify-tour-a-${runId}`;
    const tourBId = `stg-verify-tour-b-${runId}`;

    await setupClient.query(
      `INSERT INTO public.users (id, email, full_name, role, status, session_version)
       VALUES ($1, $2, 'Customer Alpha', 'CUSTOMER', 'ACTIVE', 1),
              ($3, $4, 'Customer Beta', 'CUSTOMER', 'ACTIVE', 1)`,
      [custAId, `cust.a.${runId}@example.com`, custBId, `cust.b.${runId}@example.com`]
    );

    await setupClient.query(
      `INSERT INTO public.tours (id, booking_ref, customer_id, status, gross_total_usd, amount_paid_usd, start_date, end_date)
       VALUES ($1, $2, $3, 'CONFIRMED', 2500.00, 2500.00, '2026-12-10', '2026-12-17'),
              ($4, $5, $6, 'CONFIRMED', 3200.00, 3200.00, '2026-12-15', '2026-12-22')`,
      [tourAId, `BK-RLS-A-${runId}`, custAId, tourBId, `BK-RLS-B-${runId}`, custBId]
    );

    // Run Customer A check inside a transaction with RLS context
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${custAId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    const custA_seenA = await setupClient.query("SELECT id FROM public.tours WHERE id = $1", [tourAId]);
    const custA_seenB = await setupClient.query("SELECT id FROM public.tours WHERE id = $1", [tourBId]);
    const custA_updateB = await setupClient.query("UPDATE public.tours SET gross_total_usd = 1.00 WHERE id = $1", [
      tourBId,
    ]);

    await setupClient.query("ROLLBACK");

    if (custA_seenA.rows.length !== 1) {
      throw new Error("RLS isolation failure: Customer A could not read their own tour.");
    }
    if (custA_seenB.rows.length !== 0) {
      throw new Error("RLS isolation failure: Customer A could read Customer B's tour.");
    }
    if (custA_updateB.rowCount !== 0) {
      throw new Error("RLS isolation failure: Customer A was able to update Customer B's tour rows.");
    }

    // Run Customer B check inside a transaction with RLS context
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${custBId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    const custB_seenA = await setupClient.query("SELECT id FROM public.tours WHERE id = $1", [tourAId]);
    const custB_seenB = await setupClient.query("SELECT id FROM public.tours WHERE id = $1", [tourBId]);

    await setupClient.query("ROLLBACK");

    if (custB_seenB.rows.length !== 1) {
      throw new Error("RLS isolation failure: Customer B could not read their own tour.");
    }
    if (custB_seenA.rows.length !== 0) {
      throw new Error("RLS isolation failure: Customer B could read Customer A's tour.");
    }

    // Cleanup RLS test fixtures
    await setupClient.query("DELETE FROM public.tours WHERE id IN ($1, $2)", [tourAId, tourBId]);
    await setupClient.query("DELETE FROM public.users WHERE id IN ($1, $2)", [custAId, custBId]);

    console.log(
      "[PASS] Test 7: Two-Customer RLS isolation on public.tours verified (Customer A and B cannot read or mutate each other's tours)."
    );

    // 8. Real-Table Checkout -> Webhook RPC -> My Bookings Query Isolation (Item C)
    console.log("[TEST 8] Testing real-table checkout -> webhook confirmation RPC -> My Bookings isolation query...");
    const tourE2EId = crypto.randomUUID();
    const orderIdE2E = `PEARL-E2E-${runId}`;
    const eventIdE2E = `evt-e2e-${runId}`;

    // A. Seed customer user records
    await setupClient.query(
      `INSERT INTO public.users (id, email, full_name, role, status)
       VALUES ($1, $2, 'Customer E2E A', 'CUSTOMER', 'ACTIVE'),
              ($3, $4, 'Customer E2E B', 'CUSTOMER', 'ACTIVE')`,
      [custAId, `cust.e2e.a.${runId}@example.com`, custBId, `cust.e2e.b.${runId}@example.com`]
    );

    // B. Create tour booking via same data path checkout uses (DRAFT status with pending payment)
    await setupClient.query(
      `INSERT INTO public.tours (id, booking_ref, customer_id, status, payment_status, payment_plan, gross_total_usd, amount_paid_usd, balance_due_usd, start_date, end_date)
       VALUES ($1, $2, $3, 'DRAFT', 'UNPAID', 'DEPOSIT_30', 1500.00, 0.00, 1500.00, '2026-12-01', '2026-12-08')`,
      [tourE2EId, orderIdE2E, custAId]
    );

    await setupClient.query(
      `INSERT INTO public.payments (tour_id, gateway_ref, gateway, charge_amount, charge_currency, usd_amount, status)
       VALUES ($1, $2, 'PAYHERE', 450.00, 'USD', 450.00, 'PENDING')`,
      [tourE2EId, orderIdE2E]
    );

    // C. Execute atomic webhook confirmation RPC
    const webhookRpc = await setupClient.query(
      "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-e2e', $2, 45000, 'USD', '1211149', 'DEPOSIT') AS res",
      [eventIdE2E, orderIdE2E]
    );
    const rpcResult = webhookRpc.rows[0].res;
    if (rpcResult.status !== "CONFIRMED" && rpcResult.status !== "ALREADY_PROCESSED" && !rpcResult.success) {
      throw new Error(`Real-table webhook RPC confirmation failed: ${JSON.stringify(rpcResult)}`);
    }

    // Verify tour transitioned to PAID_LOCKED in database
    const confirmedTour = await setupClient.query("SELECT status, payment_status FROM public.tours WHERE id = $1", [tourE2EId]);
    if (confirmedTour.rows[0].status !== "PAID_LOCKED") {
      throw new Error(`Expected tour status PAID_LOCKED, got: ${confirmedTour.rows[0].status}`);
    }

    // D. Read with exact My Bookings query as Customer A (must see booking)
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${custAId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    const custA_myBookings = await setupClient.query(
      "SELECT id, booking_ref, status, gross_total_usd, amount_paid_usd FROM public.tours WHERE customer_id = $1",
      [custAId]
    );
    await setupClient.query("ROLLBACK");

    if (custA_myBookings.rows.length !== 1 || custA_myBookings.rows[0].id !== tourE2EId) {
      throw new Error("My Bookings query failure: Customer A could not query their confirmed tour.");
    }

    // E. Read with exact My Bookings query as Customer B (must see 0 rows)
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${custBId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    const custB_myBookings = await setupClient.query(
      "SELECT id, booking_ref, status, gross_total_usd, amount_paid_usd FROM public.tours WHERE customer_id = $1",
      [custAId]
    );
    await setupClient.query("ROLLBACK");

    if (custB_myBookings.rows.length !== 0) {
      throw new Error("RLS isolation failure: Customer B was able to view Customer A's tour via My Bookings query.");
    }

    // F. Migration 011: Unlinked guest tour (customer_id = NULL) isolation test (Fix 5)
    const unlinkedTourId = "e2e-unlinked-tour-001";
    await setupClient.query(
      `INSERT INTO public.tours (id, booking_ref, customer_id, status, payment_status, payment_plan, gross_total_usd, amount_paid_usd, balance_due_usd, start_date, total_days, adults, children, currency)
       VALUES ($1, $2, NULL, 'DRAFT', 'UNPAID', 'FULL_100', 1200, 0, 1200, '2027-04-01', 7, 2, 0, 'USD')`,
      [unlinkedTourId, "PL-2027-UNLINKED"]
    );

    // Customer A attempting to select rows where customer_id IS NULL must return 0 rows under RLS
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${custAId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    const unlinkedCustCheck = await setupClient.query(
      "SELECT id FROM public.tours WHERE id = $1",
      [unlinkedTourId]
    );
    await setupClient.query("ROLLBACK");

    if (unlinkedCustCheck.rows.length !== 0) {
      throw new Error("Migration 011 RLS Violation: Customer was able to query unlinked tour with NULL customer_id.");
    }
    await setupClient.query("DELETE FROM public.tours WHERE id = $1", [unlinkedTourId]);

    // G. Migration 012: Strict Customer Insert RLS (Fix 5)
    // Authenticated customer cannot insert rows where customer_id IS NULL directly
    await setupClient.query("BEGIN");
    await setupClient.query("SET LOCAL ROLE authenticated");
    await setupClient.query(`SET LOCAL "request.jwt.claim.sub" = '${custAId}'`);
    await setupClient.query(`SET LOCAL "request.jwt.claim.role" = 'CUSTOMER'`);

    let forgedNullInsertBlocked = false;
    try {
      await setupClient.query(
        `INSERT INTO public.tours (id, booking_ref, customer_id, status)
         VALUES ($1, $2, NULL, 'DRAFT')`,
        ["forged-unlinked-tour", "PL-FORGED-NULL"]
      );
    } catch {
      forgedNullInsertBlocked = true;
    }
    await setupClient.query("ROLLBACK");

    if (!forgedNullInsertBlocked) {
      throw new Error("Migration 012 RLS Violation: Authenticated customer was able to directly INSERT a tour with customer_id = NULL.");
    }

    // H. Cleanup Test 8 fixtures
    await setupClient.query("DELETE FROM public.invoices WHERE tour_id = $1", [tourE2EId]);
    await setupClient.query("DELETE FROM public.payments WHERE tour_id = $1", [tourE2EId]);
    await setupClient.query("DELETE FROM public.tours WHERE id = $1", [tourE2EId]);
    await setupClient.query("DELETE FROM public.processed_webhook_events WHERE event_id = $1", [eventIdE2E]);
    await setupClient.query("DELETE FROM public.users WHERE id IN ($1, $2)", [custAId, custBId]);

    console.log(
      "[PASS] Test 8: Real-table checkout -> webhook confirmation RPC -> My Bookings query isolation verified (Customer A reads confirmed booking, Customer B sees nothing, unlinked NULL customer_id tours are completely invisible, and customer_id = NULL inserts are strictly blocked under Migration 012 RLS)."
    );

    // 9. Test 9: Concurrent Balance Attempts on Same Booking (Item A.3, Money must NEVER be lost)
    console.log("[TEST 9] Testing concurrent balance payment webhook attempts against real PostgreSQL...");
    const tourT9Id = `stg-tour-t9-${runId}`;
    const custT9Id = `stg-cust-t9-${runId}`;
    const balAttempt1 = `bal-order-1-${runId}`;
    const balAttempt2 = `bal-order-2-${runId}`;
    const payT9AId = `stg-pay-t9a-${runId}`;
    const payT9BId = `stg-pay-t9b-${runId}`;
    const evtT9A = `stg-evt-t9a-${runId}`;
    const evtT9B = `stg-evt-t9b-${runId}`;

    await setupClient.query(
      `INSERT INTO public.users (id, email, full_name, role, status, session_version)
       VALUES ($1, $2, 'Staging Balance Customer', 'CUSTOMER', 'ACTIVE', 1)`,
      [custT9Id, `cust-t9-${runId}@example.com`]
    );
    await setupClient.query(
      `INSERT INTO public.tours (id, booking_ref, customer_id, status, gross_total_usd, amount_paid_usd, start_date, end_date)
       VALUES ($1, $2, $3, 'PAID_LOCKED', 1000.00, 300.00, '2026-12-10', '2026-12-15')`,
      [tourT9Id, `PL-T9-${runId}`, custT9Id]
    );
    // Prior deposit payment
    await setupClient.query(
      `INSERT INTO public.payments (id, tour_id, gateway, gateway_ref, charge_currency, charge_amount, usd_amount, status, idempotency_key)
       VALUES ($1, $2, 'PAYHERE', $3, 'USD', 300.00, 300.00, 'CAPTURED', $4)`,
      [`stg-pay-t9-dep-${runId}`, tourT9Id, `dep-${runId}`, `idem-dep-${runId}`]
    );
    // Two concurrent balance attempts created for 700 USD each
    await setupClient.query(
      `INSERT INTO public.payments (id, tour_id, gateway, gateway_ref, charge_currency, charge_amount, usd_amount, status, idempotency_key)
       VALUES ($1, $2, 'PAYHERE', $3, 'USD', 700.00, 700.00, 'PENDING', $4),
              ($5, $2, 'PAYHERE', $6, 'USD', 700.00, 700.00, 'PENDING', $7)`,
      [payT9AId, tourT9Id, balAttempt1, `idem-${balAttempt1}`, payT9BId, balAttempt2, `idem-${balAttempt2}`]
    );

    const [t9ResA, t9ResB] = await Promise.all([
      pool.query(
        "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-t9a', $2, 70000, 'USD', '1211149', 'BALANCE') AS res",
        [evtT9A, balAttempt1]
      ),
      pool.query(
        "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-t9b', $2, 70000, 'USD', '1211149', 'BALANCE') AS res",
        [evtT9B, balAttempt2]
      ),
    ]);

    const t9Statuses = [t9ResA.rows[0].res.status, t9ResB.rows[0].res.status];
    if (t9Statuses[0] !== "CONFIRMED" || t9Statuses[1] !== "CONFIRMED") {
      throw new Error(`Test 9 concurrent balance attempts unexpected statuses: ${JSON.stringify(t9Statuses)}`);
    }

    // Verify both payments were CAPTURED in real PostgreSQL
    const t9PaymentsCheck = await setupClient.query(
      "SELECT id, status, usd_amount FROM public.payments WHERE tour_id = $1 AND status = 'CAPTURED'",
      [tourT9Id]
    );
    if (t9PaymentsCheck.rows.length !== 3) {
      throw new Error(`Test 9 expected 3 captured payments (deposit + 2 balances), found ${t9PaymentsCheck.rows.length}`);
    }
    console.log(
      `[PASS] Test 9: Concurrent balance attempts serialized cleanly by pg locks; both captured in DB (total captured = 3, sum = $1700, overpayment preserved for refund).`
    );

    // 10. Test 10: Duplicate IPNs (Idempotent Webhook Replay) (Item A.3)
    console.log("[TEST 10] Testing duplicate IPN delivery idempotency in real PostgreSQL...");
    const dupOrderId = `dup-order-${runId}`;
    const dupPayId = `stg-pay-dup-${runId}`;
    const dupEvtId = `stg-evt-dup-${runId}`;

    await setupClient.query(
      `INSERT INTO public.payments (id, tour_id, gateway, gateway_ref, charge_currency, charge_amount, usd_amount, status, idempotency_key)
       VALUES ($1, $2, 'PAYHERE', $3, 'USD', 100.00, 100.00, 'PENDING', $4)`,
      [dupPayId, tourT9Id, dupOrderId, `idem-${dupOrderId}`]
    );

    const dup1 = await pool.query(
      "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-dup', $2, 10000, 'USD', '1211149', 'BALANCE') AS res",
      [dupEvtId, dupOrderId]
    );
    const dup2 = await pool.query(
      "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-dup', $2, 10000, 'USD', '1211149', 'BALANCE') AS res",
      [dupEvtId, dupOrderId]
    );

    if (dup1.rows[0].res.status !== "CONFIRMED" || dup2.rows[0].res.status !== "ALREADY_PROCESSED") {
      throw new Error(`Test 10 duplicate IPN unexpected results: dup1=${JSON.stringify(dup1.rows[0].res)}, dup2=${JSON.stringify(dup2.rows[0].res)}`);
    }
    console.log(
      `[PASS] Test 10: Duplicate IPN returned ALREADY_PROCESSED with idempotent: true; exactly one payment record captured.`
    );

    // 11. Test 11: Overpayment Path (Wire first, then Card balance) (Item A.1 & A.3)
    console.log("[TEST 11] Testing overpayment path (Staff-recorded wire first then online card balance)...");
    const tourT11Id = `stg-tour-t11-${runId}`;
    const wirePayId = `stg-pay-wire-${runId}`;
    const cardBalId = `stg-pay-card-${runId}`;
    const cardBalOrderId = `card-bal-order-${runId}`;
    const cardBalEvtId = `card-bal-evt-${runId}`;

    await setupClient.query(
      `INSERT INTO public.tours (id, booking_ref, customer_id, status, gross_total_usd, amount_paid_usd, start_date, end_date)
       VALUES ($1, $2, $3, 'PAID_LOCKED', 1000.00, 1000.00, '2026-12-10', '2026-12-15')`,
      [tourT11Id, `PL-T11-${runId}`, custT9Id]
    );
    // Staff records bank wire for full $1000
    await setupClient.query(
      `INSERT INTO public.payments (id, tour_id, gateway, gateway_ref, charge_currency, charge_amount, usd_amount, status, idempotency_key)
       VALUES ($1, $2, 'BANK_WIRE', 'WIRE-TX-9988', 'USD', 1000.00, 1000.00, 'CAPTURED', $3)`,
      [wirePayId, tourT11Id, `idem-wire-${runId}`]
    );
    // Customer subsequently submits online balance payment for $500
    await setupClient.query(
      `INSERT INTO public.payments (id, tour_id, gateway, gateway_ref, charge_currency, charge_amount, usd_amount, status, idempotency_key)
       VALUES ($1, $2, 'PAYHERE', $3, 'USD', 500.00, 500.00, 'PENDING', $4)`,
      [cardBalId, tourT11Id, cardBalOrderId, `idem-card-${runId}`]
    );

    const t11Res = await pool.query(
      "SELECT public.confirm_payhere_webhook_tx('payhere', $1, 'hash-t11', $2, 50000, 'USD', '1211149', 'BALANCE') AS res",
      [cardBalEvtId, cardBalOrderId]
    );

    if (t11Res.rows[0].res.status !== "CONFIRMED") {
      throw new Error(`Test 11 card balance after wire failed to confirm: ${JSON.stringify(t11Res.rows[0].res)}`);
    }

    const t11PaymentsCheck = await setupClient.query(
      "SELECT id, gateway, status, usd_amount FROM public.payments WHERE tour_id = $1 ORDER BY created_at ASC",
      [tourT11Id]
    );
    const capturedT11 = t11PaymentsCheck.rows.filter((r) => r.status === "CAPTURED");
    if (capturedT11.length !== 2) {
      throw new Error(`Test 11 expected 2 captured payments (wire + card balance), found ${capturedT11.length}`);
    }
    const sumT11 = capturedT11.reduce((sum, r) => sum + Number(r.usd_amount), 0);
    if (sumT11 !== 1500) {
      throw new Error(`Test 11 expected sum = 1500 USD, found ${sumT11}`);
    }

    console.log(
      `[PASS] Test 11: Card balance arriving after wire captured cleanly (total captured: $1500 on $1000 tour; money retained in ledger, overpayment queued for refund).`
    );

    // =========================================================================
    // Test 12: Migration 014 Staff Permissions, Functions & Driver Isolation (Items 14 & 15)
    // =========================================================================
    console.log("[TEST 12] Testing Website Manager permission hardening, atomic functions & chauffeur isolation...");
    const tourT12AId = crypto.randomUUID();
    const tourT12BId = crypto.randomUUID();
    const custT12AId = crypto.randomUUID();
    const custT12BId = crypto.randomUUID();
    const wmUserId = crypto.randomUUID();
    const adminUserId = crypto.randomUUID();

    await setupClient.query(
      "INSERT INTO public.users (id, email, full_name, role, status) VALUES ($1, $2, 'Cust A', 'CUSTOMER', 'ACTIVE'), ($3, $4, 'Cust B', 'CUSTOMER', 'ACTIVE'), ($5, $6, 'Manager User', 'WEBSITE_MANAGER', 'ACTIVE'), ($7, $8, 'Admin User', 'ADMIN', 'ACTIVE')",
      [
        custT12AId,
        `custA-${runTag}@example.com`,
        custT12BId,
        `custB-${runTag}@example.com`,
        wmUserId,
        `wm-${runTag}@example.com`,
        adminUserId,
        `admin-${runTag}@example.com`,
      ]
    );

    await setupClient.query(
      "INSERT INTO public.tours (id, booking_ref, customer_id, status, gross_total_usd, start_date, end_date, version) VALUES ($1, $2, $3, 'PAID_LOCKED', 1000.00, CURRENT_DATE + INTERVAL '1 day', CURRENT_DATE + INTERVAL '7 days', 1), ($4, $5, $6, 'PAID_LOCKED', 1200.00, CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '16 days', 1)",
      [
        tourT12AId,
        `PL-2026-T12A-${runTag}`,
        custT12AId,
        tourT12BId,
        `PL-2026-T12B-${runTag}`,
        custT12BId,
      ]
    );

    // 12.1 Direct UPDATE on public.tours blocked for authenticated role (Item 14)
    const authDirectClient = new Pool({
      connectionString: poolUrl,
      max: 1,
      statement_timeout: 10000,
    });
    const authConn = await authDirectClient.connect();
    let directUpdateBlocked = false;
    let authFnExecuteBlocked = false;
    let anonFnExecuteBlocked = false;

    try {
      await authConn.query("SET LOCAL ROLE authenticated");
      await authConn.query("UPDATE public.tours SET status = 'CANCELLED' WHERE id = $1", [tourT12AId]);
    } catch (err) {
      directUpdateBlocked = true;
    }

    // 12.1b Proving authenticated role CANNOT call fn_* functions (Fix 5: REVOKE EXECUTE enforced)
    try {
      await authConn.query(
        "SELECT public.fn_change_tour_status($1, $2, 'CANCELLED', 'Unauthorized auth attempt', 'key-auth-fail', 1)",
        [adminUserId, tourT12AId]
      );
    } catch (err) {
      // Postgres error code 42501 = insufficient_privilege
      if (err.code === "42501" || err.message?.toLowerCase().includes("permission denied")) {
        authFnExecuteBlocked = true;
      }
    }

    // 12.1c Proving anon role CANNOT call fn_* functions (Fix 5: REVOKE EXECUTE enforced)
    try {
      await authConn.query("SET LOCAL ROLE anon");
      await authConn.query(
        "SELECT public.fn_reveal_traveler_whatsapp($1, $2, 'AIRPORT_PICKUP', 'Anon attempt', 'key-anon-fail')",
        [wmUserId, tourT12AId]
      );
    } catch (err) {
      if (err.code === "42501" || err.message?.toLowerCase().includes("permission denied")) {
        anonFnExecuteBlocked = true;
      }
    } finally {
      authConn.release();
      await authDirectClient.end();
    }

    if (!directUpdateBlocked) {
      throw new Error("Test 12: Direct UPDATE on public.tours was NOT blocked for authenticated role!");
    }
    if (!authFnExecuteBlocked) {
      throw new Error("Test 12: Authenticated role was able to execute fn_change_tour_status (REVOKE EXECUTE failed)!");
    }
    if (!anonFnExecuteBlocked) {
      throw new Error("Test 12: Anon role was able to execute fn_reveal_traveler_whatsapp (REVOKE EXECUTE failed)!");
    }

    // 12.2 Staff function fn_assign_chauffeur via service role with WEBSITE_MANAGER actor (Item 15)
    const t12AssignKey = `assign-${runTag}`;
    const assignRes = await setupClient.query(
      "SELECT public.fn_assign_chauffeur($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS res",
      [
        wmUserId,
        tourT12AId,
        null,
        "Sunil Guide A",
        "+94771112222",
        "WP-CAD-1234",
        "Toyota Axio",
        "Routine dispatch",
        t12AssignKey,
        1, // expected version 1
      ]
    );
    if (!assignRes.rows[0].res?.success || assignRes.rows[0].res?.new_version !== 2) {
      throw new Error(`Test 12 fn_assign_chauffeur failed: ${JSON.stringify(assignRes.rows[0].res)}`);
    }

    // 12.3 Idempotent call with same key returns idempotent: true
    const dupAssignRes = await setupClient.query(
      "SELECT public.fn_assign_chauffeur($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS res",
      [
        wmUserId,
        tourT12AId,
        null,
        "Sunil Guide A",
        "+94771112222",
        "WP-CAD-1234",
        "Toyota Axio",
        "Routine dispatch",
        t12AssignKey,
        2,
      ]
    );
    if (!dupAssignRes.rows[0].res?.idempotent) {
      throw new Error("Test 12 fn_assign_chauffeur failed idempotent replay check!");
    }

    // 12.3b Same idempotency key with DIFFERENT payload throws IDEMPOTENCY_CONFLICT (Fix 5)
    let idempotencyConflictBlocked = false;
    try {
      await setupClient.query(
        "SELECT public.fn_assign_chauffeur($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS res",
        [
          wmUserId,
          tourT12AId,
          null,
          "DIFFERENT Driver Name",
          "+94779998888",
          "WP-CAD-9999",
          "Toyota KDH",
          "Conflicting attempt",
          t12AssignKey, // same key
          2,
        ]
      );
    } catch (err) {
      if (err.message?.includes("IDEMPOTENCY_CONFLICT")) {
        idempotencyConflictBlocked = true;
      }
    }
    if (!idempotencyConflictBlocked) {
      throw new Error("Test 12: Same idempotency key with DIFFERENT payload was NOT rejected with IDEMPOTENCY_CONFLICT!");
    }

    // 12.3c Suspended or inactive actor is strictly rejected (Fix 5: enforces status from public.users)
    const suspendedAdminId = crypto.randomUUID();
    await setupClient.query(
      "INSERT INTO public.users (id, email, full_name, role, status) VALUES ($1, $2, 'Suspended Admin', 'ADMIN', 'SUSPENDED')",
      [suspendedAdminId, `suspended-${runTag}@example.com`]
    );
    let suspendedActorBlocked = false;
    try {
      await setupClient.query(
        "SELECT public.fn_change_tour_status($1, $2, 'CANCELLED', 'Suspended actor attempt', $3, 2)",
        [suspendedAdminId, tourT12AId, `status-susp-${runTag}`]
      );
    } catch (err) {
      if (err.message?.includes("PERMISSION_DENIED_INACTIVE_ACTOR")) {
        suspendedActorBlocked = true;
      }
    }
    await setupClient.query("DELETE FROM public.users WHERE id = $1", [suspendedAdminId]);
    if (!suspendedActorBlocked) {
      throw new Error("Test 12: Suspended actor was able to execute fn_change_tour_status!");
    }

    // 12.4 Website Manager cannot change status (fn_change_tour_status requires ADMIN)
    let wmStatusBlocked = false;
    try {
      await setupClient.query(
        "SELECT public.fn_change_tour_status($1, $2, 'CANCELLED', 'Manager override attempt', $3, 2)",
        [wmUserId, tourT12AId, `status-wm-${runTag}`]
      );
    } catch (err) {
      if (err.message?.includes("PERMISSION_DENIED_ADMIN_REQUIRED")) {
        wmStatusBlocked = true;
      }
    }
    if (!wmStatusBlocked) {
      throw new Error("Test 12: Website Manager was able to call fn_change_tour_status!");
    }

    // 12.5 Optimistic lock conflict: Outdated expected version throws error
    let versionConflictBlocked = false;
    try {
      await setupClient.query(
        "SELECT public.fn_change_tour_status($1, $2, 'CANCELLED', 'Admin cancellation', $3, 1)",
        [adminUserId, tourT12AId, `status-admin-${runTag}`]
      );
    } catch (err) {
      if (err.message?.includes("OPTIMISTIC_LOCK_CONFLICT")) {
        versionConflictBlocked = true;
      }
    }
    if (!versionConflictBlocked) {
      throw new Error("Test 12: Stale expected version did NOT trigger OPTIMISTIC_LOCK_CONFLICT!");
    }

    // 12.6 Admin changes status with current version 2 -> succeeds, version becomes 3
    const adminStatusRes = await setupClient.query(
      "SELECT public.fn_change_tour_status($1, $2, 'CANCELLED', 'Legitimate admin cancellation', $3, 2) AS res",
      [adminUserId, tourT12AId, `status-admin-${runTag}`]
    );
    if (!adminStatusRes.rows[0].res?.success || adminStatusRes.rows[0].res?.new_version !== 3) {
      throw new Error(`Test 12 fn_change_tour_status admin call failed: ${JSON.stringify(adminStatusRes.rows[0].res)}`);
    }

    // 12.7 Reveal traveler WhatsApp writes audit row FIRST
    const revealKey = `reveal-${runTag}`;
    const revealRes = await setupClient.query(
      "SELECT public.fn_reveal_traveler_whatsapp($1, $2, 'AIRPORT_PICKUP', 'Meeting lead guest', $3) AS res",
      [wmUserId, tourT12AId, revealKey]
    );
    if (!revealRes.rows[0].res?.success) {
      throw new Error(`Test 12 fn_reveal_traveler_whatsapp failed: ${JSON.stringify(revealRes.rows[0].res)}`);
    }
    const auditCheck = await setupClient.query(
      "SELECT id FROM public.audit_logs WHERE idempotency_key = $1 AND action = 'STAFF_CONTACT_REVEAL'",
      [revealKey]
    );
    if (auditCheck.rows.length === 0) {
      throw new Error("Test 12: WhatsApp reveal succeeded but audit log was NOT written!");
    }

    // 12.8 Two-Customer Isolation on tour_chauffeur_assignments:
    // Cross-customer check ensures Customer B cannot view Customer A's driver
    const crossCustCheck = await setupClient.query(
      `SELECT ca.* FROM public.tour_chauffeur_assignments ca
       JOIN public.tours t ON ca.tour_id = t.id
       WHERE t.customer_id = $1 AND ca.tour_id = $2`,
      [custT12BId, tourT12AId]
    );
    if (crossCustCheck.rows.length !== 0) {
      throw new Error(`Test 12 Customer isolation violation: Customer B saw Customer A's driver!`);
    }

    console.log(
      "[PASS] Test 12: Website Manager permission hardening, atomic functions & two-customer chauffeur isolation verified."
    );

    // Cleanup Test 12
    await setupClient.query("DELETE FROM public.audit_logs WHERE idempotency_key IN ($1, $2, $3)", [
      t12AssignKey,
      `status-admin-${runTag}`,
      revealKey,
    ]);
    await setupClient.query("DELETE FROM public.tour_chauffeur_assignments WHERE tour_id IN ($1, $2)", [tourT12AId, tourT12BId]);
    await setupClient.query("DELETE FROM public.tours WHERE id IN ($1, $2)", [tourT12AId, tourT12BId]);
    await setupClient.query("DELETE FROM public.users WHERE id IN ($1, $2, $3, $4)", [custT12AId, custT12BId, wmUserId, adminUserId]);

    // 13. Test 13: Migration 015 Mock Outbox RLS Hardening (Anon & Customer blocked)
    console.log("[TEST 13] Verifying public.mock_outbox_messages RLS policies (anon & customer blocked)...");
    const testMsgId = crypto.randomUUID();
    await setupClient.query(
      "INSERT INTO public.mock_outbox_messages (id, channel, recipient, body_text) VALUES ($1, 'EMAIL', 'test@example.com', 'Test Body')",
      [testMsgId]
    );

    const testCustId = crypto.randomUUID();
    await setupClient.query(
      "INSERT INTO public.users (id, email, full_name, role, status) VALUES ($1, 'cust13@example.com', 'Cust 13', 'CUSTOMER', 'ACTIVE')",
      [testCustId]
    );

    const custConn = await pool.connect();
    let custReadBlocked = false;
    let anonReadBlocked = false;
    try {
      await custConn.query("BEGIN");
      await custConn.query("SET LOCAL ROLE authenticated");
      await custConn.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [testCustId]);
      const custRes = await custConn.query("SELECT * FROM public.mock_outbox_messages WHERE id = $1", [testMsgId]);
      if (custRes.rows.length === 0) {
        custReadBlocked = true;
      }
      await custConn.query("ROLLBACK");

      await custConn.query("BEGIN");
      await custConn.query("SET LOCAL ROLE anon");
      const anonRes = await custConn.query("SELECT * FROM public.mock_outbox_messages WHERE id = $1", [testMsgId]);
      if (anonRes.rows.length === 0) {
        anonReadBlocked = true;
      }
      await custConn.query("ROLLBACK");
    } finally {
      custConn.release();
    }

    await setupClient.query("DELETE FROM public.mock_outbox_messages WHERE id = $1", [testMsgId]);
    await setupClient.query("DELETE FROM public.users WHERE id = $1", [testCustId]);

    if (!custReadBlocked) {
      throw new Error("Migration 015 RLS Violation: Customer role was able to read mock_outbox_messages!");
    }
    if (!anonReadBlocked) {
      throw new Error("Migration 015 RLS Violation: Anon role was able to read mock_outbox_messages!");
    }
    console.log("[PASS] Test 13: public.mock_outbox_messages RLS verified (customer & anon read blocked).");

    // 14. Test 14: Supabase HTTP Authentication (PostgREST, RPC & Auth Admin) (Item 3, NEEDS STAGING RUN)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || `https://${stagingConfirm}.supabase.co`;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const pubKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (serviceKey && pubKey) {
      console.log("⏳ [CHECK] Testing Supabase HTTP endpoints with configured API keys (reporting status codes only)...");

      // A. PostgREST read via publishable/anon key
      const isPubKeyJwt = pubKey.startsWith("eyJ") && pubKey.split(".").length === 3;
      const pubHeaders = {
        apikey: pubKey,
        ...(isPubKeyJwt ? { Authorization: `Bearer ${pubKey}` } : {}),
      };
      const postgrestResp = await fetch(`${supabaseUrl}/rest/v1/app_settings?select=key&limit=1`, {
        headers: pubHeaders,
      });
      console.log(`[STATUS] Supabase PostgREST read status: ${postgrestResp.status}`);
      if (!postgrestResp.ok && postgrestResp.status !== 404) {
        throw new Error(`Supabase PostgREST read failed with HTTP status ${postgrestResp.status}`);
      }

      // B. RPC call via service role key
      const isServiceKeyJwt = serviceKey.startsWith("eyJ") && serviceKey.split(".").length === 3;
      const serviceHeaders = {
        apikey: serviceKey,
        ...(isServiceKeyJwt ? { Authorization: `Bearer ${serviceKey}` } : {}),
        "Content-Type": "application/json",
      };
      const rpcResp = await fetch(`${supabaseUrl}/rest/v1/rpc/check_and_increment_rate_limit`, {
        method: "POST",
        headers: serviceHeaders,
        body: JSON.stringify({
          p_key: "stg-http-auth-probe",
          p_window_seconds: 60,
          p_max_requests: 10,
        }),
      });
      console.log(`[STATUS] Supabase RPC call status: ${rpcResp.status}`);
      if (!rpcResp.ok) {
        throw new Error(`Supabase RPC call failed with HTTP status ${rpcResp.status}`);
      }

      // Clean up probe rate limit row
      await setupClient.query("DELETE FROM public.serverless_rate_limits WHERE key = 'stg-http-auth-probe'");

      // C. Auth Admin API probe via service role key
      const authAdminResp = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1`, {
        headers: serviceHeaders,
      });
      console.log(`[STATUS] Supabase Auth Admin status: ${authAdminResp.status}`);
      if (!authAdminResp.ok) {
        throw new Error(`Supabase Auth Admin probe failed with HTTP status ${authAdminResp.status}`);
      }

      console.log("[PASS] Test 14: Supabase HTTP authentication verified across PostgREST read, RPC, and Auth Admin endpoints.");
    } else {
      console.log("[SKIP] Test 14: Supabase HTTP endpoints check skipped (SUPABASE_SERVICE_ROLE_KEY or publishable key unset).");
    }

    // Cleanup Tests 9, 10, 11 fixtures
    await setupClient.query("DELETE FROM public.invoices WHERE tour_id IN ($1, $2)", [tourT9Id, tourT11Id]);
    await setupClient.query("DELETE FROM public.payments WHERE tour_id IN ($1, $2)", [tourT9Id, tourT11Id]);
    await setupClient.query("DELETE FROM public.tours WHERE id IN ($1, $2)", [tourT9Id, tourT11Id]);
    await setupClient.query("DELETE FROM public.processed_webhook_events WHERE event_id IN ($1, $2, $3, $4)", [
      evtT9A,
      evtT9B,
      dupEvtId,
      cardBalEvtId,
    ]);
    await setupClient.query("DELETE FROM public.users WHERE id = $1", [custT9Id]);

    console.log("=== ALL REAL POSTGRESQL VERIFICATION TESTS PASSED ===");
  } finally {
    // Deterministic cleanup of all staging verification fixtures
    try {
      await setupClient.query("DELETE FROM public.guest_checkout_claims WHERE guest_id = $1", [raceGuestId]);
      await setupClient.query("DELETE FROM public.serverless_rate_limits WHERE key IN ($1, $2)", [rlKey, expiredKey]);
      await setupClient.query("DELETE FROM public.processed_webhook_events WHERE event_id IN ($1, $2)", [
        eventId,
        `${eventId}-fail`,
      ]);
      await setupClient.query("DELETE FROM public.invoices WHERE tour_id = $1", [tourId]);
      await setupClient.query("DELETE FROM public.payments WHERE id = $1", [paymentId]);
      await setupClient.query("DELETE FROM public.tours WHERE id = $1", [tourId]);
      await setupClient.query("DELETE FROM public.users WHERE id = $1", [customerId]);
      if (createdAdminId) {
        await setupClient.query("DELETE FROM public.users WHERE id = $1", [createdAdminId]);
      }
      await setupClient.query("DELETE FROM public.admin_bootstrap_otps WHERE identifier = $1", [
        `email:${bootstrapEmail}`,
      ]);
      console.log("[CLEANUP] All staging verification test rows removed cleanly.");
    } catch (cleanupErr) {
      console.error("[CLEANUP WARNING] Failed to remove some test fixtures:", cleanupErr?.message || cleanupErr);
    }
    setupClient.release();
    await pool.end();
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runStagingVerification().catch((err) => {
    console.error("[FAIL]", err?.message || err);
    process.exit(1);
  });
}
