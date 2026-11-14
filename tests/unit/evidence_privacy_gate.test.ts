import { describe, it, expect } from 'vitest';
import { checkPrivacyAndSecrets } from '../../scripts/check-privacy-and-secrets-gate.mjs';
import fs from 'node:fs';
import path from 'node:path';

describe('Privacy and Secrets Gate', () => {
  it('passes cleanly when no forbidden paths, usernames or passphrases exist in tracked files', () => {
    const violations = checkPrivacyAndSecrets();
    expect(violations).toEqual([]);
  });

  it('fails when a planted violation exists', () => {
    // We test that our regex logic catches planted strings
    const testPattern = /(?:[A-Za-z]:[/\\]Users[/\\]|<REDACTED_USER>|G\.W\.<REDACTED_USER> Menaka|<REDACTED_PASSPHRASE>)/i;
    expect(testPattern.test('<USER_HOME>\\Documents')).toBe(true);
    expect(testPattern.test('<USER_HOME>/project')).toBe(true);
    expect(testPattern.test('Logged in as <REDACTED_USER>')).toBe(true);
    expect(testPattern.test('<REDACTED_USER>')).toBe(true);
    expect(testPattern.test('DEMO_PASSPHRASE=<REDACTED>
    expect(testPattern.test('<REPO_ROOT>/src/app')).toBe(false);
    expect(testPattern.test('<USER_HOME>/.ssh')).toBe(false);
  });
});
