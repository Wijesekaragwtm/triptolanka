import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { REFERRAL_COOKIE_NAME, REFERRAL_COOKIE_MAX_AGE } from "@/lib/affiliate/constants";
import { sanitizeReturnUrl } from "@/lib/security/url";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const cleanCode = (code || "").trim().toUpperCase();

  const searchParams = request.nextUrl.searchParams;
  const rawTarget = searchParams.get("to") || "/";
  const safeTarget = sanitizeReturnUrl(rawTarget, "/");

  // Safe internal redirect (Item 6)
  const redirectUrl = new URL(safeTarget, request.nextUrl.origin);

  const response = NextResponse.redirect(redirectUrl);

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  if (cleanCode) {
    response.cookies.set(REFERRAL_COOKIE_NAME, cleanCode, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: REFERRAL_COOKIE_MAX_AGE,
    });
  }

  return response;
}
