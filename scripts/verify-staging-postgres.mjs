#!/usr/bin/env node
/**
 * Real PostgreSQL / Staging Database Verification Suite (Hotfix-4 Items 1, 2 & 4)
 *
 * Why this script exists:
 * Local `npm run test:db` runs on `pg-mem@3.0.14` (an in-memory SQL AST emulator), which tests
 * table DDL, CHECK/UNIQUE constraints, and view projections, but DOES NOT enforce PostgreSQL
 * `GRANT`, `REVOKE`, `SET ROLE`, `ENABLE ROW LEVEL SECURITY` / `CREATE POLICY`, PL/pgSQL RPC
 * execution, or `pg_advisory_xact_lock`.
 *
 * This script connects to a real PostgreSQL instance (`STAGING_DATABASE_URL`, e.g., a staging
 * Supabase Postgres project or local PostgreSQL 15+), applies migrations `001` through `010`,
 * and proves against the real Postgres engine:
 *   1. Parallel `claim_admin_bootstrap_tx` calls across 2 concurrent `pg.Pool` connections
 *      (`pg_advisory_xact_lock` serializes them; exactly 1 succeeds and 1 raises `ADMIN_ALREADY_EXISTS`).
 *   2. Parallel duplicate `confirm_payhere_webhook_tx` calls across 2 concurrent connections
 *      (row lock + `processed_webhook_events` idempotency; 1 confirms, 1 returns `ALREADY_PROCESSED`).
 *   3. Atomic transaction rollback on `confirm_payhere_webhook_tx` when an exception occurs midway
 *      (neither `processed_webhook_events` nor `tours` is left in a half-committed state).
 *   4. Forged UPDATE of `role`, `status`, `mfa_enabled`, and `session_version` on `public.users`
 *      by role `authenticated` (`SET LOCAL ROLE authenticated`) — MUST FAIL, while updating
 *      `full_name` succeeds.
 *   5. Serverless rate-limit RPC (`check_and_increment_rate_limit`) and deterministic cleanup
 *      function (`cleanup_expired_rate_limits`).
 *   6. Parallel `claim_guest_checkout_token_tx` race test across 2 concurrent connections for the
 *      same `guest_id` (unique constraint ensures 1 returns `claimed: true` and 1 returns
 *      `claimed: false, reason: 'GUEST_TOKEN_ALREADY_USED'`).
 *
 * Usage:
 *   STAGING_DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[STAGING-REF].supabase.co:5432/postgres" \
 *     node scripts/verify-staging-postgres.mjs
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import pg from "pg";

const { Pool } = pg;

const dbUrl = process.env.STAGING_DATABASE_URL;
if (!dbUrl) {
  console.error(
    "[FAIL] STAGING_DATABASE_URL is required.\n" +
      "Usage: STAGING_DATABASE_URL=\"postgresql://postgres:...\" node scripts/verify-staging-postgres.mjs"
  );
  process.exit(1);
}

if (/production|prod/i.test(dbUrl) && process.env.ALLOW_STAGING_SCRIPT !== "true") {
  console.error("[FAIL] Refusing to run verification tests against a URL that looks like production.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: dbUrl,
  max: 5,
});

export const MIGRATION_FILES = [
  "supabase/migrations/001_initial_schema.sql",
  "supabase/migrations/002_blueprint_tables.sql",
  "supabase/migrations/003_triggers_views_procedures.sql",
  "supabase/migrations/004_rls_policies.sql",
  "supabase/migrations/005_security_hardening.sql",
  "supabase/migrations/006_v2_marketplace.sql",
  "supabase/migrations/007_processed_webhook_events.sql",
  "supabase/migrations/008_atomic_webhook_and_auth_hardening.sql",
  "supabase/migrations/009_bootstrap_session_and_alerts.sql",
  "supabase/migrations/010_users_column_privileges_and_guest_tokens.sql",
];

async function main() {
  console.log("=== PEARLIANS REAL POSTGRESQL VERIFICATION SUITE (HOTFIX-4 ITEMS 1, 2 & 4) ===");

  // 1. Apply migrations 001 to 010
  const setupClient = await pool.connect();
  try {
    await setupClient.query("CREATE EXTENSION IF NOT EXISTS pgcrypto;");
    for (const relPath of MIGRATION_FILES) {
      const fullPath = path.resolve(process.cwd(), relPath);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Missing migration file: ${relPath}`);
      }
      const sql = fs.readFileSync(fullPath, "utf-8");
      console.log(`[MIGRATION] Applying ${relPath}...`);
      await setupClient.query(sql);
    }
    console.log("[PASS] Migrations 001 through 010 applied cleanly.");

    // Clean test fixtures before running concurrency and RLS tests
    await setupClient.query(
      "DELETE FROM public.users WHERE email LIKE '%@staging-test.pearlians.com' OR role = 'ADMIN';"
    );
    await setupClient.query(
      "DELETE FROM public.admin_bootstrap_otps WHERE identifier LIKE '%@staging-test.pearlians.com';"
    );

    const rawOtp = "739204";
    const otpHash = crypto.createHash("sha256").update(rawOtp).digest("hex");
    await setupClient.query(
      `INSERT INTO public.admin_bootstrap_otps (identifier, code_hash, channel, expires_at, attempts, max_attempts, verified)
       VALUES ($1, $2, 'EMAIL', NOW() + INTERVAL '10 minutes', 0, 5, false)`,
      ["email:bootstrap@staging-test.pearlians.com", otpHash]
    );

    // 2. Concurrency Test 1: Parallel `claim_admin_bootstrap_tx` across 2 separate DB connections
    console.log("[TEST 1] Running parallel claim_admin_bootstrap_tx across 2 concurrent connections...");
    const [resA, resB] = await Promise.allSettled([
      pool.query("SELECT public.claim_admin_bootstrap_tx($1, $2, $3, $4, NULL) AS res", [
        "bootstrap@staging-test.pearlians.com",
        "+94771234567",
        "Staging Admin A",
        rawOtp,
      ]),
      pool.query("SELECT public.claim_admin_bootstrap_tx($1, $2, $3, $4, NULL) AS res", [
        "bootstrap@staging-test.pearlians.com",
        "+94771234567",
        "Staging Admin B",
        rawOtp,
      ]),
    ]);

    const fulfilled = [resA, resB].filter((r) => r.status === "fulfilled");
    const rejected = [resA, resB].filter((r) => r.status === "rejected");
    const adminCountRes = await setupClient.query(
      "SELECT COUNT(*)::int AS cnt FROM public.users WHERE role = 'ADMIN'"
    );

    if (fulfilled.length !== 1 || rejected.length !== 1 || adminCountRes.rows[0].cnt !== 1) {
      throw new Error(
        `Bootstrap concurrency test failed: fulfilled=${fulfilled.length}, rejected=${rejected.length}, adminCount=${adminCountRes.rows[0].cnt}`
      );
    }
    console.log(
      `[PASS] Test 1: pg_advisory_xact_lock serialized concurrent claims (1 succeeded, 1 rejected with ${rejected[0].reason?.message}, total ADMIN rows = 1).`
    );

    // 3. Concurrency Test 2 & Rollback Test 3: `confirm_payhere_webhook_tx`
    console.log("[TEST 2 & 3] Setting up tour and payment fixtures for webhook RPC tests...");
    const customerId = crypto.randomUUID();
    const tourId = crypto.randomUUID();
    const paymentId = crypto.randomUUID();
    const orderId = `PEARL-STG-${Date.now()}`;
    const eventId = `payhere-stg-evt-${Date.now()}`;

    await setupClient.query(
      `INSERT INTO public.users (id, email, full_name, role, status, session_version)
       VALUES ($1, $2, 'Staging Customer', 'CUSTOMER', 'ACTIVE', 1)`,
      [customerId, `cust-${Date.now()}@staging-test.pearlians.com`]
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

    // Test 3 first: RPC rollback on amount mismatch / error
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
    await setupClient.query("COMMIT");
    console.log(
      "[PASS] Test 4: Forged UPDATE of role, status, mfa_enabled, and session_version by authenticated role blocked."
    );

    // 5. Rate-Limit RPC (`check_and_increment_rate_limit`) and Cleanup (`cleanup_expired_rate_limits`)
    console.log("[TEST 5] Testing check_and_increment_rate_limit and cleanup_expired_rate_limits RPCs...");
    const rlKey = `stg-rl-${Date.now()}`;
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

    // Insert an already-expired rate-limit row and verify cleanup_expired_rate_limits deletes it
    const expiredKey = `stg-rl-expired-${Date.now()}`;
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

    // 6. Parallel `claim_guest_checkout_token_tx` Race Test (Hotfix-4 Item 4)
    console.log("[TEST 6] Running parallel claim_guest_checkout_token_tx race test across 2 connections...");
    const raceGuestId = `guest-stg-race-${Date.now()}`;
    const [claimA, claimB] = await Promise.all([
      pool.query("SELECT public.claim_guest_checkout_token_tx($1, $2, 900) AS res", [
        raceGuestId,
        "PEARL-STG-RACE-A",
      ]),
      pool.query("SELECT public.claim_guest_checkout_token_tx($1, $2, 900) AS res", [
        raceGuestId,
        "PEARL-STG-RACE-B",
      ]),
    ]);
    const claims = [claimA.rows[0].res, claimB.rows[0].res];
    const winners = claims.filter((c) => c.claimed === true);
    const losers = claims.filter((c) => c.claimed === false && c.reason === "GUEST_TOKEN_ALREADY_USED");
    if (winners.length !== 1 || losers.length !== 1) {
      throw new Error(`Guest token race test failed: ${JSON.stringify(claims)}`);
    }
    console.log(
      `[PASS] Test 6: Parallel guest token claim race serialized by PRIMARY KEY (1 claimed, 1 rejected with GUEST_TOKEN_ALREADY_USED).`
    );

    console.log("=== ALL REAL POSTGRESQL VERIFICATION TESTS PASSED ===");
  } finally {
    setupClient.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[FAIL]", err);
  process.exit(1);
});
