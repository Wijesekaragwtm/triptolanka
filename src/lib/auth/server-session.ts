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
export async function getServerSession(options?: {
  bypassCache?: boolean;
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

  const isStaff = session.role === "ADMIN" || session.role === "WEBSITE_MANAGER";
  const shouldBypass = options?.bypassCache ?? isStaff;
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
  options?: { bypassCache?: boolean }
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
 * Enforces server-side authorization directly on Server Page Components (RBAC-01..15, SEC-01, Items C, D, H).
 *
 * Invariants:
 * 1. Database-backed status check: always bypasses cache (or checks DB directly) so that blocked
 *    or revoked users are rejected immediately on page load, not waiting for API calls.
 * 2. If unauthenticated or revoked/blocked, redirects to /auth/sign-in with sanitized returnTo parameter.
 * 3. Open-redirect prevention: returnUrl is sanitized strictly via sanitizeReturnUrl before inclusion in redirect URL.
 * 4. Role mismatch redirect: if authenticated but role is forbidden, redirects to authorized default route
 *    with ?notice=forbidden flag (dismissible UI banner) — NEVER to sign-in page.
 */
export async function assertPageAccess(
  allowedRoles: UserRole[],
  options?: { returnUrl?: string; bypassCache?: boolean }
): Promise<SessionPayload> {
  // Always validate against active database/resolver on page load (Item C)
  const session = await getServerSession({ bypassCache: options?.bypassCache ?? true });
  if (!session) {
    const rawReturn = options?.returnUrl;
    const sanitized = rawReturn ? sanitizeReturnUrl(rawReturn, "") : "";
    const returnTo = sanitized ? `?returnTo=${encodeURIComponent(sanitized)}` : "";
    redirect(`/auth/sign-in${returnTo}`);
  }

  if (!allowedRoles.includes(session.role)) {
    const defaultUrl = getDefaultRedirectForRole(session.role);
    const separator = defaultUrl.includes("?") ? "&" : "?";
    redirect(`${defaultUrl}${separator}notice=forbidden`);
  }

  return session;
}
