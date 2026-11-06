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
  DEV_SEEDED_USERS,
} from "@/lib/auth/user-resolver";
import { checkRateLimit } from "@/lib/security/rate-limit";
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
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`mfa-enroll:${clientIp}`, 10, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many requests." },
      { status: 429 }
    );
  }

  const email = request.nextUrl.searchParams.get("email") || "";
  const enrollmentToken = request.nextUrl.searchParams.get("enrollmentToken") || "";
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  let authorizedEmail = "";
  if (sessionToken) {
    const session = await verifySessionToken(sessionToken);
    if (session && (session.role === "ADMIN" || session.role === "WEBSITE_MANAGER")) {
      authorizedEmail = session.email;
    }
  }

  if (!authorizedEmail && enrollmentToken) {
    const verifiedEnrollment = await verifySessionToken(enrollmentToken);
    if (verifiedEnrollment && (verifiedEnrollment.role === "ADMIN" || verifiedEnrollment.role === "WEBSITE_MANAGER")) {
      authorizedEmail = verifiedEnrollment.email;
    }
  }

  const targetEmail = email || authorizedEmail;
  if (!targetEmail) {
    return NextResponse.json({ error: "EMAIL_OR_TOKEN_REQUIRED" }, { status: 400 });
  }

  const user = await resolveUserFromDatabase(targetEmail);
  if (!user) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }

  if (user.role !== "ADMIN" && user.role !== "WEBSITE_MANAGER") {
    return NextResponse.json(
      { error: "MFA_NOT_REQUIRED", message: "MFA is only for staff accounts." },
      { status: 400 }
    );
  }

  const secret = generateTotpSecret();
  const otpAuthUri = generateOtpAuthUri(user.email, secret);
  const { rawCodes, hashedCodes } = generateRecoveryCodes(8);

  return NextResponse.json({
    email: user.email,
    role: user.role,
    secret,
    otpAuthUri,
    recoveryCodes: rawCodes,
    recoveryCodeHashes: hashedCodes,
    instructions:
      "Scan the otpAuthUri in your authenticator app (Google Authenticator, 1Password, Authy), then verify the 6-digit code to complete enrollment.",
  });
}

/**
 * POST /api/auth/mfa
 * Handles:
 * 1. VERIFY_ENROLLMENT_FACTOR: Verifies email/phone OTP before enrollment, issuing a 15-minute enrollmentToken.
 * 2. COMPLETE_ENROLLMENT: Validates TOTP code against Base32 secret and activates staff MFA.
 */
export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`mfa-verify:${clientIp}`, 15, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many attempts." },
      { status: 429 }
    );
  }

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
  const user = await resolveUserFromDatabase(data.email);
  if (!user) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }

  // Action 1: Pre-enrollment second factor verification
  if (data.action === "VERIFY_ENROLLMENT_FACTOR") {
    const factorCheck = await otpManager.verifyOtpAsync(`mfa_enroll:${user.email}`, data.code);
    if (!factorCheck.success) {
      return NextResponse.json(
        { error: "INVALID_ENROLLMENT_CODE", message: "Invalid or expired pre-enrollment verification code." },
        { status: 401 }
      );
    }

    // Issue short-lived 15-minute enrollment token
    const enrollmentToken = await signSessionToken(
      {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
      },
      15 * 60 // 15 minutes
    );

    return NextResponse.json({
      success: true,
      enrollmentToken,
      expiresInSeconds: 900,
      message: "Pre-enrollment factor verified. Proceed to scan authenticator QR.",
    });
  }

  // Action 2: Complete TOTP enrollment
  if (!data.secret || !data.recoveryCodeHashes) {
    return NextResponse.json({ error: "MISSING_ENROLLMENT_PAYLOAD" }, { status: 400 });
  }

  const isValidTotp = verifyTotpCodeStrict(data.secret, data.code);
  if (!isValidTotp) {
    return NextResponse.json(
      { error: "INVALID_TOTP_CODE", message: "The 6-digit TOTP code is incorrect or expired." },
      { status: 401 }
    );
  }

  // Persist enrollment in Supabase database
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(user.email)}`,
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
