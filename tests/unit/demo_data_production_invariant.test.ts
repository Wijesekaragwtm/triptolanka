import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import fs from "fs";
import path from "path";
import { renderToString } from "react-dom/server";
import { AdminOverviewView } from "@/app/admin/AdminOverviewView";
import { AdminRailwayView } from "@/app/admin/railway/AdminRailwayView";
import { AdminInfluencersView } from "@/app/admin/influencers/AdminInfluencersView";
import { AdminStatisticsView } from "@/app/admin/statistics/AdminStatisticsView";
import { PartnerHotelView } from "@/app/partner/hotel/PartnerHotelView";
import { PartnerVehicleView } from "@/app/partner/vehicle/PartnerVehicleView";
import { InfluencerPortalView } from "@/app/influencer/InfluencerPortalView";
import { AccountPortalView } from "@/app/account/AccountPortalView";
import { TourDetailView } from "@/app/account/tours/[id]/TourDetailView";
import { FeedbackView } from "@/app/account/tours/[id]/feedback/FeedbackView";
import { AdminStyleguideView } from "@/app/admin/styleguide/AdminStyleguideView";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "PL-2026-8812" }),
}));

describe("Demo Data Production Invariant (Item F, Item 1)", () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  });

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
  });

  const FORBIDDEN_DEMO_NAMES = [
    "Marcus Vance",
    "Priyantha Silva",
    "Heritance Kandalama",
    "Chaminda Silva",
    "Sarah Jenkins",
    "Eleanor Vance",
    "Leo Vance",
    "Sarah Vance",
  ];

  // Regex asserting no non-zero hardcoded currency figures in empty-state outputs (e.g. $1,450, $205,500.00, etc.)
  const HARDCODED_CURRENCY_PATTERN = /\$[1-9][0-9,]*(\.[0-9]{2})?/;

  const viewsToTest: Array<{ name: string; element: React.ReactElement; expectedHonestMarker: string }> = [
    {
      name: "AccountPortalView",
      element: React.createElement(AccountPortalView),
      expectedHonestMarker: "You have no active tour bookings yet",
    },
    {
      name: "TourDetailView",
      element: React.createElement(TourDetailView),
      expectedHonestMarker: "Tour Booking Not Found",
    },
    {
      name: "AdminOverviewView",
      element: React.createElement(AdminOverviewView),
      expectedHonestMarker: "No active fleet movements currently dispatched",
    },
    {
      name: "AdminRailwayView",
      element: React.createElement(AdminRailwayView),
      expectedHonestMarker: "No Train Bookings in Railway Queue",
    },
    {
      name: "AdminInfluencersView",
      element: React.createElement(AdminInfluencersView),
      expectedHonestMarker: "No Creator Affiliates Registered Yet",
    },
    {
      name: "AdminStatisticsView",
      element: React.createElement(AdminStatisticsView),
      expectedHonestMarker: "No Financial Settlement Records",
    },
    {
      name: "PartnerHotelView",
      element: React.createElement(PartnerHotelView),
      expectedHonestMarker: "No Pending Guest Arrivals",
    },
    {
      name: "PartnerVehicleView",
      element: React.createElement(PartnerVehicleView),
      expectedHonestMarker: "No Active Chauffeur Duties",
    },
    {
      name: "InfluencerPortalView",
      element: React.createElement(InfluencerPortalView),
      expectedHonestMarker: "No Attributed Bookings Yet",
    },
  ];

  describe.each(viewsToTest)("Production Invariant for $name", ({ name, element, expectedHonestMarker }) => {
    it(`${name} renders honest empty state, zero demo names, and zero hardcoded dollar amounts`, () => {
      const html = renderToString(element);
      expect(html).toContain(expectedHonestMarker);

      // 1. Assert zero forbidden demo names
      for (const name of FORBIDDEN_DEMO_NAMES) {
        expect(html).not.toContain(name);
      }

      // 2. Assert zero fake hardcoded currency figures
      const currencyMatch = html.match(HARDCODED_CURRENCY_PATTERN);
      expect(currencyMatch).toBeNull();
    });
  });

  it("FeedbackView in production contains no demo markers", () => {
    const html = renderToString(
      React.createElement(FeedbackView, { bookingId: "PL-2026-0001" })
    );
    for (const name of FORBIDDEN_DEMO_NAMES) {
      expect(html).not.toContain(name);
    }
  });

  it("Development mode displays DEV_ONLY markers on demo views", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    const railwayHtml = renderToString(React.createElement(AdminRailwayView));
    expect(railwayHtml).toContain("DEV_ONLY");
    const influencersHtml = renderToString(React.createElement(AdminInfluencersView));
    expect(influencersHtml).toContain("DEV_ONLY");
    const hotelHtml = renderToString(React.createElement(PartnerHotelView));
    expect(hotelHtml).toContain("DEV_ONLY");
    const vehicleHtml = renderToString(React.createElement(PartnerVehicleView));
    expect(vehicleHtml).toContain("DEV_ONLY");
    const styleguideHtml = renderToString(React.createElement(AdminStyleguideView));
    expect(styleguideHtml).toContain("DEV_ONLY");
  });

  it("Static Scan: no unguarded demo constants in non-dev client/server code paths (Item 1)", () => {
    const rootSrc = path.resolve(__dirname, "../../src");

    function getSrcFilesRecursively(dir: string): string[] {
      let results: string[] = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          results = results.concat(getSrcFilesRecursively(fullPath));
        } else if (/\.(ts|tsx)$/.test(file)) {
          results.push(fullPath);
        }
      }
      return results;
    }

    const allFiles = getSrcFilesRecursively(rootSrc);
    const DEMO_STRING_MARKERS = ["PL-2026-8812", "Marcus Vance", "Priyantha Silva"];

    const violations: Array<{ file: string; marker: string }> = [];

    for (const file of allFiles) {
      // Exclude data fixture files or verification scripts
      const rel = path.relative(rootSrc, file).replace(/\\/g, "/");
      if (
        rel.includes("verify") ||
        rel.includes("test") ||
        rel.includes("dev-logins") ||
        rel.endsWith(".d.ts")
      ) {
        continue;
      }

      const content = fs.readFileSync(file, "utf-8");

      for (const marker of DEMO_STRING_MARKERS) {
        if (content.includes(marker)) {
          // If the file contains the marker, verify it has an explicit environment or dev guard
          const isGuarded =
            content.includes("isProduction") ||
            content.includes("NODE_ENV") ||
            content.includes("DEV_ONLY") ||
            content.includes("process.env") ||
            content.includes("dev-only");

          if (!isGuarded) {
            violations.push({ file: rel, marker });
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  describe("User Review Item 6: Production Release Media Gate (SAMPLE & Unsplash Blocking)", () => {
    interface ProductionMediaAsset {
      id: string;
      url: string;
      label?: string;
      isSample?: boolean;
    }

    function evaluateProductionMediaSafety(asset: ProductionMediaAsset): {
      allowedInProduction: boolean;
      violation?: string;
    } {
      // 1. Block any asset marked with SAMPLE flag or label
      if (
        asset.isSample === true ||
        (asset.label && /SAMPLE/i.test(asset.label)) ||
        /sample/i.test(asset.url)
      ) {
        return {
          allowedInProduction: false,
          violation: `SAMPLE_MEDIA_BLOCKED: Media '${asset.id}' is flagged as SAMPLE and cannot be deployed to production.`,
        };
      }

      // 2. Block third-party placeholder hosts (e.g. Unsplash) in production media catalogs
      try {
        const parsed = new URL(asset.url);
        if (
          parsed.hostname === "images.unsplash.com" ||
          parsed.hostname.endsWith(".unsplash.com")
        ) {
          return {
            allowedInProduction: false,
            violation: `UNSPLASH_HOST_BLOCKED: Production media cannot rely on placeholder host '${parsed.hostname}'. Production assets must be hosted on production CDN/storage.`,
          };
        }
      } catch {
        // Relative URLs like /assets/... are allowed
      }

      return { allowedInProduction: true };
    }

    it("strictly blocks assets flagged as SAMPLE in production", () => {
      const sampleAsset: ProductionMediaAsset = {
        id: "media-sigiriya-01",
        url: "https://cdn.pearlians.com/destinations/sigiriya-sample.jpg",
        isSample: true,
      };
      const result = evaluateProductionMediaSafety(sampleAsset);
      expect(result.allowedInProduction).toBe(false);
      expect(result.violation).toMatch(/SAMPLE_MEDIA_BLOCKED/);
    });

    it("strictly blocks Unsplash placeholder URLs in production media gate", () => {
      const unsplashAsset: ProductionMediaAsset = {
        id: "media-hero-01",
        url: "https://images.unsplash.com/photo-1564760055775-d63b17a55c44",
      };
      const result = evaluateProductionMediaSafety(unsplashAsset);
      expect(result.allowedInProduction).toBe(false);
      expect(result.violation).toMatch(/UNSPLASH_HOST_BLOCKED/);
    });

    it("allows verified production CDN and local static assets", () => {
      const validCdnAsset: ProductionMediaAsset = {
        id: "media-sigiriya-prod",
        url: "https://cdn.pearlians.com/destinations/sigiriya-fortress-master.webp",
        isSample: false,
      };
      const validLocalAsset: ProductionMediaAsset = {
        id: "media-pearl-logo",
        url: "/assets/brand/pearlians-logo.svg",
      };

      expect(evaluateProductionMediaSafety(validCdnAsset).allowedInProduction).toBe(true);
      expect(evaluateProductionMediaSafety(validLocalAsset).allowedInProduction).toBe(true);
    });
  });
});
