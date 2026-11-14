/**
 * Environment Validation Boot Runner Script (Fix 1)
 *
 * Runs the authoritative validateEnv() boot validation from src/server/env.ts
 * in native Node.js (with built-in TypeScript support in Node 22.6+ / 26+).
 * Exits with 0 on valid environment, or 1 on validation error.
 */

import { validateEnv } from "../src/server/env.ts";

try {
  console.log("⏳ [CHECK:ENV] Validating runtime environment configuration against catalog...");
  const validated = validateEnv();
  console.log(`✅ [PASS:ENV] Environment configuration valid! (APP_ENV=${validated.APP_ENV}, NODE_ENV=${validated.NODE_ENV})`);
  process.exit(0);
} catch (error) {
  console.error("\n❌ [FAIL:ENV] Runtime environment boot validation failed:");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
