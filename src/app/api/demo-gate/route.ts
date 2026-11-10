import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { validateDemoPassphrase, DEMO_PASS_COOKIE_NAME, isDemoGateRequired } from "@/lib/security/demo-gate";

export async function POST(request: NextRequest) {
  if (!isDemoGateRequired()) {
    return NextResponse.json({ error: "Demo gate not active" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const passphrase = typeof body.passphrase === "string" ? body.passphrase.trim() : "";

    const result = validateDemoPassphrase(passphrase);
    if (!result.success || !result.token) {
      return NextResponse.json({ error: "Invalid demo passphrase" }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set({
      name: DEMO_PASS_COOKIE_NAME,
      value: result.token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
