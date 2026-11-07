import { describe, it, expect, vi } from "vitest";
import {
  EXPECTED_NETLIFY_SITE_ID,
  evaluatePreDeploySafety,
  runQualityGates,
  main as runPreDeployMain,
} from "../../scripts/pre-deploy-check.mjs";

describe("Pre-Deploy Script Gate & Safety Logic (Fix 9 & Hotfix-3 Item 1)", () => {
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

  it("refuses to run unless NETLIFY_SITE_ID matches EXPECTED_NETLIFY_SITE_ID in the runbook", () => {
    // Missing NETLIFY_SITE_ID
    const missingSite = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      netlifySiteId: "",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(missingSite.ok).toBe(false);
    expect(missingSite.reason).toBe("INVALID_NETLIFY_SITE_ID");
    expect(missingSite.message).toContain(EXPECTED_NETLIFY_SITE_ID);

    // Wrong NETLIFY_SITE_ID (e.g. non-existent ad7c1880-08c5-4209-8696-ef40a361a7cf)
    const wrongSite = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      netlifySiteId: "ad7c1880-08c5-4209-8696-ef40a361a7cf",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(wrongSite.ok).toBe(false);
    expect(wrongSite.reason).toBe("INVALID_NETLIFY_SITE_ID");
    expect(wrongSite.message).toContain(EXPECTED_NETLIFY_SITE_ID);
  });

  it("passes safety check only on clean main with matching NETLIFY_SITE_ID (or explicit override flags)", () => {
    const cleanMain = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      netlifySiteId: EXPECTED_NETLIFY_SITE_ID,
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(cleanMain.ok).toBe(true);
    expect(cleanMain.reason).toBe("OK");

    const overrideBranch = evaluatePreDeploySafety({
      currentBranch: "hotfix/security-hardening-3",
      gitStatusPorcelain: "",
      netlifySiteId: EXPECTED_NETLIFY_SITE_ID,
      allowAnyBranch: true,
      allowDirty: false,
    });
    expect(overrideBranch.ok).toBe(true);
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
    expect(gateRes.ok).toBe(false);
    expect(gateRes.failedStep).toBe("Unit Tests");
    expect(executed).toEqual(["npm run lint", "npm test"]);
  });

  it("main() returns exit code 1 on wrong branch, dirty tree, wrong NETLIFY_SITE_ID, or failing gate, and 0 when all pass", () => {
    const validEnv = { NETLIFY_SITE_ID: EXPECTED_NETLIFY_SITE_ID };

    // 1. Wrong branch -> exit 1
    const execWrongBranch = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "feature/test\n";
      if (cmd.includes("git status")) return "";
      return "";
    });
    expect(runPreDeployMain([], execWrongBranch as any, validEnv as any)).toBe(1);

    // 2. Dirty tree on main -> exit 1
    const execDirty = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "main\n";
      if (cmd.includes("git status")) return " M package.json\n";
      return "";
    });
    expect(runPreDeployMain([], execDirty as any, validEnv as any)).toBe(1);

    // 3. Clean main, missing/wrong NETLIFY_SITE_ID -> exit 1
    const execCleanMain = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "main\n";
      if (cmd.includes("git status")) return "";
      return "";
    });
    expect(runPreDeployMain([], execCleanMain as any, { NETLIFY_SITE_ID: "" } as any)).toBe(1);

    // 4. Clean main, matching NETLIFY_SITE_ID, all gates pass -> exit 0
    expect(runPreDeployMain([], execCleanMain as any, validEnv as any)).toBe(0);
  });
});
