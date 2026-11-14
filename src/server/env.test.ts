import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { validateEnv, ENV_VARIABLE_CATALOG, isSearchEngineIndexingAllowed } from "./env";
import { validateStagingTarget, MIGRATION_LEDGER } from "../../scripts/verify-staging-postgres.mjs";

describe("Environment Validation & SYS-06 / SEC-07 Invariants", () => {
  const originalEnv = process.env;

  const validProductionEnv: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    APP_ENV: "production",
    NEXT_PUBLIC_SITE_URL: "https://triptolanka.lk",
    ENABLE_LOCAL_PERSISTENCE_FALLBACK: "false",
    NEXT_PUBLIC_SUPABASE_URL: "https://exampleproject.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-placeholder-value",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-key-placeholder-value",
    PII_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef",
    QR_HMAC_SECRET_V1: "fedcba9876543210fedcba9876543210",
    SESSION_HMAC_SECRET: "session-secret-key-32bytes-secure!",
    PAYHERE_MERCHANT_ID: "1211149",
    PAYHERE_MERCHANT_SECRET: "payhere-secret-key-value",
    PAYHERE_MODE: "live",
    ADMIN_ALERT_EMAIL: "alerts@triptolanka.lk",
    RESEND_API_KEY: "re_mock_test_key_12345",
    EMAIL_FROM: "concierge@triptolanka.lk",
    NEXT_PUBLIC_SUPPORT_EMAIL: "concierge@test-domain.internal",
    NEXT_PUBLIC_SUPPORT_PHONE: "+94771234567",
    NEXT_PUBLIC_CDN_URL: "",
    ALLOW_OSRM_DEMO_SERVER: "true",
  };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("succeeds in development with local persistence fallback enabled and empty cloud keys", () => {
    process.env = {
      NODE_ENV: "development",
      ENABLE_LOCAL_PERSISTENCE_FALLBACK: "true",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    };

    const env = validateEnv();
    expect(env.NODE_ENV).toBe("development");
    expect(env.ENABLE_LOCAL_PERSISTENCE_FALLBACK).toBe(true);
  });

  it("throws FATAL error if local persistence fallback is enabled when NODE_ENV is production (SYS-06)", () => {
    process.env = {
      ...validProductionEnv,
      ENABLE_LOCAL_PERSISTENCE_FALLBACK: "true",
    };

    expect(() => validateEnv()).toThrowError(/SYS-06/);
  });

  it("throws FATAL error in production when any required secret is missing (SEC-07)", () => {
    const requiredKeys = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "PII_ENCRYPTION_KEY",
      "QR_HMAC_SECRET_V1",
      "SESSION_HMAC_SECRET",
      "PAYHERE_MERCHANT_ID",
      "PAYHERE_MERCHANT_SECRET",
      "ADMIN_ALERT_EMAIL",
      "NEXT_PUBLIC_SUPPORT_EMAIL",
      "NEXT_PUBLIC_SUPPORT_PHONE",
    ] as const;

    for (const missingKey of requiredKeys) {
      const envCopy: NodeJS.ProcessEnv = { ...validProductionEnv };
      delete envCopy[missingKey];
      expect(() => validateEnv(envCopy)).toThrowError(new RegExp(missingKey));
    }
  });

  it("throws FATAL error in production when PAYHERE_MODE is omitted or invalid (PAY-01)", () => {
    const envCopy: NodeJS.ProcessEnv = { ...validProductionEnv };
    delete envCopy.PAYHERE_MODE;
    expect(() => validateEnv(envCopy)).toThrowError(/PAYHERE_MODE must be set explicitly/);
  });

  it("throws FATAL error in production when RESEND_API_KEY or EMAIL_FROM is missing with live payments (SYS-11)", () => {
    const noResend: NodeJS.ProcessEnv = { ...validProductionEnv };
    delete noResend.RESEND_API_KEY;
    expect(() => validateEnv(noResend)).toThrowError(/RESEND_API_KEY is required/);

    const noEmailFrom: NodeJS.ProcessEnv = { ...validProductionEnv };
    delete noEmailFrom.EMAIL_FROM;
    expect(() => validateEnv(noEmailFrom)).toThrowError(/EMAIL_FROM is required/);
  });

  it("Item 11: throws FATAL error in production when NEXT_PUBLIC_SUPPORT_EMAIL uses an example.com default", () => {
    const exampleEmailEnv: NodeJS.ProcessEnv = {
      ...validProductionEnv,
      NEXT_PUBLIC_SUPPORT_EMAIL: "support@example.com",
    };
    expect(() => validateEnv(exampleEmailEnv)).toThrowError(/cannot use an example.com default in production/);
  });

  it("throws FATAL error in production when FEATURE_STRIPE_ENABLED is true without Stripe secrets", () => {
    process.env = {
      ...validProductionEnv,
      FEATURE_STRIPE_ENABLED: "true",
    };

    expect(() => validateEnv()).toThrowError(/STRIPE_SECRET_KEY/);
  });

  it("succeeds in production when local persistence fallback is disabled and all required secrets are present", () => {
    process.env = { ...validProductionEnv };

    const env = validateEnv();
    expect(env.NODE_ENV).toBe("production");
    expect(env.APP_ENV).toBe("production");
    expect(env.ENABLE_LOCAL_PERSISTENCE_FALLBACK).toBe(false);
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://exampleproject.supabase.co");
    expect(env.ADMIN_ALERT_EMAIL).toBe("alerts@triptolanka.lk");
  });

  it("Item 5: throws FATAL error in production when OSRM_BASE_URL uses demo server without explicit override", () => {
    const demoServerEnv: NodeJS.ProcessEnv = {
      ...validProductionEnv,
      OSRM_BASE_URL: "https://router.project-osrm.org",
      ALLOW_OSRM_DEMO_SERVER: "false",
    };
    expect(() => validateEnv(demoServerEnv)).toThrowError(/router\.project-osrm\.org/);

    // Permitted with explicit ALLOW_OSRM_DEMO_SERVER="true"
    const allowedEnv: NodeJS.ProcessEnv = {
      ...validProductionEnv,
      OSRM_BASE_URL: "https://router.project-osrm.org",
      ALLOW_OSRM_DEMO_SERVER: "true",
    };
    expect(() => validateEnv(allowedEnv)).not.toThrow();

    // Permitted with custom dedicated OSRM server
    const dedicatedEnv: NodeJS.ProcessEnv = {
      ...validProductionEnv,
      OSRM_BASE_URL: "https://osrm.triptolanka.internal",
      ALLOW_OSRM_DEMO_SERVER: "false",
    };
    expect(() => validateEnv(dedicatedEnv)).not.toThrow();
  });

  it("Item H: enforces explicit APP_ENV in production and search engine indexing boundaries", () => {
    // 1. Production boot guard fails if APP_ENV is missing or invalid
    const noAppEnv: NodeJS.ProcessEnv = { ...validProductionEnv };
    delete noAppEnv.APP_ENV;
    expect(() => validateEnv(noAppEnv)).toThrowError(/APP_ENV/);

    const invalidAppEnv: NodeJS.ProcessEnv = { ...validProductionEnv, APP_ENV: "invalid-tier" };
    expect(() => validateEnv(invalidAppEnv)).toThrowError();

    // 2. Search engine indexing allowed ONLY when APP_ENV=production AND request host matches canonical SITE_URL
    process.env.APP_ENV = "production";
    process.env.SITE_URL = "https://triptolanka.lk";
    expect(isSearchEngineIndexingAllowed("triptolanka.lk")).toBe(true);
    expect(isSearchEngineIndexingAllowed("triptolanka.lk:443")).toBe(true);

    // Staging deployment with --prod on Netlify still has APP_ENV=staging -> MUST NOT index
    process.env.APP_ENV = "staging";
    expect(isSearchEngineIndexingAllowed("staging.triptolanka.lk")).toBe(false);
    expect(isSearchEngineIndexingAllowed("triptolanka.lk")).toBe(false);

    // Mismatched host in production -> MUST NOT index
    process.env.APP_ENV = "production";
    expect(isSearchEngineIndexingAllowed("preview.triptolanka.lk")).toBe(false);
    expect(isSearchEngineIndexingAllowed(null)).toBe(false);
  });

  it("Hotfix-5 Item 1: enforces exact agreement across ENV_VARIABLE_CATALOG (env.ts), .env.example, and docs/DEPLOY_RUNBOOK.md", () => {
    const repoRoot = path.resolve(__dirname, "../..");
    const catalogNames = ENV_VARIABLE_CATALOG.map((e) => e.name);

    // 1. Parse .env.example variable names
    const envExampleRaw = fs.readFileSync(path.join(repoRoot, ".env.example"), "utf-8");
    const envExampleNames = envExampleRaw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith("#"))
      .map((l) => l.split("=")[0].trim());

    expect(envExampleNames).toEqual(catalogNames);

    // 2. Parse docs/DEPLOY_RUNBOOK.md table between ENV_CATALOG_TABLE_START and ENV_CATALOG_TABLE_END
    const runbookRaw = fs.readFileSync(path.join(repoRoot, "docs/DEPLOY_RUNBOOK.md"), "utf-8");
    const tableMatch = runbookRaw.match(
      /<!-- ENV_CATALOG_TABLE_START -->([\s\S]*?)<!-- ENV_CATALOG_TABLE_END -->/
    );
    expect(tableMatch).not.toBeNull();

    const tableRows = tableMatch![1]
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("| `"));

    const runbookEntries = tableRows.map((row) => {
      const cells = row
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean);
      return {
        name: cells[0].replace(/`/g, ""),
        required: cells[1].replace(/`/g, ""),
        lifecycle: cells[2].replace(/`/g, ""),
        environments: cells[3].replace(/`/g, ""),
      };
    });

    expect(runbookEntries).toEqual(
      ENV_VARIABLE_CATALOG.map((e) => ({
        name: e.name,
        required: e.required,
        lifecycle: e.lifecycle,
        environments: e.environments,
      }))
    );

    // 3. Ensure legacy duplicate alias names are absent from all three
    for (const forbiddenAlias of [
      "PAYHERE_SANDBOX",
      "PAYHERE_SECRET",
      "RESEND_FROM_EMAIL",
      "VOUCHER_SIGNING_SECRET",
      "OTP_PROVIDER",
      "TEXTLK_API_KEY",
    ]) {
      expect(catalogNames).not.toContain(forbiddenAlias);
      expect(envExampleNames).not.toContain(forbiddenAlias);
    }
  });

  it("Hotfix-5 Item 2 & 3: verifies migration checksum ledger and staging script safety guards (STAGING_CONFIRM & prod host refusal)", () => {
    const repoRoot = path.resolve(__dirname, "../..");

    // 1. Verify every migration in MIGRATION_LEDGER matches its on-disk SHA-256
    const actualFiles = fs
      .readdirSync(path.join(repoRoot, "supabase/migrations"))
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => `supabase/migrations/${f}`);
    expect(MIGRATION_LEDGER.map((m) => m.file)).toEqual(actualFiles);

    for (const entry of MIGRATION_LEDGER) {
      const rawSql = fs.readFileSync(path.join(repoRoot, entry.file), "utf-8");
      // 1. Verify LF-normalized hash matches canonical ledger
      const lfNormalized = rawSql.replace(/\r\n/g, "\n");
      const actualShaLf = crypto.createHash("sha256").update(lfNormalized).digest("hex");
      expect(actualShaLf).toBe(entry.sha256);

      // 2. Explicitly test that CRLF copy also hashes to the same canonical ledger hash when normalized
      const crlfCopy = lfNormalized.replace(/\n/g, "\r\n");
      const actualShaCrlf = crypto
        .createHash("sha256")
        .update(crlfCopy.replace(/\r\n/g, "\n"))
        .digest("hex");
      expect(actualShaCrlf).toBe(entry.sha256);
    }

    // 2. Verify validateStagingTarget safety rules
    // Missing STAGING_CONFIRM -> refuses
    expect(
      validateStagingTarget({
        NODE_ENV: "test",
        DATABASE_URL: "postgresql://postgres.stgref123:secret@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
      }).ok
    ).toBe(false);

    // STAGING_CONFIRM not present in DATABASE_URL -> refuses
    expect(
      validateStagingTarget({
        NODE_ENV: "test",
        STAGING_CONFIRM: "stgref123",
        DATABASE_URL: "postgresql://postgres.otherref999:secret@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
      }).ok
    ).toBe(false);

    // Production ref or host -> refuses even if STAGING_CONFIRM matches
    expect(
      validateStagingTarget({
        NODE_ENV: "test",
        STAGING_CONFIRM: "triptolanka-prod-ref",
        DATABASE_URL: "postgresql://postgres.triptolanka-prod-ref:secret@db.triptolanka-prod-ref.supabase.co:5432/postgres",
      }).ok
    ).toBe(false);

    // Valid staging ref present in DATABASE_URL -> succeeds and never exposes password in targetSummary
    const validTarget = validateStagingTarget({
      NODE_ENV: "test",
      STAGING_CONFIRM: "stgsubaref01",
      DATABASE_URL:
        "postgresql://postgres.stgsubaref01:TopSecretDbPass999!@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    });
    expect(validTarget.ok).toBe(true);
    expect(validTarget.targetSummary).toEqual({
      host: "aws-0-ap-south-1.pooler.supabase.com",
      port: "5432",
      database: "postgres",
      projectRef: "stgsubaref01",
    });
    expect(JSON.stringify(validTarget.targetSummary)).not.toContain("TopSecretDbPass999!");
  });
});
