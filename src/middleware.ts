import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type UserRole,
  type SessionPayload,
} from "@/lib/auth/session";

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
 * Validates role-based route access boundaries (RBAC-01 through RBAC-15, OSC-1)
 */
export function isRouteAllowed(role: UserRole, path: string): boolean {
  if (isPublicRoute(path)) {
    return true;
  }

  // Admin exclusive areas (RBAC-04, RBAC-06)
  if (
    path.startsWith("/admin/finance") ||
    path.startsWith("/admin/users") ||
    path.startsWith("/admin/settings") ||
    path.startsWith("/api/admin/finance") ||
    path.startsWith("/api/admin/users") ||
    path.startsWith("/api/admin/settings")
  ) {
    return role === "ADMIN";
  }

  // General Admin / Website Manager catalog & ops (RBAC-05, WS7)
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
    return role === "ADMIN" || role === "WEBSITE_MANAGER";
  }

  // Customer account portal & manifest API
  if (path.startsWith("/account") || path.startsWith("/api/account")) {
    return role === "CUSTOMER" || role === "ADMIN";
  }

  // Partner: Hotel Owner (RBAC-11, RBAC-12)
  if (path.startsWith("/partner/hotel") || path.startsWith("/api/partner/hotel")) {
    return role === "HOTEL_OWNER" || role === "ADMIN";
  }

  // Partner: Vehicle Owner (RBAC-14, RBAC-15)
  if (path.startsWith("/partner/vehicle") || path.startsWith("/api/partner/vehicle")) {
    return role === "VEHICLE_OWNER" || role === "ADMIN";
  }

  // Influencer Partner (OSC-1, OSC-7, WS7)
  if (path.startsWith("/influencer") || path.startsWith("/api/influencer")) {
    return role === "INFLUENCER" || role === "ADMIN";
  }

  return false;
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  const isProd = process.env.NODE_ENV === "production";

  // 1. Mandatory Security Headers (Blueprint §5.2 & SEC-10)
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(self)");
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );

  // 2. Content-Security-Policy (SEC-10: no unsafe-eval or localhost in production)
  const scriptSrc = isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-eval' 'unsafe-inline'";
  const connectSrc = isProd
    ? "connect-src 'self' https:"
    : "connect-src 'self' https: http://localhost:* ws://localhost:*";

  const csp = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "font-src 'self' data:",
    connectSrc,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Enforce authentication & RBAC on non-public routes (SEC-01)
  if (!isPublicRoute(pathname)) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);

    if (!session || session.status !== "ACTIVE") {
      if (pathname.startsWith("/api/")) {
        return applySecurityHeaders(
          NextResponse.json(
            { error: "UNAUTHORIZED", message: "Valid active session required." },
            { status: 401 }
          )
        );
      }
      const signInUrl = new URL("/auth/sign-in", request.url);
      signInUrl.searchParams.set("next", pathname);
      return applySecurityHeaders(NextResponse.redirect(signInUrl));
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
