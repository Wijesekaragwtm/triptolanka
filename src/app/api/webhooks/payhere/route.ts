import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { verifyPayHereNotification } from "@/lib/payments/payhere";
import {
  parseAmountToMinorUnits,
  getPaymentForWebhook,
  getBookingForPayment,
  executeAtomicWebhookConfirmation,
  logAdminMismatchAlert,
} from "@/lib/payments/webhook-store";
import { checkRateLimit } from "@/lib/security/rate-limit";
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
  // Rate limit incoming webhook calls per IP to protect serverless gateway (PERF-01)
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimit = checkRateLimit(`webhook:ip:${clientIp}`, 120, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many webhook requests" },
      { status: 429 }
    );
  }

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
  const configuredMerchantId =
    process.env.PAYHERE_MERCHANT_ID ||
    (process.env.NODE_ENV !== "production" ? "1211149" : "");
  const merchantSecret =
    process.env.PAYHERE_MERCHANT_SECRET ||
    (process.env.NODE_ENV !== "production" ? "sandbox_merchant_secret_dev_only" : "");

  // 1. Constant-time signature verification on raw body parameters (SEC-06, PAY-02)
  // On invalid signature: Return 401 with NO database write beyond rate limiting
  if (!verifyPayHereNotification(payload, merchantSecret)) {
    return NextResponse.json(
      { error: "INVALID_SIGNATURE", message: "PayHere md5sig verification failed." },
      { status: 401 }
    );
  }

  // 2. Fetch payment record created at checkout (which holds expected currency and integer cents)
  const payment = await getPaymentForWebhook(payload.order_id);
  const booking = await getBookingForPayment(payload.order_id);

  if (!payment && !booking) {
    await logAdminMismatchAlert({
      orderId: payload.order_id,
      reason: "MERCHANT_MISMATCH",
      details: `Payment record and booking not found for orderId=${payload.order_id}`,
    });
    return NextResponse.json(
      { status: "MISMATCH_ALERTED", error: "PAYMENT_NOT_FOUND", orderId: payload.order_id },
      { status: 200 }
    );
  }

  // Determine expected values strictly
  const expectedMerchantId = (payment && payment.merchantId) || configuredMerchantId;
  const expectedCurrency = (payment && payment.expectedCurrency) || (booking && booking.currency) || "USD";
  const expectedAmountCents =
    (payment && payment.expectedAmountCents) ||
    (booking && Math.round(booking.pricing.amountDueNow * 100)) ||
    0;

  // 3. Verify merchant_id (Mismatch after valid signature returns 200 + alert row)
  if (configuredMerchantId && payload.merchant_id !== expectedMerchantId) {
    await logAdminMismatchAlert({
      orderId: payload.order_id,
      reason: "MERCHANT_MISMATCH",
      details: `Expected merchant_id "${expectedMerchantId}", received "${payload.merchant_id}"`,
    });
    return NextResponse.json(
      {
        status: "MISMATCH_ALERTED",
        error: "MERCHANT_MISMATCH",
        message: `Expected merchant ${expectedMerchantId}, received ${payload.merchant_id}`,
      },
      { status: 200 }
    );
  }

  // 4. Verify currency (Mismatch after valid signature returns 200 + alert row)
  if (payload.payhere_currency !== expectedCurrency) {
    await logAdminMismatchAlert({
      orderId: payload.order_id,
      reason: "CURRENCY_MISMATCH",
      details: `Expected currency "${expectedCurrency}", received "${payload.payhere_currency}"`,
    });
    return NextResponse.json(
      {
        status: "MISMATCH_ALERTED",
        error: "CURRENCY_MISMATCH",
        message: `Expected currency ${expectedCurrency}, received ${payload.payhere_currency}`,
      },
      { status: 200 }
    );
  }

  // 5. Money rule: Parse decimal string into integer minor units (zero float math, 0 tolerance)
  let receivedCents: number;
  try {
    receivedCents = parseAmountToMinorUnits(payload.payhere_amount);
  } catch (err: any) {
    await logAdminMismatchAlert({
      orderId: payload.order_id,
      reason: "AMOUNT_MISMATCH",
      details: `Malformed decimal amount: ${payload.payhere_amount}`,
    });
    return NextResponse.json(
      { status: "MISMATCH_ALERTED", error: "INVALID_AMOUNT_FORMAT", message: err?.message || "Invalid amount format" },
      { status: 200 }
    );
  }

  if (receivedCents !== expectedAmountCents) {
    await logAdminMismatchAlert({
      orderId: payload.order_id,
      reason: "AMOUNT_MISMATCH",
      details: `Expected ${expectedAmountCents} cents, received ${receivedCents} cents`,
    });
    return NextResponse.json(
      {
        status: "MISMATCH_ALERTED",
        error: "AMOUNT_MISMATCH",
        message: `Expected amount cents ${expectedAmountCents}, received ${receivedCents}`,
        expectedCents: expectedAmountCents,
        receivedCents,
      },
      { status: 200 }
    );
  }

  // 6. Handle non-success PayHere status codes
  // Status 2 = SUCCESS; 0 = PENDING; -1 = CANCELLED; -2 = FAILED; -3 = CHARGEDBACK
  if (payload.status_code !== "2") {
    if (payload.status_code === "0") {
      return NextResponse.json(
        { status: "PENDING_PAYMENT", orderId: payload.order_id },
        { status: 200 }
      );
    }
    return NextResponse.json(
      {
        status: "PAYMENT_NOT_SUCCESSFUL",
        statusCode: payload.status_code,
        orderId: payload.order_id,
      },
      { status: 200 }
    );
  }

  // 7. Atomic transaction: record processed event and confirm booking in one single transaction
  const idempotencyKey = `${payload.payment_id}:${payload.status_code}`;
  try {
    const confirmationResult = await executeAtomicWebhookConfirmation({
      provider: "payhere",
      eventId: idempotencyKey,
      rawPayload: rawBody,
      orderId: payload.order_id,
      receivedAmountCents: receivedCents,
      currency: payload.payhere_currency,
      merchantId: payload.merchant_id,
      confirmBookingFn: async () => {
        if (payment) {
          payment.status = "CAPTURED";
        }
        if (booking) {
          // SPEC Section 6.2 (Deposit & Balance Settlement Rules) and Section 12 (Foreign Exchange Conversion)
          const depositThresholdPct = 30; // Configurable by ADMIN via app_settings
          const totalTourUsdCents = Math.round((booking.pricing.finalTourTotal || expectedAmountCents / 100) * 100);
          const depositThresholdUsdCents = Math.ceil((totalTourUsdCents * depositThresholdPct) / 100);

          let paymentUsdCents = receivedCents;
          if (payload.payhere_currency !== "USD" && payment?.exchangeRateLocked && payment.exchangeRateLocked > 0) {
            paymentUsdCents = Math.round(receivedCents / payment.exchangeRateLocked);
          } else if (payment?.contractAmountUsdCents) {
            paymentUsdCents = payment.contractAmountUsdCents;
          }

          const currentPaidUsdCents = (booking as any).paidAmountCents || 0;
          const newPaidUsdCents = currentPaidUsdCents + paymentUsdCents;
          (booking as any).paidAmountCents = newPaidUsdCents;

          if (booking.status === "PAID_LOCKED" || (booking.status as string) === "IN_PROGRESS") {
            // Already locked/confirmed: keep status, balance payment updates balance only
          } else if (newPaidUsdCents >= depositThresholdUsdCents) {
            // Deposit threshold (30%) satisfied in contract currency -> lock booking
            booking.status = "PAID_LOCKED";
          } else {
            // Under deposit threshold (e.g. partial split-share) -> remains DRAFT
            booking.status = "DRAFT";
          }

          buildTaxInvoice(
            2026,
            invoiceSequence++,
            payload.order_id,
            "Verified Traveler",
            "Sri Lanka",
            [
              {
                description: `Bespoke Sri Lanka Tour (${payload.order_id})`,
                quantity: 1,
                unitPriceUsd: booking.pricing.finalTourTotal || expectedAmountCents / 100,
                totalUsd: booking.pricing.finalTourTotal || expectedAmountCents / 100,
              },
            ],
            0,
            receivedCents / 100
          );
        }
      },
    });

    if (confirmationResult.isDuplicate) {
      // Duplicate event: return 200 OK idempotent
      return NextResponse.json(
        {
          status: "ALREADY_PROCESSED",
          idempotent: true,
          orderId: payload.order_id,
        },
        { status: 200 }
      );
    }

    // Send emails and partner notifications ONLY after transaction commits successfully (OPS-01)
    try {
      if (booking) {
        await sendBookingConfirmationEmail({
          to: "traveler@pearlians.com",
          customerName: "Verified Traveler",
          bookingRef: payload.order_id,
          startDate: booking.startDate || "2026-12-01",
          amountPaidUsd: receivedCents / 100,
          balanceDueUsd: booking.pricing.balanceDueLater || 0,
        });
      }
    } catch (notifErr) {
      console.error("Post-commit notification delivery failed:", notifErr);
    }

    return NextResponse.json(
      {
        status: "CONFIRMED",
        idempotent: false,
        orderId: payload.order_id,
        paymentId: payload.payment_id,
        amountCents: receivedCents,
        currency: payload.payhere_currency,
      },
      { status: 200 }
    );
  } catch (err: any) {
    if (err?.message === "FAIL_CLOSED_WEBHOOK_TABLE_MISSING") {
      console.error(
        `CRITICAL: Webhook rejected with fail-closed behavior for order ${payload.order_id}`
      );
      return NextResponse.json(
        {
          error: "DATABASE_UNAVAILABLE_FAIL_CLOSED",
          message: "Webhook store is unavailable. Event rejected to trigger gateway retry.",
        },
        { status: 500 }
      );
    }

    console.error("Webhook atomic confirmation failure:", err);
    // Transient database error gives HTTP 500 so PayHere automatically retries per documented schedule
    return NextResponse.json(
      {
        error: "CONFIRMATION_TRANSACTION_FAILED",
        message: "Booking confirmation failed midway. Event rolled back for retry.",
      },
      { status: 500 }
    );
  }
}
