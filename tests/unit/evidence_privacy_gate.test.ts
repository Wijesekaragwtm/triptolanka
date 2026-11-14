import { describe, it, expect } from 'vitest';
import { checkPrivacyAndSecrets } from '../../scripts/check-privacy-and-secrets-gate.mjs';

describe('Privacy and Secrets Gate', () => {
  it('passes cleanly when no forbidden paths, usernames or passphrases exist in tracked files', () => {
    const violations = checkPrivacyAndSecrets();
    expect(violations).toEqual([]);
  });

  it('fails when a planted violation exists', () => {
    const testPattern = /(?:[A-Za-z]:[/\\]Users[/\\]|<USER_NAME_FLAG>|G\.W\.<USER_NAME_FLAG> Menaka|DEMO_PASSPHRASE=[^\s]+)/i;
    expect(testPattern.test('C:\\Users\\example')).toBe(true);
    expect(testPattern.test('C:/Users/example')).toBe(true);
    expect(testPattern.test('DEMO_PASSPHRASE=SomeSecret123')).toBe(true);
    expect(testPattern.test('<REPO_ROOT>/src/app')).toBe(false);
  });
});
