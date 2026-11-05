import type { PricingResult } from "@/lib/pricing";

export interface ServerBookingRecord {
  bookingRef: string;
  status: "SOFT_HOLD" | "PAID_DEPOSIT" | "PAID_LOCKED" | "CANCELLED";
  pricing: PricingResult;
  paymentPlan: "DEPOSIT_30" | "FULL_100";
  paymentMethod: "CARD" | "WIRE" | "SPLIT";
  currency: string;
  startDate: string;
  holdExpiresAt: string;
  createdAt: string;
}

export interface ServerPaymentRecord {
  orderId: string;
  bookingRef: string;
  gateway: "PAYHERE" | "STRIPE" | "WIRE";
  merchantId: string;
  expectedCurrency: string; // e.g. "USD" or "LKR"
  expectedAmountCents: number; // integer minor units (e.g. 51000 for $510.00)
  status: "PENDING" | "CAPTURED" | "FAILED" | "FLAGGED_MISMATCH";
  createdAt: string;
}

// Bounded in-memory booking store for dev/testing and webhook correlation
export const serverBookingsStore = new Map<string, ServerBookingRecord>();

// Bounded in-memory payment record store for dev/testing and webhook correlation
export const serverPaymentsStore = new Map<string, ServerPaymentRecord>();
