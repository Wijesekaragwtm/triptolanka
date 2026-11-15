import { describe, it, expect, beforeEach, afterEach } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getSiteUrl, getCanonicalUrl } from "@/lib/seo/config";
import { generateMetadata as generatePlaceMetadata } from "@/app/places/[slug]/page";
import { generateOrganizationJsonLd, generateTouristTripJsonLd } from "@/lib/seo/metadata";
import { metadata as authMetadata } from "@/app/auth/layout";
import { metadata as accountMetadata } from "@/app/account/layout";
import { metadata as adminMetadata } from "@/app/admin/layout";
import { metadata as partnerMetadata } from "@/app/partner/layout";
import { metadata as influencerMetadata } from "@/app/influencer/layout";
import { metadata as checkoutMetadata } from "@/app/checkout/layout";
import { metadata as verifyMetadata } from "@/app/verify/layout";
import { metadata as packagesMetadata } from "@/app/packages/layout";
import { metadata as planMetadata } from "@/app/plan/layout";
import { metadata as galleryMetadata } from "@/app/gallery/layout";
import { metadata as policiesMetadata } from "@/app/policies/layout";

describe("SEO, Metadata & Hardening (Phase 10 & 11)", () => {
  const originalAppEnv = process.env.APP_ENV;
  const originalSiteUrl = process.env.SITE_URL;
  const originalNextPublicUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.APP_ENV = "production";
    process.env.SITE_URL = "https://staging.triptolanka.lk";
  });

  afterEach(() => {
    process.env.APP_ENV = originalAppEnv;
    process.env.SITE_URL = originalSiteUrl;
    process.env.NEXT_PUBLIC_SITE_URL = originalNextPublicUrl;
  });

  it("generates Schema.org compliant TravelAgency JSON-LD", () => {
    const org = generateOrganizationJsonLd();
    expect(org["@context"]).toBe("https://schema.org");
    expect(org["@type"]).toBe("TravelAgency");
    expect(org.name).toBe("TripToLanka");
    expect(org.url).toBe("https://staging.triptolanka.lk");
    expect(org.logo).toBe("https://staging.triptolanka.lk/images/logo.png");
    expect(org.address.addressCountry).toBe("LK");
  });

  it("generates Schema.org compliant TouristTrip JSON-LD with itinerary elements", () => {
    const trip = generateTouristTripJsonLd(
      "7-Day Cultural Triangle & Hill Country",
      "Private chauffeured expedition",
      ["Sigiriya", "Kandy", "Ella", "Galle"],
      1615
    );

    expect(trip["@context"]).toBe("https://schema.org");
    expect(trip["@type"]).toBe("TouristTrip");
    expect(trip.itinerary.numberOfItems).toBe(4);
    expect(trip.itinerary.itemListElement[0].name).toBe("Sigiriya");
    expect(trip.offers.price).toBe(1615);
    expect(trip.offers.priceCurrency).toBe("USD");
  });

  it("configures robots.txt to shield private portals and allow public indexing", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    const allow = Array.isArray(rules.allow) ? rules.allow : [rules.allow];
    const disallow = Array.isArray(rules.disallow) ? rules.disallow : [rules.disallow];
    expect(allow).toContain("/");
    expect(allow).toContain("/plan");
    expect(disallow).toContain("/admin");
    expect(disallow).toContain("/partner");
    expect(disallow).toContain("/account");
  });

  it("generates sitemap with root and planner routes", () => {
    const s = sitemap();
    const urls = s.map((entry) => entry.url);
    expect(urls.some((u) => u.endsWith("/plan"))).toBe(true);
    expect(urls.some((u) => u.startsWith("http"))).toBe(true);
    expect(urls).toContain("https://staging.triptolanka.lk");
    expect(urls).toContain("https://staging.triptolanka.lk/plan");
  });

  describe("Item 2: getSiteUrl & getCanonicalUrl", () => {
    it("derives origin strictly from SITE_URL", () => {
      expect(getSiteUrl()).toBe("https://staging.triptolanka.lk");
      expect(getCanonicalUrl("/packages")).toBe("https://staging.triptolanka.lk/packages");
      expect(getCanonicalUrl("plan")).toBe("https://staging.triptolanka.lk/plan");
    });

    it("strips trailing slashes cleanly", () => {
      process.env.SITE_URL = "https://triptolanka.lk/";
      expect(getSiteUrl()).toBe("https://triptolanka.lk");
      expect(getCanonicalUrl("/gallery")).toBe("https://triptolanka.lk/gallery");
    });

    it("falls back to NEXT_PUBLIC_SITE_URL when SITE_URL is not set", () => {
      delete process.env.SITE_URL;
      process.env.NEXT_PUBLIC_SITE_URL = "https://public.triptolanka.lk";
      expect(getSiteUrl()).toBe("https://public.triptolanka.lk");
      expect(getCanonicalUrl("/policies")).toBe("https://public.triptolanka.lk/policies");
    });
  });

  describe("Item 2: Robots.txt Rules (robots.ts)", () => {
    it("disallows all crawl on staging or non-production deployments (Item H)", () => {
      process.env.APP_ENV = "staging";
      const result = robots();
      const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
      expect(rules.disallow).toBe("/");
      expect(result.sitemap).toBeUndefined();
    });

    it("disallows all sensitive private portals, auth, vouchers, checkout, and apis", () => {
      const result = robots();
      expect(result.sitemap).toBe("https://staging.triptolanka.lk/sitemap.xml");

      const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
      expect(rules.userAgent).toBe("*");

      const disallow = Array.isArray(rules.disallow) ? rules.disallow : [rules.disallow];
      expect(disallow).toContain("/admin");
      expect(disallow).toContain("/admin/*");
      expect(disallow).toContain("/account");
      expect(disallow).toContain("/account/*");
      expect(disallow).toContain("/partner");
      expect(disallow).toContain("/partner/*");
      expect(disallow).toContain("/influencer");
      expect(disallow).toContain("/influencer/*");
      expect(disallow).toContain("/auth");
      expect(disallow).toContain("/auth/*");
      expect(disallow).toContain("/checkout");
      expect(disallow).toContain("/checkout/*");
      expect(disallow).toContain("/verify");
      expect(disallow).toContain("/verify/*");
      expect(disallow).toContain("/r");
      expect(disallow).toContain("/r/*");
      expect(disallow).toContain("/demo-gate");
      expect(disallow).toContain("/demo-gate/*");
      expect(disallow).toContain("/api");
      expect(disallow).toContain("/api/*");
    });

    it("allows public marketing, tour building, packages, and destination guides", () => {
      const result = robots();
      const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
      const allow = Array.isArray(rules.allow) ? rules.allow : [rules.allow];
      expect(allow).toContain("/");
      expect(allow).toContain("/packages");
      expect(allow).toContain("/plan");
      expect(allow).toContain("/gallery");
      expect(allow).toContain("/policies");
      expect(allow).toContain("/places/");
    });
  });

  describe("Item 2: Sitemap.xml Generation (sitemap.ts)", () => {
    it("asserts sitemap host matches SITE_URL host", () => {
      process.env.SITE_URL = "https://triptolanka.lk";
      const siteUrlHost = new URL(process.env.SITE_URL).host;
      const map = sitemap();
      for (const entry of map) {
        const entryHost = new URL(entry.url).host;
        expect(entryHost).toBe(siteUrlHost);
      }
    });

    it("includes all public marketing routes and all catalog destinations", () => {
      const map = sitemap();
      const urls = map.map((entry) => entry.url);

      expect(urls).toContain("https://staging.triptolanka.lk");
      expect(urls).toContain("https://staging.triptolanka.lk/packages");
      expect(urls).toContain("https://staging.triptolanka.lk/plan");
      expect(urls).toContain("https://staging.triptolanka.lk/gallery");
      expect(urls).toContain("https://staging.triptolanka.lk/policies");
      expect(urls).toContain("https://staging.triptolanka.lk/places/sigiriya");
      expect(urls).toContain("https://staging.triptolanka.lk/places/kandy");
      expect(urls).toContain("https://staging.triptolanka.lk/places/nuwara-eliya");
      expect(urls).toContain("https://staging.triptolanka.lk/places/yala");
      expect(urls).toContain("https://staging.triptolanka.lk/places/galle");
    });

    it("contains zero private, admin, partner, auth, or voucher routes", () => {
      const map = sitemap();
      const urls = map.map((entry) => entry.url);

      for (const url of urls) {
        expect(url).not.toMatch(/\/admin/);
        expect(url).not.toMatch(/\/account/);
        expect(url).not.toMatch(/\/partner/);
        expect(url).not.toMatch(/\/influencer/);
        expect(url).not.toMatch(/\/auth/);
        expect(url).not.toMatch(/\/checkout/);
        expect(url).not.toMatch(/\/verify/);
        expect(url).not.toMatch(/\/api/);
      }
    });
  });

  describe("Noindex Meta Tags on Private Portals", () => {
    it("auth layout specifies noindex, nofollow", () => {
      expect(authMetadata.robots).toEqual({ index: false, follow: false });
    });

    it("account layout specifies noindex, nofollow", () => {
      expect(accountMetadata.robots).toEqual({ index: false, follow: false });
    });

    it("admin layout specifies noindex, nofollow", () => {
      expect(adminMetadata.robots).toEqual({ index: false, follow: false });
    });

    it("partner layout specifies noindex, nofollow", () => {
      expect(partnerMetadata.robots).toEqual({ index: false, follow: false });
    });

    it("influencer layout specifies noindex, nofollow", () => {
      expect(influencerMetadata.robots).toEqual({ index: false, follow: false });
    });

    it("checkout layout specifies noindex, nofollow", () => {
      expect(checkoutMetadata.robots).toEqual({ index: false, follow: false });
    });

    it("verify voucher layout specifies noindex, nofollow", () => {
      expect(verifyMetadata.robots).toEqual({ index: false, follow: false });
    });
  });

  describe("Per-Route Public Canonical URLs and Metadata", () => {
    it("packages layout declares canonical /packages", () => {
      expect(packagesMetadata.alternates?.canonical).toBe("/packages");
      expect(packagesMetadata.title).toContain("Packages");
    });

    it("plan layout declares canonical /plan", () => {
      expect(planMetadata.alternates?.canonical).toBe("/plan");
      expect(planMetadata.title).toContain("Builder");
    });

    it("gallery layout declares canonical /gallery", () => {
      expect(galleryMetadata.alternates?.canonical).toBe("/gallery");
      expect(galleryMetadata.title).toContain("Gallery");
    });

    it("policies layout declares canonical /policies", () => {
      expect(policiesMetadata.alternates?.canonical).toBe("/policies");
      expect(policiesMetadata.title).toContain("Policies");
    });

    it("places dynamic metadata generates canonical URL from SITE_URL", async () => {
      const meta = await generatePlaceMetadata({
        params: Promise.resolve({ slug: "sigiriya" }),
      });
      expect(meta.alternates?.canonical).toBe("https://staging.triptolanka.lk/places/sigiriya");
      expect(meta.title).toContain("Sigiriya");
      expect(meta.description).toBeTruthy();
    });

    it("places dynamic metadata returns fallback title for unknown slugs", async () => {
      const meta = await generatePlaceMetadata({
        params: Promise.resolve({ slug: "unknown-place" }),
      });
      expect(meta.title).toBe("Destination Not Found | TripToLanka Sri Lanka");
    });
  });
});
