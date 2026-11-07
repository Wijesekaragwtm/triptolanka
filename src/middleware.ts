import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type UserRole,
  type SessionPayload,
} from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";

export type { UserRole, SessionPayload };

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
    normPath.startsWith("/admin/settings")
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

function applySecurityHeaders(response: NextResponse): NextResponse {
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

  // Immediate permanent redirect for /builder dead links -> /plan (PR-G1, OI-A)
  if (pathname === "/builder" || pathname.startsWith("/builder/")) {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = "/plan";
    return applySecurityHeaders(NextResponse.redirect(targetUrl, 308));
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
          return applySecurityHeaders(
            NextResponse.json(
              {
                error: "SERVICE_UNAVAILABLE",
                message: "Authentication database is temporarily unavailable. Failing closed.",
                reason: activeCheck.reason,
              },
              { status: 503 }
            )
          );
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
          )
        );
        unauthResp.cookies.delete(SESSION_COOKIE_NAME);
        return unauthResp;
      }
      const signInUrl = new URL("/auth/sign-in", request.url);
      signInUrl.searchParams.set("next", pathname);
      const redirectResp = applySecurityHeaders(NextResponse.redirect(signInUrl));
      redirectResp.cookies.delete(SESSION_COOKIE_NAME);
      return redirectResp;
    }

    if (!isRouteAllowed(session.role, pathname)) {
      if (pathname.startsWith("/api/")) {
        return applySecurityHeaders(
          NextResponse.json(
            { error: "FORBIDDEN", message: `Role ${session.role} cannot access ${pathname}` },
            { status: 403 }
          )
        );
      }
      const forbiddenUrl = new URL("/auth/sign-in", request.url);
      forbiddenUrl.searchParams.set("error", "forbidden");
      forbiddenUrl.searchParams.set("next", pathname);
      return applySecurityHeaders(NextResponse.redirect(forbiddenUrl));
    }
  } else if (token && !pathname.startsWith("/api/auth/") && !pathname.startsWith("/api/checkout")) {
    // Public routes (Hotfix-3 Item 2):
    // Never fail with 401 or 503 on a bad session; treat as guest and clear stale/forged cookie if invalid.
    const session = await verifySessionToken(token);
    if (!session) {
      const response = NextResponse.next();
      response.cookies.delete(SESSION_COOKIE_NAME);
      return applySecurityHeaders(response);
    }
  }

  const response = NextResponse.next();
  return applySecurityHeaders(response);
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
