// CANCEL-01 to CANCEL-08: Unified Cancellation & Refund Policy Engine
// Blueprint §4.3 & THE SPEC §6.5, §8.5

export interface CancellationTier {
  id?: string;
  minDaysBefore: number;
  refundPercent: number;
  label: string;
}

export interface CancellationPolicyValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Plain-words customer notice when policy is marked as placeholder.
 * Zero invented claims ("seasonal", "upcoming season", "concierge").
 */
export const PLACEHOLDER_NOTICE =
  "Our cancellation terms are not published yet. Please contact us before booking.";

/**
 * Calculates whole calendar days between cancellation date and tour start date in Asia/Colombo timezone.
 * Blueprint §4.3 Rule 1: Calendar days are evaluated strictly in Asia/Colombo.
 */
export function calculateCalendarDaysBefore(
  cancellationDate: string | Date,
  tourStartDate: string | Date
): number {
  const getColomboDateParts = (d: string | Date) => {
    const dateObj = typeof d === "string" ? new Date(d) : d;
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.format(dateObj); // "YYYY-MM-DD"
    const [y, m, day] = parts.split("-").map(Number);
    return Date.UTC(y, m - 1, day);
  };

  const colomboCancelUtc = getColomboDateParts(cancellationDate);
  const colomboStartUtc = getColomboDateParts(tourStartDate);

  const diffMs = colomboStartUtc - colomboCancelUtc;
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(0, days);
}

/**
 * Validates cancellation policy tier integrity.
 * Rules:
 * 1. At least one tier with minDaysBefore = 0.
 * 2. No duplicate minDaysBefore thresholds.
 * 3. refundPercent between 0 and 100.
 * 4. Refund percent must not decrease as minDaysBefore increases.
 */
export function validateCancellationPolicy(tiers: CancellationTier[]): CancellationPolicyValidationResult {
  const errors: string[] = [];

  if (!tiers || tiers.length === 0) {
    return { isValid: false, errors: ["Policy must have at least one cancellation tier."] };
  }

  const sorted = [...tiers].sort((a, b) => a.minDaysBefore - b.minDaysBefore);

  const hasZeroTier = sorted.some((t) => t.minDaysBefore === 0);
  if (!hasZeroTier) {
    errors.push("Missing required 0-day catch-all tier (min_days_before = 0).");
  }

  const seenDays = new Set<number>();
  for (const tier of sorted) {
    if (seenDays.has(tier.minDaysBefore)) {
      errors.push(`Duplicate threshold found for ${tier.minDaysBefore} days before.`);
    }
    seenDays.add(tier.minDaysBefore);

    if (tier.refundPercent < 0 || tier.refundPercent > 100) {
      errors.push(`Refund percentage for ${tier.minDaysBefore} days must be between 0% and 100%.`);
    }
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i];
    const next = sorted[i + 1];
    if (next.refundPercent < current.refundPercent) {
      errors.push(
        `Invalid refund progression: ${next.minDaysBefore} days notice offers ${next.refundPercent}% refund, which is less than ${current.minDaysBefore} days notice (${current.refundPercent}%).`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Evaluates the active cancellation policy for a given number of days before start.
 * Fails closed: if tiers array is empty, throws CANCELLATION_POLICY_UNAVAILABLE (never invents numbers).
 * TripToLanka-initiated / force majeure / supplier failure strictly refunds 100% of all funds received.
 */
export function calculateCancellationRefund(
  daysBefore: number,
  tiers: CancellationTier[],
  amountPaidUsd: number,
  isTripToLankaInitiated = false
): { matchedTier: CancellationTier; refundPercent: number; refundAmountUsd: number } {
  if (isTripToLankaInitiated) {
    return {
      matchedTier: {
        minDaysBefore: 0,
        refundPercent: 100,
        label: "TripToLanka Initiated / Force Majeure: 100% refund of all funds received",
      },
      refundPercent: 100,
      refundAmountUsd: amountPaidUsd,
    };
  }

  if (!tiers || tiers.length === 0) {
    throw new Error(
      "CANCELLATION_POLICY_UNAVAILABLE: Cancellation policy tiers are not configured in the database. Refund cannot be calculated."
    );
  }

  // Sort descending by minDaysBefore
  const sorted = [...tiers].sort((a, b) => b.minDaysBefore - a.minDaysBefore);

  const matched = sorted.find((t) => daysBefore >= t.minDaysBefore) || sorted[sorted.length - 1];
  const refundAmountUsd = Math.round((amountPaidUsd * (matched.refundPercent / 100) + Number.EPSILON) * 100) / 100;

  return {
    matchedTier: matched,
    refundPercent: matched.refundPercent,
    refundAmountUsd,
  };
}

/**
 * Generates customer-facing policy text from tiers (Blueprint §4.3: never hard-coded).
 * If isPlaceholder is true, states plain published notice.
 */
export function generateCustomerPolicyText(tiers: CancellationTier[], isPlaceholder = false): string {
  if (isPlaceholder) {
    return PLACEHOLDER_NOTICE;
  }

  if (!tiers || tiers.length === 0) {
    return "Cancellation policy is currently unavailable. Please contact support.";
  }

  const sorted = [...tiers].sort((a, b) => b.minDaysBefore - a.minDaysBefore);
  return sorted
    .map((t) => {
      if (t.minDaysBefore === 0) {
        return `Within 0 to ${sorted[sorted.length - 2]?.minDaysBefore ? sorted[sorted.length - 2].minDaysBefore - 1 : 0} days or no-show: ${t.refundPercent}% refund.`;
      }
      return `${t.minDaysBefore} days or more before tour start: ${t.refundPercent}% refund.`;
    })
    .join(" ");
}

/**
 * Checks whether live checkout is permitted given policy placeholder status.
 * In production, blocks checkout while policy is placeholder unless explicitly overridden by admin.
 */
export function isCheckoutAllowedWithCancellationPolicy(
  isPlaceholder: boolean,
  allowPlaceholderOverride = false
): { allowed: boolean; message?: string } {
  const isProd = process.env.APP_ENV === "production";
  if (isProd && isPlaceholder && !allowPlaceholderOverride) {
    return {
      allowed: false,
      message: "Bookings are not open yet while terms are being finalized. Please contact us before booking.",
    };
  }
  return { allowed: true };
}
