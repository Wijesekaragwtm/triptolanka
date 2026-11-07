#!/usr/bin/env node

/**
 * Pre-Deploy Quality Gate & Safety Verification Script (Item 10, Fix 9)
 *
 * Enforces:
 * 1. Active git branch must be 'main' (unless --allow-any-branch is passed)
 * 2. Working tree must be clean with zero uncommitted changes (unless --allow-dirty is passed)
 * 3. Strict ESLint with zero warnings (`npm run lint`)
 * 4. TypeScript compilation with zero errors (`npm run typecheck`)
 * 5. Unit test suite passes 100% (`npm test`)
 * 6. Database schema & trigger test suite passes 100% (`npm run test:db`)
 * 7. Production Next.js build succeeds with zero errors (`npm run build`)
 */

import { execSync } from "child_process";
import process from "process";
import { fileURLToPath } from "url";

export function evaluatePreDeploySafety(params) {
  const { currentBranch, gitStatusPorcelain, allowAnyBranch = false, allowDirty = false } = params;
  const branch = String(currentBranch || "").trim();
  const dirty = String(gitStatusPorcelain || "").trim();

  if (branch !== "main" && !allowAnyBranch) {
    return {
      ok: false,
      reason: "WRONG_BRANCH",
      message: `Deployments must originate from 'main'. Active branch: '${branch}'.`,
    };
  }

  if (dirty.length > 0 && !allowDirty) {
    return {
      ok: false,
      reason: "DIRTY_WORKING_TREE",
      message: `Working tree contains uncommitted changes:\n${dirty}`,
    };
  }

  return { ok: true, reason: "OK", message: "Branch and working tree verified." };
}

export function runQualityGates(steps, executor = execSync) {
  for (const step of steps) {
    console.log(`\n⏳ [CHECK] ${step.label}...`);
    try {
      executor(step.cmd, { stdio: "inherit", shell: true });
      console.log(`✅ [PASS] ${step.label}`);
    } catch {
      console.error(`\n❌ [FAIL] ${step.label} failed! Halting pre-deploy.`);
      return { ok: false, failedStep: step.label };
    }
  }
  return { ok: true, failedStep: null };
}

export const DEFAULT_QUALITY_GATE_STEPS = [
  { label: "ESLint (max-warnings=0)", cmd: "npm run lint" },
  { label: "TypeScript strict typecheck", cmd: "npm run typecheck" },
  { label: "Vitest unit test suite", cmd: "npm test" },
  { label: "Database schema and trigger tests", cmd: "npm run test:db" },
  { label: "Next.js production build", cmd: "npm run build" },
];

export function main(argv = process.argv.slice(2), executor = execSync) {
  const allowAnyBranch = argv.includes("--allow-any-branch");
  const allowDirty = argv.includes("--allow-dirty");

  console.log("\n🚀 ==================================================");
  console.log("   PEARLIANS PRE-DEPLOY QUALITY GATES (Item 10)");
  console.log("==================================================\n");

  console.log("⏳ [CHECK] Checking active Git branch and working tree cleanliness...");
  const currentBranch = executor("git branch --show-current", { encoding: "utf8" }).trim();
  const gitStatus = executor("git status --porcelain", { encoding: "utf8" }).trim();

  const safety = evaluatePreDeploySafety({
    currentBranch,
    gitStatusPorcelain: gitStatus,
    allowAnyBranch,
    allowDirty,
  });

  if (!safety.ok) {
    console.error(`❌ [FAIL] ${safety.message}`);
    return 1;
  }

  console.log(`✅ [PASS] Git branch verified: ${currentBranch}`);
  console.log("✅ [PASS] Working tree clean.");

  const gateResult = runQualityGates(DEFAULT_QUALITY_GATE_STEPS, executor);
  if (!gateResult.ok) {
    return 1;
  }

  console.log("\n🎉 ==================================================");
  console.log("   ALL QUALITY GATES PASSED! READY FOR DEPLOY.");
  console.log("==================================================\n");
  return 0;
}

const isMainModule =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  const code = main();
  process.exit(code);
}
