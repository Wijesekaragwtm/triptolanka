import { describe, it, expect, vi } from "vitest";
import {
  evaluatePreDeploySafety,
  runQualityGates,
  main as runPreDeployMain,
} from "../../scripts/pre-deploy-check.mjs";

describe("Pre-Deploy Script Gate & Safety Logic (Fix 9)", () => {
  it("fails when active branch is not main and --allow-any-branch is not passed", () => {
    const res = evaluatePreDeploySafety({
      currentBranch: "hotfix/security-hardening-2",
      gitStatusPorcelain: "",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("WRONG_BRANCH");
    expect(res.message).toContain("hotfix/security-hardening-2");
  });

  it("fails when working tree has uncommitted or untracked changes and --allow-dirty is not passed", () => {
    const res = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: " M src/middleware.ts\n?? untracked.txt",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("DIRTY_WORKING_TREE");
    expect(res.message).toContain("src/middleware.ts");
  });

  it("passes safety check only on clean main (or when explicit override flags are supplied)", () => {
    const cleanMain = evaluatePreDeploySafety({
      currentBranch: "main",
      gitStatusPorcelain: "",
      allowAnyBranch: false,
      allowDirty: false,
    });
    expect(cleanMain.ok).toBe(true);
    expect(cleanMain.reason).toBe("OK");

    const overrideBranch = evaluatePreDeploySafety({
      currentBranch: "hotfix/security-hardening-2",
      gitStatusPorcelain: "",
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
    // Build step must NOT run after Unit Tests fail
    expect(executed).toEqual(["npm run lint", "npm test"]);
  });

  it("main() returns exit code 1 on wrong branch, dirty tree, or failing gate, and 0 when all pass", () => {
    // 1. Wrong branch -> exit 1
    const execWrongBranch = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "feature/test\n";
      if (cmd.includes("git status")) return "";
      return "";
    });
    expect(runPreDeployMain([], execWrongBranch as any)).toBe(1);

    // 2. Dirty tree on main -> exit 1
    const execDirty = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "main\n";
      if (cmd.includes("git status")) return " M package.json\n";
      return "";
    });
    expect(runPreDeployMain([], execDirty as any)).toBe(1);

    // 3. Clean main, all gates pass -> exit 0
    const execCleanMain = vi.fn((cmd: string) => {
      if (cmd.includes("git branch")) return "main\n";
      if (cmd.includes("git status")) return "";
      return "";
    });
    expect(runPreDeployMain([], execCleanMain as any)).toBe(0);
  });
});
