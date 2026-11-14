import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const FORBIDDEN_PATTERNS = [
  { name: 'Windows username pattern (G.W.Thushan Menaka)', regex: /G\.W\.Thushan Menaka/i },
  { name: 'Windows username pattern (Thushan)', regex: /\bThushan\b/i },
  { name: 'Windows user directory path (C:\\Users\\ or C:/Users/)', regex: /(?:[A-Za-z]:[\\\/]Users[\\\/]|[A-Za-z]:\\\\Users\\\\)/i },
  { name: 'Hardcoded secret demo passphrase (SecretDemoPass123)', regex: /SecretDemoPass123/i }
];

// Files allowed to mention patterns for detection/scrubbing purposes
const ALLOW_LIST = [
  'scripts/check-privacy-and-secrets-gate.mjs',
  'scripts/lib/sanitize-evidence.mjs',
  'scripts/scrub-evidence-paths.mjs',
  'tests/unit/evidence_privacy_gate.test.ts'
];

export function checkPrivacyAndSecrets(rootDir = process.cwd()) {
  let trackedFiles = [];
  try {
    const stdout = execSync('git ls-files', { cwd: rootDir, encoding: 'utf8' });
    trackedFiles = stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } catch (err) {
    console.error('Failed to run git ls-files:', err);
    process.exit(1);
  }

  const violations = [];

  for (const relPath of trackedFiles) {
    const normalized = relPath.replace(/\\/g, '/');
    if (ALLOW_LIST.includes(normalized)) continue;

    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) continue;

    const ext = path.extname(absPath).toLowerCase();
    const isText = ['.md', '.txt', '.json', '.ts', '.tsx', '.js', '.mjs', '.sql', '.html', '.css', '.log'].includes(ext);
    if (!isText) continue;

    try {
      const content = fs.readFileSync(absPath, 'utf8');
      for (const rule of FORBIDDEN_PATTERNS) {
        if (rule.regex.test(content)) {
          violations.push({
            file: normalized,
            rule: rule.name
          });
        }
      }
    } catch (e) {
      // Ignore binary or unreadable
    }
  }

  return violations;
}

if (process.argv[1] && process.argv[1].endsWith('check-privacy-and-secrets-gate.mjs')) {
  console.log('--- Running Privacy & Secrets Gate ---');
  const violations = checkPrivacyAndSecrets();
  if (violations.length > 0) {
    console.error(`[PRIVACY & SECRETS GATE FAILED] Found ${violations.length} forbidden leaks in tracked files:`);
    for (const v of violations) {
      console.error(`  - ${v.file}: ${v.rule}`);
    }
    process.exit(1);
  }
  console.log('[PRIVACY & SECRETS GATE PASSED] No local paths, usernames, or secrets found in tracked files.');
}
