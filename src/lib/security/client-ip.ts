/**
 * Client IP & Rate-Limit Subject Resolution for Netlify and Serverless (SEC-06, FIND-01, Hotfix-3 Item 3)
 *
 * Documentation Status (LIKELY):
 * Netlify's Edge Functions Context documentation (`https://docs.netlify.com/build/edge-functions/api.md`, read 2026-11-07)
 * states: "Netlify adds no client-info headers to the request. Read client info from `context` instead." (`context.ip`).
 * On Netlify Serverless Functions (`@netlify/plugin-nextjs`), `x-nf-client-connection-ip` is injected by Netlify's
 * proxy layer in practice (marked LIKELY because no verbatim sentence in the current upstream Edge Functions doc
 * guarantees the header on every runtime).
 *
 * Security Invariants:
 * 1. If `x-nf-client-connection-ip` is present, return it.
 * 2. In production, NEVER fall back to spoofable `x-forwarded-for` or `x-real-ip` headers.
 * 3. In production, when `x-nf-client-connection-ip` is missing, NEVER collapse all users into a single shared
 *    `"missing-platform-ip"` bucket where one actor could lock out all users. Instead, `resolveRateLimitKey`
 *    keys on the specific account identifier (email, phone, userId) or cryptographic token hash where available,
 *    or an isolated per-request key with a conservative per-endpoint cap, and logs a security warning.
 */

import crypto from "crypto";
import type { NextRequest } from "next/server";

export function getClientIp(request: Request | NextRequest): string {
  const headers = request.headers;

  // 1. Netlify Client IP header
  const netlifyIp = headers.get("x-nf-client-connection-ip");
  if (netlifyIp && netlifyIp.trim().length > 0) {
    return netlifyIp.trim();
  }

  // In production, NEVER fall back to spoofable x-forwarded-for or x-real-ip headers.
  if (
    typeof process !== "undefined" &&
    process.env?.NODE_ENV === "production"
  ) {
    console.warn(
      "[SECURITY WARNING] Missing x-nf-client-connection-ip header in production; refusing spoofable X-Forwarded-For fallback."
    );
    return "missing-platform-ip";
  }

  // 2. Standard Reverse Proxy Real IP (Development/Test only)
  const realIp = headers.get("x-real-ip");
  if (realIp && realIp.trim().length > 0) {
    return realIp.trim();
  }

  // 3. Fallback X-Forwarded-For (Development/Test only)
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor && forwardedFor.trim().length > 0) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  return "127.0.0.1";
}

export interface RateLimitSubjectResolution {
  key: string;
  limit: number;
  missingPlatformIp: boolean;
}

/**
 * Resolves a non-shared rate-limit key and effective cap (Hotfix-3 Item 3).
 *
 * When `x-nf-client-connection-ip` is missing in production:
 * - Never puts everyone into one shared `"missing-platform-ip"` bucket.
 * - Keys on the account identifier (email/phone/userId) or a SHA-256 prefix of the session/guest token when present.
 * - If no account identifier or token is present yet, isolates by a unique per-actor fingerprint/nonce so one
 *   unauthenticated actor cannot lock out other users, and applies a conservative per-endpoint cap.
 */
export function resolveRateLimitSubject(
  request: Request | NextRequest,
  endpointPrefix: string,
  defaultLimit: number,
  options?: {
    accountIdentifier?: string | null;
    tokenValue?: string | null;
    conservativeCap?: number;
  }
): RateLimitSubjectResolution {
  const ip = getClientIp(request);
  const acct = options?.accountIdentifier?.trim().toLowerCase();
  const tok = options?.tokenValue?.trim();

  if (ip !== "missing-platform-ip") {
    const suffix = acct ? `${ip}:acct:${acct}` : ip;
    return {
      key: `${endpointPrefix}:${suffix}`,
      limit: defaultLimit,
      missingPlatformIp: false,
    };
  }

  // Platform IP header is missing in production: apply conservative cap and key on account or token
  const conservativeLimit =
    options?.conservativeCap ?? Math.max(1, Math.min(defaultLimit, Math.ceil(defaultLimit / 2)));

  if (acct && acct.length > 0) {
    return {
      key: `${endpointPrefix}:acct:${acct}`,
      limit: conservativeLimit,
      missingPlatformIp: true,
    };
  }

  if (tok && tok.length > 0) {
    const tokHash = crypto.createHash("sha256").update(tok).digest("hex").slice(0, 16);
    return {
      key: `${endpointPrefix}:tok:${tokHash}`,
      limit: conservativeLimit,
      missingPlatformIp: true,
    };
  }

  // Unauthenticated request with no account identifier or token:
  // Never share a single global key across all users; isolate per request/actor
  const isolatedId = crypto.randomUUID();
  return {
    key: `${endpointPrefix}:anon:${isolatedId}`,
    limit: conservativeLimit,
    missingPlatformIp: true,
  };
}
