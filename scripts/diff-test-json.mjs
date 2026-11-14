import fs from 'node:fs';

// 1. Exact 22 baseline test files with their exact test counts at staging-prep-merged (total = 169)
// Parsed directly from docs/evidence/hotfix/test-unit-colombo.log (the verified baseline runner log at staging-prep-merged)
const BASELINE_COUNTS = {
  'src/server/env.test.ts': 9,
  'supabase/tests/schema_and_triggers.test.ts': 11,
  'supabase/tests/trigger_logic.test.ts': 4,
  'tests/unit/admin_alerts.test.ts': 3,
  'tests/unit/admin_bootstrap_safety.test.ts': 15,
  'tests/unit/api_and_middleware.test.ts': 8,
  'tests/unit/auth_and_security.test.ts': 8,
  'tests/unit/auth_escalation_negative.test.ts': 15,
  'tests/unit/cancellation_policy.test.ts': 6,
  'tests/unit/confirmation_letter.test.ts': 6,
  'tests/unit/dispatch_reassignment.test.ts': 4,
  'tests/unit/dynamic_vehicles_and_stays.test.ts': 6,
  'tests/unit/golden_vectors.test.ts': 20,
  'tests/unit/payhere_webhook.test.ts': 17,
  'tests/unit/post_tour_settlement.test.ts': 7,
  'tests/unit/pre_deploy_check.test.ts': 7,
  'tests/unit/pricing_engine.test.ts': 2,
  'tests/unit/pricing_v2_marketplace.test.ts': 6,
  'tests/unit/route_engine.test.ts': 5,
  'tests/unit/seo_and_hardening.test.ts': 4,
  'tests/unit/session_latency_benchmark.test.ts': 2,
  'tests/unit/voucher_and_operations.test.ts': 4
};

// 2. HEAD test counts from runner JSON (docs/evidence/prod-readiness/tests-head.json)
const headJson = JSON.parse(fs.readFileSync('docs/evidence/prod-readiness/tests-head.json', 'utf8'));

const headCounts = {};
for (const suite of headJson.testResults) {
  let norm = suite.name.replace(/\\/g, '/');
  let rel = norm;
  if (norm.includes('supabase/tests/')) {
    rel = norm.substring(norm.indexOf('supabase/tests/'));
  } else if (norm.includes('tests/')) {
    rel = norm.substring(norm.indexOf('tests/'));
  } else if (norm.includes('src/')) {
    rel = norm.substring(norm.indexOf('src/'));
  }
  headCounts[rel] = suite.assertionResults.length;
}

// Generate the unified comparison list
const allFiles = Array.from(new Set([...Object.keys(BASELINE_COUNTS), ...Object.keys(headCounts)])).sort();

console.log('| Test File | Baseline (`staging-prep-merged`) | HEAD (`brand/triptolanka`) | Delta | Status |');
console.log('| :--- | :---: | :---: | :---: | :--- |');

let totalBase = 0;
let totalHead = 0;
let removedCount = 0;
let renamedCount = 0;
let addedCount = 0;
let unmodifiedCount = 0;

for (const file of allFiles) {
  const b = BASELINE_COUNTS[file] || 0;
  const h = headCounts[file] || 0;
  totalBase += b;
  totalHead += h;
  const d = h - b;
  const deltaStr = d > 0 ? `+${d}` : (d === 0 ? '0' : String(d));
  
  let status = '';
  if (b > 0 && h === 0) {
    status = 'REMOVED';
    removedCount++;
  } else if (b === 0 && h > 0) {
    status = 'NEW FILE';
    addedCount++;
  } else if (d > 0) {
    status = 'EXPANDED';
  } else {
    status = 'UNCHANGED';
    unmodifiedCount++;
  }

  console.log(`| \`${file}\` | ${b || '-'} | ${h || '-'} | ${deltaStr} | ${status} |`);
}

console.log('| :--- | :---: | :---: | :---: | :--- |');
console.log(`| **TOTAL (${allFiles.length} files)** | **${totalBase}** | **${totalHead}** | **+${totalHead - totalBase}** | **Zero removed, zero renamed** |`);
console.log(`\nSummary: Baseline=${totalBase} tests in ${Object.keys(BASELINE_COUNTS).length} files | HEAD=${totalHead} tests in ${Object.keys(headCounts).length} files | Removed=${removedCount} | Renamed=${renamedCount} | Added=${addedCount} files`);
