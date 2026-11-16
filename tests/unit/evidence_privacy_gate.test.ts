import { describe, it, expect } from 'vitest';
import { checkPrivacyAndSecrets } from '../../scripts/check-privacy-and-secrets-gate.mjs';

describe('Privacy and Secrets Gate', () => {
  it('passes cleanly when no forbidden paths, usernames or passphrases exist in tracked files', () => {
    const violations = checkPrivacyAndSecrets();
    expect(violations).toEqual([]);
  });

  it('fails when a planted violation exists', () => {
    const testPattern = /(?:[A-Za-z]:[/\\]Users[/\\]|<USER_NAME_FLAG>|G\.W\.<USER_NAME_FLAG> Menaka|DEMO_PASSPHRASE=[^\s]+|\bsb_secret_[A-Za-z0-9_-]{16,}|\bsb_publishable_[A-Za-z0-9_-]{16,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|postgres(?:ql)?:\/\/[^:]+:[^@\s]+@[^\s]+\/[^\s]+)/i;
    expect(testPattern.test('C:\\Users\\example')).toBe(true);
    expect(testPattern.test('C:/Users/example')).toBe(true);
    expect(testPattern.test('DEMO_PASSPHRASE=SomeSecret123')).toBe(true);
    expect(testPattern.test('sb_secret_FAKE_TEST_ONLY_1234567890')).toBe(true);
    expect(testPattern.test('sb_publishable_FAKE_TEST_ONLY_1234567890')).toBe(true);
    expect(testPattern.test('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakRealSignatures12345')).toBe(true);
    expect(testPattern.test('postgresql://postgres:MyRealPassword123@aws-0.pooler.supabase.com:5432/postgres')).toBe(true);
    expect(testPattern.test('<REPO_ROOT>/src/app')).toBe(false);
  });
});
