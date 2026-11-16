/**
 * Brand Configuration Source of Truth (TripToLanka)
 *
 * Provides centralized brand names, placeholders, support contacts,
 * and domain derivation. All user-visible surfaces consume this configuration.
 */

export interface BrandConfig {
  displayName: string;
  shortName: string;
  legalNamePlaceholder: string;
  taglinePlaceholder: string;
  bookingRefPrefix: string;
  supportEmail: string;
  supportPhone: string;
  domain: string;
  siteUrl: string;
}

export function getSiteUrl(): string {
  const envUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");

  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }

  // Fallback for development/testing if unset
  return "https://triptolanka.lk";
}

export function getDomain(): string {
  try {
    const url = new URL(getSiteUrl());
    return url.hostname;
  } catch {
    return "triptolanka.lk";
  }
}

export const BRAND: BrandConfig = {
  displayName: "TripToLanka",
  shortName: "TripToLanka",
  legalNamePlaceholder: "[LEGAL NAME PLACEHOLDER]",
  taglinePlaceholder: "Authentic Sri Lanka journeys, thoughtfully curated.",
  bookingRefPrefix: process.env.BOOKING_REF_PREFIX || "TL",
  supportEmail:
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@triptolanka.lk",
  supportPhone:
    process.env.NEXT_PUBLIC_SUPPORT_PHONE || "+94 11 234 5678",
  domain: getDomain(),
  siteUrl: getSiteUrl(),
};

/**
 * Format a tour reference with the brand's configured prefix
 */
export function formatBookingRef(id: string | number, year = new Date().getFullYear()): string {
  const prefix = BRAND.bookingRefPrefix;
  const cleanId = String(id).replace(new RegExp(`^${prefix}-`, "i"), "").replace(/^20\d\d-/, "");
  return `${prefix}-${year}-${cleanId}`;
}

/**
 * Validates whether a given string is a valid booking reference matching the configured brand prefix.
 * Strict formatting: Uppercase prefix, 4-digit year, uppercase/numeric identifier.
 * Lowercase characters are strictly rejected to prevent casing ambiguities.
 */
export function isValidBookingRef(ref: string): boolean {
  if (!ref || typeof ref !== "string") return false;
  const prefix = (BRAND.bookingRefPrefix || "TL").toUpperCase();
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Strictly uppercase: TL-YYYY-XXXX (rejects lowercase tl- or lowercase suffix)
  const pattern = new RegExp(`^${escapedPrefix}-\\d{4}-[A-Z0-9_-]{3,32}$`);
  return pattern.test(ref.trim());
}
