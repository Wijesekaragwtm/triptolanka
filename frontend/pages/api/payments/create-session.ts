import type { NextApiRequest, NextApiResponse } from "next";
import crypto from "crypto";

export interface CreateSessionRequest {
  bookingRef: string;
  amount: number;
  currency?: "USD" | "EUR" | "LKR";
  gateway: "STRIPE" | "PAYHERE";
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  paymentOption?: "FULL_100" | "DEPOSIT_30";
}

export interface CreateSessionResponse {
  ok: boolean;
  gateway: "STRIPE" | "PAYHERE";
  mode: "live" | "sandbox";
  redirectUrl?: string;
  payhereParams?: Record<string, string>;
  message?: string;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CreateSessionResponse>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      ok: false,
      gateway: "STRIPE",
      mode: "sandbox",
      error: "Method Not Allowed. Use POST.",
    });
  }

  const {
    bookingRef,
    amount,
    currency = "USD",
    gateway = "STRIPE",
    customerName,
    customerEmail,
    customerPhone = "+94701775656",
  } = (req.body || {}) as CreateSessionRequest;

  if (!bookingRef || !amount || amount <= 0 || !customerEmail) {
    return res.status(400).json({
      ok: false,
      gateway,
      mode: "sandbox",
      error: "Missing required booking details (bookingRef, valid amount, customerEmail).",
    });
  }

  const host = req.headers.host || "localhost:3000";
  const protocol = req.headers["x-forwarded-proto"] || "http";
  const origin = `${protocol}://${host}`;

  // 1. PAYHERE SRI LANKA PAYMENT GATEWAY
  if (gateway === "PAYHERE") {
    const merchantId = process.env.PAYHERE_MERCHANT_ID || "1211111"; // Default PayHere Sandbox ID
    const merchantSecret = process.env.PAYHERE_SECRET || "sample_secret_key";
    const isSandbox = !process.env.PAYHERE_MERCHANT_ID || process.env.PAYHERE_MODE === "sandbox";

    const formattedAmount = Number(amount).toFixed(2);

    // Official PayHere Hash Formula:
    // hash = strtoupper(md5(merchant_id + order_id + amount + currency + strtoupper(md5(merchant_secret))))
    const hashedSecret = crypto
      .createHash("md5")
      .update(merchantSecret)
      .digest("hex")
      .toUpperCase();

    const hashString = `${merchantId}${bookingRef}${formattedAmount}${currency}${hashedSecret}`;
    const hash = crypto
      .createHash("md5")
      .update(hashString)
      .digest("hex")
      .toUpperCase();

    const payhereEndpoint = isSandbox
      ? "https://sandbox.payhere.lk/pay/checkout"
      : "https://www.payhere.lk/pay/checkout";

    const nameParts = (customerName || "Pearlians Guest").trim().split(" ");
    const firstName = nameParts[0] || "Pearlians";
    const lastName = nameParts.slice(1).join(" ") || "Guest";

    const payhereParams: Record<string, string> = {
      merchant_id: merchantId,
      return_url: `${origin}/payments/success?ref=${encodeURIComponent(bookingRef)}`,
      cancel_url: `${origin}/payments/cancel?ref=${encodeURIComponent(bookingRef)}`,
      notify_url: `${origin}/api/payments/webhook`,
      order_id: bookingRef,
      items: `Pearlians Luxury Tour (${bookingRef})`,
      currency,
      amount: formattedAmount,
      first_name: firstName,
      last_name: lastName,
      email: customerEmail,
      phone: customerPhone,
      address: "Pearlians Luxury Safari Operations",
      city: "Colombo",
      country: "Sri Lanka",
      hash,
    };

    return res.status(200).json({
      ok: true,
      gateway: "PAYHERE",
      mode: isSandbox ? "sandbox" : "live",
      redirectUrl: payhereEndpoint,
      payhereParams,
      message: isSandbox
        ? "PayHere Sandbox Checkout parameters generated with MD5 signature."
        : "PayHere Production Checkout ready.",
    });
  }

  // 2. STRIPE INTERNATIONAL CHECKOUT GATEWAY
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const isStripeSandbox = !stripeSecretKey || stripeSecretKey.startsWith("sk_test_");

  if (!stripeSecretKey) {
    // Return structured sandbox confirmation response
    return res.status(200).json({
      ok: true,
      gateway: "STRIPE",
      mode: "sandbox",
      redirectUrl: `${origin}/payments/success?ref=${encodeURIComponent(bookingRef)}&simulated=true`,
      message: "Stripe Sandbox Mode Active: Simulated instant payment confirmation.",
    });
  }

  try {
    // Dynamically call Stripe API via fetch without heavy binary dependency
    const stripeParams = new URLSearchParams();
    stripeParams.append("payment_method_types[0]", "card");
    stripeParams.append("mode", "payment");
    stripeParams.append("client_reference_id", bookingRef);
    stripeParams.append("customer_email", customerEmail);
    stripeParams.append(
      "success_url",
      `${origin}/payments/success?session_id={CHECKOUT_SESSION_ID}&ref=${encodeURIComponent(bookingRef)}`
    );
    stripeParams.append(
      "cancel_url",
      `${origin}/payments/cancel?ref=${encodeURIComponent(bookingRef)}`
    );
    stripeParams.append("line_items[0][price_data][currency]", currency.toLowerCase());
    stripeParams.append(
      "line_items[0][price_data][unit_amount]",
      String(Math.round(amount * 100))
    );
    stripeParams.append(
      "line_items[0][price_data][product_data][name]",
      `Pearlians Luxury Safari Tour (${bookingRef})`
    );
    stripeParams.append(
      "line_items[0][price_data][product_data][description]",
      `Luxury Tour Reservation for ${customerName}`
    );
    stripeParams.append("line_items[0][quantity]", "1");
    stripeParams.append("metadata[bookingRef]", bookingRef);
    stripeParams.append("metadata[customerName]", customerName);

    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: stripeParams.toString(),
    });

    const sessionData = await stripeResponse.json();

    if (!stripeResponse.ok || !sessionData.url) {
      return res.status(500).json({
        ok: false,
        gateway: "STRIPE",
        mode: isStripeSandbox ? "sandbox" : "live",
        error: sessionData.error?.message || "Failed to initialize Stripe checkout session.",
      });
    }

    return res.status(200).json({
      ok: true,
      gateway: "STRIPE",
      mode: isStripeSandbox ? "sandbox" : "live",
      redirectUrl: sessionData.url,
      message: "Stripe Checkout session initialized.",
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Internal error";
    return res.status(500).json({
      ok: false,
      gateway: "STRIPE",
      mode: "sandbox",
      error: errorMsg,
    });
  }
}

