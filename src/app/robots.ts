import { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/config";
import { isSearchEngineIndexingAllowed } from "@/server/env";

export function isNonProductionRobots(): boolean {
  const siteUrl = getSiteUrl();
  const canonicalHost = siteUrl ? new URL(siteUrl).host : undefined;
  return !isSearchEngineIndexingAllowed(canonicalHost);
}

export default function robots(): MetadataRoute.Robots {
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
          "/unavailable",
          "/unavailable/*",
          "/api",
          "/api/*",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
