import { describe, it, expect } from "vitest";
import { generatePayHereCheckoutHash, verifyPayHereNotification } from "@/lib/payments/payhere";

describe("Phase 6: PayHere Integration & Cryptographic Webhook Validation (SYS-08, OPS-01)", () => {
  const merchantId = "1211111";
  const merchantSecret = "4Xxxxxxxxxxxxxxx";
  const orderId = "PEARL-2026-TEST";
  const amount = 510.0;
  const currency = "USD";

  it("generates deterministic PayHere checkout hash", () => {
    const hash = generatePayHereCheckoutHash({
      merchantId,
      orderId,
      amount,
      currency,
      merchantSecret,
    });
    expect(typeof hash).toBe("string");
    expect(hash.length).toBe(32); // MD5 hex length
    expect(hash).toBe(hash.toUpperCase());
  });

  it("verifies authentic PayHere IPN notification with valid md5sig", () => {
    // Generate valid signature fixture
    const payload = {
      merchant_id: merchantId,
      order_id: orderId,
      payment_id: "320025111111",
      payhere_amount: "510.00",
      payhere_currency: "USD",
      status_code: "2", // SUCCESS
      md5sig: "",
    };

    // Compute expected md5sig
    const crypto = require("crypto");
    const secretHash = crypto.createHash("md5").update(merchantSecret).digest("hex").toUpperCase();
    const source = `${payload.merchant_id}${payload.order_id}${payload.payhere_amount}${payload.payhere_currency}${payload.status_code}${secretHash}`;
    payload.md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();

    const isVerified = verifyPayHereNotification(payload, merchantSecret);
    expect(isVerified).toBe(true);
  });

  it("rejects tampered PayHere IPN notification with altered amount or status", () => {
    const payload = {
      merchant_id: merchantId,
      order_id: orderId,
      payment_id: "320025111111",
      payhere_amount: "10.00", // Tampered down
      payhere_currency: "USD",
      status_code: "2",
      md5sig: "INVALID_TAMPERED_SIGNATURE",
    };

    const isVerified = verifyPayHereNotification(payload, merchantSecret);
    expect(isVerified).toBe(false);
  });
});

