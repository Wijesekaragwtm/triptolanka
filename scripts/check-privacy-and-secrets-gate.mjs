import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const FORBIDDEN_PATTERNS = [
  { name: 'Windows username pattern', regex: /G\.W\.<REDACTED_USER> Menaka/i },
  { name: 'Windows username pattern', regex: /\b<REDACTED_USER>\b/i },
  { name: 'Windows user directory path (C:\\Users\\ or <USER_HOME>', regex: /(?:[A-Za-z]:[\\\/]Users[\\\/]|[A-Za-z]:\\\\Users\\\\)/i },
  { name: 'Hardcoded secret demo passphrase literal', regex: /DEMO_TEST_LITERAL_SECRET/i },
  { 
    name: 'Supabase secret key (sb_secret_...) leak', 
    regex: /\bsb_secret_(?!FAKE_TEST_ONLY)[A-Za-z0-9_-]{16,}\b/ 
  },
  { 
    name: 'Supabase publishable key (sb_publishable_...) leak', 
    regex: /\bsb_publishable_(?!FAKE_TEST_ONLY)[A-Za-z0-9_-]{16,}\b/ 
  },
  { 
    name: 'JWT authentication token (eyJ...) leak', 
    regex: /\beyJ(?!FAKE_TEST_ONLY)[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ 
  },
  { 
    name: 'Database connection string with embedded password', 
    regex: /postgres(?:ql)?:\/\/[^:]+:(?!(?:\[(?:YOUR-)?PASSWORD\]|<password>|FAKE_TEST_ONLY))[^@\s]+@[^\s]+\/[^\s]+/i 
  }
];

// Files allowed to mention patterns for detection/scrubbing purposes
const ALLOW_LIST = [
  'scripts/check-privacy-and-secrets-gate.mjs',
  'scripts/lib/sanitize-evidence.mjs',
  'scripts/scrub-evidence-paths.mjs',
  'tests/unit/evidence_privacy_gate.test.ts',
  'src/server/env.test.ts'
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
