import crypto from "crypto";
import { constantTimeCompare } from "@/lib/security/crypto";

export interface PayHereCheckoutParams {
  merchantId: string;
  orderId: string;
  amount: number;
  currency: string;
  merchantSecret: string;
}

export interface PayHereNotificationPayload {
  merchant_id: string;
  order_id: string;
  payment_id: string;
  payhere_amount: string;
  payhere_currency: string;
  status_code: string; // 2 = success, 0 = pending, -1 = canceled, -2 = failed, -3 = chargedback
  md5sig: string;
}

/**
 * Computes PayHere checkout hash:
 * strtoupper(md5(merchant_id + order_id + amount_formatted + currency + strtoupper(md5(merchant_secret))))
 */
export function generatePayHereCheckoutHash(params: PayHereCheckoutParams): string {
  const formattedAmount = params.amount.toFixed(2);
  const secretHash = crypto
    .createHash("md5")
    .update(params.merchantSecret)
    .digest("hex")
    .toUpperCase();

  const source = `${params.merchantId}${params.orderId}${formattedAmount}${params.currency}${secretHash}`;
  return crypto.createHash("md5").update(source).digest("hex").toUpperCase();
}

/**
 * Verifies PayHere server-side IPN notification md5sig in constant time (SEC-06):
 * strtoupper(md5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + strtoupper(md5(merchant_secret))))
 */
export function verifyPayHereNotification(
  payload: PayHereNotificationPayload,
  merchantSecret: string
): boolean {
  if (!payload || !payload.md5sig || !merchantSecret) {
    return false;
  }

  const secretHash = crypto
    .createHash("md5")
    .update(merchantSecret)
    .digest("hex")
    .toUpperCase();

  const source = `${payload.merchant_id}${payload.order_id}${payload.payhere_amount}${payload.payhere_currency}${payload.status_code}${secretHash}`;
  const localSig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();

  return constantTimeCompare(localSig, payload.md5sig.toUpperCase());
}

/**
 * Dev/Sandbox signed fixture generator for testing PayHere IPN webhooks locally (SYS-06)
 */
export function createSignedPayHereSandboxFixture(
  orderId: string,
  amount: number,
  currency = "USD",
  statusCode = "2",
  merchantId = process.env.PAYHERE_MERCHANT_ID || "1211149",
  merchantSecret =
    process.env.PAYHERE_MERCHANT_SECRET ||
    (process.env.NODE_ENV !== "production" ? process.env.DEV_PAYHERE_SECRET || "dev-ephemeral-payhere-secret" : "")
): PayHereNotificationPayload {
  const payhereAmount = amount.toFixed(2);
  const secretHash = crypto
    .createHash("md5")
    .update(merchantSecret)
    .digest("hex")
    .toUpperCase();

  const source = `${merchantId}${orderId}${payhereAmount}${currency}${statusCode}${secretHash}`;
  const md5sig = crypto.createHash("md5").update(source).digest("hex").toUpperCase();

  return {
    merchant_id: merchantId,
    order_id: orderId,
    payment_id: `PH-SANDBOX-${orderId}`,
    payhere_amount: payhereAmount,
    payhere_currency: currency,
    status_code: statusCode,
    md5sig,
  };
}

export const PAYHERE_GATEWAY_URLS = {
  sandbox: "https://sandbox.payhere.lk/pay/checkout",
  live: "https://www.payhere.lk/pay/checkout",
} as const;

export const PAYHERE_ALLOWED_HOSTS = [
  "sandbox.payhere.lk",
  "www.payhere.lk",
] as const;

export function getPayHereCheckoutUrl(mode: "sandbox" | "live" = "sandbox"): string {
  return PAYHERE_GATEWAY_URLS[mode] || PAYHERE_GATEWAY_URLS.sandbox;
}

/**
 * Validates that an outgoing payment redirect URL targets the authentic PayHere host
 * matching the active PAYHERE_MODE (PAY-01 & User Review Item 4).
 * Rejects lookalike hosts (e.g. evil-payhere.lk, sandbox.payhere.lk.attacker.com).
 */
export function isValidPayHereHost(urlStr: string, expectedMode?: "sandbox" | "live"): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:") return false;

    const hostname = parsed.hostname.toLowerCase();

    if (expectedMode === "live") {
      return hostname === "www.payhere.lk";
    }
    if (expectedMode === "sandbox") {
      return hostname === "sandbox.payhere.lk";
    }

    return hostname === "sandbox.payhere.lk" || hostname === "www.payhere.lk";
  } catch {
    return false;
  }
}
