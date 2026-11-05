import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import * as crypto from "crypto";
import { generatePayHereCheckoutHash, verifyPayHereNotification } from "@/lib/payments/payhere";
import { serverBookingsStore, serverPaymentsStore } from "@/lib/payments/store";
import {
  resetWebhookStoreForTesting,
  getAdminReviewQueue,
  isWebhookEventProcessed,
} from "@/lib/payments/webhook-store";
import { POST as payhereWebhookPost } from "@/app/api/webhooks/payhere/route";

describe("PayHere Integration & Cryptographic Webhook Validation (SYS-08, OPS-01, FIND-02, FIND-03)", () => {
  const merchantId = "1211111";
  const merchantSecret = "4Xxxxxxxxxxxxxxx";
  const orderId = "PL-2026-TEST";
  const amount = 510.0;
  const currency = "USD";

  beforeEach(() => {
    resetWebhookStoreForTesting();
    process.env.PAYHERE_MERCHANT_SECRET = merchantSecret;
    process.env.PAYHERE_MERCHANT_ID = merchantId;

    // Seed test booking in store
    serverBookingsStore.set(orderId, {
      bookingRef: orderId,
      status: "SOFT_HOLD",
      currency: "USD",
      pricing: {
        amountDueNow: 510.0,
        finalTourTotal: 1700.0,
        balanceDueLater: 1190.0,
      } as any,
      paymentPlan: "DEPOSIT_30",
      paymentMethod: "CARD",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    // Seed test payment record created at checkout (integer minor units cents)
    serverPaymentsStore.set(orderId, {
      orderId,
      bookingRef: orderId,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: 51000, // 510.00 USD
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });
  });

  function createSignedPayload(overrides: Record<string, string> = {}) {
    const payload = {
      merchant_id: merchantId,
      order_id: orderId,
      payment_id: "320025111111",
      payhere_amount: "510.00",
      payhere_currency: "USD",
      status_code: "2", // SUCCESS
      ...overrides,
      md5sig: "",
    };

    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    const source = `${payload.merchant_id}${payload.order_id}${payload.payhere_amount}${payload.payhere_currency}${payload.status_code}${secretHash}`;
    payload.md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();
    return payload;
  }

  it("generates deterministic PayHere checkout hash", () => {
    const hash = generatePayHereCheckoutHash({
      merchantId,
      orderId,
      amount,
      currency,
      merchantSecret,
    });
    expect(typeof hash).toBe("string");
    expect(hash.length).toBe(32);
    expect(hash).toBe(hash.toUpperCase());
  });

  it("verifies authentic PayHere IPN notification with valid md5sig", () => {
    const payload = createSignedPayload();
    const isVerified = verifyPayHereNotification(payload, merchantSecret);
    expect(isVerified).toBe(true);
  });

  it("rejects tampered PayHere IPN notification with altered signature", () => {
    const payload = createSignedPayload();
    payload.md5sig = "INVALID_TAMPERED_SIGNATURE";
    const isVerified = verifyPayHereNotification(payload, merchantSecret);
    expect(isVerified).toBe(false);
  });

  it("webhook route accepts verified payload and confirms booking (FIND-02, FIND-03)", async () => {
    const payload = createSignedPayload();
    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("CONFIRMED");
    expect(data.amountCents).toBe(51000);
    expect(data.idempotent).toBe(false);

    // Verify booking status was updated in store
    const updatedBooking = serverBookingsStore.get(orderId);
    expect(updatedBooking?.status).toBe("PAID_DEPOSIT");

    // Verify payment record was captured
    const updatedPayment = serverPaymentsStore.get(orderId);
    expect(updatedPayment?.status).toBe("CAPTURED");
  });

  it("webhook route enforces database idempotency on duplicate event receipt (FIND-02)", async () => {
    const payload = createSignedPayload();
    const req1 = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res1 = await payhereWebhookPost(req1);
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.status).toBe("CONFIRMED");

    // Second duplicate webhook call: returns 200 OK with ALREADY_PROCESSED per PayHere retry policy
    const req2 = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res2 = await payhereWebhookPost(req2);
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.status).toBe("ALREADY_PROCESSED");
    expect(data2.idempotent).toBe(true);
  });

  // Money Rule: 1-cent underpayment test
  it("rejects webhook with exact 1-cent underpayment (509.99 vs 510.00) with zero tolerance (FIND-03)", async () => {
    const tamperedPayload = createSignedPayload({ payhere_amount: "509.99" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("AMOUNT_MISMATCH");
    expect(data.expectedCents).toBe(51000);
    expect(data.receivedCents).toBe(50999);

    // Verify logged to admin review queue
    const alerts = getAdminReviewQueue();
    expect(alerts.some((a) => a.reason === "AMOUNT_MISMATCH" && a.orderId === orderId)).toBe(true);
  });

  // Wrong Currency test
  it("rejects webhook with wrong currency (LKR instead of expected USD) and alerts admin queue", async () => {
    const tamperedPayload = createSignedPayload({ payhere_currency: "LKR" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("CURRENCY_MISMATCH");

    // Verify logged to admin review queue
    const alerts = getAdminReviewQueue();
    expect(alerts.some((a) => a.reason === "CURRENCY_MISMATCH" && a.orderId === orderId)).toBe(true);
  });

  // Wrong Merchant test
  it("rejects webhook with wrong merchant_id and alerts admin queue", async () => {
    const tamperedPayload = createSignedPayload({ merchant_id: "9999999" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("MERCHANT_MISMATCH");

    // Verify logged to admin review queue
    const alerts = getAdminReviewQueue();
    expect(alerts.some((a) => a.reason === "MERCHANT_MISMATCH" && a.orderId === orderId)).toBe(true);
  });

  // Atomic transaction rollback midway test & retry
  it("rolls back idempotency record if confirmation fails midway, enabling subsequent retry to succeed", async () => {
    const payload = createSignedPayload({ payment_id: "tx-midway-failure-001" });

    // Temporarily sabotage booking record to cause failure midway during confirmBookingFn
    const originalBooking = serverBookingsStore.get(orderId)!;
    // Replace pricing with null to trigger TypeError midway
    serverBookingsStore.set(orderId, {
      ...originalBooking,
      pricing: null as any,
    });

    const failingReq = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const failRes = await payhereWebhookPost(failingReq);
    expect(failRes.status).toBe(500);
    const failData = await failRes.json();
    expect(failData.error).toBe("CONFIRMATION_TRANSACTION_FAILED");

    // Verify event is NOT left in processed events store
    const isProcessed = await isWebhookEventProcessed("payhere", "tx-midway-failure-001:2");
    expect(isProcessed).toBe(false);

    // Restore booking pricing
    serverBookingsStore.set(orderId, originalBooking);

    // Retry identical webhook delivery
    const retryReq = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const retryRes = await payhereWebhookPost(retryReq);
    expect(retryRes.status).toBe(200);
    const retryData = await retryRes.json();
    expect(retryData.status).toBe("CONFIRMED");
    expect(retryData.idempotent).toBe(false);

    // Now event IS processed
    const isNowProcessed = await isWebhookEventProcessed("payhere", "tx-midway-failure-001:2");
    expect(isNowProcessed).toBe(true);
  });

  // Status code handling tests
  it("acknowledges pending status_code '0' with HTTP 200 without confirming booking", async () => {
    const pendingPayload = createSignedPayload({ status_code: "0" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pendingPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("PENDING_PAYMENT");

    // Booking status remains SOFT_HOLD
    const booking = serverBookingsStore.get(orderId);
    expect(booking?.status).toBe("SOFT_HOLD");
  });
});
