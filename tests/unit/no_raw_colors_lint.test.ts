import { describe, it, expect } from "vitest";
const rule = require("../../eslint-rules/no-raw-colors.js");

function runRule(code: string, filename = "src/components/Example.tsx") {
  const reports: Array<{ message: string }> = [];
  const context = {
    getFilename: () => filename,
    report: (r: { message: string }) => reports.push(r),
  };

  const instance = rule.create(context);

  // Simple token extractor mimicking AST Literal node visitor
  const stringLiterals = code.match(/"([^"\\]|\\.)*"|'([^'\\]|\\.)*'/g) || [];
  for (const lit of stringLiterals) {
    const rawVal = lit.slice(1, -1);
    if (instance && typeof instance.Literal === "function") {
      instance.Literal({ value: rawVal });
    }
  }

  return reports;
}

describe("AST Lint Rule: no-raw-colors (Genesis Guardrail, Build Step 1)", () => {
  it("proves the rule strictly fails on a deliberate raw hex violation", () => {
    const deliberateHexViolation = `
      export function BadComponent() {
        return <div style={{ color: "#5B5DE8" }}>Bad Component</div>;
      }
    `;
    const reports = runRule(deliberateHexViolation);
    expect(reports.length).toBeGreaterThan(0);
    expect(reports[0].message).toMatch(/Forbidden raw hex color '#5B5DE8'/);
  });

  it("proves the rule strictly fails on a deliberate raw Tailwind palette violation", () => {
    const deliberateTailwindViolation = `
      export function AnotherBadComponent() {
        return <div className="p-4 bg-blue-500 text-gray-900">Violating classes</div>;
      }
    `;
    const reports = runRule(deliberateTailwindViolation);
    expect(reports.length).toBeGreaterThan(0);
    expect(reports.some((r) => r.message.includes("bg-blue-500"))).toBe(true);
  });

  it("passes cleanly on Genesis semantic token and utility classes", () => {
    const compliantGenesisComponent = `
      export function GoodComponent() {
        return (
          <div className="bg-canvas border border-border-subtle p-6 rounded-card">
            <h1 className="text-primary-ink font-display text-2xl">Clean Genesis Card</h1>
            <p className="text-secondary-ink text-sm">Semantic utility classes are approved.</p>
            <button className="bg-brand-primary text-white hover:bg-brand-hover rounded-btn px-4 py-2">
              Action
            </button>
          </div>
        );
      }
    `;
    const reports = runRule(compliantGenesisComponent);
    expect(reports.length).toBe(0);
  });

  it("respects allowlist for globals.css and email templates", () => {
    const emailFileContent = `
      const html = '<table style="background-color: #10B981; color: #FFFFFF;"><tr><td>Receipt</td></tr></table>';
    `;
    const reports = runRule(emailFileContent, "src/lib/notifications/email.ts");
    expect(reports.length).toBe(0);
  });
});
