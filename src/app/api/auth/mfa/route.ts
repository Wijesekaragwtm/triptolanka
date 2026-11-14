import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  generateTotpSecret,
  generateOtpAuthUri,
  generateRecoveryCodes,
  verifyTotpCodeStrict,
} from "@/lib/auth/totp";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";
import {
  resolveUserFromDatabase,
  regenerateRecoveryCodesForUser,
  validateActiveUserSession,
  DEV_SEEDED_USERS,
} from "@/lib/auth/user-resolver";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { resolveRateLimitSubject } from "@/lib/security/client-ip";
import { otpManager } from "@/lib/security/otp-manager";

const MfaActionSchema = z.object({
  action: z.enum(["VERIFY_ENROLLMENT_FACTOR", "COMPLETE_ENROLLMENT"]).optional(),
  email: z.string().email(),
  code: z.string().min(6).max(10),
  secret: z.string().min(16).max(64).optional(),
  recoveryCodeHashes: z.array(z.string()).min(1).max(16).optional(),
  enrollmentToken: z.string().optional(),
});

/**
 * GET /api/auth/mfa
 * Starts TOTP MFA enrollment: requires either an active staff session OR a valid 15-minute enrollmentToken
 * proving pre-enrollment second factor verification.
 */
export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email") || "";
  const enrollmentToken = request.nextUrl.searchParams.get("enrollmentToken") || "";
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const rlSubject = resolveRateLimitSubject(request, "mfa-enroll", 10, {
    accountIdentifier: email || null,
    tokenValue: sessionToken || enrollmentToken || null,
    conservativeCap: 5,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many requests." },
      { status: 429 }
    );
  }

  let authorizedEmail = "";
  if (sessionToken) {
    const session = await verifySessionToken(sessionToken);
    if (session && (session.role === "ADMIN" || session.role === "WEBSITE_MANAGER")) {
      const activeCheck = await validateActiveUserSession(session, { bypassCache: true });
      if (!activeCheck.valid && activeCheck.httpStatus === 503) {
        return NextResponse.json(
          { error: "SERVICE_UNAVAILABLE", reason: activeCheck.reason },
          { status: 503 }
        );
      }
      if (activeCheck.valid) {
        authorizedEmail = session.email;
      }
    }
  }

  if (!authorizedEmail && enrollmentToken) {
    const tokenCheck = await otpManager.verifyOtpAsync(`mfa_token:${email.toLowerCase()}`, enrollmentToken);
    if (tokenCheck.success) {
      authorizedEmail = email.toLowerCase();
    }
  }

  if (!authorizedEmail) {
    return NextResponse.json(
      {
        error: "MFA_PRE_ENROLLMENT_FACTOR_REQUIRED",
        message: "A verification code must be sent and verified on your registered contact before enrolling MFA.",
      },
      { status: 403 }
    );
  }

  const lookup = await resolveUserFromDatabase(authorizedEmail);
  if (lookup.status === "LOOKUP_FAILED") {
    return NextResponse.json(
      { error: "SERVICE_UNAVAILABLE", reason: lookup.error },
      { status: 503 }
    );
  }
  if (lookup.status === "NOT_FOUND" || !lookup.user) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }
  const user = lookup.user;

  const secret = generateTotpSecret();
  const issuer = "TripToLanka Ceylon";
  const otpAuthUri = generateOtpAuthUri(user.email, secret, issuer);

  const recoveryCodes = generateRecoveryCodes(8);

  return NextResponse.json({
    secret,
    otpAuthUri,
    recoveryCodes: recoveryCodes.rawCodes,
    recoveryCodeHashes: recoveryCodes.hashedCodes,
    message: "Store recovery codes safely. Enter current 6-digit authenticator code to activate.",
  });
}

/**
 * POST /api/auth/mfa
 * Handles:
 * 1. VERIFY_ENROLLMENT_FACTOR: Verifies email/phone OTP before enrollment, issuing a 15-minute enrollmentToken.
 * 2. COMPLETE_ENROLLMENT: Validates TOTP code against Base32 secret and activates staff MFA.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = MfaActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const rlSubject = resolveRateLimitSubject(request, "mfa-verify", 15, {
    accountIdentifier: data.email,
    tokenValue: data.enrollmentToken || request.cookies.get(SESSION_COOKIE_NAME)?.value || null,
    conservativeCap: 5,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many attempts." },
      { status: 429 }
    );
  }

  const lookup = await resolveUserFromDatabase(data.email);
  if (lookup.status === "LOOKUP_FAILED") {
    return NextResponse.json(
      { error: "SERVICE_UNAVAILABLE", reason: lookup.error },
      { status: 503 }
    );
  }
  if (lookup.status === "NOT_FOUND" || !lookup.user) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }
  const user = lookup.user;

  // Action 1: Pre-enrollment second factor verification
  if (data.action === "VERIFY_ENROLLMENT_FACTOR") {
    const factorCheck = await otpManager.verifyOtpAsync(`mfa_enroll:${user.email}`, data.code);
    if (!factorCheck.success) {
      return NextResponse.json(
        { error: "INVALID_PRE_ENROLLMENT_FACTOR_CODE", message: "Code invalid or expired." },
        { status: 403 }
      );
    }

    const enrollmentToken = crypto.randomUUID();
    // 15-minute enrollment window stored in DB
    await otpManager.storeOtpAsync(`mfa_token:${user.email}`, enrollmentToken, 15 * 60);

    return NextResponse.json({
      success: true,
      enrollmentToken,
      message: "Pre-enrollment factor verified. Proceed with TOTP registration.",
    });
  }

  // Action 2: Complete TOTP enrollment
  if (!data.secret || !data.recoveryCodeHashes) {
    return NextResponse.json(
      { error: "MISSING_ENROLLMENT_PAYLOAD", message: "Secret and recovery codes required." },
      { status: 400 }
    );
  }

  const isValidCode = verifyTotpCodeStrict(data.secret, data.code);
  if (!isValidCode) {
    return NextResponse.json(
      {
        error: "INVALID_TOTP_CODE",
        message: "Code rejected. Check your authenticator app clock synchronization.",
      },
      { status: 403 }
    );
  }

  // Persist MFA credentials to database
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?id=eq.${encodeURIComponent(user.userId)}`,
        {
          method: "PATCH",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            mfa_enabled: true,
            totp_secret_encrypted: data.secret,
            recovery_codes_hash: data.recoveryCodeHashes,
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!resp.ok) {
        return NextResponse.json({ error: "DATABASE_UPDATE_FAILED" }, { status: 500 });
      }
    } catch (err) {
      console.error("Database MFA update error:", err);
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
  }

  // Update in-memory user
  user.mfaEnabled = true;
  user.totpSecretEncrypted = data.secret;
  user.recoveryCodesHash = data.recoveryCodeHashes;
  if (DEV_SEEDED_USERS[user.email.toLowerCase()]) {
    DEV_SEEDED_USERS[user.email.toLowerCase()] = user;
  }

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const token = await signSessionToken(
    {
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      status: "ACTIVE",
      mfaVerified: true,
      sessionVersion: user.sessionVersion || 1,
    },
    8 * 3600 // 8 hours for staff
  );

  const response = NextResponse.json({
    success: true,
    enrolled: true,
    mfaEnrolled: true,
    role: user.role,
    redirectUrl: "/admin",
    message: "MFA enrollment complete. Administrative workspace unlocked.",
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 8 * 3600,
  });

  return response;
}

/**
 * PUT /api/auth/mfa
 * Regenerates 8 new backup recovery codes for an authenticated staff user.
 */
export async function PUT(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session || (session.role !== "ADMIN" && session.role !== "WEBSITE_MANAGER")) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Staff session required." },
      { status: 401 }
    );
  }

  const activeCheck = await validateActiveUserSession(session, { bypassCache: true });
  if (!activeCheck.valid) {
    if (activeCheck.httpStatus === 503) {
      return NextResponse.json(
        { error: "SERVICE_UNAVAILABLE", message: "Authentication database unavailable." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: activeCheck.httpStatus === 403 ? "FORBIDDEN" : "UNAUTHORIZED", message: "Session is no longer active." },
      { status: activeCheck.httpStatus || 401 }
    );
  }

  const result = await regenerateRecoveryCodesForUser(session.email);
  if (!result.success || !result.rawCodes) {
    return NextResponse.json(
      { error: "REGENERATION_FAILED", message: result.error },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    email: session.email,
    recoveryCodes: result.rawCodes,
    message: "8 new recovery codes generated. Old recovery codes have been revoked.",
  });
}
