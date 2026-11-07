/**
 * Security URL sanitization utilities (SEC-01, Item D).
 * Defends against open-redirect vulnerabilities.
 */

const SAFE_PATH_PATTERN = /^\/[a-zA-Z0-9_\-.~%!$&'()*+,;=:@/?#[\]]*$/;

/**
 * Sanitizes an untrusted redirect URL to guarantee it is a safe relative same-origin path.
 *
 * Strict validation rules:
 * 1. Must be a non-empty string.
 * 2. Rejects control characters, carriage returns, newlines (\r, \n, \t, \0).
 * 3. Rejects backslashes ('\') anywhere in the URL (prevents browser path confusion).
 * 4. Rejects URL-encoded slashes (%2f) or backslashes (%5c) to prevent double-encoding bypasses.
 * 5. Must start with a single '/' and NOT be followed by another '/' or '\' (rejects scheme-relative '//').
 * 6. Rejects any URI schemes/protocols (e.g. 'http:', 'https:', 'javascript:', 'data:', 'vbscript:').
 * 7. Path must conform to safe URI path characters.
 * 8. Must resolve to same-origin relative path when evaluated against dummy base URL.
 *
 * If invalid or untrusted, returns the fallback URL (default: '/account').
 */
export function sanitizeReturnUrl(
  rawUrl: unknown,
  fallback: string = "/account"
): string {
  if (typeof rawUrl !== "string") {
    return fallback;
  }

  // Reject newlines, tabs, carriage returns, null bytes before trimming
  if (/[\r\n\t\0]/.test(rawUrl)) {
    return fallback;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return fallback;
  }

  // Reject backslashes anywhere in path
  if (trimmed.includes("\\")) {
    return fallback;
  }

  // Reject URL-encoded forward slashes (%2f) or backslashes (%5c)
  if (/%2f/i.test(trimmed) || /%5c/i.test(trimmed)) {
    return fallback;
  }

  // Must begin with a single '/' and NOT be followed by another '/' or '\'
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }

  // Reject any explicit protocol/scheme (e.g. javascript:, data:, http:, https:)
  const pathPart = trimmed.split(/[?#]/)[0];
  if (pathPart.includes(":")) {
    return fallback;
  }

  // Reject characters that are not safe path/query characters
  if (!SAFE_PATH_PATTERN.test(trimmed)) {
    return fallback;
  }

  // Double check with URL parser against dummy host
  try {
    const dummyOrigin = "https://safe-origin.pearlians.internal";
    const parsed = new URL(trimmed, dummyOrigin);
    if (parsed.origin !== dummyOrigin) {
      return fallback;
    }
    if (parsed.pathname.startsWith("//")) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  return trimmed;
}
