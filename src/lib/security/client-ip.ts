/**
 * Client IP & Rate-Limit Subject Resolution for Netlify and Serverless (SEC-06, FIND-01, Hotfix-4 Item 3)
 *
 * Documentation Status (LIKELY — NEEDS STAGING VERIFICATION):
 * Netlify's Edge Functions Context documentation (`https://docs.netlify.com/build/edge-functions/api.md`, read 2026-11-07)
 * states: "Netlify adds no client-info headers to the request. Read client info from `context` instead." (`context.ip`).
 * On Netlify Serverless Functions (`@netlify/plugin-nextjs`), `x-nf-client-connection-ip` is injected by Netlify's
 * CDN/proxy layer in practice (marked LIKELY / NEEDS STAGING RUN until observed on the live staging deploy via
 * `GET /api/health?inspectHeaders=1`, which logs sorted header NAMES only, never values).
 *
 * Degraded Mode Design (When `x-nf-client-connection-ip` is missing in production):
 * 1. NEVER fall back to spoofable `x-forwarded-for` or `x-real-ip` headers in production.
 * 2. Increment a monotonic degraded-mode counter (`degradedMissingIpCount`) and emit a structured
 *    security alert (`[DEGRADED RATE-LIMIT ALERT]`) with the counter and observed header names (names only, never values).
 * 3. Where an account identifier (`email` / `phone` / `userId`), cryptographic token (`session` / `guestCheckoutToken`),
 *    or `bookingRef` is present, key the rate limit strictly on that identifier (`acct:<id>`, `tok:<sha256>`, or `ref:<ref>`)
 *    with a conservative cap (`conservativeCap`). One attacker targeting `victim@example.com` cannot lock out
 *    `other@example.com` because each account/token/booking has its own bucket.
 * 4. Where NO identifier, token, or booking reference exists (e.g., anonymous `GET /api/checkout` token minting),
 *    apply a conservative endpoint surge cap (`<endpointPrefix>:degraded_anon_surge_cap`).
 *    HONEST RESIDUAL RISK (documented in `docs/DEPLOY_RUNBOOK.md` Section 6):
 *    If `x-nf-client-connection-ip` is missing in production AND the caller is completely unauthenticated with no
 *    account identifier, token, or booking reference, either:
 *      (a) anonymous callers share the degraded endpoint surge bucket (allowing a single attacker to exhaust
 *          anonymous token minting for that 60-second window while authenticated/identified flows remain unaffected), OR
 *      (b) without a shared surge bucket, anonymous callers would have no per-actor rate limit.
 *    We choose (a) for anonymous token-minting endpoints to bound resource consumption, while keeping all
 *    account/token/booking-identified endpoints isolated per identifier.
 */

import crypto from "crypto";
import type { NextRequest } from "next/server";

let degradedMissingIpCount = 0;

export function getDegradedMissingIpCount(): number {
  return degradedMissingIpCount;
}

export function resetDegradedMissingIpCountForTesting(): void {
  degradedMissingIpCount = 0;
}

/**
 * Extracts ONLY sorted, lowercase HTTP header names from a request (never values)
 * for safe staging diagnostics on Netlify route handlers (Hotfix-4 Item 3).
 */
export function getObservedRequestHeaderNames(request: Request | NextRequest): string[] {
  const names: string[] = [];
  request.headers.forEach((_value, key) => {
    names.push(key.toLowerCase());
  });
  return Array.from(new Set(names)).sort();
}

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
  degradedModeReason?: "IDENTIFIED_BY_ACCOUNT" | "IDENTIFIED_BY_TOKEN" | "IDENTIFIED_BY_BOOKING_REF" | "ANONYMOUS_SURGE_CAP";
  degradedTriggerCount?: number;
}

/**
 * Resolves a rate-limit key and effective cap (Hotfix-4 Item 3).
 *
 * Normal mode (`x-nf-client-connection-ip` present, or dev/test):
 * - Keys on `<endpointPrefix>:<ip>` (plus `:acct:<accountIdentifier>` when provided).
 *
 * Degraded mode (`x-nf-client-connection-ip` missing in production):
 * - Increments `degradedMissingIpCount` and emits a structured `[DEGRADED RATE-LIMIT ALERT]` log with header names only.
 * - Keys on `accountIdentifier` (`acct:<id>`), `tokenValue` (`tok:<sha256>`), or `bookingRef` (`ref:<bookingRef>`)
 *   when any is available.
 * - When none of those exist (anonymous caller), uses `<endpointPrefix>:degraded_anon_surge_cap` with a conservative cap.
 *   Note: In this anonymous degraded fallback, one actor can exhaust the anonymous surge cap for that endpoint window,
 *   which is documented as a residual risk in `docs/DEPLOY_RUNBOOK.md`.
 */
export function resolveRateLimitSubject(
  request: Request | NextRequest,
  endpointPrefix: string,
  defaultLimit: number,
  options?: {
    accountIdentifier?: string | null;
    tokenValue?: string | null;
    bookingRef?: string | null;
    conservativeCap?: number;
  }
): RateLimitSubjectResolution {
  const ip = getClientIp(request);
  const acct = options?.accountIdentifier?.trim().toLowerCase();
  const tok = options?.tokenValue?.trim();
  const ref = options?.bookingRef?.trim().toUpperCase();

  if (ip !== "missing-platform-ip") {
    const suffix = acct ? `${ip}:acct:${acct}` : ref ? `${ip}:ref:${ref}` : ip;
    return {
      key: `${endpointPrefix}:${suffix}`,
      limit: defaultLimit,
      missingPlatformIp: false,
    };
  }

  // Degraded mode triggered in production: increment counter and emit structured alert with header NAMES only
  degradedMissingIpCount += 1;
  const currentCount = degradedMissingIpCount;
  const headerNames = getObservedRequestHeaderNames(request);

  const conservativeLimit =
    options?.conservativeCap ?? Math.max(1, Math.min(defaultLimit, Math.ceil(defaultLimit / 2)));

  let degradedModeReason: RateLimitSubjectResolution["degradedModeReason"] = "ANONYMOUS_SURGE_CAP";
  let resolvedKey = `${endpointPrefix}:degraded_anon_surge_cap`;

  if (acct && acct.length > 0) {
    degradedModeReason = "IDENTIFIED_BY_ACCOUNT";
    resolvedKey = `${endpointPrefix}:acct:${acct}`;
  } else if (tok && tok.length > 0) {
    degradedModeReason = "IDENTIFIED_BY_TOKEN";
    const tokHash = crypto.createHash("sha256").update(tok).digest("hex").slice(0, 16);
    resolvedKey = `${endpointPrefix}:tok:${tokHash}`;
  } else if (ref && ref.length > 0) {
    degradedModeReason = "IDENTIFIED_BY_BOOKING_REF";
    resolvedKey = `${endpointPrefix}:ref:${ref}`;
  }

  console.warn(
    `[DEGRADED RATE-LIMIT ALERT] endpoint=${endpointPrefix} count=${currentCount} mode=${degradedModeReason} headerNames=${JSON.stringify(
      headerNames
    )}`
  );

  return {
    key: resolvedKey,
    limit: conservativeLimit,
    missingPlatformIp: true,
    degradedModeReason,
    degradedTriggerCount: currentCount,
  };
}
