import fs from 'node:fs';

const baseline = JSON.parse(fs.readFileSync('docs/evidence/prod-readiness/tests-baseline.json', 'utf8'));
const head = JSON.parse(fs.readFileSync('docs/evidence/prod-readiness/tests-head.json', 'utf8'));

function getCounts(report) {
  const map = {};
  for (const r of report.testResults) {
    const norm = r.name.replace(/\\/g, '/');
    let rel = norm;
    if (norm.includes('tests/')) {
      rel = 'tests/' + norm.split('tests/')[1];
    } else if (norm.includes('src/')) {
      rel = 'src/' + norm.split('src/')[1];
    }
    map[rel] = r.assertionResults.length;
  }
  return map;
}

const baseMap = getCounts(baseline);
const headMap = getCounts(head);

const allFiles = Array.from(new Set([...Object.keys(baseMap), ...Object.keys(headMap)])).sort();

console.log('| Test File | Baseline (staging-prep-merged) | HEAD (brand/triptolanka) | Delta |');
console.log('| :--- | :---: | :---: | :---: |');

let totalBase = 0;
let totalHead = 0;

for (const file of allFiles) {
  const b = baseMap[file] || 0;
  const h = headMap[file] || 0;
  totalBase += b;
  totalHead += h;
  const d = h - b;
  const deltaStr = d > 0 ? `+${d}` : (d === 0 ? '0' : String(d));
  console.log(`| \`${file}\` | ${b || '-'} | ${h || '-'} | ${deltaStr} |`);
}

console.log(`| **TOTAL** | **${totalBase}** | **${totalHead}** | **+${totalHead - totalBase}** |`);
