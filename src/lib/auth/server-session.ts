import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  getDefaultRedirectForRole,
  type SessionPayload,
  type UserRole,
} from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";
import { sanitizeReturnUrl } from "@/lib/security/url";

/**
 * Authoritatively retrieves and verifies the user session on the server from request cookies (RBAC-01..15, SEC-01, Item C).
 * Used by Server Layouts, Server Components, and Server Actions to enforce authorization directly on the server.
 * Validates user record against active resolver/database state.
 */
/**
 * Determines whether a route or role requires strictly uncached live database status checks
 * (Item 4: Keep bypassCache for ADMIN, WEBSITE_MANAGER, finance and money pages;
 * for other roles allow the short 30-second cache).
 */
export function shouldBypassCacheForRoleOrPath(role?: UserRole, path?: string): boolean {
  if (role === "ADMIN" || role === "WEBSITE_MANAGER") {
    return true;
  }
  if (path) {
    const norm = path.toLowerCase();
    if (
      norm.includes("/admin") ||
      norm.includes("/finance") ||
      norm.includes("/payout") ||
      norm.includes("/checkout")
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Authoritatively retrieves and verifies the user session on the server from request cookies (RBAC-01..15, SEC-01, Item C, Item 4).
 * Used by Server Layouts, Server Components, and Server Actions to enforce authorization directly on the server.
 * Validates user record against active resolver/database state.
 */
export async function getServerSession(options?: {
  bypassCache?: boolean;
  currentPath?: string;
}): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const session = await verifySessionToken(token);
  if (!session || session.status !== "ACTIVE") {
    return null;
  }

  const shouldBypass =
    options?.bypassCache ?? shouldBypassCacheForRoleOrPath(session.role, options?.currentPath);

  const activeCheck = await validateActiveUserSession(session, { bypassCache: shouldBypass });
  if (!activeCheck.valid || !activeCheck.user || activeCheck.user.status !== "ACTIVE") {
    return null;
  }

  return {
    userId: activeCheck.user.userId,
    email: activeCheck.user.email,
    name: activeCheck.user.name,
    role: activeCheck.user.role,
    status: activeCheck.user.status as "ACTIVE" | "PENDING_APPROVAL",
    linkedHotelId: activeCheck.user.linkedHotelId,
    linkedVehicleId: activeCheck.user.linkedVehicleId,
    linkedInfluencerId: activeCheck.user.linkedInfluencerId,
    mfaVerified: session.mfaVerified,
    sessionVersion: activeCheck.user.sessionVersion ?? session.sessionVersion,
    issuedAt: session.issuedAt,
    lastActive: session.lastActive,
    exp: session.exp,
  };
}

/**
 * Server-side authorization check helper.
 * Returns the verified session if authorized, or null if unauthorized.
 */
export async function requireServerSessionForRoles(
  allowedRoles: UserRole[],
  options?: { bypassCache?: boolean; currentPath?: string }
): Promise<SessionPayload | null> {
  const session = await getServerSession(options);
  if (!session) {
    return null;
  }
  if (!allowedRoles.includes(session.role)) {
    return null;
  }
  return session;
}

/**
 * Enforces server-side authorization directly on Server Page Components (RBAC-01..15, SEC-01, Items 3, 4, C, D, H).
 *
 * Invariants:
 * 1. Database-backed status check:
 *    - Uses live DB lookup (bypassCache: true) for ADMIN, WEBSITE_MANAGER, and finance/money paths.
 *    - Allows short 30-second cache for regular traveler/partner standard pages (Item 4).
 * 2. Database failure on pages (Item 3): when status lookup fails (LOOKUP_FAILED, status 503),
 *    redirects to /unavailable (503 Service Unavailable), NEVER to sign-in.
 * 3. Suspended/Blocked users (Item 3): redirects to /auth/suspended (clean status view),
 *    NEVER a redirect loop back to sign-in.
 * 4. Open-redirect prevention: returnUrl is sanitized strictly via sanitizeReturnUrl before inclusion in redirect URL.
 * 5. Role mismatch redirect: if authenticated but role is forbidden, redirects to authorized default route
 *    with ?notice=forbidden flag (allowlisted UI banner) — NEVER to sign-in page.
 */
export async function assertPageAccess(
  allowedRoles: UserRole[],
  options?: { returnUrl?: string; bypassCache?: boolean }
): Promise<SessionPayload> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const rawReturn = options?.returnUrl;
  const sanitized = rawReturn ? sanitizeReturnUrl(rawReturn, "") : "";
  const returnToParam = sanitized && sanitized !== "/" ? `?returnTo=${encodeURIComponent(sanitized)}` : "";

  if (!token) {
    redirect(`/auth/sign-in${returnToParam}`);
  }

  const session = await verifySessionToken(token);
  if (!session) {
    redirect(`/auth/sign-in${returnToParam}`);
  }

  if (session.status === "SUSPENDED" || session.status === "BLOCKED") {
    redirect("/auth/suspended");
  }

  // Determine cache policy per Item 4
  const shouldBypass =
    options?.bypassCache ?? shouldBypassCacheForRoleOrPath(session.role, options?.returnUrl);

  const activeCheck = await validateActiveUserSession(session, { bypassCache: shouldBypass });

  if (!activeCheck.valid) {
    // Item 3: When lookup fails due to database connectivity/timeout, fail with 503
    if (activeCheck.httpStatus === 503) {
      redirect("/unavailable");
    }

    // Item 3: Suspended or blocked user redirected to clear status page, not redirect loop
    if (
      activeCheck.user?.status === "SUSPENDED" ||
      activeCheck.user?.status === "BLOCKED" ||
      activeCheck.reason === "USER_SUSPENDED" ||
      activeCheck.reason === "USER_BLOCKED" ||
      activeCheck.reason === "ACCOUNT_SUSPENDED" ||
      activeCheck.reason === "ACCOUNT_BLOCKED" ||
      activeCheck.httpStatus === 403
    ) {
      redirect("/auth/suspended");
    }

    // Session revoked or not found
    redirect(`/auth/sign-in${returnToParam}`);
  }

  const payload: SessionPayload = {
    userId: activeCheck.user!.userId,
    email: activeCheck.user!.email,
    name: activeCheck.user!.name,
    role: activeCheck.user!.role,
    status: activeCheck.user!.status as "ACTIVE" | "PENDING_APPROVAL",
    linkedHotelId: activeCheck.user!.linkedHotelId,
    linkedVehicleId: activeCheck.user!.linkedVehicleId,
    linkedInfluencerId: activeCheck.user!.linkedInfluencerId,
    mfaVerified: session.mfaVerified,
    sessionVersion: activeCheck.user!.sessionVersion ?? session.sessionVersion,
    issuedAt: session.issuedAt,
    lastActive: session.lastActive,
    exp: session.exp,
  };

  if (!allowedRoles.includes(payload.role)) {
    const defaultUrl = getDefaultRedirectForRole(payload.role);
    const separator = defaultUrl.includes("?") ? "&" : "?";
    redirect(`${defaultUrl}${separator}notice=forbidden`);
  }

  return payload;
}
