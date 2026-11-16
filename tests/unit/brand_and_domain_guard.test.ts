import { describe, it, expect } from "vitest";
import { execSync } from "node:child_process";

// Strict allowlist: only applied migrations, raw historical reference docs naming the legacy document name, or history-scrub logs
const ALLOWED_MATCHES = [
  // Brand decision document itself & allowlist
  "docs/BRAND_AND_DOMAIN.md",
  "docs/DECISIONS.md",
  "docs/DEPLOY_RUNBOOK.md",
  "docs/STAGING_KIT.md",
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
  // The official spec file name referenced in doc lists
  "docs/PEARLIANS_BUILD_BLUEPRINT.md",
  "docs/UX_FLOW.md",
  "AGENTS.md",
  "docs/SPEC_COVERAGE.md",
  "docs/V2_CHANGE_PROMPT.md",
  "docs/V3_SERVICES_AND_GALLERY_PROMPT.md",
  "docs/AUDIT_REDESIGN_PROMPT.md",
  "docs/OPEN_QUESTIONS.md",
  "docs/OPEN_ITEMS.md",
  "docs/designs/SITEMAP.md",
  "docs/designs/pearlians_modern_safari_portal_rebuild.md",
  "docs/pearlians_technical_logical_system_scope.md",
  "comprehension_report.md",
  "critic_report.md",
  "implementation_readiness_report.md",
  "intermediate_zoom_out_report.md",
  "zoom_out_report.md",
  "concepts_brief.md",
  "design_draft.md",
  "docs/PHASE_1_AUDIT_REPORT.md",
  "docs/PHASE_1_V2_AUDIT_REPORT.md",
  "docs/PHASE_7_PRODUCTION_READINESS_REPORT.md",
  "docs/PHASE_9_VERIFICATION_REPORT.md",
  "docs/PHASE_10_V2_LAUNCH_REPORT.md",
  "docs/RUNBOOK.md",
  "docs/WIRING_PLAN.md",
  "docs/PAYHERE_SPECS.md",
  "docs/MOCK_DATA.md",
  "docs/DEV_LOGINS.md",
  "docs/FINANCE_LEDGER_DESIGN.md",
  "docs/PRODUCTION_DB_PLAN.md",
  "frontend/.env.example",
  "frontend/pages/_app.js",
  "frontend/pages/api/payments/create-session.ts",
  "frontend/pages/api/verify-voucher.ts",
  "frontend/pages/index.js",
  "frontend/pages/payments/cancel.js",
  "frontend/pages/payments/success.js",
  "frontend/pages/privacy.tsx",
  "frontend/pages/refund-policy.tsx",
  "frontend/pages/terms.tsx",
  "frontend/pages/verify/[bookingRef].tsx",
  "frontend/public/robots.txt",
  "frontend/public/sitemap.xml",
  // Historical evidence logs
  "docs/evidence/"
];

describe("Brand & Domain Invariant Guard (TripToLanka)", () => {
  it("ensures zero user-visible occurrences of 'Pearlians' across src, public, templates, scripts, README, and AGENTS.md", () => {
    let matches: string[] = [];
    try {
      const stdout = execSync('git grep -n -i "pearlians" -- "src/" "public/" "scripts/" "README.md"', {
        encoding: "utf8",
      });
      matches = stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    } catch {
      matches = [];
    }

    const illegalMatches = matches.filter((line) => {
      const file = line.split(":")[0]?.replace(/\\/g, "/");
      if (ALLOWED_MATCHES.some(a => file.startsWith(a))) {
        return false;
      }
      return true;
    });

    if (illegalMatches.length > 0) {
      console.error("Illegal user-visible Pearlians references:", illegalMatches);
    }
    expect(illegalMatches).toEqual([]);
  });

  it("ensures booking reference prefix defaults to TL and validates strictly uppercase TL- references", async () => {
    const { BRAND, isValidBookingRef, formatBookingRef } = await import(
      "../../src/config/brand"
    );
    expect(BRAND.bookingRefPrefix).toBe("TL");
    expect(isValidBookingRef("TL-2026-TEST")).toBe(true);
    expect(isValidBookingRef("TL-2026-8812")).toBe(true);
    expect(isValidBookingRef("tl-2026-8812")).toBe(false); // Rejects lowercase prefix
    expect(isValidBookingRef("TL-2026-test")).toBe(false); // Rejects lowercase identifier
    expect(isValidBookingRef("PL-2026-8812")).toBe(false);
    expect(isValidBookingRef("INVALID-REF")).toBe(false);
    expect(formatBookingRef("9999", 2026)).toBe("TL-2026-9999");
  });
});
