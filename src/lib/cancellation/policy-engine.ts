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
 * Blueprint §4.3 Rules:
 * 1. At least one tier with min_days_before = 0.
 * 2. No duplicate min_days_before thresholds.
 * 3. refund_percent between 0 and 100.
 * 4. Refund percent must not decrease as min_days_before increases (more notice never means less refund).
 */
export function validateCancellationPolicy(tiers: CancellationTier[]): CancellationPolicyValidationResult {
  const errors: string[] = [];

  if (!tiers || tiers.length === 0) {
    return { isValid: false, errors: ["Policy must have at least one cancellation tier."] };
  }

  // Sort tiers ascending by minDaysBefore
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

  // Non-decreasing refund check: more notice must yield >= refund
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
 */
export function calculateCancellationRefund(
  daysBefore: number,
  tiers: CancellationTier[],
  amountPaidUsd: number
): { matchedTier: CancellationTier; refundPercent: number; refundAmountUsd: number } {
  // Sort descending by minDaysBefore
  const sorted = [...tiers].sort((a, b) => b.minDaysBefore - a.minDaysBefore);

  // Pick first tier where daysBefore >= minDaysBefore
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
 */
export function generateCustomerPolicyText(tiers: CancellationTier[]): string {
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

