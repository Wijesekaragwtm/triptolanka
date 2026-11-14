/**
 * Pre-Deploy Quality Gate & Safety Verification Script (Item 10, Fix 9, Hotfix-3 Item 1, Hotfix-4 Item 7, chore/staging-prep Item 1)
 *
 * Enforces:
 * 1. Target validation: --target staging | production (defaults to production)
 * 2. Active git branch must be 'main' for BOTH staging and production (unless --allow-any-branch is passed)
 * 3. Working tree must be clean with zero uncommitted changes for BOTH targets (unless --allow-dirty is passed)
 * 4. Separate expected site ID per target:
 *    - production: NETLIFY_SITE_ID must match EXPECTED_PRODUCTION_NETLIFY_SITE_ID (a4815b8a-9e18-4ef2-a23f-63552905718a)
 *    - staging: NETLIFY_SITE_ID must match STAGING_NETLIFY_SITE_ID (and strictly REFUSES production site ID collision)
 * 5. Sets NEXT_PUBLIC_BUILD_COMMIT_SHA and NEXT_PUBLIC_BUILD_TIMESTAMP for GET /api/health version stamping
 * 6. Strict ESLint with zero warnings (`npm run lint`)
 * 7. TypeScript compilation with zero errors (`npm run typecheck`)
 * 8. Unit test suite passes 100% (`npm test`)
 * 9. Database schema & trigger test suite passes 100% (`npm run test:db`)
 * 10. Production Next.js build succeeds with zero errors (`npm run build`)
 */

import { execSync } from "child_process";
import process from "process";
import { fileURLToPath } from "url";

export const EXPECTED_PRODUCTION_NETLIFY_SITE_ID = "a4815b8a-9e18-4ef2-a23f-63552905718a";
export const EXPECTED_NETLIFY_SITE_ID = EXPECTED_PRODUCTION_NETLIFY_SITE_ID; // backward-compat alias
export const TARGET_PRODUCTION = "production";
export const TARGET_STAGING = "staging";

export function evaluatePreDeploySafety(params) {
  const {
    currentBranch,
    gitStatusPorcelain,
    target = TARGET_PRODUCTION,
    netlifySiteId = process.env.NETLIFY_SITE_ID,
    expectedProductionSiteId = EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
    expectedStagingSiteId = process.env.STAGING_NETLIFY_SITE_ID || process.env.NETLIFY_STAGING_SITE_ID || "",
    allowAnyBranch = false,
    allowDirty = false,
    allowMissingSiteId = false,
  } = params;

  const branch = String(currentBranch || "").trim();
  const dirty = String(gitStatusPorcelain || "").trim();
  const siteId = String(netlifySiteId || "").trim();
  const normTarget = String(target || TARGET_PRODUCTION).toLowerCase().trim();

  if (normTarget !== TARGET_PRODUCTION && normTarget !== TARGET_STAGING) {
    return {
      ok: false,
      reason: "INVALID_TARGET",
      message: `Invalid deployment target: '${target}'. Must be '${TARGET_STAGING}' or '${TARGET_PRODUCTION}'.`,
    };
  }

  // 1. Branch check: both staging and production require 'main'
  if (branch !== "main" && !allowAnyBranch) {
    return {
      ok: false,
      reason: "WRONG_BRANCH",
      message: `Deployments must originate from 'main'. Active branch: '${branch}'.`,
    };
  }

  // 2. Working tree check: both staging and production require clean working tree
  if (dirty.length > 0 && !allowDirty) {
    return {
      ok: false,
      reason: "DIRTY_WORKING_TREE",
      message: `Working tree contains uncommitted changes:\n${dirty}`,
    };
  }

  // 3. Site ID checks per target
  if (normTarget === TARGET_PRODUCTION) {
    if (!allowMissingSiteId && siteId !== expectedProductionSiteId) {
      return {
        ok: false,
        reason: "INVALID_NETLIFY_SITE_ID",
        message: `NETLIFY_SITE_ID must match expected production site ID '${expectedProductionSiteId}'. Received: '${siteId || "(unset)"}'.`,
      };
    }
  } else if (normTarget === TARGET_STAGING) {
    // Staging deploy must NEVER touch the production site ID
    if (siteId && siteId === expectedProductionSiteId) {
      return {
        ok: false,
        reason: "TARGET_PRODUCTION_COLLISION",
        message: `CRITICAL SAFETY VIOLATION: Target is 'staging' but NETLIFY_SITE_ID matches the PRODUCTION site ID ('${expectedProductionSiteId}'). Staging deploys must never touch production.`,
      };
    }

    if (!expectedStagingSiteId && !allowMissingSiteId) {
      return {
        ok: false,
        reason: "MISSING_STAGING_SITE_ID",
        message: `Target is 'staging' but STAGING_NETLIFY_SITE_ID is unset. Provide the dedicated staging Netlify site ID in config or STAGING_NETLIFY_SITE_ID environment variable.`,
      };
    }

    if (!allowMissingSiteId && siteId !== expectedStagingSiteId) {
      return {
        ok: false,
        reason: "INVALID_NETLIFY_SITE_ID",
        message: `NETLIFY_SITE_ID must match expected staging site ID '${expectedStagingSiteId}'. Received: '${siteId || "(unset)"}'.`,
      };
    }
  }

  return {
    ok: true,
    reason: "OK",
    target: normTarget,
    message: `Branch, working tree, and NETLIFY_SITE_ID verified for target '${normTarget}'.`,
  };
}

export function runQualityGates(steps, executor = execSync, env = process.env) {
  const failedSteps = [];
  for (const step of steps) {
    console.log(`\n⏳ [CHECK] ${step.label}...`);
    try {
      executor(step.cmd, { stdio: "inherit", shell: true, env });
      console.log(`✅ [PASS] ${step.label}`);
    } catch {
      console.error(`\n❌ [FAIL] ${step.label} failed!`);
      failedSteps.push(step.label);
    }
  }

  if (failedSteps.length > 0) {
    console.error(`\n❌ [HALT] Pre-deploy verification failed on ${failedSteps.length} gate(s):`);
    for (const f of failedSteps) {
      console.error(`  - ${f}`);
    }
    return { ok: false, failedSteps, failedStep: failedSteps[0] };
  }
  return { ok: true, failedSteps: [], failedStep: null };
}

export const DEFAULT_QUALITY_GATE_STEPS = [
  { label: "Environment & boot configuration gate (MOCK-01, MOCK-02, MOCK-03)", cmd: "node scripts/check-env.mjs" },
  { label: "Privacy & secrets gate (Windows user/paths & plaintext passphrases)", cmd: "node scripts/check-privacy-and-secrets-gate.mjs" },
  { label: "Production media gate (SAMPLE & Unsplash blocking)", cmd: "node scripts/check-media-gate.mjs" },
  { label: "Mock leakage gate (zero SAMPLE watermark & zero mock banner in output)", cmd: "node scripts/check-mock-leakage-gate.mjs" },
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

  // Determine target: CLI flag --target <target> or --target=<target> or env DEPLOY_TARGET
  let target = env.DEPLOY_TARGET || TARGET_PRODUCTION;
  const targetIdx = argv.indexOf("--target");
  if (targetIdx !== -1 && argv[targetIdx + 1]) {
    target = argv[targetIdx + 1];
  } else {
    const targetArg = argv.find((a) => a.startsWith("--target="));
    if (targetArg) {
      target = targetArg.split("=")[1];
    }
  }
  target = target.toLowerCase().trim();

  console.log("\n🚀 ==================================================");
  console.log(`   TRIPTOLANKA PRE-DEPLOY QUALITY GATES (Target: ${target.toUpperCase()})`);
  console.log("==================================================\n");

  console.log("⏳ [CHECK] Checking active Git branch, working tree cleanliness, and NETLIFY_SITE_ID...");
  const currentBranch = executor("git branch --show-current", { encoding: "utf8" }).trim();
  const gitStatus = executor("git status --porcelain", { encoding: "utf8" }).trim();

  const safety = evaluatePreDeploySafety({
    currentBranch,
    gitStatusPorcelain: gitStatus,
    target,
    netlifySiteId: env.NETLIFY_SITE_ID,
    expectedProductionSiteId: env.EXPECTED_PRODUCTION_NETLIFY_SITE_ID || EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
    expectedStagingSiteId: env.STAGING_NETLIFY_SITE_ID || env.NETLIFY_STAGING_SITE_ID,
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

  console.log(`✅ [PASS] Target environment: ${target.toUpperCase()}`);
  console.log(`✅ [PASS] Git branch verified: ${currentBranch}`);
  console.log("✅ [PASS] Working tree clean.");
  console.log(`✅ [PASS] NETLIFY_SITE_ID verified: ${env.NETLIFY_SITE_ID || "(bypassed via flag)"}`);
  console.log(`✅ [PASS] Version stamp injected: commitSha=${commitSha} buildTime=${buildTime}`);

  const gateResult = runQualityGates(DEFAULT_QUALITY_GATE_STEPS, executor, env);
  if (!gateResult.ok) {
    return 1;
  }

  console.log("\n🎉 ==================================================");
  console.log(`   ALL QUALITY GATES PASSED! READY FOR ${target.toUpperCase()} DEPLOY.`);
  console.log("==================================================\n");
  return 0;
}

const isMainModule =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  const code = main();
  process.exit(code);
}
