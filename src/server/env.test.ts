import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { validateEnv } from "./env";

describe("Environment Validation & SYS-06 / SEC-07 Invariants", () => {
  const originalEnv = process.env;

  const validProductionEnv: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_URL: "https://pearlians.com",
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
    ADMIN_ALERT_EMAIL: "alerts@pearlians.com",
    RESEND_API_KEY: "re_mock_test_key_12345",
    EMAIL_FROM: "concierge@pearlians.com",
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
    expect(env.ENABLE_LOCAL_PERSISTENCE_FALLBACK).toBe(false);
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://exampleproject.supabase.co");
    expect(env.ADMIN_ALERT_EMAIL).toBe("alerts@pearlians.com");
  });
});
