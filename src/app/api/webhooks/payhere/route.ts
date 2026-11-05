import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { verifyPayHereNotification } from "@/lib/payments/payhere";
import { recordWebhookEvent, getBookingForPayment } from "@/lib/payments/webhook-store";
import { buildTaxInvoice } from "@/lib/settlement/invoicing";
import { sendBookingConfirmationEmail } from "@/lib/notifications/email";

const PayHereWebhookSchema = z.object({
  merchant_id: z.string().min(1),
  order_id: z.string().min(1),
  payment_id: z.string().min(1),
  payhere_amount: z.string().min(1),
  payhere_currency: z.string().min(1),
  status_code: z.string().min(1),
  md5sig: z.string().min(1),
});

let invoiceSequence = 1;

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  const rawBody = await request.text();

  let payloadObj: Record<string, string> = {};
  try {
    if (contentType.includes("application/json")) {
      payloadObj = JSON.parse(rawBody);
    } else {
      const params = new URLSearchParams(rawBody);
      params.forEach((value, key) => {
        payloadObj[key] = value;
      });
    }
  } catch {
    return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
  }

  const parsed = PayHereWebhookSchema.safeParse(payloadObj);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const merchantSecret =
    process.env.PAYHERE_MERCHANT_SECRET ||
    (process.env.NODE_ENV !== "production" ? "sandbox_merchant_secret_dev_only" : "");

  // 1. Constant-time signature verification on raw body parameters (SEC-06, PAY-02)
  if (!verifyPayHereNotification(payload, merchantSecret)) {
    return NextResponse.json(
      { error: "INVALID_SIGNATURE", message: "PayHere md5sig verification failed." },
      { status: 401 }
    );
  }

  // 2. Database-backed idempotency check (PAY-03, OPS-01, G14)
  const idempotencyKey = `${payload.payment_id}:${payload.status_code}`;
  const recordResult = await recordWebhookEvent("payhere", idempotencyKey, rawBody);
  if (recordResult.isDuplicate) {
    return NextResponse.json(
      {
        status: "ALREADY_PROCESSED",
        idempotent: true,
        orderId: payload.order_id,
      },
      { status: 200 }
    );
  }

  // 3. Amount and currency check against the booking (SEC-06, FIND-03)
  const booking = await getBookingForPayment(payload.order_id);
  if (!booking) {
    return NextResponse.json(
      { error: "BOOKING_NOT_FOUND", orderId: payload.order_id },
      { status: 404 }
    );
  }

  if (payload.payhere_currency !== booking.currency) {
    return NextResponse.json(
      {
        error: "CURRENCY_MISMATCH",
        message: `Expected currency ${booking.currency}, received ${payload.payhere_currency}`,
      },
      { status: 400 }
    );
  }

  const expectedAmount = booking.pricing.amountDueNow;
  const receivedAmount = parseFloat(payload.payhere_amount);
  if (isNaN(receivedAmount) || Math.abs(receivedAmount - expectedAmount) > 0.01) {
    return NextResponse.json(
      {
        error: "AMOUNT_MISMATCH",
        message: `Expected amount ${expectedAmount}, received ${receivedAmount}`,
      },
      { status: 400 }
    );
  }

  // 4. Transition booking state & issue gap-free invoice on status_code === "2" (Success)
  if (payload.status_code === "2") {
    const nextStatus =
      booking.paymentPlan === "DEPOSIT_30" ? "PAID_DEPOSIT" : "PAID_LOCKED";
    booking.status = nextStatus;

    const invoice = buildTaxInvoice(
      2026,
      invoiceSequence++,
      payload.order_id,
      "Verified Traveler",
      "Sri Lanka",
      [
        {
          description: `Bespoke Sri Lanka Tour (${payload.order_id})`,
          quantity: 1,
          unitPriceUsd: booking.pricing.finalTourTotal || expectedAmount,
          totalUsd: booking.pricing.finalTourTotal || expectedAmount,
        },
      ],
      0,
      expectedAmount
    );

    await sendBookingConfirmationEmail({
      to: "traveler@pearlians.com",
      customerName: "Verified Traveler",
      bookingRef: payload.order_id,
      startDate: booking.startDate || "2026-12-01",
      amountPaidUsd: expectedAmount,
      balanceDueUsd: booking.pricing.balanceDueLater || 0,
    });

    return NextResponse.json(
      {
        status: "CONFIRMED",
        bookingStatus: nextStatus,
        orderId: payload.order_id,
        invoiceNumber: invoice.invoiceNumber,
        idempotent: false,
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    {
      status: "RECORDED",
      statusCode: payload.status_code,
      orderId: payload.order_id,
      idempotent: false,
    },
    { status: 200 }
  );
}
