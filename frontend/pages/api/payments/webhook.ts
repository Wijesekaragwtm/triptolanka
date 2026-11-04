import type { NextApiRequest, NextApiResponse } from "next";
import crypto from "crypto";

export const config = {
  api: {
    bodyParser: true,
  },
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end("Method Not Allowed");
  }

  // 1. PAYHERE WEBHOOK NOTIFICATION
  if (req.body && req.body.merchant_id && req.body.order_id && req.body.md5sig) {
    const {
      merchant_id,
      order_id,
      payhere_amount,
      payhere_currency,
      status_code,
      md5sig,
      payment_id,
    } = req.body;

    const merchantSecret = process.env.PAYHERE_SECRET || "sample_secret_key";

    // Hash secret with MD5
    const hashedSecret = crypto
      .createHash("md5")
      .update(merchantSecret)
      .digest("hex")
      .toUpperCase();

    // Calculate verification hash
    const expectedHashString = `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${hashedSecret}`;
    const calculatedSig = crypto
      .createHash("md5")
      .update(expectedHashString)
      .digest("hex")
      .toUpperCase();

    if (calculatedSig !== md5sig) {
      console.warn(`[PayHere Webhook] Invalid signature for order: ${order_id}`);
      return res.status(400).json({ error: "Invalid PayHere signature" });
    }

    // status_code: 2 = SUCCESS, 0 = PENDING, -1 = CANCELED, -2 = FAILED, -3 = CHARGEDBACK
    const isSuccess = String(status_code) === "2";

    console.log(
      `[PayHere Webhook] Order: ${order_id}, Status: ${status_code}, Payment ID: ${payment_id}, Success: ${isSuccess}`
    );

    return res.status(200).json({
      received: true,
      provider: "PAYHERE",
      orderId: order_id,
      status: isSuccess ? "CONFIRMED" : "PENDING_OR_FAILED",
    });
  }

  // 2. STRIPE WEBHOOK NOTIFICATION
  const stripeSig = req.headers["stripe-signature"] as string | undefined;
  if (stripeSig) {
    console.log("[Stripe Webhook] Received webhook event with signature header.");
    return res.status(200).json({
      received: true,
      provider: "STRIPE",
      event: req.body?.type || "checkout.session.completed",
    });
  }

  return res.status(200).json({ received: true, note: "Webhook delivered" });
}

