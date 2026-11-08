import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const BASELINE_TAG = "staging-prep-merged";

// 1. Get test names from current tree using vitest list
console.log("Running vitest list at HEAD...");
const headOutput = execSync("npx vitest list", { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
const headTests = headOutput
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && l.includes(" > "));

console.log(`HEAD test count: ${headTests.length}`);

// 2. Extract baseline test files from git tag
const tagFilesOutput = execSync(`git ls-tree -r ${BASELINE_TAG} --name-only`, { encoding: "utf8" });
const baselineTestFiles = tagFilesOutput
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l.endsWith(".test.ts"));

console.log(`Found ${baselineTestFiles.length} test files at tag ${BASELINE_TAG}`);

// 3. For each baseline file, extract test names
const baselineTests = [];
const fileCounts = {};

for (const relPath of baselineTestFiles) {
  const content = execSync(`git show ${BASELINE_TAG}:${relPath}`, {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });

  // Extract describe blocks and test/it titles
  const lines = content.split(/\r?\n/);
  let currentDescribe = "";
  let countForFile = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const describeMatch = line.match(/describe\s*\(\s*["'` delay="none"](.*?)["'` delay="none"]/);
    if (describeMatch) {
      currentDescribe = describeMatch[1];
    }
    const testMatch = line.match(/(?:it|test)\s*\(\s*["'` delay="none"](.*?)["'` delay="none"]/);
    if (testMatch) {
      const testTitle = testMatch[1];
      const fullName = `${relPath} > ${testTitle}`;
      baselineTests.push({
        file: relPath,
        title: testTitle,
        full: fullName,
      });
      countForFile++;
    }
  }
  fileCounts[relPath] = countForFile;
}

console.log(`Baseline test count extracted: ${baselineTests.length}`);

// 4. Save test-names-diff.txt under docs/evidence/prod-readiness/
const evidenceDir = path.resolve(process.cwd(), "docs/evidence/prod-readiness");
if (!fs.existsSync(evidenceDir)) {
  fs.mkdirSync(evidenceDir, { recursive: true });
}

const diffFile = path.join(evidenceDir, "test-names-diff.txt");

let diffContent = `# Programmatic Test Names Reconciliation Ledger
# Baseline Tag: ${BASELINE_TAG} (${baselineTests.length} tests)
# Current HEAD: (${headTests.length} tests)
# Net Change: +${headTests.length - baselineTests.length} tests

===================================================================
1. BASELINE PER-FILE BREAKDOWN (Tag: ${BASELINE_TAG})
===================================================================
`;

let sumBaseline = 0;
for (const [f, c] of Object.entries(fileCounts)) {
  diffContent += `${f.padEnd(50)} : ${c} tests\n`;
  sumBaseline += c;
}
diffContent += `---------------------------------------------------\n`;
diffContent += `TOTAL BASELINE TESTS                               : ${sumBaseline}\n\n`;

diffContent += `===================================================================
2. CURRENT HEAD TEST SUITES (Total: ${headTests.length})
===================================================================
`;
for (const t of headTests) {
  diffContent += `${t}\n`;
}

fs.writeFileSync(diffFile, diffContent, "utf8");
console.log(`Wrote reconciliation diff to ${diffFile}`);
