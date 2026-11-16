import { z } from "zod";

/**
 * Authoritative Environment Variable Catalog & Runtime Validator
 * (Hotfix-5 Item 1: Single Source of Truth across src/server/env.ts, .env.example, and docs/DEPLOY_RUNBOOK.md)
 */

export interface EnvCatalogEntry {
  name: string;
  required: "REQUIRED_PROD" | "CONDITIONAL_PROD" | "OPTIONAL" | "DEV_TEST_ONLY" | "PLATFORM_OR_SCRIPT";
  lifecycle: "BUILD_AND_RUNTIME" | "RUNTIME_ONLY" | "BUILD_TIME_ONLY" | "SCRIPT_ONLY";
  environments: "PROD_AND_PREVIEW" | "PROD_ONLY" | "PREVIEW_ONLY" | "DEV_TEST_ONLY";
  description: string;
}

export const ENV_VARIABLE_CATALOG: readonly EnvCatalogEntry[] = [
  // 1. Core Application & Domain Configuration
  {
    name: "NODE_ENV",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Execution mode: development, test, or production.",
  },
  {
    name: "APP_ENV",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Application environment tier ('production', 'staging', 'demo', 'development'). Required in production boot guard. Search engine indexing permitted only when APP_ENV=production and request host matches SITE_URL.",
  },
  {
    name: "MOCK_MODE",
    required: "OPTIONAL",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PREVIEW_ONLY",
    description: "Explicit mock mode selector ('true' | 'false'). Permitted only when APP_ENV is development, staging, or demo. Production boot guard REFUSES if MOCK_MODE=true.",
  },
  {
    name: "DEMO_PASSPHRASE",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PREVIEW_ONLY",
    description: "Application-level shared demo gate passphrase (never committed). Gating access in staging or demo before demo UI loads.",
  },
  {
    name: "MOCK_PAYHERE_SECRET",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PREVIEW_ONLY",
    description: "Secret used to sign mock IPNs and verify them at /api/webhooks/payhere strictly in MOCK_MODE.",
  },
  {
    name: "SITE_URL",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Server-side canonical origin URL (falls back to NEXT_PUBLIC_SITE_URL).",
  },
  {
    name: "NEXT_PUBLIC_SITE_URL",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Public canonical site URL embedded in metadata and PayHere return/notify URLs.",
  },
  {
    name: "NEXT_PUBLIC_CDN_URL",
    required: "OPTIONAL",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Verified CDN origin URL (e.g., https://cdn.example.com); empty string uses relative local assets.",
  },
  {
    name: "NEXT_PUBLIC_SUPPORT_EMAIL",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Verified customer concierge email address (required in production; must not be an example.com default).",
  },
  {
    name: "NEXT_PUBLIC_SUPPORT_PHONE",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Verified operations and emergency contact phone number (required in production).",
  },
  {
    name: "ENABLE_LOCAL_PERSISTENCE_FALLBACK",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Enables local persistence fallback in dev/test; strictly forbidden (fatal error) in production.",
  },
  {
    name: "NEXT_PUBLIC_BUILD_COMMIT_SHA",
    required: "OPTIONAL",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Git commit SHA stamped at build time into GET /api/health.",
  },
  {
    name: "NEXT_PUBLIC_BUILD_TIMESTAMP",
    required: "OPTIONAL",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "ISO-8601 UTC build timestamp stamped at build time into GET /api/health.",
  },
  {
    name: "HEALTH_INSPECT_SECRET",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PREVIEW_ONLY",
    description: "Secret token (>= 16 chars) required via x-health-inspect-token header to enable GET /api/health?inspectHeaders=1 in production/staging; remove after header check.",
  },

  // 2. Supabase PostgreSQL & Auth
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Supabase project HTTPS URL (used by server REST/Auth calls and next/image remotePatterns).",
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    required: "REQUIRED_PROD",
    lifecycle: "BUILD_AND_RUNTIME",
    environments: "PROD_AND_PREVIEW",
    description: "Supabase anonymous public API key.",
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Supabase service_role secret key for server-only RPCs and Auth Admin API.",
  },
  {
    name: "DATABASE_URL",
    required: "OPTIONAL",
    lifecycle: "SCRIPT_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Direct/pooler PostgreSQL connection string for CLI migration/verification scripts (use session pooler port 5432 if network lacks IPv6).",
  },

  // 3. Cryptographic Keys & Encryption Secrets
  {
    name: "SESSION_HMAC_SECRET",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "32+ byte HMAC-SHA256 secret for signing session cookies.",
  },
  {
    name: "GUEST_CHECKOUT_HMAC_SECRET",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Optional dedicated HMAC key for guest checkout tokens (derives domain-separated key from SESSION_HMAC_SECRET if unset).",
  },
  {
    name: "PII_ENCRYPTION_KEY",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "32+ byte AES-256-GCM secret key for encrypting passport/NIC numbers and TOTP secrets (do not rotate once data is stored).",
  },
  {
    name: "QR_HMAC_SECRET_V1",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Canonical HMAC-SHA256 secret for signing QR vouchers and A4 confirmation letters.",
  },

  // 4. Initial Admin Bootstrap & Security Alerts
  {
    name: "ADMIN_BOOTSTRAP_EMAIL",
    required: "CONDITIONAL_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Owner email required for one-time initial ADMIN bootstrap; remove after bootstrap completes.",
  },
  {
    name: "ADMIN_BOOTSTRAP_PHONE",
    required: "CONDITIONAL_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Owner phone number required for one-time initial ADMIN bootstrap; remove after bootstrap completes.",
  },
  {
    name: "ADMIN_ALERT_EMAIL",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Recipient email address for forensic and payment mismatch security alerts.",
  },

  // 5. Payment Gateway: PayHere
  {
    name: "PAYHERE_MERCHANT_ID",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "PayHere Merchant ID (Sandbox Merchant ID in preview, Live Merchant ID in production).",
  },
  {
    name: "PAYHERE_MERCHANT_SECRET",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Canonical PayHere Merchant Secret used to sign checkout hashes and verify IPN md5sig.",
  },
  {
    name: "PAYHERE_MODE",
    required: "REQUIRED_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Canonical PayHere environment selector: 'sandbox' (preview/staging) or 'live' (production). No default in production.",
  },

  // 6. Payment Gateway: Stripe (Optional International Fallback)
  {
    name: "FEATURE_STRIPE_ENABLED",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Set to 'true' to enable Stripe payment gateway.",
  },
  {
    name: "STRIPE_SECRET_KEY",
    required: "CONDITIONAL_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Required when FEATURE_STRIPE_ENABLED=true.",
  },
  {
    name: "STRIPE_WEBHOOK_SECRET",
    required: "CONDITIONAL_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Required when FEATURE_STRIPE_ENABLED=true.",
  },

  // 7. Routing & GIS Engine
  {
    name: "OSRM_BASE_URL",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "OSRM routing API base URL (defaults to https://router.project-osrm.org).",
  },
  {
    name: "ALLOW_OSRM_DEMO_SERVER",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Explicit override to permit public demo OSRM server (router.project-osrm.org) in production.",
  },

  // 8. Notifications: Email (Resend) & SMS/OTP (Twilio)
  {
    name: "RESEND_API_KEY",
    required: "CONDITIONAL_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Resend transactional email API key (required in production when PAYHERE_MODE=live and for bootstrap email OTP).",
  },
  {
    name: "EMAIL_FROM",
    required: "CONDITIONAL_PROD",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Canonical verified sender email address for Resend (required in production when PAYHERE_MODE=live).",
  },
  {
    name: "TWILIO_ACCOUNT_SID",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Optional Twilio Account SID for real production SMS OTP dispatch.",
  },
  {
    name: "TWILIO_AUTH_TOKEN",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Optional Twilio Auth Token for real production SMS OTP dispatch.",
  },
  {
    name: "TWILIO_FROM_PHONE",
    required: "OPTIONAL",
    lifecycle: "RUNTIME_ONLY",
    environments: "PROD_AND_PREVIEW",
    description: "Optional Twilio sender phone number for real production SMS OTP dispatch.",
  },

  // 9. CLI & Verification Script Guards
  {
    name: "NETLIFY_SITE_ID",
    required: "PLATFORM_OR_SCRIPT",
    lifecycle: "SCRIPT_ONLY",
    environments: "PROD_ONLY",
    description: "Required by scripts/pre-deploy-check.mjs (must equal a4815b8a-9e18-4ef2-a23f-63552905718a).",
  },
  {
    name: "STAGING_CONFIRM",
    required: "PLATFORM_OR_SCRIPT",
    lifecycle: "SCRIPT_ONLY",
    environments: "PREVIEW_ONLY",
    description: "Required by scripts/verify-staging-postgres.mjs; must match the staging Supabase project ref in DATABASE_URL.",
  },

  // 10. Local Development & Test Credential Overrides (Non-Production Only)
  {
    name: "DEV_TEST_PASSWORD",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production test password override.",
  },
  {
    name: "DEV_TEST_TOTP_SECRET",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production test TOTP secret override.",
  },
  {
    name: "DEV_TEST_OTP_CODE",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production deterministic OTP override (impossible in production).",
  },
  {
    name: "DEV_SESSION_HMAC_SECRET",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production session HMAC secret fallback.",
  },
  {
    name: "DEV_PII_ENCRYPTION_KEY",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production PII encryption key fallback.",
  },
  {
    name: "DEV_QR_HMAC_SECRET",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production QR HMAC secret fallback.",
  },
  {
    name: "DEV_OTP_HMAC_SECRET",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production OTP HMAC secret fallback.",
  },
  {
    name: "DEV_PAYHERE_SECRET",
    required: "DEV_TEST_ONLY",
    lifecycle: "RUNTIME_ONLY",
    environments: "DEV_TEST_ONLY",
    description: "Non-production PayHere sandbox secret fallback.",
  },
] as const;

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ENV: z.enum(["production", "staging", "demo", "development"]).default("development"),
  MOCK_MODE: z
    .string()
    .optional()
    .transform((val) => val === "true"),
  DEMO_PASSPHRASE: z.string().optional(),
  MOCK_PAYHERE_SECRET: z.string().optional(),
  SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  NEXT_PUBLIC_CDN_URL: z.string().optional(),
  NEXT_PUBLIC_SUPPORT_EMAIL: z.string().email().optional(),
  NEXT_PUBLIC_SUPPORT_PHONE: z.string().min(5).optional(),
  ENABLE_LOCAL_PERSISTENCE_FALLBACK: z
    .string()
    .optional()
    .transform((val) => val === "true"),
  NEXT_PUBLIC_BUILD_COMMIT_SHA: z.string().optional(),
  NEXT_PUBLIC_BUILD_TIMESTAMP: z.string().optional(),
  HEALTH_INSPECT_SECRET: z.string().optional(),

  // Cloud Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  DATABASE_URL: z.string().optional(),

  // Secrets & Signing
  SESSION_HMAC_SECRET: z.string().min(16).optional(),
  GUEST_CHECKOUT_HMAC_SECRET: z.string().min(16).optional(),
  PII_ENCRYPTION_KEY: z.string().min(16).optional(),
  QR_HMAC_SECRET_V1: z.string().min(16).optional(),

  // Admin Bootstrap (Required only for initial bootstrap; optional once admin exists)
  ADMIN_BOOTSTRAP_EMAIL: z.string().email().optional(),
  ADMIN_BOOTSTRAP_PHONE: z.string().min(7).optional(),

  // Forensic & Payment Mismatch Alert Recipient (Required in production) (FIND-05)
  ADMIN_ALERT_EMAIL: z.string().email().optional(),

  // Routing
  OSRM_BASE_URL: z.string().url().default("https://router.project-osrm.org"),
  ALLOW_OSRM_DEMO_SERVER: z.string().optional().transform((val) => val === "true"),

  // Gateways & Notifications (Canonical single names: PAYHERE_MERCHANT_SECRET, PAYHERE_MODE, EMAIL_FROM, QR_HMAC_SECRET_V1)
  PAYHERE_MERCHANT_ID: z.string().min(1).optional(),
  PAYHERE_MERCHANT_SECRET: z.string().min(1).optional(),
  PAYHERE_MODE: z.enum(["sandbox", "live"]).optional(),
  FEATURE_STRIPE_ENABLED: z
    .string()
    .optional()
    .transform((val) => val === "true"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_PHONE: z.string().optional(),

  // Script & Dev/Test Variables
  NETLIFY_SITE_ID: z.string().optional(),
  STAGING_CONFIRM: z.string().optional(),
  DEV_TEST_PASSWORD: z.string().optional(),
  DEV_TEST_TOTP_SECRET: z.string().optional(),
  DEV_TEST_OTP_CODE: z.string().optional(),
  DEV_SESSION_HMAC_SECRET: z.string().optional(),
  DEV_PII_ENCRYPTION_KEY: z.string().optional(),
  DEV_QR_HMAC_SECRET: z.string().optional(),
  DEV_OTP_HMAC_SECRET: z.string().optional(),
  DEV_PAYHERE_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

const REQUIRED_PRODUCTION_SECRETS: Array<keyof ServerEnv> = [
  "APP_ENV",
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
];

export function validateEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  const normalizedRaw = {
    ...rawEnv,
    SITE_URL: rawEnv.SITE_URL || rawEnv.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      rawEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY || rawEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };

  const parsed = serverEnvSchema.safeParse(normalizedRaw);

  if (!parsed.success) {
    console.error("❌ Environment validation error:", parsed.error.format());
    throw new Error("Invalid environment configuration.");
  }

  const env = parsed.data;

  // Set safe dev/test defaults
  if (env.NODE_ENV !== "production") {
    if (!env.PAYHERE_MODE) {
      env.PAYHERE_MODE = "sandbox";
    }
    if (!env.EMAIL_FROM) {
      env.EMAIL_FROM = "dev@localhost";
    }
  }

  // SYS-06: Deterministic local persistence fallback is IMPOSSIBLE in production
  if (env.NODE_ENV === "production" && env.ENABLE_LOCAL_PERSISTENCE_FALLBACK) {
    throw new Error(
      "FATAL SECURITY VIOLATION (SYS-06): ENABLE_LOCAL_PERSISTENCE_FALLBACK cannot be enabled in production."
    );
  }

  // MOCK_MODE Rule: Decided from APP_ENV only (development, staging, demo allowed; production strictly refused)
  // Note: Netlify staging deploys run with NODE_ENV=production, so NODE_ENV must NOT be used to refuse MOCK_MODE!
  if (env.APP_ENV === "production" && env.MOCK_MODE) {
    throw new Error(
      "FATAL SECURITY VIOLATION (MOCK-01): MOCK_MODE cannot be enabled when APP_ENV is production. Refusing to boot."
    );
  }

  // Refuse mock/demo environment settings in production runtime or build
  if (env.APP_ENV === "production" || env.NODE_ENV === "production") {
    if (rawEnv.DEMO_PASSPHRASE && rawEnv.DEMO_PASSPHRASE.trim().length > 0) {
      throw new Error(
        "FATAL SECURITY VIOLATION (MOCK-02): DEMO_PASSPHRASE cannot be configured in production environment."
      );
    }
    if (rawEnv.MOCK_PAYHERE_SECRET && rawEnv.MOCK_PAYHERE_SECRET.trim().length > 0) {
      throw new Error(
        "FATAL SECURITY VIOLATION (MOCK-03): MOCK_PAYHERE_SECRET cannot be configured in production environment."
      );
    }
  }

  // SEC-07 & SYS-06: Refuse to boot in production runtime if any required secret or config is missing
  const isBuildPhase = rawEnv.NEXT_PHASE === "phase-production-build";
  if (env.NODE_ENV === "production" && !isBuildPhase) {
    // 1. Check baseline required production secrets
    const missingSecrets = REQUIRED_PRODUCTION_SECRETS.filter((key) => {
      const value = env[key];
      return typeof value !== "string" || value.trim().length === 0;
    });

    if (missingSecrets.length > 0) {
      throw new Error(
        `FATAL SECURITY VIOLATION (SEC-07): Refusing to boot in production with missing required secrets: ${missingSecrets.join(", ")}`
      );
    }

    // 1b. Production canonical URL must be explicitly configured with NO silent default (Item 8 boot guard)
    const canonicalSiteUrl = rawEnv.SITE_URL || rawEnv.NEXT_PUBLIC_SITE_URL;
    if (
      !canonicalSiteUrl ||
      canonicalSiteUrl.trim().length === 0 ||
      canonicalSiteUrl.includes("localhost") ||
      canonicalSiteUrl.includes("127.0.0.1")
    ) {
      throw new Error(
        "FATAL SECURITY VIOLATION (SEO-01): SITE_URL or NEXT_PUBLIC_SITE_URL must be explicitly configured in production. Falling back to default or placeholder domains is forbidden."
      );
    }

    // 1b-2. Contact email cannot use example.com in production (User Review Item 11)
    if (env.NEXT_PUBLIC_SUPPORT_EMAIL && env.NEXT_PUBLIC_SUPPORT_EMAIL.toLowerCase().includes("example.com")) {
      throw new Error(
        "FATAL CONFIGURATION ERROR (Item 11): NEXT_PUBLIC_SUPPORT_EMAIL cannot use an example.com default in production."
      );
    }

    // 1c. APP_ENV must be explicitly configured in production runtime (Item H)
    if (!rawEnv.APP_ENV || !["production", "staging", "demo", "development"].includes(rawEnv.APP_ENV)) {
      throw new Error(
        "FATAL SECURITY VIOLATION (SYS-06): APP_ENV ('production' | 'staging' | 'demo' | 'development') is strictly required in production."
      );
    }

    // 2. Production PAYHERE_MODE must be set explicitly with NO default allowed
    if (!env.PAYHERE_MODE || (env.PAYHERE_MODE !== "sandbox" && env.PAYHERE_MODE !== "live")) {
      throw new Error(
        "FATAL SECURITY VIOLATION (PAY-01): PAYHERE_MODE must be set explicitly in production to 'sandbox' or 'live'. No default is allowed."
      );
    }

    // 3. When real payments are live, email delivery credentials are required
    if (env.PAYHERE_MODE === "live") {
      if (!env.RESEND_API_KEY || env.RESEND_API_KEY.trim().length === 0) {
        throw new Error(
          "FATAL SECURITY VIOLATION (SYS-11): RESEND_API_KEY is required in production when PAYHERE_MODE is live."
        );
      }
      if (!env.EMAIL_FROM || env.EMAIL_FROM.trim().length === 0) {
        throw new Error(
          "FATAL SECURITY VIOLATION (SYS-11): EMAIL_FROM is required in production when PAYHERE_MODE is live."
        );
      }
      // Must not default to placeholder unconfirmed domains
      if (env.EMAIL_FROM.includes("concierge@triptolanka.lk") && !rawEnv.EMAIL_FROM) {
        throw new Error(
          "FATAL SECURITY VIOLATION (SYS-11): EMAIL_FROM must be explicitly configured with an owner-confirmed sending domain."
        );
      }
    }

    if (env.FEATURE_STRIPE_ENABLED && (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET)) {
      throw new Error(
        "FATAL SECURITY VIOLATION (SEC-07): FEATURE_STRIPE_ENABLED is true in production, but STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is missing."
      );
    }

    // 4. OSRM Public Demo Server Usage Prohibition (Item 5)
    // Project-OSRM terms prohibit production/commercial bulk use. Refuse router.project-osrm.org unless explicit override is provided.
    const osrmUrl = (rawEnv.OSRM_BASE_URL || env.OSRM_BASE_URL || "").toLowerCase();
    const allowDemo = rawEnv.ALLOW_OSRM_DEMO_SERVER === "true" || env.ALLOW_OSRM_DEMO_SERVER === true;
    if (osrmUrl.includes("router.project-osrm.org") && !allowDemo) {
      throw new Error(
        "FATAL CONFIGURATION ERROR (Item 5): OSRM_BASE_URL cannot use the public demo server 'router.project-osrm.org' in production without explicit ALLOW_OSRM_DEMO_SERVER=true override (Option 2 recommended: precomputed distance matrix for catalog destinations)."
      );
    }
  }

  return env;
}

export const env = validateEnv();

/**
 * Validates whether search engine crawlers are permitted to index the site (Item H).
 * Indexing is strictly permitted ONLY when APP_ENV === "production" AND the request host
 * exactly matches the canonical host of SITE_URL.
 * All staging sites, previews, local environments, or mismatched hosts fail closed to noindex.
 */
export function isSearchEngineIndexingAllowed(requestHost?: string | null): boolean {
  if (process.env.MOCK_MODE === "true") {
    return false;
  }
  const appEnv = process.env.APP_ENV;
  if (appEnv !== "production") {
    return false;
  }
  const siteUrl = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) {
    return false;
  }
  try {
    const canonicalHost = new URL(siteUrl).host.toLowerCase().split(":")[0];
    if (!requestHost) {
      return false;
    }
    const cleanReqHost = requestHost.toLowerCase().split(":")[0];
    return cleanReqHost === canonicalHost;
  } catch {
    return false;
  }
}
