import fs from "fs";
import path from "path";

const baselineJsonPath = path.resolve("docs/evidence/prod-readiness/tests-baseline.json");
const headJsonPath = path.resolve("docs/evidence/prod-readiness/tests-head.json");
const outputDiffPath = path.resolve("docs/evidence/prod-readiness/test-names-diff.txt");

if (!fs.existsSync(baselineJsonPath) || !fs.existsSync(headJsonPath)) {
  console.error("Missing baseline or head json file!");
  process.exit(1);
}

const baselineData = JSON.parse(fs.readFileSync(baselineJsonPath, "utf8"));
const headData = JSON.parse(fs.readFileSync(headJsonPath, "utf8"));

function normalizeFilePath(p) {
  return p
    .replace(/\\/g, "/")
    .replace(/^<REPO_ROOT>\//, "")
    .replace(/^.*?\/(?:perlians|temp-staging-tag)\//, "");
}

function extractTests(data) {
  const tests = [];
  const perFile = {};

  for (const fileResult of data.testResults || []) {
    const normFile = normalizeFilePath(fileResult.name);
    let fileCount = 0;

    for (const assertion of fileResult.assertionResults || []) {
      const ancestors = (assertion.ancestorTitles || []).join(" > ");
      const fullName = ancestors
        ? `${normFile} > ${ancestors} > ${assertion.title}`
        : `${normFile} > ${assertion.title}`;

      tests.push({
        file: normFile,
        title: assertion.title,
        ancestors,
        fullName,
        status: assertion.status,
      });
      fileCount++;
    }

    perFile[normFile] = fileCount;
  }

  return { tests, perFile };
}

const baseline = extractTests(baselineData);
const head = extractTests(headData);

const headNamesSet = new Set(head.tests.map((t) => t.fullName));
const baselineNamesSet = new Set(baseline.tests.map((t) => t.fullName));

// Map HEAD tests by file + title for renamed detection
const headByFileAndTitle = new Map();
for (const t of head.tests) {
  const key = `${t.file} ::: ${t.title}`;
  headByFileAndTitle.set(key, t);
}

const exactMatches = [];
const renamed = [];
const trulyRemoved = [];

for (const b of baseline.tests) {
  if (headNamesSet.has(b.fullName)) {
    exactMatches.push(b);
  } else {
    // Check if test exists under same file and title (renamed describe block / hierarchy)
    const key = `${b.file} ::: ${b.title}`;
    if (headByFileAndTitle.has(key)) {
      const h = headByFileAndTitle.get(key);
      renamed.push({
        baselineName: b.fullName,
        headName: h.fullName,
        title: b.title,
        file: b.file,
      });
    } else {
      trulyRemoved.push(b);
    }
  }
}

const added = head.tests.filter(
  (t) => !baselineNamesSet.has(t.fullName) && !renamed.some((r) => r.headName === t.fullName)
);

// Enforce security, auth, pricing, payment, webhook, RLS, and SEO invariant
const CRITICAL_REGEX = /security|auth|pricing|payment|webhook|rls|seo|idor|token|session|permission|role|mfa|bypass|guard|rate_limit|escrow|audit|hash/i;

const criticalRemoved = trulyRemoved.filter((t) =>
  CRITICAL_REGEX.test(t.fullName)
);

let out = "";
out += `===================================================================\n`;
out += `VITEST TEST RUNNER JSON RECONCILIATION SUMMARY\n`;
out += `===================================================================\n`;
out += `Baseline Tag (staging-prep-merged): ${baseline.tests.length} tests across ${Object.keys(baseline.perFile).length} files\n`;
out += `Current HEAD                      : ${head.tests.length} tests across ${Object.keys(head.perFile).length} files\n`;
out += `Net Change                        : +${head.tests.length - baseline.tests.length} tests\n`;
out += `Exact Matches                     : ${exactMatches.length}\n`;
out += `Renamed Tests                     : ${renamed.length}\n`;
out += `Truly Removed Tests               : ${trulyRemoved.length}\n`;
out += `Added Tests                       : ${added.length}\n`;
out += `===================================================================\n\n`;

out += `-------------------------------------------------------------------\n`;
out += `1. BASELINE PER-FILE COUNT (staging-prep-merged, Total: ${baseline.tests.length})\n`;
out += `-------------------------------------------------------------------\n`;
for (const [file, count] of Object.entries(baseline.perFile).sort()) {
  out += `${file.padEnd(54)} : ${count}\n`;
}

out += `\n-------------------------------------------------------------------\n`;
out += `2. HEAD PER-FILE COUNT (Current HEAD, Total: ${head.tests.length})\n`;
out += `-------------------------------------------------------------------\n`;
for (const [file, count] of Object.entries(head.perFile).sort()) {
  out += `${file.padEnd(54)} : ${count}\n`;
}

out += `\n-------------------------------------------------------------------\n`;
out += `3. RENAMED TESTS (Total: ${renamed.length})\n`;
out += `-------------------------------------------------------------------\n`;
if (renamed.length === 0) {
  out += `(None - all matching tests retain exact original describe + title paths)\n`;
} else {
  for (const r of renamed) {
    out += `FROM: ${r.baselineName}\n`;
    out += `TO  : ${r.headName}\n\n`;
  }
}

out += `-------------------------------------------------------------------\n`;
out += `4. TRULY REMOVED TESTS (Total: ${trulyRemoved.length})\n`;
out += `-------------------------------------------------------------------\n`;
if (trulyRemoved.length === 0) {
  out += `(None - zero tests were removed)\n`;
} else {
  for (const r of trulyRemoved) {
    out += `- ${r.fullName}\n`;
  }
}

out += `\n-------------------------------------------------------------------\n`;
out += `5. ADDED TESTS (Total: ${added.length})\n`;
out += `-------------------------------------------------------------------\n`;
for (const a of added) {
  out += `+ ${a.fullName}\n`;
}

fs.writeFileSync(outputDiffPath, out, "utf8");
console.log(out);

if (criticalRemoved.length > 0) {
  console.error(`\n❌ [CRITICAL REGRESSION] The following tests with security/auth/pricing/payment/webhook/RLS/SEO meaning were removed without replacement:`);
  for (const c of criticalRemoved) {
    console.error(`  - ${c.fullName}`);
  }
  process.exit(1);
}
