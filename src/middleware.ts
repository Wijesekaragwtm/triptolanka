import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type UserRole,
  type SessionPayload,
} from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";

import { sanitizeReturnUrl } from "@/lib/security/url";

export type { UserRole, SessionPayload };

/**
 * Detects whether the current request is running in a non-production context
 * (staging, deploy preview, localhost, or any host differing from production SITE_URL).
 * Per Item 8, all non-production contexts MUST send X-Robots-Tag: noindex, nofollow, noarchive.
 */
export function isNonProductionOrPreviewHost(host?: string | null): boolean {
  // If APP_ENV is explicitly configured and not 'production', it is strictly non-production (Item H)
  if (process.env.APP_ENV && process.env.APP_ENV !== "production") {
    return true;
  }
  if (process.env.NODE_ENV !== "production") {
    return true;
  }
  const netlifyContext = process.env.CONTEXT || process.env.NETLIFY_CONTEXT;
  if (netlifyContext && netlifyContext !== "production") {
    return true;
  }
  const prodSiteUrl = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (!prodSiteUrl) {
    return true;
  }
  try {
    const prodHost = new URL(prodSiteUrl).host.toLowerCase().split(":")[0];
    if (host) {
      const requestHost = host.toLowerCase().split(":")[0];
      if (requestHost !== prodHost) {
        return true;
      }
    } else {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

function render503UnavailableHtml(pathname: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Service Temporarily Unavailable | Pearlians</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #faf8f5; color: #1a202c; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 40px; max-width: 480px; width: 100%; text-align: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    h1 { font-size: 24px; margin-bottom: 12px; color: #0d4d4d; }
    p { font-size: 14px; line-height: 1.6; color: #718096; margin-bottom: 24px; }
    .btn { display: inline-block; padding: 12px 24px; background: #0d4d4d; color: #ffffff; text-decoration: none; border-radius: 9999px; font-weight: 600; font-size: 14px; }
    @media (prefers-color-scheme: dark) {
      body { background: #0b0b0f; color: #f4f4f5; }
      .card { background: #141418; border-color: #2a2a31; color: #f4f4f5; }
      h1 { color: #f4f4f5; }
      p { color: #a1a1aa; }
      .btn { background: #6366f1; color: #ffffff; }
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Service Temporarily Unavailable</h1>
    <p>Our database authentication service is momentarily undergoing brief maintenance or reconnecting. Please try again shortly.</p>
    <a href="${pathname}" class="btn">Retry</a>
  </div>
</body>
</html>`;
}

/**
 * Checks whether a path is publicly accessible without an authenticated session.
 */
export function isPublicRoute(path: string): boolean {
  if (
    path === "/" ||
    path.startsWith("/destinations") ||
    path.startsWith("/attractions") ||
    path.startsWith("/packages") ||
    path.startsWith("/guides") ||
    path.startsWith("/gallery") ||
    path.startsWith("/places") ||
    path.startsWith("/r/") ||
    path.startsWith("/media/") ||
    path.startsWith("/about") ||
    path.startsWith("/contact") ||
    path.startsWith("/policies") ||
    path.startsWith("/verify") ||
    path.startsWith("/auth") ||
    path.startsWith("/unavailable") ||
    path.startsWith("/plan") ||
    path.startsWith("/builder") ||
    path.startsWith("/split") ||
    path.startsWith("/booking") ||
    path.startsWith("/checkout") ||
    path.startsWith("/api/health") ||
    path.startsWith("/api/auth") ||
    path.startsWith("/api/checkout") ||
    path.startsWith("/api/vehicles") ||
    path.startsWith("/api/webhooks") ||
    path === "/manifest.json" ||
    path === "/sw.js" ||
    path === "/robots.txt" ||
    path === "/sitemap.xml"
  ) {
    return true;
  }
  return false;
}

/**
 * Validates role-based route access boundaries (RBAC-01 through RBAC-15, OSC-1, PR-G1)
 */
export function isRouteAllowed(role: UserRole, path: string): boolean {
  if (isPublicRoute(path)) {
    return true;
  }

  // Normalize API sub-paths to unified permission structure (/api/admin -> /admin)
  const normPath = path.startsWith("/api/") ? path.slice(4) : path;

  // Admin exclusive areas (RBAC-04, RBAC-06, PR-G1)
  if (
    normPath.startsWith("/admin/finance") ||
    normPath.startsWith("/admin/statistics") ||
    normPath.startsWith("/admin/users") ||
    normPath.startsWith("/admin/settings") ||
    normPath.startsWith("/admin/alerts")
  ) {
    return role === "ADMIN";
  }

  // Admin and Website Manager operations areas (RBAC-04, RBAC-05)
  if (normPath.startsWith("/admin")) {
    return role === "ADMIN" || role === "WEBSITE_MANAGER";
  }

  // Partner portals (RBAC-07, RBAC-08)
  if (normPath.startsWith("/partner/hotel")) {
    return role === "HOTEL_OWNER" || role === "ADMIN";
  }
  if (normPath.startsWith("/partner/vehicle")) {
    return role === "VEHICLE_OWNER" || role === "ADMIN";
  }

  // Influencer portal (RBAC-09)
  if (normPath.startsWith("/influencer")) {
    return role === "INFLUENCER" || role === "ADMIN";
  }

  // Customer account portal (RBAC-01..03)
  if (normPath.startsWith("/account")) {
    return (
      role === "CUSTOMER" ||
      role === "ADMIN" ||
      role === "WEBSITE_MANAGER"
    );
  }

  return true;
}

function applySecurityHeaders(response: NextResponse, requestHost?: string | null): NextResponse {
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(self)"
  );

  if (isNonProductionOrPreviewHost(requestHost)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://sandbox.payhere.lk https://payhere.lk",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://images.unsplash.com https://sandbox.payhere.lk https://payhere.lk",
    "connect-src 'self' https://router.project-osrm.org https://api.resend.com https://*.supabase.co https://sandbox.payhere.lk https://payhere.lk",
    "frame-src 'self' https://sandbox.payhere.lk https://payhere.lk",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://sandbox.payhere.lk https://payhere.lk",
    "upgrade-insecure-requests",
  ].join("; ");

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

/**
 * Checks whether a route is an admin or money action that must ALWAYS bypass the 30s session cache (Hotfix-3 Item 8)
 */
export function isAdminOrMoneyRoute(pathname: string): boolean {
  const norm = pathname.startsWith("/api/") ? pathname.slice(4) : pathname;
  return (
    norm.startsWith("/admin") ||
    norm.startsWith("/auth/mfa") ||
    norm.startsWith("/auth/bootstrap") ||
    norm.startsWith("/checkout")
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestHost = request.headers.get("x-forwarded-host") || request.headers.get("host");

  // Item J: Direct /unavailable route strictly returns an actual HTTP 503 status code with Retry-After: 30
  if (pathname === "/unavailable") {
    return applySecurityHeaders(
      new NextResponse(render503UnavailableHtml(pathname), {
        status: 503,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Retry-After": "30",
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }),
      requestHost
    );
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  // Enforce authentication & RBAC on non-public routes (SEC-01)
  if (!isPublicRoute(pathname)) {
    const session = await verifySessionToken(token);

    let isSessionValid = Boolean(session && session.status === "ACTIVE");
    if (session && isSessionValid) {
      const bypassCache = isAdminOrMoneyRoute(pathname);
      const activeCheck = await validateActiveUserSession(session, { bypassCache });
      if (!activeCheck.valid) {
        if (activeCheck.httpStatus === 503) {
          if (pathname.startsWith("/api/")) {
            return applySecurityHeaders(
              NextResponse.json(
                {
                  error: "SERVICE_UNAVAILABLE",
                  message: "Authentication database is temporarily unavailable. Failing closed.",
                  reason: activeCheck.reason,
                },
                { status: 503 }
              ),
              requestHost
            );
          }
          // For page requests: render 503 Service Unavailable HTML page (Item 3)
          return applySecurityHeaders(
            new NextResponse(render503UnavailableHtml(pathname), {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "30" },
            }),
            requestHost
          );
        }

        // For BLOCKED or SUSPENDED users: show clear account status page, not a redirect loop (Item 3)
        if (
          activeCheck.user?.status === "SUSPENDED" ||
          activeCheck.user?.status === "BLOCKED" ||
          activeCheck.reason === "USER_SUSPENDED" ||
          activeCheck.reason === "USER_BLOCKED"
        ) {
          if (pathname.startsWith("/api/")) {
            const suspendedResp = applySecurityHeaders(
              NextResponse.json(
                {
                  error: "ACCOUNT_SUSPENDED",
                  message: "Your account is currently suspended or blocked. Please contact concierge@pearlians.com.",
                },
                { status: 403 }
              ),
              requestHost
            );
            suspendedResp.cookies.delete(SESSION_COOKIE_NAME);
            return suspendedResp;
          }
          const suspendedUrl = new URL("/auth/suspended", request.url);
          const redirectResp = applySecurityHeaders(NextResponse.redirect(suspendedUrl), requestHost);
          redirectResp.cookies.delete(SESSION_COOKIE_NAME);
          return redirectResp;
        }

        isSessionValid = false;
      }
    }

    if (!session || !isSessionValid) {
      if (pathname.startsWith("/api/")) {
        const unauthResp = applySecurityHeaders(
          NextResponse.json(
            { error: "UNAUTHORIZED", message: "Valid active session required or session revoked." },
            { status: 401 }
          ),
          requestHost
        );
        unauthResp.cookies.delete(SESSION_COOKIE_NAME);
        return unauthResp;
      }
      const signInUrl = new URL("/auth/sign-in", request.url);
      const safeTarget = sanitizeReturnUrl(pathname, "/");
      if (safeTarget && safeTarget !== "/") {
        signInUrl.searchParams.set("next", safeTarget);
        signInUrl.searchParams.set("returnTo", safeTarget);
      }
      const redirectResp = applySecurityHeaders(NextResponse.redirect(signInUrl), requestHost);
      redirectResp.cookies.delete(SESSION_COOKIE_NAME);
      return redirectResp;
    }

    if (!isRouteAllowed(session.role, pathname)) {
      if (pathname.startsWith("/api/")) {
        return applySecurityHeaders(
          NextResponse.json(
            { error: "FORBIDDEN", message: `Role ${session.role} cannot access ${pathname}` },
            { status: 403 }
          ),
          requestHost
        );
      }
      const forbiddenUrl = new URL("/auth/sign-in", request.url);
      forbiddenUrl.searchParams.set("error", "forbidden");
      const safeTarget = sanitizeReturnUrl(pathname, "/");
      if (safeTarget && safeTarget !== "/") {
        forbiddenUrl.searchParams.set("next", safeTarget);
        forbiddenUrl.searchParams.set("returnTo", safeTarget);
      }
      return applySecurityHeaders(NextResponse.redirect(forbiddenUrl), requestHost);
    }
  } else if (token && !pathname.startsWith("/api/auth/") && !pathname.startsWith("/api/checkout")) {
    // Public routes (Hotfix-3 Item 2):
    // Never fail with 401 or 503 on a bad session; treat as guest and clear stale/forged cookie if invalid.
    const session = await verifySessionToken(token);
    if (!session) {
      const response = NextResponse.next();
      response.cookies.delete(SESSION_COOKIE_NAME);
      return applySecurityHeaders(response, requestHost);
    }
  }

  const response = NextResponse.next();
  return applySecurityHeaders(response, requestHost);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
