import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  getBootstrapStatus,
  claimAdminBootstrap,
} from "@/lib/auth/bootstrap";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { resolveRateLimitSubject } from "@/lib/security/client-ip";
import { validatePasswordPolicy } from "@/lib/security/password-policy";

const BootstrapClaimSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(7).max(25),
  otpCode: z.string().min(6).max(10),
  password: z.string().min(12, "Password must be at least 12 characters.").max(128).optional(),
  fullName: z.string().min(1).max(80).optional(),
  role: z.unknown().optional(), // Captured to test forged role rejection
});

export async function GET() {
  const status = await getBootstrapStatus();
  if (!status.available) {
    return NextResponse.json(
      { error: "BOOTSTRAP_DISABLED", message: "Admin account is already bootstrapped." },
      { status: 404 }
    );
  }
  return NextResponse.json(status);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = BootstrapClaimSchema.safeParse(body);
  const accountIdentifier = parsed.success ? parsed.data.email : undefined;

  const subject = resolveRateLimitSubject(request, "bootstrap", 5, {
    accountIdentifier,
    conservativeCap: 3,
  });
  const rateLimit = await checkRateLimitAsync(subject.key, subject.limit, 300);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many bootstrap attempts." },
      { status: 429 }
    );
  }

  const currentStatus = await getBootstrapStatus();
  if (!currentStatus.available) {
    return NextResponse.json(
      { error: "BOOTSTRAP_DISABLED", message: "Admin already exists. Bootstrap endpoint is disabled." },
      { status: 404 }
    );
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Password policy check (min 12 chars + common password blacklist)
  if (parsed.data.password) {
    const pwCheck = validatePasswordPolicy(parsed.data.password);
    if (!pwCheck.valid) {
      return NextResponse.json(
        { error: "WEAK_PASSWORD", message: pwCheck.error },
        { status: 400 }
      );
    }
  }

  const result = await claimAdminBootstrap(parsed.data);
  if (!result.success || !result.adminUser) {
    return NextResponse.json(
      { error: "BOOTSTRAP_FAILED", message: result.error },
      { status: 403 }
    );
  }

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const sessionPayload = {
    userId: result.adminUser.userId,
    email: result.adminUser.email,
    name: result.adminUser.name,
    role: "ADMIN" as const,
    status: "ACTIVE" as const,
    mfaVerified: false,
  };

  const token = await signSessionToken(sessionPayload);
  const response = NextResponse.json({
    success: true,
    message: "Admin bootstrap successful. Mandatory MFA enrollment required.",
    adminUser: result.adminUser,
    redirectUrl: "/auth/mfa-setup",
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 1, // 1 hour temporary enrollment window
  });

  return response;
}
