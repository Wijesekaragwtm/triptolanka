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

describe("PayHere Integration & Cryptographic Webhook Validation (SYS-08, OPS-01, FIND-02, FIND-03, FIND-05)", () => {
  const merchantId = "1211111";
  const merchantSecret = "4Xxxxxxxxxxxxxxx";
  const orderId = "PL-2026-TEST";
  const amount = 510.0;
  const currency = "USD";

  beforeEach(() => {
    resetWebhookStoreForTesting();
    process.env.PAYHERE_MERCHANT_SECRET = merchantSecret;
    process.env.PAYHERE_MERCHANT_ID = merchantId;

    // Seed test booking in store (Total: 1700 USD, 30% deposit: 510 USD)
    serverBookingsStore.set(orderId, {
      bookingRef: orderId,
      status: "DRAFT",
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

  // RESPONSE TABLE CASE 1: Invalid signature gives 401 with NO database write beyond rate limiting
  it("Response Table: invalid signature gives 401 with no database write beyond rate limiting", async () => {
    const payload = createSignedPayload();
    payload.md5sig = "ATTACKER_INVALID_SIGNATURE";

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toBe("INVALID_SIGNATURE");

    // Strictly verified: NO alert row inserted for unauthenticated invalid signature
    const alerts = getAdminReviewQueue();
    expect(alerts.length).toBe(0);
  });

  // RESPONSE TABLE CASE 2: Mismatch after a valid signature gives 200 plus an alert row
  it("Response Table: mismatch after a valid signature (amount underpayment) gives 200 plus an alert row", async () => {
    // Exact 1-cent underpayment (509.99 vs 510.00) signed with authentic merchant secret
    const tamperedPayload = createSignedPayload({ payhere_amount: "509.99" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    // Returns 200 to acknowledge IPN and stop retry storms, but flags mismatch
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("MISMATCH_ALERTED");
    expect(data.error).toBe("AMOUNT_MISMATCH");
    expect(data.expectedCents).toBe(51000);
    expect(data.receivedCents).toBe(50999);

    // Verify alert row inserted in review queue
    const alerts = getAdminReviewQueue();
    expect(alerts.some((a) => a.reason === "AMOUNT_MISMATCH" && a.orderId === orderId)).toBe(true);

    // Verify booking NOT confirmed
    const booking = serverBookingsStore.get(orderId);
    expect(booking?.status).toBe("DRAFT");
  });

  it("Response Table: mismatch after a valid signature (wrong currency) gives 200 plus an alert row", async () => {
    const tamperedPayload = createSignedPayload({ payhere_currency: "LKR" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("MISMATCH_ALERTED");
    expect(data.error).toBe("CURRENCY_MISMATCH");

    const alerts = getAdminReviewQueue();
    expect(alerts.some((a) => a.reason === "CURRENCY_MISMATCH" && a.orderId === orderId)).toBe(true);
  });

  it("Response Table: mismatch after a valid signature (wrong merchant) gives 200 plus an alert row", async () => {
    const tamperedPayload = createSignedPayload({ merchant_id: "9999999" });

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tamperedPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("MISMATCH_ALERTED");
    expect(data.error).toBe("MERCHANT_MISMATCH");

    const alerts = getAdminReviewQueue();
    expect(alerts.some((a) => a.reason === "MERCHANT_MISMATCH" && a.orderId === orderId)).toBe(true);
  });

  // RESPONSE TABLE CASE 3: Duplicate gives 200 idempotent
  it("Response Table: duplicate event receipt gives 200 idempotent", async () => {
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

    // Duplicate delivery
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

  // RESPONSE TABLE CASE 4: Transient database error gives 500
  it("Response Table: transient database error gives 500 and rolls back event", async () => {
    const payload = createSignedPayload({ payment_id: "tx-transient-err-001" });

    // Force error midway in confirmBookingFn
    const originalBooking = serverBookingsStore.get(orderId)!;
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

    // Event is NOT marked processed so PayHere can retry
    const isProcessed = await isWebhookEventProcessed("payhere", "tx-transient-err-001:2");
    expect(isProcessed).toBe(false);
  });

  // PAYMENT TYPES (ITEM 4 & ITEM 8): Deposit, Balance, Split-Share, Already Confirmed
  it("Payment Types: deposit payment (30%) satisfies threshold and transitions booking to PAID_LOCKED", async () => {
    // 30% deposit on 1700 total = 510.00
    const payload = createSignedPayload({ payment_id: "pay-deposit-001" });
    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);

    const booking = serverBookingsStore.get(orderId);
    expect(booking?.status).toBe("PAID_LOCKED");
  });

  it("Payment Types: partial split-share payment under 30% threshold leaves booking in DRAFT", async () => {
    const splitOrderId = "PL-2026-SPLIT";
    serverBookingsStore.set(splitOrderId, {
      bookingRef: splitOrderId,
      status: "DRAFT",
      currency: "USD",
      pricing: {
        amountDueNow: 200.0,
        finalTourTotal: 1700.0, // 30% is 510.00, partial share is 200.00
        balanceDueLater: 1500.0,
      } as any,
      paymentPlan: "SPLIT_SHARE",
      paymentMethod: "CARD",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    serverPaymentsStore.set(splitOrderId, {
      orderId: splitOrderId,
      bookingRef: splitOrderId,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: 20000, // 200.00 USD (< 510.00 threshold)
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    const splitPayload = {
      merchant_id: merchantId,
      order_id: splitOrderId,
      payment_id: "320025-split-1",
      payhere_amount: "200.00",
      payhere_currency: "USD",
      status_code: "2",
      md5sig: "",
    };
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    const source = `${merchantId}${splitOrderId}200.00USD2${secretHash}`;
    splitPayload.md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(splitPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);

    const booking = serverBookingsStore.get(splitOrderId);
    // Under 30% deposit threshold: remains DRAFT
    expect(booking?.status).toBe("DRAFT");
  });

  it("Payment Types: balance payment on already PAID_LOCKED booking updates balance without downgrade or error", async () => {
    const balanceOrderId = "PL-2026-BALANCE";
    serverBookingsStore.set(balanceOrderId, {
      bookingRef: balanceOrderId,
      status: "PAID_LOCKED", // Already locked from previous deposit
      currency: "USD",
      pricing: {
        amountDueNow: 1190.0,
        finalTourTotal: 1700.0,
        balanceDueLater: 1190.0,
      } as any,
      paymentPlan: "BALANCE",
      paymentMethod: "CARD",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    serverPaymentsStore.set(balanceOrderId, {
      orderId: balanceOrderId,
      bookingRef: balanceOrderId,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: 119000, // 1190.00 USD balance
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    const balancePayload = {
      merchant_id: merchantId,
      order_id: balanceOrderId,
      payment_id: "320025-balance-1",
      payhere_amount: "1190.00",
      payhere_currency: "USD",
      status_code: "2",
      md5sig: "",
    };
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    const source = `${merchantId}${balanceOrderId}1190.00USD2${secretHash}`;
    balancePayload.md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(balancePayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("CONFIRMED");

    const booking = serverBookingsStore.get(balanceOrderId);
    // Booking status preserved as PAID_LOCKED, not downgraded or errored
    expect(booking?.status).toBe("PAID_LOCKED");
  });

  it("Payment Types: already-confirmed booking handles duplicate retry idempotently", async () => {
    const payload = createSignedPayload({ payment_id: "pay-deposit-002" });
    const req1 = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res1 = await payhereWebhookPost(req1);
    expect(res1.status).toBe(200);

    // Duplicate retry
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

    const booking = serverBookingsStore.get(orderId);
    expect(booking?.status).toBe("PAID_LOCKED");
  });

  // REQUIREMENT 8: LKR payment on USD booking with locked exchange rate (SPEC §6.2, §12)
  it("Payment Types: handles LKR payment on USD booking using locked FX rate to verify deposit threshold (SPEC §6.2, §12)", async () => {
    const lkrOrderId = "PL-2026-LKR-FX";
    // Total tour: $1,700 USD. 30% deposit threshold: $510 USD.
    serverBookingsStore.set(lkrOrderId, {
      bookingRef: lkrOrderId,
      status: "DRAFT",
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

    // Payment record locked at checkout: 1 USD = 300.0 LKR -> 510 USD = 153,000 LKR = 15,300,000 cents
    serverPaymentsStore.set(lkrOrderId, {
      orderId: lkrOrderId,
      bookingRef: lkrOrderId,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "LKR",
      expectedAmountCents: 15300000, // 153,000.00 LKR in integer minor units
      exchangeRateLocked: 300.0,
      contractAmountUsdCents: 51000,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    const lkrPayload = {
      merchant_id: merchantId,
      order_id: lkrOrderId,
      payment_id: "320025-lkr-01",
      payhere_amount: "153000.00",
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: "",
    };
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    const source = `${merchantId}${lkrOrderId}153000.00LKR2${secretHash}`;
    lkrPayload.md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();

    const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lkrPayload),
    });

    const res = await payhereWebhookPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("CONFIRMED");
    expect(data.amountCents).toBe(15300000);
    expect(data.currency).toBe("LKR");

    const booking = serverBookingsStore.get(lkrOrderId);
    // Verified: 153,000 LKR / 300 = $510 USD >= $510 USD threshold -> Transitions to PAID_LOCKED
    expect(booking?.status).toBe("PAID_LOCKED");
  });

  // ITEM H: Deposit threshold applies to gross total after discount and tax, with exact boundary rounding (-1 cent, +1 cent)
  it("Item H: verifies deposit threshold on gross total after discount + tax, and tests exact boundary rounding (-1 cent, +1 cent)", async () => {
    const boundaryOrderId = "PL-2026-BOUNDARY-TEST";
    serverBookingsStore.set(boundaryOrderId, {
      bookingRef: boundaryOrderId,
      status: "DRAFT",
      currency: "USD",
      pricing: {
        grossSubtotal: 2000.0,
        groupDiscountAmount: 300.0,
        statutoryPermitsTotal: 100.0,
        finalTourTotal: 1800.0,
        amountDueNow: 540.0,
        balanceDueLater: 1260.0,
      } as any,
      paymentPlan: "DEPOSIT_30",
      paymentMethod: "CARD",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    serverPaymentsStore.set(boundaryOrderId, {
      orderId: boundaryOrderId,
      bookingRef: boundaryOrderId,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "LKR",
      expectedAmountCents: 16645500, // 166,455.00 LKR in integer minor units
      exchangeRateLocked: 308.25,
      contractAmountUsdCents: 54000,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    // Test A: Exact minus 1 cent (166,454.99 LKR) -> REJECTED / MISMATCH ALERT
    const underPayload = {
      merchant_id: merchantId,
      order_id: boundaryOrderId,
      payment_id: "pay-under-1c",
      payhere_amount: "166454.99",
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: "",
    };
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    underPayload.md5sig = crypto.createHash("md5").update(`${merchantId}${boundaryOrderId}166454.99LKR2${secretHash}`).digest("hex").toUpperCase();

    const reqUnder = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(underPayload),
    });
    const resUnder = await payhereWebhookPost(reqUnder);
    expect(resUnder.status).toBe(200);
    const dataUnder = await resUnder.json();
    expect(dataUnder.status).toBe("MISMATCH_ALERTED");
    expect(dataUnder.error).toBe("AMOUNT_MISMATCH");
    expect(serverBookingsStore.get(boundaryOrderId)?.status).toBe("DRAFT");

    // Test B: Exact plus 1 cent (166,455.01 LKR) -> REJECTED / MISMATCH ALERT
    const overPayload = {
      merchant_id: merchantId,
      order_id: boundaryOrderId,
      payment_id: "pay-over-1c",
      payhere_amount: "166455.01",
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: "",
    };
    overPayload.md5sig = crypto.createHash("md5").update(`${merchantId}${boundaryOrderId}166455.01LKR2${secretHash}`).digest("hex").toUpperCase();

    const reqOver = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(overPayload),
    });
    const resOver = await payhereWebhookPost(reqOver);
    expect(resOver.status).toBe(200);
    const dataOver = await resOver.json();
    expect(dataOver.status).toBe("MISMATCH_ALERTED");
    expect(dataOver.error).toBe("AMOUNT_MISMATCH");
    expect(serverBookingsStore.get(boundaryOrderId)?.status).toBe("DRAFT");

    // Test C: Exact amount (166,455.00 LKR) -> CONFIRMED & PAID_LOCKED
    const exactPayload = {
      merchant_id: merchantId,
      order_id: boundaryOrderId,
      payment_id: "pay-exact-1c",
      payhere_amount: "166455.00",
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: "",
    };
    exactPayload.md5sig = crypto.createHash("md5").update(`${merchantId}${boundaryOrderId}166455.00LKR2${secretHash}`).digest("hex").toUpperCase();

    const reqExact = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(exactPayload),
    });
    const resExact = await payhereWebhookPost(reqExact);
    expect(resExact.status).toBe(200);
    const dataExact = await resExact.json();
    expect(dataExact.status).toBe("CONFIRMED");
    expect(dataExact.amountCents).toBe(16645500);
    expect(serverBookingsStore.get(boundaryOrderId)?.status).toBe("PAID_LOCKED");
  });
});
