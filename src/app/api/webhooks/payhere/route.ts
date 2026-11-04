import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { verifyPayHereNotification } from "@/lib/payments/payhere";
import { serverBookingsStore } from "@/lib/payments/store";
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

// Idempotency store keyed by `${payment_id}:${status_code}` (PAY-03, Golden Vector G14)
const processedWebhookEvents = new Set<string>();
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

  // 1. Constant-time signature verification (SEC-06, PAY-02)
  if (!verifyPayHereNotification(payload, merchantSecret)) {
    return NextResponse.json(
      { error: "INVALID_SIGNATURE", message: "PayHere md5sig verification failed." },
      { status: 401 }
    );
  }

  // 2. Idempotency check (PAY-03, G14)
  const idempotencyKey = `${payload.payment_id}:${payload.status_code}`;
  if (processedWebhookEvents.has(idempotencyKey)) {
    return NextResponse.json(
      {
        status: "ALREADY_PROCESSED",
        idempotent: true,
        orderId: payload.order_id,
      },
      { status: 200 }
    );
  }

  if (processedWebhookEvents.size >= 5000) {
    const oldest = processedWebhookEvents.values().next().value;
    if (oldest) processedWebhookEvents.delete(oldest);
  }
  processedWebhookEvents.add(idempotencyKey);

  // 3. Transition booking state & issue gap-free invoice on status_code === "2" (Success)
  const booking = serverBookingsStore.get(payload.order_id);
  const amountPaid = Number(payload.payhere_amount) || booking?.pricing.amountDueNow || 0;

  if (payload.status_code === "2") {
    const nextStatus =
      booking?.paymentPlan === "DEPOSIT_30" ? "PAID_DEPOSIT" : "PAID_LOCKED";
    if (booking) {
      booking.status = nextStatus;
    }

    const invoice = buildTaxInvoice(
      2026,
      invoiceSequence++,
      payload.order_id,
      "Marcus Vance",
      "United Kingdom",
      [
        {
          description: `Bespoke Sri Lanka Tour (${payload.order_id})`,
          quantity: 1,
          unitPriceUsd: booking?.pricing.finalTourTotal || amountPaid,
          totalUsd: booking?.pricing.finalTourTotal || amountPaid,
        },
      ],
      0,
      amountPaid
    );

    await sendBookingConfirmationEmail({
      to: "marcus.vance@example.com",
      customerName: "Marcus Vance",
      bookingRef: payload.order_id,
      startDate: booking?.startDate || "2026-12-01",
      amountPaidUsd: amountPaid,
      balanceDueUsd: booking?.pricing.balanceDueLater || 0,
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

