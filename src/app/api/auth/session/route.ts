import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { resolveRateLimitSubject } from "@/lib/security/client-ip";
import {
  checkRateLimitAsync,
  checkAuthLockoutAsync,
  recordFailedAuthAttemptAsync,
  clearAuthLockoutAsync,
} from "@/lib/security/rate-limit";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  getDefaultRedirectForRole,
  type UserRole,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  validateActiveUserSession,
  verifyUserCredentials,
  verifyMfaTotpCodeAsync,
  burnRecoveryCodeForUser,
} from "@/lib/auth/user-resolver";
import { otpManager } from "@/lib/security/otp-manager";

// Fallback defaults for dev mode testing
const ROLE_DEFAULTS: Record<
  UserRole,
  {
    userId: string;
    email: string;
    name: string;
    linkedHotelId?: string;
    linkedVehicleId?: string;
    linkedInfluencerId?: string;
    status?: "ACTIVE" | "PENDING_APPROVAL";
  }
> = {
  ADMIN: {
    userId: "usr-admin-001",
    email: "admin@example.com",
    name: "Nalin Perera (Admin)",
    status: "ACTIVE",
  },
  WEBSITE_MANAGER: {
    userId: "usr-manager-001",
    email: "ops@example.com",
    name: "Dilani Silva (Website Manager)",
    status: "ACTIVE",
  },
  HOTEL_OWNER: {
    userId: "usr-hotel-001",
    email: "hotel.partner@example.com",
    name: "Heritance Kandalama Partner",
    linkedHotelId: "hotel-sigiriya-001",
    status: "ACTIVE",
  },
  VEHICLE_OWNER: {
    userId: "usr-chauffeur-001",
    email: "chaminda.chauffeur@example.com",
    name: "Chaminda Silva",
    linkedVehicleId: "veh-van-001",
    status: "ACTIVE",
  },
  INFLUENCER: {
    userId: "usr-influencer-001",
    email: "sarah.creator@example.com",
    name: "Sarah Jenkins",
    linkedInfluencerId: "inf-ceylon-01",
    status: "ACTIVE",
  },
  CUSTOMER: {
    userId: "usr-customer-001",
    email: "test.traveler@example.com",
    name: "Verified Traveler",
    status: "ACTIVE",
  },
};

const DEV_TEST_USERS = [
  {
    email: "admin@example.com",
    name: "Nalin Perera",
    role: "ADMIN" as UserRole,
    mfaEnabled: true,
  },
  {
    email: "ops@example.com",
    name: "Dilani Silva",
    role: "WEBSITE_MANAGER" as UserRole,
    mfaEnabled: true,
  },
  {
    email: "hotel.partner@example.com",
    name: "Heritance Kandalama Partner",
    role: "HOTEL_OWNER" as UserRole,
    linkedHotelId: "hotel-sigiriya-001",
  },
  {
    email: "chaminda.chauffeur@example.com",
    name: "Chaminda Silva",
    role: "VEHICLE_OWNER" as UserRole,
    linkedVehicleId: "veh-van-001",
  },
  {
    email: "sarah.creator@example.com",
    name: "Sarah Jenkins",
    role: "INFLUENCER" as UserRole,
    linkedInfluencerId: "inf-ceylon-01",
  },
  {
    email: "test.traveler@example.com",
    name: "Test Traveler",
    role: "CUSTOMER" as UserRole,
  },
];

const DevRoleLoginSchema = z.object({
  mode: z.literal("DEV_ROLE"),
  role: z.enum([
    "ADMIN",
    "WEBSITE_MANAGER",
    "CUSTOMER",
    "HOTEL_OWNER",
    "VEHICLE_OWNER",
    "INFLUENCER",
  ]),
  email: z.string().email().optional(),
  name: z.string().optional(),
});

const EmailPasswordLoginSchema = z.object({
  mode: z.literal("EMAIL_PASSWORD"),
  email: z.string().email(),
  password: z.string().min(1),
  role: z.unknown().optional(),
  mfaCode: z.string().optional(),
  recoveryCode: z.string().optional(),
});

const MagicLinkLoginSchema = z.object({
  mode: z.literal("MAGIC_LINK"),
  email: z.string().email(),
  token: z.string().min(1),
  role: z.unknown().optional(),
});

const SessionRequestSchema = z.discriminatedUnion("mode", [
  DevRoleLoginSchema,
  EmailPasswordLoginSchema,
  MagicLinkLoginSchema,
]);

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return NextResponse.json({ authenticated: false, session: null }, { status: 200 });
  }

  const isStaff = session.role === "ADMIN" || session.role === "WEBSITE_MANAGER";
  const activeCheck = await validateActiveUserSession(session, { bypassCache: isStaff });
  if (!activeCheck.valid) {
    if (activeCheck.httpStatus === 503) {
      return NextResponse.json(
        {
          authenticated: false,
          session: null,
          error: "SERVICE_UNAVAILABLE",
          reason: activeCheck.reason,
        },
        { status: 503 }
      );
    }
    const res = NextResponse.json(
      { authenticated: false, session: null, reason: activeCheck.reason },
      { status: activeCheck.httpStatus || 401 }
    );
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({
    authenticated: true,
    session,
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const rawEmail =
    body && typeof body === "object" && "email" in body && typeof (body as { email?: unknown }).email === "string"
      ? ((body as { email: string }).email.toLowerCase().trim())
      : null;

  // Rate limit: 20 login attempts per minute per IP; when x-nf-client-connection-ip is missing in production,
  // keys on account identifier (email) with conservative cap (10/min) so one actor never locks out all users (Item 3).
  const rlSubject = resolveRateLimitSubject(request, "login", 20, {
    accountIdentifier: rawEmail,
    conservativeCap: 10,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many authentication attempts." },
      { status: 429 }
    );
  }

  const parsed = SessionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.mode === "DEV_ROLE") {
    // SEC-08: DEV_ROLE is strictly forbidden in production and returns 404
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "DEV_ROLE mode is disabled in production." },
        { status: 404 }
      );
    }

    const role: UserRole = data.role;
    const defaults = ROLE_DEFAULTS[role];
    const sessionPayload: SessionPayload = {
      userId: defaults.userId,
      email: data.email || defaults.email,
      name: data.name || defaults.name,
      role,
      status: (defaults.status || "ACTIVE") as "ACTIVE" | "PENDING_APPROVAL",
      linkedHotelId: defaults.linkedHotelId,
      linkedVehicleId: defaults.linkedVehicleId,
      linkedInfluencerId: defaults.linkedInfluencerId,
      sessionVersion: 1,
      issuedAt: Math.floor(Date.now() / 1000),
      lastActive: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (role === "ADMIN" || role === "WEBSITE_MANAGER" ? 8 * 3600 : 24 * 3600),
    };

    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    const isStaffDev = role === "ADMIN" || role === "WEBSITE_MANAGER";
    const devMaxAge = isStaffDev ? 8 * 3600 : 24 * 3600;

    const redirectUrl = getDefaultRedirectForRole(role);
    const token = await signSessionToken(sessionPayload, devMaxAge);
    const response = NextResponse.json({
      authenticated: true,
      session: sessionPayload,
      redirectUrl,
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: devMaxAge,
    });
    return response;
  }

  if (data.mode === "MAGIC_LINK") {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Dev MAGIC_LINK mode is disabled in production." },
        { status: 404 }
      );
    }
    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    const testUser = DEV_TEST_USERS.find(
      (u) => u.email.toLowerCase() === data.email.toLowerCase()
    );
    let role: UserRole = "CUSTOMER";
    let name = "Verified Customer";
    let linkedHotelId: string | undefined;
    let linkedVehicleId: string | undefined;
    let linkedInfluencerId: string | undefined;

    if (testUser) {
      role = testUser.role;
      name = testUser.name;
      linkedHotelId = testUser.linkedHotelId;
      linkedVehicleId = testUser.linkedVehicleId;
      linkedInfluencerId = testUser.linkedInfluencerId;
    }

    const sessionPayload: SessionPayload = {
      userId: `usr-${role.toLowerCase()}-${Date.now()}`,
      email: data.email,
      name,
      role,
      status: "ACTIVE",
      linkedHotelId,
      linkedVehicleId,
      linkedInfluencerId,
      sessionVersion: 1,
      issuedAt: Math.floor(Date.now() / 1000),
      lastActive: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 24 * 3600,
    };

    const redirectUrl = getDefaultRedirectForRole(role);
    const token = await signSessionToken(sessionPayload, 24 * 3600);
    const response = NextResponse.json({
      authenticated: true,
      session: sessionPayload,
      redirectUrl,
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 24 * 3600,
    });
    return response;
  }

  // Check lockout on IP (only when platform IP is present) and Email (never shared across users when IP header is missing)
  const normEmail = data.email.toLowerCase().trim();
  const ipLockout = rlSubject.missingPlatformIp
    ? { locked: false, attempts: 0, resetSeconds: 0 }
    : await checkAuthLockoutAsync(`auth:ip:${rlSubject.key}`);
  const emailLockout = await checkAuthLockoutAsync(`auth:email:${normEmail}`);

  if (ipLockout.locked || emailLockout.locked) {
    const remaining = Math.max(ipLockout.resetSeconds, emailLockout.resetSeconds);
    return NextResponse.json(
      {
        error: "ACCOUNT_LOCKED_TEMPORARILY",
        message: `Too many failed authentication attempts. Account temporarily locked for ${remaining}s.`,
        resetSeconds: remaining,
      },
      { status: 429 }
    );
  }

  // EMAIL_PASSWORD: The role comes strictly from the database, and password must be verified (RBAC-01, SEC-08)
  const credCheck = await verifyUserCredentials(data.email, data.password);
  if (!credCheck.valid || !credCheck.user) {
    if (!rlSubject.missingPlatformIp) {
      await recordFailedAuthAttemptAsync(`auth:ip:${rlSubject.key}`);
    }
    await recordFailedAuthAttemptAsync(`auth:email:${normEmail}`);
    return NextResponse.json(
      { error: "INVALID_CREDENTIALS", message: "Invalid email or credentials." },
      { status: 401 }
    );
  }

  // Clear failed attempts upon valid credentials
  if (!rlSubject.missingPlatformIp) {
    await clearAuthLockoutAsync(`auth:ip:${rlSubject.key}`);
  }
  await clearAuthLockoutAsync(`auth:email:${normEmail}`);

  const user = credCheck.user;

  if (user.status === "BLOCKED" || user.status === "SUSPENDED") {
    return NextResponse.json(
      { error: "ACCOUNT_LOCKED", message: `Account is ${user.status.toLowerCase()}. Contact support.` },
      { status: 403 }
    );
  }

  // Mandatory MFA for staff roles: ADMIN and WEBSITE_MANAGER cannot get a session without MFA
  const isStaffRole = user.role === "ADMIN" || user.role === "WEBSITE_MANAGER";
  if (isStaffRole) {
    // If staff user has not yet enrolled MFA, dispatch a verification code to their email and prompt enrollment
    if (user.mfaEnabled === false) {
      await otpManager.generateAndSendOtp(`mfa_enroll:${user.email}`, "EMAIL", 15);
      return NextResponse.json(
        {
          authenticated: false,
          mfaRequired: true,
          mfaEnrolled: false,
          role: user.role,
          email: user.email,
          redirectUrl: "/auth/mfa-setup",
          message:
            "MFA enrollment required. A verification code has been dispatched to your email. Enter the code to enroll your authenticator app.",
        },
        { status: 200 }
      );
    }

    // Staff is enrolled: check for 6-digit TOTP code or backup recovery code
    if (data.mfaCode) {
      const mfaValid = await verifyMfaTotpCodeAsync(user.email, data.mfaCode);
      if (!mfaValid) {
        return NextResponse.json(
          { error: "INVALID_MFA_CODE", message: "Invalid or expired MFA code." },
          { status: 401 }
        );
      }
    } else if (data.recoveryCode) {
      const recoveryValid = await burnRecoveryCodeForUser(user.email, data.recoveryCode);
      if (!recoveryValid) {
        return NextResponse.json(
          { error: "INVALID_RECOVERY_CODE", message: "Invalid or already used recovery code." },
          { status: 401 }
        );
      }
    } else {
      return NextResponse.json(
        {
          authenticated: false,
          mfaRequired: true,
          mfaEnrolled: true,
          role: user.role,
          email: user.email,
          message: "Multi-factor authentication (MFA) is strictly required for administrative roles.",
        },
        { status: 200 }
      );
    }
  }

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const staffMaxAge = isStaffRole ? 8 * 3600 : 24 * 3600;
  const redirectUrl = getDefaultRedirectForRole(user.role);
  const token = await signSessionToken(user, staffMaxAge);
  const response = NextResponse.json({
    authenticated: true,
    session: user,
    redirectUrl,
  });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: staffMaxAge,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
