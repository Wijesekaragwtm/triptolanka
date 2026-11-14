/**
 * RFC 6238 TOTP Multi-Factor Authentication Engine (SEC-01, OSC-2)
 *
 * Implements pure cryptographic TOTP (HMAC-SHA1, 30s window, 6 digits)
 * and single-use recovery code generation without external runtime dependencies.
 */
import * as crypto from "crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generates a cryptographically random 20-byte (160-bit) Base32 secret for TOTP enrollment
 */
export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  return base32Encode(bytes);
}

/**
 * Generates standard otpauth:// URI for authenticator QR codes (Google Authenticator, 1Password, Authy)
 */
export function generateOtpAuthUri(email: string, secret: string, issuer = "TripToLanka"): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const encIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Computes 6-digit TOTP code for a given timestamp counter
 */
export function computeTotpCode(secret: string, timeStep = Math.floor(Date.now() / 1000 / 30)): string {
  const key = base32Decode(secret);
  const counterBuffer = Buffer.alloc(8);
  // Big-endian 64-bit integer
  counterBuffer.writeBigInt64BE(BigInt(timeStep));

  const hmac = crypto.createHmac("sha1", key).update(counterBuffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;

  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = (binary % 1_000_000).toString().padStart(6, "0");
  return otp;
}

/**
 * Verifies a 6-digit TOTP code allowing +/- 1 window drift (prev, current, next 30s)
 */
export function verifyTotpCodeStrict(secret: string, token: string): boolean {
  if (!token || token.trim().length !== 6) {
    return false;
  }

  const currentWindow = Math.floor(Date.now() / 1000 / 30);
  const normalized = token.trim();

  for (let delta = -1; delta <= 1; delta++) {
    const candidate = computeTotpCode(secret, currentWindow + delta);
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(normalized))) {
      return true;
    }
  }

  return false;
}

/**
 * Generates 8 single-use cryptographically secure recovery codes
 */
export function generateRecoveryCodes(count = 8): { rawCodes: string[]; hashedCodes: string[] } {
  const rawCodes: string[] = [];
  const hashedCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    const raw = `${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const hash = crypto.createHash("sha256").update(raw).digest("hex");
    rawCodes.push(raw);
    hashedCodes.push(hash);
  }

  return { rawCodes, hashedCodes };
}

/**
 * Verifies and burns a single-use recovery code
 */
export function verifyAndBurnRecoveryCode(
  inputCode: string,
  storedHashedCodes: string[]
): { valid: boolean; remainingHashes: string[] } {
  const normInput = inputCode.trim().toUpperCase();
  const inputHash = crypto.createHash("sha256").update(normInput).digest("hex");

  const idx = storedHashedCodes.findIndex((h) => h === inputHash);
  if (idx === -1) {
    return { valid: false, remainingHashes: storedHashedCodes };
  }

  const remaining = [...storedHashedCodes];
  remaining.splice(idx, 1);
  return { valid: true, remainingHashes: remaining };
}
