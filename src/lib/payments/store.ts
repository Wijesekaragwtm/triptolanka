import type { PricingResult } from "@/lib/pricing";

export interface ServerBookingRecord {
  bookingRef: string;
  status: "DRAFT" | "SOFT_HOLD" | "PAID_DEPOSIT" | "PAID_LOCKED" | "CANCELLED" | "IN_PROGRESS";
  pricing: PricingResult;
  paymentPlan: "DEPOSIT_30" | "FULL_100" | "SPLIT_SHARE" | "BALANCE";
  paymentMethod: "CARD" | "WIRE" | "SPLIT";
  currency: string;
  startDate: string;
  holdExpiresAt: string;
  createdAt: string;
  paidAmountCents?: number;
  ownerUserId?: string;
  guestId?: string;
}

export interface ServerPaymentRecord {
  orderId: string;
  bookingRef: string;
  gateway: "PAYHERE" | "STRIPE" | "WIRE";
  merchantId: string;
  expectedCurrency: string; // e.g. "USD" or "LKR"
  expectedAmountCents: number; // integer minor units (e.g. 51000 for $510.00 USD, or 15300000 for LKR)
  exchangeRateLocked?: number; // e.g. 300.0 LKR per USD
  contractAmountUsdCents?: number; // e.g. 51000 cents ($510.00 USD)
  status: "PENDING" | "CAPTURED" | "FAILED" | "FLAGGED_MISMATCH";
  createdAt: string;
}

// Bounded in-memory booking store for dev/testing and webhook correlation
export const serverBookingsStore = new Map<string, ServerBookingRecord>();

// Bounded in-memory payment record store for dev/testing and webhook correlation
export const serverPaymentsStore = new Map<string, ServerPaymentRecord>();

// Maps guestId -> bookingRef to enforce single-use draft creation & strict ownership binding (Hotfix-3 Item 7)
export const guestTokenBookingsMap = new Map<string, string>();
