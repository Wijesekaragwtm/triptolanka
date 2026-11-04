import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  getBootstrapStatus,
  claimAdminBootstrap,
} from "@/lib/auth/bootstrap";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";

const BootstrapClaimSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(7).max(25),
  mfaSecret: z.string().min(16).max(64),
});

export async function GET() {
  const status = getBootstrapStatus();
  return NextResponse.json(status);
}

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`bootstrap:${clientIp}`, 5, 300);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many bootstrap attempts." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = BootstrapClaimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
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
    mfaVerified: true,
  };

  const token = await signSessionToken(sessionPayload);
  const response = NextResponse.json({
    success: true,
    message: "Admin bootstrap successful. Mandatory MFA active.",
    adminUser: result.adminUser,
    redirectUrl: "/admin",
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 12, // 12 hours for admin sessions
  });

  return response;
}
