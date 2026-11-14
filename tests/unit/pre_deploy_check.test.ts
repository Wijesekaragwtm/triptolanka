import { describe, it, expect, vi } from "vitest";
import {
  EXPECTED_NETLIFY_SITE_ID,
  EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
  TARGET_PRODUCTION,
  TARGET_STAGING,
  evaluatePreDeploySafety,
  runQualityGates,
  main as runPreDeployMain,
} from "../../scripts/pre-deploy-check.mjs";

describe("Pre-Deploy Script Gate & Safety Logic (Fix 9, Hotfix-3 Item 1, chore/staging-prep Item 1)", () => {
  it("fails when active branch is not main and --allow-any-branch is not passed", () => {
    const res = evaluatePreDeploySafety({
      currentBranch: "hotfix/security-hardening-3",
      gitStatusPorcelain: "",
      netlifySiteId: EXPECTED_NETLIFY_SITE_ID,
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("WRONG_BRANCH");
    expect(res.message).toContain("hotfix/security-hardening-3");
  });

  it("fails when working tree has uncommitted or untracked changes and --allow-dirty is not passed", () => {
    const res = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: " M src/middleware.ts\n?? untracked.txt",
      netlifySiteId: EXPECTED_NETLIFY_SITE_ID,
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("DIRTY_WORKING_TREE");
    expect(res.message).toContain("src/middleware.ts");
  });

  it("refuses to run for production unless NETLIFY_SITE_ID matches EXPECTED_PRODUCTION_NETLIFY_SITE_ID in the runbook", () => {
    // Missing NETLIFY_SITE_ID
    const missingSite = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_PRODUCTION,
      netlifySiteId: "",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(missingSite.ok).toBe(false);
    expect(missingSite.reason).toBe("INVALID_NETLIFY_SITE_ID");
    expect(missingSite.message).toContain(EXPECTED_PRODUCTION_NETLIFY_SITE_ID);

    // Wrong NETLIFY_SITE_ID (e.g. non-existent ad7c1880-08c5-4209-8696-ef40a361a7cf)
    const wrongSite = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_PRODUCTION,
      netlifySiteId: "ad7c1880-08c5-4209-8696-ef40a361a7cf",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(wrongSite.ok).toBe(false);
    expect(wrongSite.reason).toBe("INVALID_NETLIFY_SITE_ID");
    expect(wrongSite.message).toContain(EXPECTED_PRODUCTION_NETLIFY_SITE_ID);
  });

  it("passes production safety check only on clean main with matching production NETLIFY_SITE_ID (or explicit override flags)", () => {
    const cleanMain = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_PRODUCTION,
      netlifySiteId: EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(cleanMain.ok).toBe(true);
    expect(cleanMain.reason).toBe("OK");

    const overrideBranch = evaluatePreDeploySafety({
      currentBranch: "hotfix/security-hardening-3",
      gitStatusPorcelain: "",
      target: TARGET_PRODUCTION,
      netlifySiteId: EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
      allowAnyBranch: true,
      allowDirty: false,
    });
    expect(overrideBranch.ok).toBe(true);
  });

  it("chore/staging-prep Item 1: enforces staging target safety: prevents collision with production site ID, requires staging ID, and checks clean main", () => {
    const STAGING_ID = "stg-site-9999-4321-abcd-ef0123456789";

    // 1. Refuses if target is 'staging' but NETLIFY_SITE_ID matches production site ID!
    const collisionRes = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_STAGING,
      netlifySiteId: EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
      expectedStagingSiteId: STAGING_ID,
    });
    expect(collisionRes.ok).toBe(false);
    expect(collisionRes.reason).toBe("TARGET_PRODUCTION_COLLISION");
    expect(collisionRes.message).toContain("CRITICAL SAFETY VIOLATION");

    // 2. Refuses if target is 'staging' and STAGING_NETLIFY_SITE_ID is unset
    const missingStagingConfig = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_STAGING,
      netlifySiteId: STAGING_ID,
      expectedStagingSiteId: "",
    });
    expect(missingStagingConfig.ok).toBe(false);
    expect(missingStagingConfig.reason).toBe("MISSING_STAGING_SITE_ID");

    // 3. Refuses if NETLIFY_SITE_ID does not match expected staging site ID
    const mismatchStaging = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_STAGING,
      netlifySiteId: "wrong-staging-id",
      expectedStagingSiteId: STAGING_ID,
    });
    expect(mismatchStaging.ok).toBe(false);
    expect(mismatchStaging.reason).toBe("INVALID_NETLIFY_SITE_ID");
    expect(mismatchStaging.message).toContain(STAGING_ID);

    // 4. Refuses staging deploy on dirty tree
    const dirtyStaging = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: " M src/index.ts",
      target: TARGET_STAGING,
      netlifySiteId: STAGING_ID,
      expectedStagingSiteId: STAGING_ID,
    });
    expect(dirtyStaging.ok).toBe(false);
    expect(dirtyStaging.reason).toBe("DIRTY_WORKING_TREE");

    // 5. Refuses staging deploy on non-main branch
    const branchStaging = evaluatePreDeploySafety({
      currentBranch: "feature/test",
      gitStatusPorcelain: "",
      target: TARGET_STAGING,
      netlifySiteId: STAGING_ID,
      expectedStagingSiteId: STAGING_ID,
    });
    expect(branchStaging.ok).toBe(false);
    expect(branchStaging.reason).toBe("WRONG_BRANCH");

    // 6. Refuses unknown target
    const invalidTarget = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: "unknown-env",
      netlifySiteId: STAGING_ID,
    });
    expect(invalidTarget.ok).toBe(false);
    expect(invalidTarget.reason).toBe("INVALID_TARGET");

    // 7. Passes staging deploy on clean main with matching staging site ID
    const validStaging = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      target: TARGET_STAGING,
      netlifySiteId: STAGING_ID,
      expectedStagingSiteId: STAGING_ID,
    });
    expect(validStaging.ok).toBe(true);
    expect(validStaging.reason).toBe("OK");
    expect(validStaging.target).toBe("staging");
  });

  it("halts immediately and returns non-zero when any quality gate command fails", () => {
    const executed: string[] = [];
    const mockExecutor = vi.fn((cmd: string) => {
      executed.push(cmd);
      if (cmd === "npm test") {
        throw new Error("Vitest failed with exit code 1");
      }
      return "";
    });

    const steps = [
      { label: "Lint", cmd: "npm run lint" },
      { label: "Unit Tests", cmd: "npm test" },
      { label: "Build", cmd: "npm run build" },
    ];

    const gateRes = runQualityGates(steps, mockExecutor as any);
    // Multi-gate evaluation executes all gates and collects failed steps
    expect(gateRes.ok).toBe(false);
    expect(gateRes.failedStep).toBe("Unit Tests");
    expect(gateRes.failedSteps).toContain("Unit Tests");
    expect(executed).toEqual(["npm run lint", "npm test", "npm run build"]);
  });

  it("main() returns exit code 1 on wrong branch, dirty tree, wrong NETLIFY_SITE_ID, or failing gate, and 0 when all pass", () => {
    const validProdEnv = { NETLIFY_SITE_ID: EXPECTED_PRODUCTION_NETLIFY_SITE_ID };
    const stagingSiteId = "stg-test-site-01";
    const validStagingEnv = {
      NETLIFY_SITE_ID: stagingSiteId,
      STAGING_NETLIFY_SITE_ID: stagingSiteId,
    };

    // 1. Wrong branch -> exit 1
    const execWrongBranch = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "feature/test\n";
      if (cmd.includes("git status")) return "";
      return "";
    });
    expect(runPreDeployMain([], execWrongBranch as any, validProdEnv as any)).toBe(1);

    // 2. Dirty tree on main -> exit 1
    const execDirty = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "main\n";
      if (cmd.includes("git status")) return " M package.json\n";
      return "";
    });
    expect(runPreDeployMain([], execDirty as any, validProdEnv as any)).toBe(1);

    // 3. Clean main, missing/wrong NETLIFY_SITE_ID -> exit 1
    const execCleanMain = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "main\n";
      if (cmd.includes("git status")) return "";
      return "";
    });
    expect(runPreDeployMain([], execCleanMain as any, { NETLIFY_SITE_ID: "" } as any)).toBe(1);

    // 4. Staging flag --target staging with staging collision with production -> exit 1
    expect(
      runPreDeployMain(
        ["--target", "staging"],
        execCleanMain as any,
        {
          NETLIFY_SITE_ID: EXPECTED_PRODUCTION_NETLIFY_SITE_ID,
          STAGING_NETLIFY_SITE_ID: stagingSiteId,
        } as any
      )
    ).toBe(1);

    // 5. Staging flag --target staging with valid staging env -> exit 0
    expect(
      runPreDeployMain(["--target", "staging"], execCleanMain as any, validStagingEnv as any)
    ).toBe(0);

    // 6. Clean main, matching production NETLIFY_SITE_ID, all gates pass -> exit 0
    expect(runPreDeployMain([], execCleanMain as any, validProdEnv as any)).toBe(0);
  });
});
