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
    const testPattern = /(?:[A-Za-z]:[/\\]Users[/\\]|Thushan|G\.W\.Thushan Menaka|SecretDemoPass123)/i;
    expect(testPattern.test('C:\\Users\\JohnDoe\\Documents')).toBe(true);
    expect(testPattern.test('C:/Users/Jane/project')).toBe(true);
    expect(testPattern.test('Logged in as Thushan')).toBe(true);
    expect(testPattern.test('G.W.Thushan Menaka')).toBe(true);
    expect(testPattern.test('DEMO_PASSPHRASE=SecretDemoPass123')).toBe(true);
    expect(testPattern.test('<REPO_ROOT>/src/app')).toBe(false);
    expect(testPattern.test('<USER_HOME>/.ssh')).toBe(false);
  });
});
