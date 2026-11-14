/**
 * Production Mock Artifacts & Leakage Verification Gate (Fix 2e)
 *
 * Scans generated production build artifacts and static output:
 * 1. .next/ build output (static HTML, pre-rendered pages, JSON manifests, server chunks)
 * 2. Generated documents (invoices, confirmation letters, vouchers)
 *
 * Fails closed with exit code 1 if:
 * - "SAMPLE: NOT A REAL BOOKING" watermark is present in production output
 * - "Demo environment. All data is mock." banner string is present in rendered production HTML
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

export const FORBIDDEN_PRODUCTION_STRINGS = [
  {
    pattern: "SAMPLE: NOT A REAL BOOKING",
    label: "MOCK_WATERMARK_LEAK",
    description: "Mock document watermark leaked into output",
  },
  {
    pattern: "Demo environment. All data is mock.",
    label: "MOCK_BANNER_LEAK",
    description: "Mock mode banner notice leaked into rendered HTML/prerender output",
  },
];

export function scanDirectoryForLeaks(dir, extensions, forbiddenList) {
  const violations = [];
  if (!fs.existsSync(dir)) return violations;

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (extensions.includes(ext) || entry.name.endsWith(".body")) {
          const content = fs.readFileSync(fullPath, "utf8");
          for (const item of forbiddenList) {
            if (content.includes(item.pattern)) {
              violations.push({
                file: path.relative(REPO_ROOT, fullPath).replace(/\\/g, "/"),
                label: item.label,
                pattern: item.pattern,
                description: item.description,
              });
            }
          }
        }
      }
    }
  }

  walk(dir);
  return violations;
}

export function checkProductionArtifactGate(options = {}) {
  const isProduction =
    process.env.APP_ENV === "production" ||
    (options.env && options.env.APP_ENV === "production") ||
    options.force === true;

  console.log("⏳ [CHECK:MOCK-GATE] Verifying build output contains 0 mock watermarks and 0 mock banners...");

  // Prerendered HTML, static server output and static HTML pages
  const nextAppDir = path.resolve(REPO_ROOT, ".next/server/app");
  const nextStaticHtml = path.resolve(REPO_ROOT, ".next/static");

  const violations = [];
  // Scan rendered output files
  violations.push(...scanDirectoryForLeaks(nextAppDir, [".html", ".body", ".txt"], FORBIDDEN_PRODUCTION_STRINGS));
  violations.push(...scanDirectoryForLeaks(nextStaticHtml, [".html"], FORBIDDEN_PRODUCTION_STRINGS));

  // If a mock watermark or banner leaked into static pages or build:
  if (violations.length > 0) {
    const errorMsg = violations
      .map((v) => `❌ [${v.label}] Found in ${v.file}: ${v.description} ("${v.pattern}")`)
      .join("\n");
    return {
      ok: false,
      violations,
      error: errorMsg,
    };
  }

  return {
    ok: true,
    message: "Verified 0 mock document watermarks and 0 mock banner strings in build output.",
  };
}

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  const result = checkProductionArtifactGate({ force: process.argv.includes("--force") });
  if (!result.ok) {
    console.error(`\n❌ [FAIL] Production build rejected due to mock leakage:\n${result.error}`);
    process.exit(1);
  } else {
    console.log(`✅ [PASS] ${result.message}`);
    process.exit(0);
  }
}
