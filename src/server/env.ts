import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  ENABLE_LOCAL_PERSISTENCE_FALLBACK: z
    .string()
    .optional()
    .transform((val) => val === "true"),

  // Cloud Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  DATABASE_URL: z.string().optional(),

  // Secrets & Signing
  PII_ENCRYPTION_KEY: z.string().min(16).optional(),
  QR_HMAC_SECRET_V1: z.string().min(16).optional(),
  SESSION_HMAC_SECRET: z.string().min(16).optional(),

  // Admin Bootstrap (Required only for initial bootstrap; optional once admin exists)
  ADMIN_BOOTSTRAP_EMAIL: z.string().email().optional(),
  ADMIN_BOOTSTRAP_PHONE: z.string().min(7).optional(),

  // Forensic & Payment Mismatch Alert Recipient (Required in production) (FIND-05)
  ADMIN_ALERT_EMAIL: z.string().email().optional(),

  // Routing
  OSRM_BASE_URL: z.string().url().default("https://router.project-osrm.org"),

  // Gateways & Notifications
  PAYHERE_MERCHANT_ID: z.string().min(1).optional(),
  PAYHERE_MERCHANT_SECRET: z.string().min(1).optional(),
  PAYHERE_SECRET: z.string().min(1).optional(),
  PAYHERE_MODE: z.enum(["sandbox", "live"]).optional(),
  FEATURE_STRIPE_ENABLED: z
    .string()
    .optional()
    .transform((val) => val === "true"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  SMS_API_KEY: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_PHONE: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

const REQUIRED_PRODUCTION_SECRETS: Array<keyof ServerEnv> = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "PII_ENCRYPTION_KEY",
  "QR_HMAC_SECRET_V1",
  "SESSION_HMAC_SECRET",
  "PAYHERE_MERCHANT_ID",
  "ADMIN_ALERT_EMAIL",
];

export function validateEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  // Normalize variable aliases
  const normalizedRaw = {
    ...rawEnv,
    SITE_URL: rawEnv.SITE_URL || rawEnv.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    PAYHERE_MERCHANT_SECRET: rawEnv.PAYHERE_MERCHANT_SECRET || rawEnv.PAYHERE_SECRET,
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

  // SEC-07 & SYS-06: Refuse to boot in production runtime if any required secret or config is missing
  const isBuildPhase = rawEnv.NEXT_PHASE === "phase-production-build";
  if (env.NODE_ENV === "production" && !isBuildPhase) {
    // 1. Check baseline required production secrets
    const missingSecrets = REQUIRED_PRODUCTION_SECRETS.filter((key) => {
      const value = env[key];
      return typeof value !== "string" || value.trim().length === 0;
    });

    if (!env.PAYHERE_MERCHANT_SECRET && !env.PAYHERE_SECRET) {
      missingSecrets.push("PAYHERE_MERCHANT_SECRET");
    }

    if (missingSecrets.length > 0) {
      throw new Error(
        `FATAL SECURITY VIOLATION (SEC-07): Refusing to boot in production with missing required secrets: ${missingSecrets.join(", ")}`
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
      if (env.EMAIL_FROM.includes("concierge@pearlians.com") && !rawEnv.EMAIL_FROM) {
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
  }

  return env;
}

export const env = validateEnv();
