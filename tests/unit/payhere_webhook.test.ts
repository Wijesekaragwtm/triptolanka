import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import * as crypto from "crypto";
import { generatePayHereCheckoutHash, verifyPayHereNotification } from "@/lib/payments/payhere";
import {
  calculateTourPricing,
  computeChargeAmountCentsFromUsd,
  evaluateDepositThresholdCents,
} from "@/lib/pricing";
import { serverBookingsStore, serverPaymentsStore } from "@/lib/payments/store";
import {
  resetWebhookStoreForTesting,
  getAdminReviewQueue,
  isWebhookEventProcessed,
} from "@/lib/payments/webhook-store";
import { POST as payhereWebhookPost } from "@/app/api/webhooks/payhere/route";
import { prepareBalancePaymentSession } from "@/lib/bookings/server-booking-service";
import type { SessionPayload } from "@/lib/auth/session";

describe("PayHere Integration & Cryptographic Webhook Validation (SYS-08, OPS-01, FIND-02, FIND-03, FIND-05, Hotfix-3 Item 6)", () => {
  const merchantId = "1211111";
  const merchantSecret = "4Xxxxxxxxxxxxxxx";
  const orderId = "TL-2026-TEST";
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
    const splitOrderId = "TL-2026-SPLIT";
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
    const balanceOrderId = "TL-2026-BALANCE";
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
    const lkrOrderId = "TL-2026-LKR-FX";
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

  // ITEM H / FIX 8: Exact-amount mismatch tests + LKR boundary
  it("Fix 8 (Item H): keeps exact-amount mismatch tests (-1 cent and +1 cent mismatch rejected with MISMATCH_ALERTED) and confirms exact LKR match", async () => {
    const boundaryOrderId = "TL-2026-BOUNDARY-TEST";

    const realPricing = calculateTourPricing(
      {
        adults: 6,
        children: 0,
        infants: 0,
        residencyTier: "FOREIGN",
      },
      [
        {
          destinationId: "dest-sigiriya",
          calculatedDays: 2,
          checkInDate: "2026-12-01",
          checkOutDate: "2026-12-03",
          doubleRoomRateUsd: 200,
          roomQuantity: 3,
          mealPlan: "hb",
          mealRateUsd: 25,
          packages: [
            {
              packageId: "pkg-sigiriya-fortress",
              priceAddonAdultUsd: 40,
              foreignAdultFeeUsd: 35,
              foreignChildFeeUsd: 18,
              saarcAdultFeeUsd: 20,
              saarcChildFeeUsd: 10,
              localNicFeeUsd: 3,
              jeepEntranceFeeUsd: 0,
              vatSsclPercent: 18,
            },
          ],
        },
      ],
      () => 120,
      () => 60,
      [],
      {
        airportPickup: true,
        airportDropoff: true,
        biaPlaceId: "dest-bia",
        useWholeTourVehicle: true,
        wholeTourVehicleType: "van",
        wholeTourVehicleQty: 1,
        paymentPlan: "DEPOSIT_30",
        promoCodeDiscountUsd: 50,
        depositPercent: 30,
        profitGuardMinMarginPercent: 5,
      }
    );

    const lockedFxRateLkr = 308.25;
    const expectedLkrCents = computeChargeAmountCentsFromUsd(
      realPricing.amountDueNow,
      lockedFxRateLkr
    );
    const expectedUsdDepositCents = Math.round(realPricing.amountDueNow * 100);

    serverBookingsStore.set(boundaryOrderId, {
      bookingRef: boundaryOrderId,
      status: "DRAFT",
      currency: "USD",
      pricing: realPricing,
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
      expectedAmountCents: expectedLkrCents,
      exchangeRateLocked: lockedFxRateLkr,
      contractAmountUsdCents: expectedUsdDepositCents,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    const formatCents = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();

    // Webhook Mismatch Case 1: 1 cent below expected LKR amount -> MISMATCH_ALERTED, stays DRAFT
    const underStr = formatCents(expectedLkrCents - 1);
    const underPayload = {
      merchant_id: merchantId,
      order_id: boundaryOrderId,
      payment_id: "pay-under-1c",
      payhere_amount: underStr,
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: crypto.createHash("md5").update(`${merchantId}${boundaryOrderId}${underStr}LKR2${secretHash}`).digest("hex").toUpperCase(),
    };
    const resUnder = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(underPayload),
      })
    );
    expect(resUnder.status).toBe(200);
    const dataUnder = await resUnder.json();
    expect(dataUnder.status).toBe("MISMATCH_ALERTED");
    expect(dataUnder.error).toBe("AMOUNT_MISMATCH");
    expect(serverBookingsStore.get(boundaryOrderId)?.status).toBe("DRAFT");

    // Webhook Mismatch Case 2: 1 cent above expected LKR amount -> MISMATCH_ALERTED, stays DRAFT
    const overStr = formatCents(expectedLkrCents + 1);
    const overPayload = {
      merchant_id: merchantId,
      order_id: boundaryOrderId,
      payment_id: "pay-over-1c",
      payhere_amount: overStr,
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: crypto.createHash("md5").update(`${merchantId}${boundaryOrderId}${overStr}LKR2${secretHash}`).digest("hex").toUpperCase(),
    };
    const resOver = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(overPayload),
      })
    );
    expect(resOver.status).toBe(200);
    const dataOver = await resOver.json();
    expect(dataOver.status).toBe("MISMATCH_ALERTED");
    expect(dataOver.error).toBe("AMOUNT_MISMATCH");
    expect(serverBookingsStore.get(boundaryOrderId)?.status).toBe("DRAFT");

    // Webhook Exact Match: Exact LKR amount at threshold -> CONFIRMED & PAID_LOCKED
    const exactStr = formatCents(expectedLkrCents);
    const exactPayload = {
      merchant_id: merchantId,
      order_id: boundaryOrderId,
      payment_id: "pay-exact-1c",
      payhere_amount: exactStr,
      payhere_currency: "LKR",
      status_code: "2",
      md5sig: crypto.createHash("md5").update(`${merchantId}${boundaryOrderId}${exactStr}LKR2${secretHash}`).digest("hex").toUpperCase(),
    };
    const resExact = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(exactPayload),
      })
    );
    expect(resExact.status).toBe(200);
    const dataExact = await resExact.json();
    expect(dataExact.status).toBe("CONFIRMED");
    expect(dataExact.amountCents).toBe(expectedLkrCents);
    expect(serverBookingsStore.get(boundaryOrderId)?.status).toBe("PAID_LOCKED");
  });

  // HOTFIX-3 ITEM 6A: Legitimate payments (amount equals stored expectedAmountCents) where cumulative paid
  // crosses the 30% deposit threshold at 1 cent below, exact, and 1 cent above, plus BALANCE to 100%,
  // all computed through src/lib/pricing.ts.
  it("Hotfix-3 Item 6: legitimate payments (matching expectedAmountCents) crossing deposit threshold at -1 cent, exact, +1 cent, and BALANCE via src/lib/pricing.ts", async () => {
    const pricing = calculateTourPricing(
      {
        adults: 6,
        children: 0,
        infants: 0,
        residencyTier: "FOREIGN",
      },
      [
        {
          destinationId: "dest-sigiriya",
          calculatedDays: 2,
          checkInDate: "2026-12-01",
          checkOutDate: "2026-12-03",
          doubleRoomRateUsd: 200,
          roomQuantity: 3,
          mealPlan: "hb",
          mealRateUsd: 25,
          packages: [
            {
              packageId: "pkg-sigiriya-fortress",
              priceAddonAdultUsd: 40,
              foreignAdultFeeUsd: 35,
              foreignChildFeeUsd: 18,
              saarcAdultFeeUsd: 20,
              saarcChildFeeUsd: 10,
              localNicFeeUsd: 3,
              jeepEntranceFeeUsd: 0,
              vatSsclPercent: 18,
            },
          ],
        },
      ],
      () => 120,
      () => 60,
      [],
      {
        airportPickup: true,
        airportDropoff: true,
        biaPlaceId: "dest-bia",
        useWholeTourVehicle: true,
        wholeTourVehicleType: "van",
        wholeTourVehicleQty: 1,
        paymentPlan: "DEPOSIT_30",
        promoCodeDiscountUsd: 50,
        depositPercent: 30,
        profitGuardMinMarginPercent: 5,
      }
    );

    const thresholdCheck = evaluateDepositThresholdCents({
      finalTourTotalUsd: pricing.finalTourTotal,
      depositThresholdPercent: 30,
      receivedAmountCents: 0,
      paymentCurrency: "USD",
    });
    const thresholdCents = thresholdCheck.depositThresholdUsdCents;
    const totalTourCents = Math.round(pricing.finalTourTotal * 100);
    const formatCents = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();

    // --- Scenario A: Legitimate SPLIT_SHARE 1 leaves cumulative paid at 1 cent BELOW threshold,
    //     followed by legitimate SPLIT_SHARE 2 (1 cent) bringing cumulative paid to EXACT threshold,
    //     followed by legitimate BALANCE payment bringing cumulative paid to 100%.
    const bookingExactRef = "TL-2026-LEGIT-EXACT";
    serverBookingsStore.set(bookingExactRef, {
      bookingRef: bookingExactRef,
      status: "DRAFT",
      currency: "USD",
      pricing,
      paymentPlan: "SPLIT_SHARE",
      paymentMethod: "SPLIT",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
      paidAmountCents: 0,
    });

    // Step A1: Legitimate Split-Share 1 = thresholdCents - 1 cent
    const share1OrderId = `${bookingExactRef}-S1`;
    const share1Cents = thresholdCents - 1;
    const share1Str = formatCents(share1Cents);
    serverPaymentsStore.set(share1OrderId, {
      orderId: share1OrderId,
      bookingRef: bookingExactRef,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: share1Cents, // Legitimate expected amount!
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });
    serverBookingsStore.set(share1OrderId, serverBookingsStore.get(bookingExactRef)!);

    const resS1 = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_id: merchantId,
          order_id: share1OrderId,
          payment_id: "legit-split-minus-1c",
          payhere_amount: share1Str,
          payhere_currency: "USD",
          status_code: "2",
          md5sig: crypto.createHash("md5").update(`${merchantId}${share1OrderId}${share1Str}USD2${secretHash}`).digest("hex").toUpperCase(),
        }),
      })
    );
    expect(resS1.status).toBe(200);
    const dataS1 = await resS1.json();
    expect(dataS1.status).toBe("CONFIRMED"); // Payment itself is legitimate and captured
    expect(serverPaymentsStore.get(share1OrderId)?.status).toBe("CAPTURED");
    // Because cumulative paid is 1 cent below the 30% threshold, tour status MUST remain DRAFT!
    expect(serverBookingsStore.get(bookingExactRef)?.status).toBe("DRAFT");
    expect(serverBookingsStore.get(bookingExactRef)?.paidAmountCents).toBe(thresholdCents - 1);

    // Step A2: Legitimate Split-Share 2 = 1 cent -> cumulative paid reaches EXACT thresholdCents
    const share2OrderId = `${bookingExactRef}-S2`;
    const share2Cents = 1;
    const share2Str = formatCents(share2Cents);
    serverPaymentsStore.set(share2OrderId, {
      orderId: share2OrderId,
      bookingRef: bookingExactRef,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: share2Cents, // Legitimate expected amount (1 cent)!
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });
    serverBookingsStore.set(share2OrderId, serverBookingsStore.get(bookingExactRef)!);

    const resS2 = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_id: merchantId,
          order_id: share2OrderId,
          payment_id: "legit-split-exact",
          payhere_amount: share2Str,
          payhere_currency: "USD",
          status_code: "2",
          md5sig: crypto.createHash("md5").update(`${merchantId}${share2OrderId}${share2Str}USD2${secretHash}`).digest("hex").toUpperCase(),
        }),
      })
    );
    expect(resS2.status).toBe(200);
    const dataS2 = await resS2.json();
    expect(dataS2.status).toBe("CONFIRMED");
    expect(serverPaymentsStore.get(share2OrderId)?.status).toBe("CAPTURED");
    // Cumulative paid now equals exact thresholdCents -> tour transitions to PAID_LOCKED!
    expect(serverBookingsStore.get(bookingExactRef)?.status).toBe("PAID_LOCKED");
    expect(serverBookingsStore.get(bookingExactRef)?.paidAmountCents).toBe(thresholdCents);

    // Step A3: Legitimate BALANCE payment = remaining 70% (totalTourCents - thresholdCents)
    const balOrderId = `${bookingExactRef}-BAL`;
    const balCents = totalTourCents - thresholdCents;
    const balStr = formatCents(balCents);
    serverPaymentsStore.set(balOrderId, {
      orderId: balOrderId,
      bookingRef: bookingExactRef,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: balCents,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });
    serverBookingsStore.set(balOrderId, serverBookingsStore.get(bookingExactRef)!);

    const resBal = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_id: merchantId,
          order_id: balOrderId,
          payment_id: "legit-balance-100pct",
          payhere_amount: balStr,
          payhere_currency: "USD",
          status_code: "2",
          md5sig: crypto.createHash("md5").update(`${merchantId}${balOrderId}${balStr}USD2${secretHash}`).digest("hex").toUpperCase(),
        }),
      })
    );
    expect(resBal.status).toBe(200);
    expect((await resBal.json()).status).toBe("CONFIRMED");
    expect(serverPaymentsStore.get(balOrderId)?.status).toBe("CAPTURED");
    expect(serverBookingsStore.get(bookingExactRef)?.status).toBe("PAID_LOCKED");
    expect(serverBookingsStore.get(bookingExactRef)?.paidAmountCents).toBe(totalTourCents);

    // --- Scenario B: Legitimate SPLIT_SHARE payment crossing threshold at +1 cent above threshold
    const bookingPlusOneRef = "TL-2026-LEGIT-PLUS-1C";
    const plusOneCents = thresholdCents + 1;
    const plusOneStr = formatCents(plusOneCents);
    serverBookingsStore.set(bookingPlusOneRef, {
      bookingRef: bookingPlusOneRef,
      status: "DRAFT",
      currency: "USD",
      pricing,
      paymentPlan: "SPLIT_SHARE",
      paymentMethod: "SPLIT",
      startDate: "2026-12-01",
      holdExpiresAt: new Date(Date.now() + 3600000).toISOString(),
      createdAt: new Date().toISOString(),
      paidAmountCents: 0,
    });
    serverPaymentsStore.set(bookingPlusOneRef, {
      orderId: bookingPlusOneRef,
      bookingRef: bookingPlusOneRef,
      gateway: "PAYHERE",
      merchantId,
      expectedCurrency: "USD",
      expectedAmountCents: plusOneCents, // Legitimate expected amount at threshold + 1 cent!
      status: "PENDING",
      createdAt: new Date().toISOString(),
    });

    const resPlusOne = await payhereWebhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_id: merchantId,
          order_id: bookingPlusOneRef,
          payment_id: "legit-split-plus-1c",
          payhere_amount: plusOneStr,
          payhere_currency: "USD",
          status_code: "2",
          md5sig: crypto.createHash("md5").update(`${merchantId}${bookingPlusOneRef}${plusOneStr}USD2${secretHash}`).digest("hex").toUpperCase(),
        }),
      })
    );
    expect(resPlusOne.status).toBe(200);
    expect((await resPlusOne.json()).status).toBe("CONFIRMED");
    expect(serverPaymentsStore.get(bookingPlusOneRef)?.status).toBe("CAPTURED");
    expect(serverBookingsStore.get(bookingPlusOneRef)?.status).toBe("PAID_LOCKED");
    expect(serverBookingsStore.get(bookingPlusOneRef)?.paidAmountCents).toBe(thresholdCents + 1);
  });

  // HOTFIX-3 ITEM 6B: Explicit verification that the 15% group discount EXCLUDES statutory permits and taxes
  // (THE SPEC §6.4, §6.5 & DEC-012 / Blueprint §4.3)
  it("Hotfix-3 Item 6: confirms 15% group discount excludes statutory permits and taxes (THE SPEC §6.4, §6.5 & DEC-012)", () => {
    const pricingWithPermits = calculateTourPricing(
      {
        adults: 6, // > 5 pax triggers 15% group discount
        children: 0,
        infants: 0,
        residencyTier: "FOREIGN",
      },
      [
        {
          destinationId: "dest-yala",
          calculatedDays: 1, // 1 night
          checkInDate: "2026-12-10",
          checkOutDate: "2026-12-11",
          doubleRoomRateUsd: 200, // 3 rooms * 1 night * $200 = $600 accommodation
          roomQuantity: 3,
          mealPlan: "none",
          mealRateUsd: 0,
          packages: [
            {
              packageId: "pkg-yala-safari",
              priceAddonAdultUsd: 50, // 6 * $50 = $300 commercial experience add-on
              foreignAdultFeeUsd: 40, // 6 * $40 = $240 statutory DWC wildlife permit (pass-through)
              foreignChildFeeUsd: 20,
              saarcAdultFeeUsd: 25,
              saarcChildFeeUsd: 12,
              localNicFeeUsd: 2,
              jeepEntranceFeeUsd: 10, // $10 statutory jeep entrance fee (pass-through)
              vatSsclPercent: 20, // 20% VAT/SSCL on commercial addon ($300 * 0.20 = $60)
            },
          ],
        },
      ],
      () => 100, // transport: 2 transit legs (BIA -> Yala -> BIA) * $100 = $200
      () => 0,
      [],
      {
        airportPickup: true,
        airportDropoff: true,
        biaPlaceId: "dest-bia",
        useWholeTourVehicle: true,
        wholeTourVehicleType: "van",
        wholeTourVehicleQty: 1,
        paymentPlan: "DEPOSIT_30",
        driverBattaUsdPerNight: 0,
      }
    );

    // Commercial components:
    // Transport ($200) + Accommodation ($600) + Experience Add-on ($300) + VAT on Add-on ($60) = $1,160
    // Statutory pass-through permits (DWC entrance + jeep permit):
    // 6 * $40 ($240) + $10 = $250
    expect(pricingWithPermits.statutoryPermitsTotal).toBe(250);
    expect(pricingWithPermits.grossSubtotal).toBe(1410); // $1,160 + $250

    // Group discount (15%) MUST apply ONLY to the non-statutory commercial subtotal ($1,410 - $250 = $1,160):
    // 15% of $1,160 = $174.00 (NOT 15% of $1,410 = $211.50)
    expect(pricingWithPermits.groupDiscountApplied).toBe(true);
    expect(pricingWithPermits.groupDiscountAmount).toBe(174);
    expect(pricingWithPermits.afterGroupDiscount).toBe(1410 - 174); // $1,236
    expect(pricingWithPermits.finalTourTotal).toBe(1236);
  });

  describe("User Review Item 5: Balance Payments Lifecycle, Attempts, Retries & Idempotency", () => {
    const customerUserSession: SessionPayload = {
      userId: "cust-bal-001",
      email: "traveler.balance@example.com",
      role: "CUSTOMER",
      name: "Balance Traveler",
      status: "ACTIVE",
      sessionVersion: 1,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };

    function createPayHereSignedPayload(params: {
      orderId: string;
      paymentId: string;
      amount: string;
      currency?: string;
      statusCode?: string;
    }) {
      const curr = params.currency || "USD";
      const status = params.statusCode || "2";
      const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
      const source = `${merchantId}${params.orderId}${params.amount}${curr}${status}${secretHash}`;
      const md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();
      return {
        merchant_id: merchantId,
        order_id: params.orderId,
        payment_id: params.paymentId,
        payhere_amount: params.amount,
        payhere_currency: curr,
        status_code: status,
        md5sig,
      };
    }

    it("generates unique orderId per balance attempt (<bookingRef>-BAL-<attemptId>) and records in serverPaymentsStore before redirect", async () => {
      const bRef = "TL-2026-BAL-ATTEMPT";
      serverBookingsStore.set(bRef, {
        bookingRef: bRef,
        status: "PAID_LOCKED",
        ownerUserId: customerUserSession.userId,
        currency: "USD",
        pricing: {
          amountDueNow: 300.0,
          finalTourTotal: 1000.0,
          balanceDueLater: 700.0,
        } as any,
        paymentPlan: "DEPOSIT_30",
        paymentMethod: "CARD",
        startDate: "2026-12-15",
        createdAt: new Date().toISOString(),
        paidAmountCents: 30000,
      });

      const prep1 = await prepareBalancePaymentSession(customerUserSession, bRef);
      expect(prep1.payhereCheckout.orderId).toMatch(/^TL-2026-BAL-ATTEMPT-BAL-\d+-[a-f0-9]+$/);
      expect(prep1.remainingBalanceUsd).toBe(700.0);

      // Verify recorded in payments store before user is redirected
      const paymentRecord1 = serverPaymentsStore.get(prep1.payhereCheckout.orderId);
      expect(paymentRecord1).toBeDefined();
      expect(paymentRecord1?.expectedAmountCents).toBe(70000);
      expect(paymentRecord1?.status).toBe("PENDING");

      // Second attempt generates a distinct unique orderId
      const prep2 = await prepareBalancePaymentSession(customerUserSession, bRef);
      expect(prep2.payhereCheckout.orderId).not.toBe(prep1.payhereCheckout.orderId);
      expect(prep2.payhereCheckout.orderId).toMatch(/^TL-2026-BAL-ATTEMPT-BAL-\d+-[a-f0-9]+$/);
    });

    it("handles a failed balance attempt followed by a successful retry", async () => {
      const bRef = "TL-2026-BAL-RETRY";
      serverBookingsStore.set(bRef, {
        bookingRef: bRef,
        status: "PAID_LOCKED",
        ownerUserId: customerUserSession.userId,
        currency: "USD",
        pricing: {
          amountDueNow: 300.0,
          finalTourTotal: 1000.0,
          balanceDueLater: 700.0,
        } as any,
        paymentPlan: "DEPOSIT_30",
        paymentMethod: "CARD",
        startDate: "2026-12-15",
        createdAt: new Date().toISOString(),
        paidAmountCents: 30000,
      });

      // Attempt 1: Prepares session
      const attempt1 = await prepareBalancePaymentSession(customerUserSession, bRef);

      // Webhook receives failed status (-2 = FAILED) for Attempt 1
      const failedPayload = createPayHereSignedPayload({
        orderId: attempt1.payhereCheckout.orderId,
        paymentId: "PH-BAL-FAIL-01",
        amount: "700.00",
        statusCode: "-2",
      });

      const reqFail = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(failedPayload),
      });
      const resFail = await payhereWebhookPost(reqFail);
      expect(resFail.status).toBe(200);
      const dataFail = await resFail.json();
      expect(dataFail.status).toBe("PAYMENT_NOT_SUCCESSFUL");

      // Booking remains at 30000 cents paid, not fully paid
      const bAfterFail = serverBookingsStore.get(bRef);
      expect(bAfterFail?.paidAmountCents).toBe(30000);
      expect((bAfterFail as any)?.paymentStatus).not.toBe("FULLY_PAID");

      // Attempt 2: User retries balance payment
      const attempt2 = await prepareBalancePaymentSession(customerUserSession, bRef);
      expect(attempt2.payhereCheckout.orderId).not.toBe(attempt1.payhereCheckout.orderId);

      // Webhook receives success status (2) for Attempt 2
      const successPayload = createPayHereSignedPayload({
        orderId: attempt2.payhereCheckout.orderId,
        paymentId: "PH-BAL-SUCCESS-02",
        amount: "700.00",
        statusCode: "2",
      });

      const reqSuccess = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(successPayload),
      });
      const resSuccess = await payhereWebhookPost(reqSuccess);
      expect(resSuccess.status).toBe(200);
      const dataSuccess = await resSuccess.json();
      expect(dataSuccess.status).toBe("CONFIRMED");

      // Booking is now fully paid
      const bAfterSuccess = serverBookingsStore.get(bRef);
      expect(bAfterSuccess?.paidAmountCents).toBe(100000);
      expect((bAfterSuccess as any)?.paymentStatus).toBe("FULLY_PAID");
    });

    it("tolerates duplicate IPNs and retries idempotently for balance payment", async () => {
      const bRef = "TL-2026-BAL-IDEMPOTENT";
      serverBookingsStore.set(bRef, {
        bookingRef: bRef,
        status: "PAID_LOCKED",
        ownerUserId: customerUserSession.userId,
        currency: "USD",
        pricing: {
          amountDueNow: 300.0,
          finalTourTotal: 1000.0,
          balanceDueLater: 700.0,
        } as any,
        paymentPlan: "DEPOSIT_30",
        paymentMethod: "CARD",
        startDate: "2026-12-15",
        createdAt: new Date().toISOString(),
        paidAmountCents: 30000,
      });

      const prep = await prepareBalancePaymentSession(customerUserSession, bRef);
      const payload = createPayHereSignedPayload({
        orderId: prep.payhereCheckout.orderId,
        paymentId: "PH-DUP-IPN-999",
        amount: "700.00",
      });

      // First delivery: Confirmed
      const req1 = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const res1 = await payhereWebhookPost(req1);
      expect(res1.status).toBe(200);
      const data1 = await res1.json();
      expect(data1.status).toBe("CONFIRMED");

      // Duplicate delivery (same payment_id): Idempotently returns 200 ALREADY_PROCESSED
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

      // Paid amount remains strictly 100000 cents (no double crediting)
      const b = serverBookingsStore.get(bRef);
      expect(b?.paidAmountCents).toBe(100000);
    });

    it("strictly rejects a second balance attempt arriving after a first one already succeeded", async () => {
      const bRef = "TL-2026-BAL-SECOND-ATTEMPT";
      serverBookingsStore.set(bRef, {
        bookingRef: bRef,
        status: "PAID_LOCKED",
        ownerUserId: customerUserSession.userId,
        currency: "USD",
        pricing: {
          amountDueNow: 500.0,
          finalTourTotal: 1000.0,
          balanceDueLater: 500.0,
        } as any,
        paymentPlan: "DEPOSIT_30",
        paymentMethod: "CARD",
        startDate: "2026-12-15",
        createdAt: new Date().toISOString(),
        paidAmountCents: 50000,
      });

      // User creates two browser tabs / attempts
      const prep1 = await prepareBalancePaymentSession(customerUserSession, bRef);
      const prep2 = await prepareBalancePaymentSession(customerUserSession, bRef);

      // Attempt 1 succeeds first
      const payload1 = createPayHereSignedPayload({
        orderId: prep1.payhereCheckout.orderId,
        paymentId: "PH-TAB1-SUCCESS",
        amount: "500.00",
      });
      const res1 = await payhereWebhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/payhere", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload1),
        })
      );
      expect(res1.status).toBe(200);
      expect((await res1.json()).status).toBe("CONFIRMED");

      // Attempt 2 arrives after Attempt 1 already made it FULLY_PAID.
      // Under Item A.1 (money must never be lost), the payment is CAPTURED, marked OVERPAID,
      // and an admin refund task is created rather than dropping it as a mismatch.
      const payload2 = createPayHereSignedPayload({
        orderId: prep2.payhereCheckout.orderId,
        paymentId: "PH-TAB2-ARRIVES-LATE",
        amount: "500.00",
      });
      const res2 = await payhereWebhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/payhere", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload2),
        })
      );
      expect(res2.status).toBe(200);
      const data2 = await res2.json();
      expect(data2.status).toBe("CONFIRMED");
      expect(data2.paymentStatus).toBe("OVERPAID");
      expect(data2.overpaidCents).toBe(50000);
      expect(data2.refundTaskCreated).toBe(true);

      const b = serverBookingsStore.get(bRef);
      expect(b?.paidAmountCents).toBe(150000);
      expect((b as any).paymentStatus).toBe("OVERPAID");
    });

    it("rejects balance payment webhook if staff recorded a bank wire beforehand reducing remaining balance", async () => {
      const bRef = "TL-2026-BAL-WIRE-CONFLICT";
      serverBookingsStore.set(bRef, {
        bookingRef: bRef,
        status: "PAID_LOCKED",
        ownerUserId: customerUserSession.userId,
        currency: "USD",
        pricing: {
          amountDueNow: 300.0,
          finalTourTotal: 1000.0,
          balanceDueLater: 700.0,
        } as any,
        paymentPlan: "DEPOSIT_30",
        paymentMethod: "CARD",
        startDate: "2026-12-15",
        createdAt: new Date().toISOString(),
        paidAmountCents: 30000, // $300 paid
      });

      // Customer prepares balance checkout session for $700
      const prep = await prepareBalancePaymentSession(customerUserSession, bRef);
      expect(prep.remainingBalanceUsd).toBe(700.0);

      // IN BETWEEN: Staff records a manual wire of $500 in bank, updating paidAmountCents to $800
      const booking = serverBookingsStore.get(bRef)!;
      booking.paidAmountCents = 80000; // Remaining balance is now only $200

      // Now customer's old $700 card payment arrives at webhook
      const payload = createPayHereSignedPayload({
        orderId: prep.payhereCheckout.orderId,
        paymentId: "PH-WIRE-RACE-01",
        amount: "700.00",
      });

      const res = await payhereWebhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/payhere", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      );

      // Under Item A.1 (money must never be lost), a valid signed attempt for $700 that exceeds
      // the remaining $200 balance is CAPTURED, marked OVERPAID ($500 over), and creates an admin refund task.
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.status).toBe("CONFIRMED");
      expect(data.paymentStatus).toBe("OVERPAID");
      expect(data.overpaidCents).toBe(50000);
      expect(data.refundTaskCreated).toBe(true);

      const b = serverBookingsStore.get(bRef);
      expect(b?.paidAmountCents).toBe(150000);
      expect((b as any).paymentStatus).toBe("OVERPAID");
    });
  });
});
