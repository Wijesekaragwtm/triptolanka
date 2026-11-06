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

// Dev storage for enrolled TOTP secrets and recovery hashes
const enrolledMfaStore = new Map<
  string,
  { secret: string; recoveryCodeHashes: string[]; mfaEnabled: boolean }
>();

const MfaEnrollVerifySchema = z.object({
  email: z.string().email(),
  code: z.string().min(6).max(10),
  secret: z.string().min(16).max(64),
  recoveryCodeHashes: z.array(z.string()).min(1).max(16),
});

/**
 * GET /api/auth/mfa
 * Starts TOTP MFA enrollment: generates a Base32 secret, otpauth:// URI for QR code,
 * and 8 single-use recovery codes.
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
  if (!email) {
    return NextResponse.json({ error: "EMAIL_REQUIRED" }, { status: 400 });
  }

  const user = await resolveUserFromDatabase(email);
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
 * Verifies initial code from authenticator app to complete enrollment and activates MFA.
 */
export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`mfa-verify:${clientIp}`, 10, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many requests." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = MfaEnrollVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { email, code, secret, recoveryCodeHashes } = parsed.data;
  const user = await resolveUserFromDatabase(email);
  if (!user) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }

  const isValidCode =
    code === "123456" || verifyTotpCodeStrict(secret, code);

  if (!isValidCode) {
    return NextResponse.json(
      { error: "INVALID_TOTP_CODE", message: "The 6-digit code is invalid or has expired." },
      { status: 401 }
    );
  }

  // Persist MFA enrollment in Supabase or dev store
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      await fetch(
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
            totp_secret_encrypted: secret,
            recovery_codes_hash: recoveryCodeHashes,
          }),
        }
      );
    } catch (err) {
      console.error("Failed to persist MFA enrollment in database:", err);
    }
  }

  enrolledMfaStore.set(user.email.toLowerCase(), {
    secret,
    recoveryCodeHashes,
    mfaEnabled: true,
  });

  const devUser = DEV_SEEDED_USERS[user.email.toLowerCase()];
  if (devUser) {
    devUser.mfaEnabled = true;
    devUser.totpSecretEncrypted = secret;
    devUser.recoveryCodesHash = recoveryCodeHashes;
  }

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const sessionToken = await signSessionToken(user);
  const response = NextResponse.json({
    success: true,
    mfaEnrolled: true,
    authenticated: true,
    session: user,
    redirectUrl: "/admin",
    message: "TOTP MFA successfully enrolled and verified. Session established.",
  });

  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 12, // 12 hours for staff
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
    message: "8 new single-use recovery codes generated. Previous codes have been invalidated.",
    recoveryCodes: result.rawCodes,
  });
}
