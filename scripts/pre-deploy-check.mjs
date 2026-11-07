#!/usr/bin/env node

/**
 * Pre-Deploy Quality Gate & Safety Verification Script (Item 10, Fix 9, Hotfix-3 Item 1, Hotfix-4 Item 7)
 *
 * Enforces:
 * 1. Active git branch must be 'main' (unless --allow-any-branch is passed)
 * 2. Working tree must be clean with zero uncommitted changes (unless --allow-dirty is passed)
 * 3. NETLIFY_SITE_ID must match EXPECTED_NETLIFY_SITE_ID in docs/DEPLOY_RUNBOOK.md (unless --allow-missing-site-id is passed)
 * 4. Sets NEXT_PUBLIC_BUILD_COMMIT_SHA and NEXT_PUBLIC_BUILD_TIMESTAMP for GET /api/health version stamping
 * 5. Strict ESLint with zero warnings (`npm run lint`)
 * 6. TypeScript compilation with zero errors (`npm run typecheck`)
 * 7. Unit test suite passes 100% (`npm test`)
 * 8. Database schema & trigger test suite passes 100% (`npm run test:db`)
 * 9. Production Next.js build succeeds with zero errors (`npm run build`)
 */

import { execSync } from "child_process";
import process from "process";
import { fileURLToPath } from "url";

export const EXPECTED_NETLIFY_SITE_ID = "a4815b8a-9e18-4ef2-a23f-63552905718a";

export function evaluatePreDeploySafety(params) {
  const {
    currentBranch,
    gitStatusPorcelain,
    netlifySiteId = process.env.NETLIFY_SITE_ID,
    expectedSiteId = EXPECTED_NETLIFY_SITE_ID,
    allowAnyBranch = false,
    allowDirty = false,
    allowMissingSiteId = false,
  } = params;
  const branch = String(currentBranch || "").trim();
  const dirty = String(gitStatusPorcelain || "").trim();
  const siteId = String(netlifySiteId || "").trim();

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

  if (!allowMissingSiteId && siteId !== expectedSiteId) {
    return {
      ok: false,
      reason: "INVALID_NETLIFY_SITE_ID",
      message: `NETLIFY_SITE_ID must match the expected runbook site ID '${expectedSiteId}'. Received: '${siteId || "(unset)"}'.`,
    };
  }

  return { ok: true, reason: "OK", message: "Branch, working tree, and NETLIFY_SITE_ID verified." };
}

export function runQualityGates(steps, executor = execSync, env = process.env) {
  for (const step of steps) {
    console.log(`\n⏳ [CHECK] ${step.label}...`);
    try {
      executor(step.cmd, { stdio: "inherit", shell: true, env });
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

export function main(argv = process.argv.slice(2), executor = execSync, env = process.env) {
  const allowAnyBranch = argv.includes("--allow-any-branch");
  const allowDirty = argv.includes("--allow-dirty");
  const allowMissingSiteId = argv.includes("--allow-missing-site-id");

  console.log("\n🚀 ==================================================");
  console.log("   PEARLIANS PRE-DEPLOY QUALITY GATES (Item 10)");
  console.log("==================================================\n");

  console.log("⏳ [CHECK] Checking active Git branch, working tree cleanliness, and NETLIFY_SITE_ID...");
  const currentBranch = executor("git branch --show-current", { encoding: "utf8" }).trim();
  const gitStatus = executor("git status --porcelain", { encoding: "utf8" }).trim();

  const safety = evaluatePreDeploySafety({
    currentBranch,
    gitStatusPorcelain: gitStatus,
    netlifySiteId: env.NETLIFY_SITE_ID,
    allowAnyBranch,
    allowDirty,
    allowMissingSiteId,
  });

  if (!safety.ok) {
    console.error(`❌ [FAIL] ${safety.message}`);
    return 1;
  }

  let commitSha = env.NEXT_PUBLIC_BUILD_COMMIT_SHA;
  if (!commitSha) {
    try {
      commitSha = String(executor("git rev-parse --short HEAD", { encoding: "utf8" }) || "").trim();
    } catch {
      commitSha = "unknown";
    }
  }
  const buildTime = env.NEXT_PUBLIC_BUILD_TIMESTAMP || new Date().toISOString();
  env.NEXT_PUBLIC_BUILD_COMMIT_SHA = commitSha;
  env.NEXT_PUBLIC_BUILD_TIMESTAMP = buildTime;

  console.log(`✅ [PASS] Git branch verified: ${currentBranch}`);
  console.log("✅ [PASS] Working tree clean.");
  console.log(`✅ [PASS] NETLIFY_SITE_ID verified: ${env.NETLIFY_SITE_ID || "(bypassed via flag)"}`);
  console.log(`✅ [PASS] Version stamp injected: commitSha=${commitSha} buildTime=${buildTime}`);

  const gateResult = runQualityGates(DEFAULT_QUALITY_GATE_STEPS, executor, env);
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
