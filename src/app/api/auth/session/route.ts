import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  checkRateLimit,
  checkAuthLockout,
  recordFailedAuthAttempt,
  clearAuthLockout,
} from "@/lib/security/rate-limit";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  getDefaultRedirectForRole,
  type UserRole,
} from "@/lib/auth/session";
import {
  verifyUserCredentials,
  verifyMfaTotpCodeAsync,
  burnRecoveryCodeForUser,
} from "@/lib/auth/user-resolver";
import { otpManager } from "@/lib/security/otp-manager";

const AuthRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("DEV_ROLE"),
    role: z.enum([
      "CUSTOMER",
      "ADMIN",
      "WEBSITE_MANAGER",
      "HOTEL_OWNER",
      "VEHICLE_OWNER",
      "INFLUENCER",
    ]),
    email: z.string().email().optional(),
    name: z.string().min(1).max(80).optional(),
  }),
  z.object({
    mode: z.literal("EMAIL_PASSWORD"),
    email: z.string().email(),
    password: z.string().min(8).max(128),
    name: z.string().min(1).max(80).optional(),
    mfaCode: z.string().min(6).max(10).optional(),
    recoveryCode: z.string().min(8).max(16).optional(),
  }),
  z.object({
    mode: z.literal("REGISTER"),
    accountType: z.enum([
      "TRAVELER",
      "HOTEL_PARTNER",
      "VEHICLE_PARTNER",
      "INFLUENCER",
    ]),
    email: z.string().email(),
    password: z.string().min(8).max(128),
    name: z.string().min(1).max(80),
    phone: z.string().min(7).max(25),
    termsAccepted: z.literal(true),
  }),
  z.object({
    mode: z.literal("SEND_OTP"),
    phone: z.string().min(7).max(20),
    channel: z.enum(["WHATSAPP", "SMS"]).default("WHATSAPP"),
  }),
  z.object({
    mode: z.literal("VERIFY_OTP"),
    phone: z.string().min(7).max(20),
    code: z.string().length(6),
    name: z.string().min(1).max(80).optional(),
  }),
]);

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
  CUSTOMER: {
    userId: "usr-customer-001",
    email: "test.traveler@example.com",
    name: "Test Traveler",
    status: "ACTIVE",
  },
  ADMIN: {
    userId: "usr-admin-001",
    email: "admin@pearlians.com",
    name: "Nalin Perera (Admin)",
    status: "ACTIVE",
  },
  WEBSITE_MANAGER: {
    userId: "usr-manager-001",
    email: "ops@pearlians.com",
    name: "Dilani Silva (Website Manager)",
    status: "ACTIVE",
  },
  HOTEL_OWNER: {
    userId: "usr-hotel-001",
    email: "reservations@heritancekandalama.lk",
    name: "Heritance Kandalama Partner",
    linkedHotelId: "hotel-kandalama-01",
    status: "PENDING_APPROVAL",
  },
  VEHICLE_OWNER: {
    userId: "usr-vehicle-001",
    email: "roshan.fleet@pearlians.com",
    name: "Roshan Perera (Chauffeur Partner)",
    linkedVehicleId: "veh-kdh-01",
    status: "PENDING_APPROVAL",
  },
  INFLUENCER: {
    userId: "usr-influencer-001",
    email: "sarah.creator@example.com",
    name: "Sarah Jenkins (Travel Creator)",
    linkedInfluencerId: "inf-ceylon-01",
    status: "PENDING_APPROVAL",
  },
};


export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ authenticated: false, session: null }, { status: 200 });
  }
  return NextResponse.json({ authenticated: true, session }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`auth:${clientIp}`, 15, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", resetSeconds: rateLimit.resetSeconds },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = AuthRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.mode === "SEND_OTP") {
    const result = await otpManager.generateAndSendOtp(data.phone, data.channel);
    return NextResponse.json({ status: "OTP_SENT", expiresAt: result.expiresAt });
  }

  if (data.mode === "VERIFY_OTP") {
    const verifyResult = otpManager.verifyOtp(data.phone, data.code);
    if (!verifyResult.success) {
      return NextResponse.json(
        { error: "OTP_VERIFICATION_FAILED", message: verifyResult.error },
        { status: 401 }
      );
    }

    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    const sessionPayload = {
      userId: `usr-otp-${data.phone.replace(/\D/g, "").slice(-6)}`,
      email: `${data.phone.replace(/\D/g, "")}@whatsapp.pearlians.com`,
      name: data.name || "Verified Guest",
      role: "CUSTOMER" as const,
      status: "ACTIVE" as const,
    };

    const redirectUrl = "/account";
    const token = await signSessionToken(sessionPayload);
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
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  }

  if (data.mode === "REGISTER") {
    let role: UserRole = "CUSTOMER";
    let status: "ACTIVE" | "PENDING_APPROVAL" = "ACTIVE";

    switch (data.accountType) {
      case "TRAVELER":
        role = "CUSTOMER";
        status = "ACTIVE";
        break;
      case "HOTEL_PARTNER":
        role = "HOTEL_OWNER";
        status = "PENDING_APPROVAL";
        break;
      case "VEHICLE_PARTNER":
        role = "VEHICLE_OWNER";
        status = "PENDING_APPROVAL";
        break;
      case "INFLUENCER":
        role = "INFLUENCER";
        status = "PENDING_APPROVAL";
        break;
    }

    const regUserId = `usr-${role.toLowerCase()}-${Math.random().toString(36).substring(2, 9)}`;
    const sessionPayload = {
      userId: regUserId,
      email: data.email,
      name: data.name,
      role,
      status,
    };

    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    const redirectUrl = getDefaultRedirectForRole(role);
    const token = await signSessionToken(sessionPayload);
    const response = NextResponse.json({
      authenticated: true,
      session: sessionPayload,
      redirectUrl,
      registered: true,
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  }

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
    const sessionPayload = {
      userId: defaults.userId,
      email: data.email || defaults.email,
      name: data.name || defaults.name,
      role,
      status: (defaults.status || "ACTIVE") as "ACTIVE" | "PENDING_APPROVAL",
      linkedHotelId: defaults.linkedHotelId,
      linkedVehicleId: defaults.linkedVehicleId,
      linkedInfluencerId: defaults.linkedInfluencerId,
    };

    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    const redirectUrl = getDefaultRedirectForRole(role);
    const token = await signSessionToken(sessionPayload);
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
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  }

  // Check lockout on IP and Email
  const normEmail = data.email.toLowerCase().trim();
  const ipLockout = checkAuthLockout(`auth:ip:${clientIp}`);
  const emailLockout = checkAuthLockout(`auth:email:${normEmail}`);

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
    recordFailedAuthAttempt(`auth:ip:${clientIp}`);
    recordFailedAuthAttempt(`auth:email:${normEmail}`);
    return NextResponse.json(
      { error: "INVALID_CREDENTIALS", message: "Invalid email or credentials." },
      { status: 401 }
    );
  }

  // Clear failed attempts upon valid credentials
  clearAuthLockout(`auth:ip:${clientIp}`);
  clearAuthLockout(`auth:email:${normEmail}`);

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
    // If staff user has not yet enrolled MFA after migration 008, prompt them to enroll without locking them out
    if (user.mfaEnabled === false) {
      return NextResponse.json(
        {
          authenticated: false,
          mfaRequired: true,
          mfaEnrolled: false,
          role: user.role,
          email: user.email,
          redirectUrl: "/auth/mfa-setup",
          message:
            "MFA enrollment required. Please set up your authenticator app to access administrative workspaces.",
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
      if (!recoveryValid.success) {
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

  const redirectUrl = getDefaultRedirectForRole(user.role);
  const token = await signSessionToken(user);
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
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

