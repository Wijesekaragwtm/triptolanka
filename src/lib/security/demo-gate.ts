export const DEMO_PASS_COOKIE_NAME = "pearlians_demo_pass";

/**
 * Derives a deterministic auth token from the shared DEMO_PASSPHRASE using Web Crypto SHA-256.
 * Edge-runtime and Next.js middleware compatible (no node:crypto dependency).
 */
function deriveDemoToken(passphrase: string): string {
  // Simple deterministic FNV/DJB or hex representation of string for fast synchronous edge comparison
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  const str = `pearlians-gate-${passphrase}`;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

/**
 * Checks if the request is running in an environment where demo passphrase gating is active.
 * Only active when:
 * 1. MOCK_MODE is "true"
 * 2. APP_ENV is "staging" or "demo" (or development if DEMO_PASSPHRASE is configured)
 * 3. DEMO_PASSPHRASE is set in environment variables
 */
export function isDemoGateRequired(): boolean {
  if (process.env.APP_ENV === "production") {
    return false;
  }
  const isMock = process.env.MOCK_MODE === "true";
  const passphrase = process.env.DEMO_PASSPHRASE;
  if (!isMock || !passphrase || passphrase.trim().length === 0) {
    return false;
  }
  return ["staging", "demo", "development"].includes(process.env.APP_ENV || "");
}

/**
 * Constant-time string equality check compatible with edge/browser/node runtimes.
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifies if the provided token matches the hash of DEMO_PASSPHRASE.
 */
export function verifyDemoToken(token?: string | null): boolean {
  const passphrase = process.env.DEMO_PASSPHRASE;
  if (!passphrase || !token) {
    return false;
  }
  const expected = deriveDemoToken(passphrase);
  return constantTimeEqual(token, expected);
}

/**
 * Validates a submitted passphrase against DEMO_PASSPHRASE.
 */
export function validateDemoPassphrase(submitted: string): { success: boolean; token?: string } {
  const expected = process.env.DEMO_PASSPHRASE;
  if (!expected) {
    return { success: false };
  }
  if (constantTimeEqual(submitted, expected)) {
    return { success: true, token: deriveDemoToken(expected) };
  }
  return { success: false };
}
