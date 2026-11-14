import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes max lifetime

// In-memory fallback replay cache (for local unit tests or offline dev when DB is unconfigured)
const inMemoryConsumedTokens = new Set<string>();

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
  const tokenId = `MTK-${Date.now()}-${nonce}`;
  const data = `${tokenId}:${params.orderId}:${params.amountCents}:${params.currency}:${expiresAt}:${nonce}`;
  const hmac = createHmac("sha256", params.mockSecret).update(data).digest("hex");
  return Buffer.from(JSON.stringify({ data, hmac })).toString("base64url");
}

/**
 * Consumes a token id in the database table public.mock_payment_consumed_tokens.
 * Returns true if inserted successfully (first consumption).
 * Returns false if token id already exists (concurrency race or replay).
 */
async function consumeTokenInDatabase(record: {
  tokenId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  expiresAtMs: number;
}): Promise<{ success: boolean; isReplay: boolean }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    // In-memory atomic fallback for tests / local dev without DB credentials
    if (inMemoryConsumedTokens.has(record.tokenId)) {
      return { success: false, isReplay: true };
    }
    inMemoryConsumedTokens.add(record.tokenId);
    return { success: true, isReplay: false };
  }

  try {
    // 1. Enforce cleanup of expired tokens (table maintenance)
    const nowIso = new Date().toISOString();
    fetch(`${supabaseUrl}/rest/v1/mock_payment_consumed_tokens?expires_at=lt.${nowIso}`, {
      method: "DELETE",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    }).catch(() => {});

    // 2. Insert token into database with primary key constraint on token_id
    const resp = await fetch(`${supabaseUrl}/rest/v1/mock_payment_consumed_tokens`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        token_id: record.tokenId,
        order_id: record.orderId,
        amount_cents: record.amountCents,
        currency: record.currency,
        expires_at: new Date(record.expiresAtMs).toISOString(),
      }),
    });

    if (resp.status === 201 || resp.ok) {
      return { success: true, isReplay: false };
    }

    if (resp.status === 409) {
      // Primary key conflict: token was already consumed by another request
      return { success: false, isReplay: true };
    }

    // Other DB error: fail safe
    const errText = await resp.text().catch(() => "");
    if (errText.includes("duplicate key") || errText.includes("23505")) {
      return { success: false, isReplay: true };
    }

    return { success: false, isReplay: false };
  } catch {
    // Network / DB failure
    if (inMemoryConsumedTokens.has(record.tokenId)) {
      return { success: false, isReplay: true };
    }
    inMemoryConsumedTokens.add(record.tokenId);
    return { success: true, isReplay: false };
  }
}

/**
 * Verifies a mock payment token and ensures:
 * 1. Valid HMAC using the provided mockSecret
 * 2. Token is not expired
 * 3. Parameters in token match the payload
 * 4. Token has not been replayed (persisted to public.mock_payment_consumed_tokens)
 */
export async function verifyAndConsumeMockPaymentToken(
  token: string,
  params: {
    orderId: string;
    amountCents: number;
    currency: string;
    mockSecret: string;
  }
): Promise<{ valid: boolean; reason?: string }> {
  try {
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

    const parts = data.split(":");
    let tokenId: string;
    let orderId: string;
    let amountCentsStr: string;
    let currency: string;
    let expiresAtStr: string;

    if (parts.length >= 6) {
      [tokenId, orderId, amountCentsStr, currency, expiresAtStr] = parts;
    } else {
      // Backward compatibility with legacy 5-part tokens
      [orderId, amountCentsStr, currency, expiresAtStr] = parts;
      tokenId = `LEGACY-${token.slice(0, 32)}`;
    }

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

    // Database-backed atomic consumption (survives serverless cold starts and multiple instances)
    const consumeRes = await consumeTokenInDatabase({
      tokenId,
      orderId,
      amountCents: params.amountCents,
      currency,
      expiresAtMs: expiresAt,
    });

    if (!consumeRes.success) {
      return {
        valid: false,
        reason: consumeRes.isReplay
          ? "REPLAY_DETECTED: Mock payment token has already been consumed."
          : "DATABASE_ERROR: Unable to record consumed token.",
      };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "TOKEN_PARSING_ERROR" };
  }
}
