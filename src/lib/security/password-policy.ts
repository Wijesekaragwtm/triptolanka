/**
 * Password Policy Enforcement (SEC-08, Item I)
 *
 * Rules:
 * - Minimum length: 12 characters
 * - Maximum length: 128 characters
 * - Blacklist check: rejection of common/compromised dictionary passwords
 * - Complexity check: requires mixed case and numbers/symbols
 */

const COMMON_PASSWORD_BLACKLIST = new Set([
  "password12345",
  "admin12345678",
  "administrator1",
  "triptolanka2026",
  "123456789012",
  "qwertyuiop12",
  "welcome123456",
  "letmein123456",
  "changeme12345",
  "iloveyou12345",
  "systemadmin12",
  "supersecret12",
  "srilankatours",
]);

export interface PasswordValidationResult {
  valid: boolean;
  error?: string;
}

export function validatePasswordPolicy(password: string): PasswordValidationResult {
  if (!password || typeof password !== "string") {
    return { valid: false, error: "Password is required." };
  }

  if (password.length < 12) {
    return {
      valid: false,
      error: "Password must be at least 12 characters long.",
    };
  }

  if (password.length > 128) {
    return {
      valid: false,
      error: "Password cannot exceed 128 characters.",
    };
  }

  const normalized = password.toLowerCase().trim();
  if (COMMON_PASSWORD_BLACKLIST.has(normalized)) {
    return {
      valid: false,
      error: "Password appears on common password blacklist. Please choose a stronger passphrase.",
    };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigitOrSpecial = /[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password);

  if (!hasLower || !hasUpper || !hasDigitOrSpecial) {
    return {
      valid: false,
      error: "Password must contain uppercase letters, lowercase letters, and at least one number or special character.",
    };
  }

  return { valid: true };
}
