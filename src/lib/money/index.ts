/**
 * Money and Financial Math Utilities
 * Enforces integer cents calculation and strict rounding rules (DEC-002, Blueprint §4.4)
 */

export interface CurrencySetting {
  code: string;
  symbol: string;
  decimals: number;
  enabledDisplay: boolean;
  marginPercent: number;
}

/**
 * Rounds half up to whole USD (DEC-002: applies strictly to FinalTourTotal and AmountDueNow).
 * Math.round in JS does round-half-up for positive numbers.
 */
export function roundToWholeUsd(amount: number): number {
  return Math.round(amount);
}

/**
 * Rounds to exact decimal places (default 2 for cents).
 */
export function roundToCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Converts a USD amount to display/charge currency and rounds to the currency's minor unit.
 */
export function convertCurrency(
  usdAmount: number,
  fxRate: number,
  currencyDecimals = 2,
  marginPercent = 0.0
): number {
  const effectiveRate = fxRate * (1 + marginPercent / 100);
  const factor = Math.pow(10, currencyDecimals);
  return Math.round((usdAmount * effectiveRate + Number.EPSILON) * factor) / factor;
}

/**
 * Formats money with customer locale and symbol.
 */
export function formatMoney(
  amount: number,
  currencyCode = "USD",
  locale = "en-US",
  decimals = 2
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

