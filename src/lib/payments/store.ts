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

// Bounded in-memory booking store for dev/testing and webhook correlation
export const serverBookingsStore = new Map<string, ServerBookingRecord>();
