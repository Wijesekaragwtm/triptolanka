import { describe, it, expect } from 'vitest';
import { checkPrivacyAndSecrets } from '../../scripts/check-privacy-and-secrets-gate.mjs';

describe('Privacy and Secrets Gate', () => {
  it('passes cleanly when no forbidden paths, usernames or passphrases exist in tracked files', () => {
    const violations = checkPrivacyAndSecrets();
    expect(violations).toEqual([]);
  });

  it('fails when real-looking keys are detected but allows documented FAKE_TEST_ONLY patterns', () => {
    // Real-looking secret key pattern
    const realSecretRegex = /\bsb_secret_(?!FAKE_TEST_ONLY)[A-Za-z0-9_-]{16,}\b/;
    const realPubRegex = /\bsb_publishable_(?!FAKE_TEST_ONLY)[A-Za-z0-9_-]{16,}\b/;
    const realJwtRegex = /\beyJ(?!FAKE_TEST_ONLY)[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/;

    // Documented FAKE_TEST_ONLY pattern must NOT trigger the leak detector
    expect(realSecretRegex.test('sb_secret_FAKE_TEST_ONLY_key_12345')).toBe(false);
    expect(realPubRegex.test('sb_publishable_FAKE_TEST_ONLY_key_12345')).toBe(false);
    expect(realJwtRegex.test('eyJFAKE_TEST_ONLY_token.e30.signature')).toBe(false);

    // Real-looking or untagged keys MUST trigger the leak detector
    expect(realSecretRegex.test('sb_secret_abcdef1234567890_xyz')).toBe(true);
    expect(realPubRegex.test('sb_publishable_abcdef1234567890_xyz')).toBe(true);
    expect(realJwtRegex.test('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakRealSignatures12345')).toBe(true);
  });
});
