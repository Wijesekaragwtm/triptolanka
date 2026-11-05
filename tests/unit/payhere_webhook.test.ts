import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import * as crypto from "crypto";
import { generatePayHereCheckoutHash, verifyPayHereNotification } from "@/lib/payments/payhere";
import { serverBookingsStore } from "@/lib/payments/store";
import { resetWebhookStoreForTesting } from "@/lib/payments/webhook-store";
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
    expect(data.bookingStatus).toBe("PAID_DEPOSIT");
    expect(data.idempotent).toBe(false);

    // Verify booking status was updated in store
    const updated = serverBookingsStore.get(orderId);
    expect(updated?.status).toBe("PAID_DEPOSIT");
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

    // Second duplicate webhook call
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

  it("rejects webhook with tampered amount that differs from booking (FIND-03)", async () => {
    // Attacker generates valid signature for a tampered low amount $10.00
    const tamperedPayload = createSignedPayload({ payhere_amount: "10.00" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("AMOUNT_MISMATCH");
    expect(data.message).toContain("Expected amount 510");
  });

  it("rejects webhook with currency mismatch against booking contract (FIND-03)", async () => {
    // Attacker sends payment in EUR instead of USD
    const tamperedPayload = createSignedPayload({ payhere_currency: "EUR" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("CURRENCY_MISMATCH");
    expect(data.message).toContain("Expected currency USD");
  });
});
