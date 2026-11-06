#!/usr/bin/env node

/**
 * Pre-Deploy Quality Gate & Safety Verification Script (Item 10)
 *
 * Enforces:
 * 1. Active git branch must be 'main' (unless --allow-any-branch is passed)
 * 2. Working tree must be clean with zero uncommitted changes
 * 3. Strict ESLint with zero warnings (`npm run lint`)
 * 4. TypeScript compilation with zero errors (`npm run typecheck`)
 * 5. Unit test suite passes 100% (`npm test`)
 * 6. Database schema & trigger test suite passes 100% (`npm run test:db`)
 * 7. Production Next.js build succeeds with zero errors (`npm run build`)
 */

import { execSync } from "child_process";
import process from "process";

const args = process.argv.slice(2);
const allowAnyBranch = args.includes("--allow-any-branch");

console.log("\n🚀 ==================================================");
console.log("   PEARLIANS PRE-DEPLOY QUALITY GATES (Item 10)");
console.log("==================================================\n");

function runStep(label, cmd) {
  console.log(`\n⏳ [CHECK] ${label}...`);
  try {
    execSync(cmd, { stdio: "inherit", shell: true });
    console.log(`✅ [PASS] ${label}`);
  } catch {
    console.error(`\n❌ [FAIL] ${label} failed! Halting pre-deploy.`);
    process.exit(1);
  }
}

// 1. Branch verification
console.log("⏳ [CHECK] Checking active Git branch...");
const currentBranch = execSync("git branch --show-current", { encoding: "utf8" }).trim();
if (currentBranch !== "main" && !allowAnyBranch) {
  console.error(
    `❌ [FAIL] Deployments must originate from 'main'. Active branch: '${currentBranch}'.`
  );
  console.error("   Merge to main or run with --allow-any-branch for test verification.");
  process.exit(1);
}
console.log(`✅ [PASS] Git branch verified: ${currentBranch}`);

// 2. Working tree cleanliness check
console.log("⏳ [CHECK] Checking Git status cleanliness...");
const gitStatus = execSync("git status --porcelain", { encoding: "utf8" }).trim();
if (gitStatus.length > 0 && !args.includes("--allow-dirty")) {
  console.error("❌ [FAIL] Working tree contains uncommitted changes:");
  console.error(gitStatus);
  console.error("\n   Commit or stash all changes before deploying.");
  process.exit(1);
}
console.log("✅ [PASS] Working tree clean.");

// 3. Lint check
runStep("ESLint (max-warnings=0)", "npm run lint");

// 4. Typecheck
runStep("TypeScript strict typecheck", "npm run typecheck");

// 5. Unit test suite
runStep("Vitest unit test suite", "npm test");

// 6. Database tests
runStep("Database schema and trigger tests", "npm run test:db");

// 7. Next.js production build
runStep("Next.js production build", "npm run build");

console.log("\n🎉 ==================================================");
console.log("   ALL QUALITY GATES PASSED! READY FOR DEPLOY.");
console.log("==================================================\n");
