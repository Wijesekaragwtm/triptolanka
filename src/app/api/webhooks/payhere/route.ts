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
  isWebhookEventProcessed,
  createAdminRefundTask,
} from "@/lib/payments/webhook-store";
import { serverBookingsStore } from "@/lib/payments/store";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/client-ip";
import { evaluateDepositThresholdCents } from "@/lib/pricing";
import { getDepositThresholdPercent } from "@/lib/settings/app-settings";
import { buildTaxInvoice } from "@/lib/settlement/invoicing";
import { sendBookingConfirmationEmail } from "@/lib/notifications/email";
import { verifyAndConsumeMockPaymentToken } from "@/lib/payments/mock-token";

const PayHereWebhookSchema = z.object({
  merchant_id: z.string().min(1),
  order_id: z.string().min(1),
  payment_id: z.string().min(1),
  payhere_amount: z.string().min(1),
  payhere_currency: z.string().min(1),
  status_code: z.string().min(1),
  md5sig: z.string().min(1),
  mock_token: z.string().optional(),
});

let invoiceSequence = 1;

export async function POST(request: NextRequest) {
  // Rate limit incoming webhook calls per IP to protect serverless gateway (PERF-01)
  const clientIp = getClientIp(request);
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
  const isMockModeActive =
    process.env.MOCK_MODE === "true" &&
    process.env.APP_ENV !== "production" &&
    process.env.PAYHERE_MODE !== "live";

  // In production, mock merchant secret or mock merchant ID or mock token is strictly forbidden
  if (process.env.APP_ENV === "production") {
    if (payload.merchant_id === "MOCK_MERCHANT" || payload.mock_token) {
      return NextResponse.json(
        { error: "INVALID_SIGNATURE", message: "Mock merchant ID strictly forbidden in production." },
        { status: 401 }
      );
    }
  }

  let merchantSecret: string;
  const isMockPath = isMockModeActive && payload.merchant_id === "MOCK_MERCHANT";

  if (isMockPath) {
    // Redesign: Mock acceptance cannot be triggered by payload content alone.
    // Must have MOCK_PAYHERE_SECRET set in env, AND carry a valid, unexpired, unconsumed signed mock_token.
    const envMockSecret = process.env.MOCK_PAYHERE_SECRET;
    if (!envMockSecret || envMockSecret.trim().length === 0) {
      return NextResponse.json(
        { error: "INVALID_SIGNATURE", message: "Mock merchant secret not configured in environment." },
        { status: 401 }
      );
    }

    if (!payload.mock_token) {
      return NextResponse.json(
        { error: "INVALID_SIGNATURE", message: "Mock payment attempt requires signed mock_token." },
        { status: 401 }
      );
    }

    const amountCents = parseAmountToMinorUnits(payload.payhere_amount);
    const tokenCheck = await verifyAndConsumeMockPaymentToken(payload.mock_token, {
      orderId: payload.order_id,
      amountCents,
      currency: payload.payhere_currency,
      mockSecret: envMockSecret,
    });

    if (!tokenCheck.valid) {
      return NextResponse.json(
        { error: "INVALID_SIGNATURE", message: `Mock token verification failed: ${tokenCheck.reason}` },
        { status: 401 }
      );
    }

    merchantSecret = envMockSecret;
  } else {
    // Real merchant path: default and only path in production or when not a verified mock token
    merchantSecret =
      process.env.PAYHERE_MERCHANT_SECRET ||
      (process.env.NODE_ENV !== "production"
        ? process.env.DEV_PAYHERE_SECRET || "dev-ephemeral-payhere-secret"
        : "");
  }

  const configuredMerchantId = isMockPath
    ? "MOCK_MERCHANT"
    : (process.env.PAYHERE_MERCHANT_ID ||
      (process.env.NODE_ENV !== "production" ? "1211149" : ""));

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

  // 5. Check idempotency: If this exact webhook event was already processed, return 200 OK immediately
  const idempotencyKey = `${payload.payment_id}:${payload.status_code}`;
  const isDuplicate = await isWebhookEventProcessed("payhere", idempotencyKey);
  if (isDuplicate) {
    return NextResponse.json(
      {
        status: "ALREADY_PROCESSED",
        idempotent: true,
        orderId: payload.order_id,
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

  // 7. Atomic transaction: record processed event and confirm booking in one single transaction (Item A.1)
  // Invariant (Money must never be lost): A balance payment that arrives after a staff-recorded wire,
  // a duplicate balance payment, or an overpayment is ALWAYS recorded as CAPTURED in payments and ledger inputs.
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
          const priorPaidCents =
            Number((booking as any).paidAmountCents) ||
            Math.round(Number((booking as any).amountPaidUsd || 0) * 100) ||
            0;
          let creditedUsdCents = receivedCents;
          if (payload.payhere_currency !== "USD") {
            if (payment?.contractAmountUsdCents) {
              creditedUsdCents = payment.contractAmountUsdCents;
            } else if (payment?.exchangeRateLocked && payment.exchangeRateLocked > 0) {
              creditedUsdCents = Math.round(receivedCents / payment.exchangeRateLocked);
            }
          }
          const newCumulativePaidCents = priorPaidCents + creditedUsdCents;
          const tourTotalCents = Math.round(
            ((booking.pricing && booking.pricing.finalTourTotal) || expectedAmountCents / 100) * 100
          );

          (booking as any).paidAmountCents = newCumulativePaidCents;

          if (newCumulativePaidCents > tourTotalCents) {
            // Overpayment / Duplicate payment path (Item A.1: Money must NEVER be lost)
            const overpaidCents = newCumulativePaidCents - tourTotalCents;
            (booking as any).paymentStatus = "OVERPAID";
            booking.status = "PAID_LOCKED";

            // Create admin refund task (Item A.1)
            await createAdminRefundTask({
              bookingRef: booking.bookingRef,
              orderId: payload.order_id,
              paymentId: payload.payment_id,
              overpaidCents,
              reason: priorPaidCents >= tourTotalCents ? "DUPLICATE_BALANCE_PAYMENT" : "OVERPAYMENT",
            });

            // Log Alert & trigger email to ADMIN_ALERT_EMAIL (Item A.1)
            await logAdminMismatchAlert({
              orderId: payload.order_id,
              reason: "OVERPAYMENT_REVIEW",
              details: `Overpayment of ${overpaidCents} cents detected on booking ${booking.bookingRef} (tour total ${tourTotalCents} cents, cumulative paid ${newCumulativePaidCents} cents). Payment CAPTURED, admin refund task created.`,
            });
          } else if (newCumulativePaidCents >= tourTotalCents) {
            (booking as any).paymentStatus = "FULLY_PAID";
            booking.status = "PAID_LOCKED";
          } else {
            const depositThresholdPercent = await getDepositThresholdPercent();
            const thresholdEval = evaluateDepositThresholdCents({
              finalTourTotalUsd: booking.pricing.finalTourTotal || expectedAmountCents / 100,
              depositThresholdPercent,
              receivedAmountCents: receivedCents,
              paymentCurrency: payload.payhere_currency,
              exchangeRateLocked: payment?.exchangeRateLocked,
              contractAmountUsdCents: payment?.contractAmountUsdCents,
              previousPaidUsdCents: priorPaidCents,
            });

            if (thresholdEval.meetsDepositThreshold) {
              booking.status = "PAID_LOCKED";
              (booking as any).paymentStatus = "PARTIAL_DEPOSIT";
            } else {
              booking.status = "DRAFT";
              (booking as any).paymentStatus = "PARTIAL";
            }
          }

          serverBookingsStore.set(booking.bookingRef, booking);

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
          to: "test.traveler@example.com",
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

    const isOverpaid = Boolean(booking && (booking as any).paymentStatus === "OVERPAID");
    const tourTotal = Math.round(((booking?.pricing?.finalTourTotal) || 0) * 100);
    const overpaidCents = isOverpaid
      ? ((booking as any).paidAmountCents || 0) - tourTotal
      : 0;

    return NextResponse.json(
      {
        status: "CONFIRMED",
        idempotent: false,
        paymentStatus: (booking as any)?.paymentStatus || "CONFIRMED",
        isOverpaid,
        overpaidCents: Math.max(0, overpaidCents),
        refundTaskCreated: isOverpaid,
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
