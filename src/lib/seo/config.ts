/**
 * Centralized SEO & Canonical URL Configuration (Blueprint §8.5, Item 2).
 * Strictly derives canonical URLs from SITE_URL (with fallback to NEXT_PUBLIC_SITE_URL or https://pearlians.com).
 */

export function getSiteUrl(): string {
  const url =
    process.env.SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://pearlians.com";
  return url.replace(/\/+$/, "");
}

export function getCanonicalUrl(path: string = "/"): string {
  const siteUrl = getSiteUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl}${cleanPath}`;
}
