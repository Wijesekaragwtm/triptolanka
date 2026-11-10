import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { generatePayHereCheckoutHash } from "@/lib/payments/payhere";
import { serverPaymentsStore } from "@/lib/payments/store";
import { isDemoGateRequired, verifyDemoToken, DEMO_PASS_COOKIE_NAME } from "@/lib/security/demo-gate";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { createMockPaymentToken } from "@/lib/payments/mock-token";

/**
 * Mock Checkout Payment Trigger (Demo & Staging only)
 * Creates authentic payment attempt rows in serverPaymentsStore & Supabase,
 * then invokes the real /api/webhooks/payhere endpoint with a cryptographically valid mock-signed IPN.
 */
export async function POST(request: NextRequest) {
  // Guard: Strictly refused in production
  if (process.env.APP_ENV === "production" || process.env.MOCK_MODE !== "true") {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  // Guard: Reject live mode
  if (process.env.PAYHERE_MODE === "live") {
    return NextResponse.json({ error: "FORBIDDEN", message: "Mock payments forbidden when PAYHERE_MODE=live" }, { status: 403 });
  }

  // Guard: Demo gate check
  if (isDemoGateRequired()) {
    const demoCookie = request.cookies.get(DEMO_PASS_COOKIE_NAME)?.value;
    if (!verifyDemoToken(demoCookie)) {
      return NextResponse.json({ error: "DEMO_GATE_LOCKED", message: "Demo passphrase required" }, { status: 403 });
    }
  }

  // Guard: Authenticated user required
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(sessionToken);
  if (!session || session.status !== "ACTIVE") {
    return NextResponse.json({ error: "UNAUTHORIZED", message: "Signed-in user required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { orderId, amountCents, currency = "USD" } = body;

    if (!orderId || !amountCents) {
      return NextResponse.json({ error: "INVALID_PARAMETERS", message: "orderId and amountCents required" }, { status: 400 });
    }

    const merchantId = "MOCK_MERCHANT";
    const mockSecret = process.env.MOCK_PAYHERE_SECRET;
    if (!mockSecret) {
      return NextResponse.json(
        { error: "CONFIG_ERROR", message: "MOCK_PAYHERE_SECRET must be configured in environment." },
        { status: 500 }
      );
    }
    const amountStr = (amountCents / 100).toFixed(2);
    const paymentId = `MOCK-PAY-${Date.now()}`;

    // 1. Create authentic payment attempt record in memory store
    serverPaymentsStore.set(orderId, {
      orderId,
      bookingRef: orderId,
      gateway: "PAYHERE",
      status: "PENDING",
      merchantId,
      expectedAmountCents: Number(amountCents),
      expectedCurrency: currency,
      createdAt: new Date().toISOString(),
    });

    // 2. Generate short-lived signed mock token bound to this attempt
    const mockToken = createMockPaymentToken({
      orderId,
      amountCents: Number(amountCents),
      currency,
      mockSecret,
    });

    // 3. Compute real MD5 signature per PayHere specification using MOCK_PAYHERE_SECRET
    const md5sig = generatePayHereCheckoutHash({
      merchantId,
      orderId,
      amount: Number((amountCents / 100).toFixed(2)),
      currency,
      merchantSecret: mockSecret,
    });

    // 4. Dispatch authentic IPN call to real webhook route /api/webhooks/payhere
    const webhookPayload = {
      merchant_id: merchantId,
      order_id: orderId,
      payment_id: paymentId,
      payhere_amount: amountStr,
      payhere_currency: currency,
      status_code: "2", // PayHere 2 = SUCCESS
      md5sig,
      mock_token: mockToken,
    };

    const origin = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
    const webhookUrl = `${origin}/api/webhooks/payhere`;

    const webhookRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(webhookPayload),
    });

    const webhookResult = await webhookRes.json().catch(() => ({}));

    return NextResponse.json({
      success: webhookRes.ok,
      paymentId,
      orderId,
      webhookStatus: webhookRes.status,
      webhookResult,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err.message }, { status: 500 });
  }
}
