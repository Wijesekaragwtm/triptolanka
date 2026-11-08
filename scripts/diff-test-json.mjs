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
  return p.replace(/\\/g, "/").replace(/^.*?\/(?:perlians|temp-staging-tag)\//, "");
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

const baselineNamesSet = new Set(baseline.tests.map((t) => t.fullName));
const headNamesSet = new Set(head.tests.map((t) => t.fullName));

const removed = baseline.tests.filter((t) => !headNamesSet.has(t.fullName));
const added = head.tests.filter((t) => !baselineNamesSet.has(t.fullName));

// Summary text
let out = "";
out += `===================================================================\n`;
out += `VITEST TEST RUNNER JSON RECONCILIATION SUMMARY\n`;
out += `===================================================================\n`;
out += `Baseline Tag (staging-prep-merged): ${baseline.tests.length} tests across ${Object.keys(baseline.perFile).length} files\n`;
out += `Current HEAD                      : ${head.tests.length} tests across ${Object.keys(head.perFile).length} files\n`;
out += `Net Change                        : +${head.tests.length - baseline.tests.length} tests\n`;
out += `Removed Tests                     : ${removed.length}\n`;
out += `Added Tests                       : ${added.length}\n`;
out += `===================================================================\n\n`;

out += `-------------------------------------------------------------------\n`;
out += `1. BASELINE PER-FILE COUNT (staging-prep-merged, Total: ${baseline.tests.length})\n`;
out += `-------------------------------------------------------------------\n`;
for (const [file, count] of Object.entries(baseline.perFile).sort()) {
  out += `${file.padEnd(52)} : ${count}\n`;
}

out += `\n-------------------------------------------------------------------\n`;
out += `2. HEAD PER-FILE COUNT (Current HEAD, Total: ${head.tests.length})\n`;
out += `-------------------------------------------------------------------\n`;
for (const [file, count] of Object.entries(head.perFile).sort()) {
  out += `${file.padEnd(52)} : ${count}\n`;
}

out += `\n-------------------------------------------------------------------\n`;
out += `3. REMOVED TESTS (Total: ${removed.length})\n`;
out += `-------------------------------------------------------------------\n`;
if (removed.length === 0) {
  out += `(None - zero tests were removed)\n`;
} else {
  for (const r of removed) {
    out += `- ${r.fullName}\n`;
  }
}

out += `\n-------------------------------------------------------------------\n`;
out += `4. ADDED TESTS (Total: ${added.length})\n`;
out += `-------------------------------------------------------------------\n`;
for (const a of added) {
  out += `+ ${a.fullName}\n`;
}

fs.writeFileSync(outputDiffPath, out, "utf8");
console.log(out);
