import fs from 'node:fs';
import path from 'node:path';

export function sanitizeContent(content, repoRoot = process.cwd()) {
  let result = content;

  // Replace full repo root path with <REPO_ROOT>
  const escapedRepoRoot = repoRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  result = result.replace(new RegExp(escapedRepoRoot, 'g'), '<REPO_ROOT>');

  // Forward slashes version of repo root
  const fwdRepoRoot = repoRoot.replace(/\\/g, '/');
  const escapedFwd = fwdRepoRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  result = result.replace(new RegExp(escapedFwd, 'g'), '<REPO_ROOT>');

  // URL-encoded version
  const urlEncoded = encodeURI(fwdRepoRoot);
  const escapedUrl = urlEncoded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  result = result.replace(new RegExp(escapedUrl, 'g'), '<REPO_ROOT>');

  // Replace any other Windows user paths: C:\Users\<name> or C:/Users/<name>
  result = result.replace(/[A-Za-z]:[/\\]Users[/\\][^/\\"'`\s:,]+/g, '<USER_HOME>');
  result = result.replace(/[A-Za-z]:\\\\Users\\\\[^\\"'`\s:,]+/g, '<USER_HOME>');

  // Replace specific user name tokens if standalone
  result = result.replace(/G\.W\.Thushan Menaka/g, '<REDACTED_USER>');
  result = result.replace(/Thushan/g, '<REDACTED_USER>');

  // Replace known secrets / passphrases if accidentally printed
  result = result.replace(/DEMO_TEST_LITERAL_SECRET/g, '<REDACTED_PASSPHRASE>');
  result = result.replace(/DEMO_PASSPHRASE=([^\s\r\n]+)/g, 'DEMO_PASSPHRASE=<REDACTED>');
  result = result.replace(/MOCK_PAYHERE_SECRET=([^\s\r\n]+)/g, 'MOCK_PAYHERE_SECRET=<REDACTED>');

  return result;
}

export function writeSanitizedFile(filePath, content) {
  const sanitized = sanitizeContent(content);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, sanitized, 'utf8');
}
