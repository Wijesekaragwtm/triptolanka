import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes max lifetime

// In-memory replay prevention cache for consumed mock tokens
const usedTokens = new Set<string>();

/**
 * Creates a short-lived, cryptographically signed token for a mock payment attempt.
 * Must only be called by an authenticated user in mock mode.
 */
export function createMockPaymentToken(params: {
  orderId: string;
  amountCents: number;
  currency: string;
  mockSecret: string;
}): string {
  const expiresAt = Date.now() + TOKEN_EXPIRY_MS;
  const nonce = Math.random().toString(36).slice(2, 10);
  const data = `${params.orderId}:${params.amountCents}:${params.currency}:${expiresAt}:${nonce}`;
  const hmac = createHmac("sha256", params.mockSecret).update(data).digest("hex");
  return Buffer.from(JSON.stringify({ data, hmac })).toString("base64url");
}

/**
 * Verifies a mock payment token and ensures:
 * 1. Valid HMAC using the provided mockSecret
 * 2. Token is not expired
 * 3. Parameters in token match the payload
 * 4. Token has not been replayed
 */
export function verifyAndConsumeMockPaymentToken(
  token: string,
  params: {
    orderId: string;
    amountCents: number;
    currency: string;
    mockSecret: string;
  }
): { valid: boolean; reason?: string } {
  try {
    if (usedTokens.has(token)) {
      return { valid: false, reason: "REPLAY_DETECTED: Mock payment token has already been consumed." };
    }

    const decoded = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
    const { data, hmac } = decoded;

    if (!data || !hmac) {
      return { valid: false, reason: "MALFORMED_TOKEN" };
    }

    const expectedHmac = createHmac("sha256", params.mockSecret).update(data).digest("hex");
    const hmacBuf = Buffer.from(hmac, "hex");
    const expBuf = Buffer.from(expectedHmac, "hex");

    if (hmacBuf.length !== expBuf.length || !timingSafeEqual(hmacBuf, expBuf)) {
      return { valid: false, reason: "INVALID_TOKEN_SIGNATURE" };
    }

    const [orderId, amountCentsStr, currency, expiresAtStr] = data.split(":");
    if (orderId !== params.orderId) {
      return { valid: false, reason: "TOKEN_ORDER_MISMATCH" };
    }
    if (Number(amountCentsStr) !== params.amountCents) {
      return { valid: false, reason: "TOKEN_AMOUNT_MISMATCH" };
    }
    if (currency !== params.currency) {
      return { valid: false, reason: "TOKEN_CURRENCY_MISMATCH" };
    }

    const expiresAt = Number(expiresAtStr);
    if (Date.now() > expiresAt) {
      return { valid: false, reason: "TOKEN_EXPIRED" };
    }

    // Mark token as consumed
    usedTokens.add(token);
    // Cleanup old tokens if cache grows large
    if (usedTokens.size > 1000) {
      usedTokens.clear();
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "TOKEN_PARSING_ERROR" };
  }
}
