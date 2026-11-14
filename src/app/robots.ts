import { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/config";
import { isSearchEngineIndexingAllowed } from "@/server/env";

export function isNonProductionRobots(): boolean {
  try {
    const siteUrl = getSiteUrl();
    const canonicalHost = siteUrl ? new URL(siteUrl).host : undefined;
    return !isSearchEngineIndexingAllowed(canonicalHost);
  } catch {
    return true;
  }
}

export default function robots(): MetadataRoute.Robots {
  try {
    const siteUrl = getSiteUrl();
    const canonicalHost = siteUrl ? new URL(siteUrl).host : undefined;
    const isAllowed = isSearchEngineIndexingAllowed(canonicalHost);

    if (!isAllowed) {
      return {
        rules: [
          {
            userAgent: "*",
            disallow: "/",
          },
        ],
      };
    }

    return {
      rules: [
        {
          userAgent: "*",
          allow: [
            "/",
            "/packages",
            "/plan",
            "/gallery",
            "/policies",
            "/places/",
          ],
          disallow: [
            "/admin",
            "/admin/*",
            "/partner",
            "/partner/*",
            "/account",
            "/account/*",
            "/influencer",
            "/influencer/*",
            "/auth",
            "/auth/*",
            "/checkout",
            "/checkout/*",
            "/verify",
            "/verify/*",
            "/r",
            "/r/*",
            "/demo-gate",
            "/demo-gate/*",
            "/unavailable",
            "/unavailable/*",
            "/api",
            "/api/*",
          ],
        },
      ],
      sitemap: `${siteUrl}/sitemap.xml`,
    };
  } catch {
    // Fail-safe: Always return valid disallow-all robot rules if URL resolution fails or SITE_URL is unset
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/",
        },
      ],
    };
  }
}
