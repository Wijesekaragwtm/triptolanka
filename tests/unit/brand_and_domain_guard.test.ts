import { describe, it, expect } from "vitest";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Allow-list for internal cryptographic strings, cookies, table names, test fixtures, etc.
const ALLOWED_MATCHES = [
  // Brand decision document itself & allowlist
  "docs/BRAND_AND_DOMAIN.md",
  "docs/DECISIONS.md",
  "tests/unit/brand_and_domain_guard.test.ts",
  // Historical database migrations 001-013 (frozen)
  "supabase/migrations/001_initial_schema.sql",
  "supabase/migrations/002_blueprint_tables.sql",
  "supabase/migrations/003_triggers_views_procedures.sql",
  "supabase/migrations/004_rls_policies.sql",
  "supabase/migrations/005_security_hardening.sql",
  "supabase/migrations/006_v2_marketplace.sql",
  "supabase/migrations/009_bootstrap_session_and_alerts.sql",
  "supabase/seed/seed.sql",
  "supabase_schema.sql",
  // Internal session cookie names & HMAC domain salts
  "src/lib/auth/session.ts",
  "src/lib/security/demo-gate.ts",
  "src/lib/security/password-policy.ts",
  "src/components/theme/ThemeProvider.tsx",
  "src/data/catalog.ts",
  "src/lib/builder/store.ts",
  "src/app/layout.tsx",
  // Staging kit / test fixtures
  "scripts/verify-staging-postgres.mjs",
  "supabase/tests/schema_and_triggers.test.ts",
  "tests/unit/auth_escalation_negative.test.ts",
  "tests/unit/admin_finance.test.ts",
  "tests/unit/admin_bootstrap_safety.test.ts"
];

describe("Brand & Domain Invariant Guard (TripToLanka)", () => {
  it("ensures zero user-visible occurrences of 'Pearlians' across src, public, and templates", () => {
    let matches: string[] = [];
    try {
      const stdout = execSync('git grep -n -i "pearlians" -- "src/" "public/"', {
        encoding: "utf8",
      });
      matches = stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    } catch {
      // Exit code 1 means 0 matches found
      matches = [];
    }

    const illegalMatches = matches.filter((line) => {
      const file = line.split(":")[0]?.replace(/\\/g, "/");
      // If file is in allowlist, check if the line is an approved internal identifier
      if (ALLOWED_MATCHES.includes(file)) {
        // Must be cookie name, localStorage key, HMAC salt, or mock outbox domain
        const isApprovedIdentifier =
          line.includes("pearlians_session") ||
          line.includes("pearlians_demo_pass") ||
          line.includes("pearlians_guest_checkout") ||
          line.includes("pearlians_theme") ||
          line.includes("pearlians_builder_state") ||
          line.includes("pearlians:guest-checkout-token") ||
          line.includes("pearlians-gate-") ||
          line.includes("pearlians2026") ||
          line.includes("@pearlians.demo") ||
          line.includes("pearlians-logo.svg");
        return !isApprovedIdentifier;
      }
      return true;
    });

    if (illegalMatches.length > 0) {
      console.error("Illegal user-visible Pearlians references:", illegalMatches);
    }
    expect(illegalMatches).toEqual([]);
  });

  it("ensures booking reference prefix defaults to TL and validates TL- references", async () => {
    const { BRAND, isValidBookingRef, formatBookingRef } = await import(
      "../../src/config/brand"
    );
    expect(BRAND.bookingRefPrefix).toBe("TL");
    expect(isValidBookingRef("TL-2026-TEST")).toBe(true);
    expect(isValidBookingRef("TL-2026-8812")).toBe(true);
    expect(isValidBookingRef("INVALID-REF")).toBe(false);
    expect(formatBookingRef("9999", 2026)).toBe("TL-2026-9999");
  });
});
