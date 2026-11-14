import fs from 'node:fs';
import path from 'node:path';
import { sanitizeContent } from './lib/sanitize-evidence.mjs';

function walk(dir) {
  let results = [];
  for (const item of fs.readdirSync(dir)) {
    if (['node_modules', '.git', '.next'].includes(item)) continue;
    const full = path.join(dir, item);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(walk(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

const allFiles = walk('.');
let scrubbedCount = 0;

for (const file of allFiles) {
  // Only process text files: docs, scripts, json, md, txt, log, ts, tsx, js, mjs
  if (!/\.(md|txt|log|json|ts|tsx|js|mjs)$/i.test(file)) continue;
  if (file.includes('sanitize-evidence.mjs') || file.includes('scrub-evidence-paths.mjs')) continue;

  try {
    const raw = fs.readFileSync(file, 'utf8');
    const cleaned = sanitizeContent(raw);
    if (cleaned !== raw) {
      fs.writeFileSync(file, cleaned, 'utf8');
      console.log(`Scrubbed: ${file}`);
      scrubbedCount++;
    }
  } catch (err) {
    // skip unreadable
  }
}

console.log(`Total files scrubbed: ${scrubbedCount}`);
