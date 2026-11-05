import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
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

  // Routing
  OSRM_BASE_URL: z.string().url().default("https://router.project-osrm.org"),

  // Gateways & Notifications
  PAYHERE_MERCHANT_ID: z.string().min(1).optional(),
  PAYHERE_MERCHANT_SECRET: z.string().min(1).optional(),
  PAYHERE_MODE: z.enum(["sandbox", "live"]).default("sandbox"),
  FEATURE_STRIPE_ENABLED: z
    .string()
    .optional()
    .transform((val) => val === "true"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Pearlians Concierge <concierge@pearlians.com>"),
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
  "PAYHERE_MERCHANT_SECRET",
];

export function validateEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    console.error("❌ Environment validation error:", parsed.error.format());
    throw new Error("Invalid environment configuration.");
  }

  const env = parsed.data;

  // SYS-06: Deterministic local persistence fallback is IMPOSSIBLE in production
  if (env.NODE_ENV === "production" && env.ENABLE_LOCAL_PERSISTENCE_FALLBACK) {
    throw new Error(
      "FATAL SECURITY VIOLATION (SYS-06): ENABLE_LOCAL_PERSISTENCE_FALLBACK cannot be enabled in production."
    );
  }

  // SEC-07 & SYS-06: Refuse to boot in production runtime if any required secret is missing
  const isBuildPhase = rawEnv.NEXT_PHASE === "phase-production-build";
  if (env.NODE_ENV === "production" && !isBuildPhase) {
    const missingSecrets = REQUIRED_PRODUCTION_SECRETS.filter((key) => {
      const value = env[key];
      return typeof value !== "string" || value.trim().length === 0;
    });

    if (missingSecrets.length > 0) {
      throw new Error(
        `FATAL SECURITY VIOLATION (SEC-07): Refusing to boot in production with missing required secrets: ${missingSecrets.join(", ")}`
      );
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
