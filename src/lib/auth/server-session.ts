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

/**
 * Authoritatively retrieves and verifies the user session on the server from request cookies (RBAC-01..15, SEC-01).
 * Used by Server Layouts, Server Components, and Server Actions to enforce authorization directly on the server.
 */
export async function getServerSession(): Promise<SessionPayload | null> {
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
  const activeCheck = await validateActiveUserSession(session, { bypassCache: isStaff });
  if (!activeCheck.valid || !activeCheck.user) {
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
  allowedRoles: UserRole[]
): Promise<SessionPayload | null> {
  const session = await getServerSession();
  if (!session) {
    return null;
  }
  if (!allowedRoles.includes(session.role)) {
    return null;
  }
  return session;
}

/**
 * Enforces server-side authorization directly on Server Page Components (RBAC-01..15, SEC-01, Item 3 & Item 4).
 * If no session is present, redirects unauthenticated visitors to /auth/sign-in?returnTo=<returnUrl>.
 * If session is present but the user's role is not authorized for the page, redirects to their role's
 * authorized home page via getDefaultRedirectForRole(session.role) — NEVER to the sign-in page.
 */
export async function assertPageAccess(
  allowedRoles: UserRole[],
  options?: { returnUrl?: string }
): Promise<SessionPayload> {
  const session = await getServerSession();
  if (!session) {
    const returnTo = options?.returnUrl ? `?returnTo=${encodeURIComponent(options.returnUrl)}` : "";
    redirect(`/auth/sign-in${returnTo}`);
  }

  if (!allowedRoles.includes(session.role)) {
    const defaultUrl = getDefaultRedirectForRole(session.role);
    redirect(defaultUrl);
  }

  return session;
}
