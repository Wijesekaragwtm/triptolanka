import { execSync } from 'node:child_process';

let out = '';
try {
  out = execSync('git grep -i -c "pearlians"', { encoding: 'utf8' });
} catch (e) {
  out = e.stdout?.toString() || '';
}

const lines = out.split(/\r?\n/).filter(Boolean);
const dirMap = {};

for (const line of lines) {
  const parts = line.split(':');
  const file = parts[0];
  const count = parseInt(parts[1] || '0', 10);
  const dir = file.includes('/') ? file.split('/')[0] : '(root)';
  dirMap[dir] = (dirMap[dir] || 0) + count;
}

console.log('=== Current Matches for "pearlians" per Directory ===');
let total = 0;
for (const [d, c] of Object.entries(dirMap).sort()) {
  console.log(`  ${d}: ${c}`);
  total += c;
}
console.log(`  TOTAL: ${total}`);
