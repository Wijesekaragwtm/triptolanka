/**
 * Referrals and Reviews Engine (OPS-16)
 * Handles "Give $50, Get $50" referral logic and verified review submissions.
 */
import crypto from "crypto";

export interface ReferralCodeRule {
  code: string;
  referrerUserId: string;
  refereeDiscountUsd: 50;
  minBookingSpendUsd: 500;
  referrerCreditEarnedUsd: 50;
  isActive: boolean;
  isMockCode?: boolean;
}

export interface ReviewSubmission {
  id: string;
  tourId: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  ratingOverall: number; // 1 to 5
  ratingChauffeur: number; // 1 to 5
  ratingHotels: number; // 1 to 5
  comment: string;
  photoUrls: string[];
  moderationStatus: "PENDING_APPROVAL" | "PUBLISHED" | "REJECTED";
  submittedAt: string;
}

/**
 * Generates a cryptographically random unique referral code for a customer (QUAL-04)
 * Format: REF-FIRSTNAME-HASH4
 */
export function generateReferralCode(customerId: string, customerFirstName: string): string {
  const cleanName = customerFirstName.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "GUEST";
  const hash = crypto.randomBytes(3).toString("hex").slice(0, 4).toUpperCase();
  return `REF-${cleanName}-${hash}`;
}

/**
 * Validates a referral code against cart subtotal
 */
export function validateReferralCode(
  rule: ReferralCodeRule,
  cartSubtotalUsd: number
): { valid: boolean; discountUsd: number; error?: string } {
  // Reject mock promo / influencer codes in production or when MOCK_MODE is off (Item 8)
  const isMockCode = Boolean(rule.isMockCode || rule.code.startsWith("MOCK"));
  const isMockModeOn = process.env.MOCK_MODE === "true" && process.env.APP_ENV !== "production";

  if (process.env.APP_ENV === "production" && isMockCode) {
    return {
      valid: false,
      discountUsd: 0,
      error: "Mock promotion codes are strictly forbidden in production.",
    };
  }

  if (isMockCode && !isMockModeOn) {
    return {
      valid: false,
      discountUsd: 0,
      error: "This promotion code is a demo asset and is not valid for real bookings.",
    };
  }

  if (!rule.isActive) {
    return { valid: false, discountUsd: 0, error: "Referral code is no longer active" };
  }

  if (cartSubtotalUsd < rule.minBookingSpendUsd) {
    return {
      valid: false,
      discountUsd: 0,
      error: `Referral discounts require a minimum tour spend of $${rule.minBookingSpendUsd} USD`,
    };
  }

  return {
    valid: true,
    discountUsd: rule.refereeDiscountUsd,
  };
}

/**
 * Validates and sanitizes a customer review submission
 */
export function createReviewSubmission(
  tourId: string,
  bookingRef: string,
  customerId: string,
  customerName: string,
  ratingOverall: number,
  ratingChauffeur: number,
  ratingHotels: number,
  comment: string,
  photoUrls: string[] = []
): ReviewSubmission {
  if (ratingOverall < 1 || ratingOverall > 5) {
    throw new Error("Overall rating must be between 1 and 5");
  }

  return {
    id: `rev-${crypto.randomUUID()}`,
    tourId,
    bookingRef,
    customerId,
    customerName,
    ratingOverall: Math.round(ratingOverall),
    ratingChauffeur: Math.min(5, Math.max(1, Math.round(ratingChauffeur))),
    ratingHotels: Math.min(5, Math.max(1, Math.round(ratingHotels))),
    comment: comment.trim(),
    photoUrls,
    moderationStatus: "PENDING_APPROVAL", // Strictly requires admin review per DB-12
    submittedAt: new Date().toISOString(),
  };
}
