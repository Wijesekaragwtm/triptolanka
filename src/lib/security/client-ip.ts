/**
 * Non-spoofable Client IP Resolution for Netlify and Serverless (SEC-06, FIND-01)
 *
 * On Netlify, the edge proxy strips client-supplied forged IP headers and sets
 * `x-nf-client-connection-ip`. This header contains the authentic client IP
 * directly observed by Netlify's edge infrastructure and cannot be spoofed by downstream clients.
 *
 * Fallback precedence for development and proxies:
 * 1. x-nf-client-connection-ip (Netlify authoritative edge header)
 * 2. x-real-ip (Standard reverse proxy header)
 * 3. x-forwarded-for (First comma-separated IP if behind trusted reverse proxy)
 * 4. Fallback "127.0.0.1"
 */

import type { NextRequest } from "next/server";

export function getClientIp(request: Request | NextRequest): string {
  const headers = request.headers;

  // 1. Authoritative Netlify Client IP (Non-spoofable on Netlify CDN)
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
      "[SECURITY WARNING] Missing authoritative x-nf-client-connection-ip header in production; refusing spoofable X-Forwarded-For fallback."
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
