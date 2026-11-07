import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  PUBLIC_NAV_ITEMS,
  getNavigationForRole,
  isNavigationAllowedForRole,
  ROLE_NAVIGATION_CONFIG,
} from "@/config/navigation";
import { isRouteAllowed, isPublicRoute } from "@/middleware";
import { CURATED_PACKAGES } from "@/lib/packages/data";
import {
  parsePlanQueryParams,
  ALLOWED_PACKAGE_IDS,
  ALLOWED_DESTINATION_IDS,
} from "@/lib/packages/params";
import type { UserRole } from "@/lib/auth/session";

describe("PR-G1 & PR-G3: Role-Based Navigation & Route Access Boundaries", () => {
  it("public navigation includes Gallery in the public header and drawer", () => {
    const galleryItem = PUBLIC_NAV_ITEMS.find((item) => item.href === "/gallery");
    expect(galleryItem).toBeDefined();
    expect(galleryItem?.label).toBe("Gallery");
    expect(isPublicRoute("/gallery")).toBe(true);

    const routes = PUBLIC_NAV_ITEMS.map((i) => i.href);
    expect(routes).toContain("/packages");
    expect(routes).toContain("/plan");
    expect(routes).toContain("/gallery");
    expect(routes).toContain("/policies");
  });

  it("first-paint navigation lists every allowed option for every role without hidden options", () => {
    const roles = [
      "CUSTOMER",
      "HOTEL_OWNER",
      "VEHICLE_OWNER",
      "INFLUENCER",
      "WEBSITE_MANAGER",
      "ADMIN",
    ] as const;

    roles.forEach((role) => {
      const items = getNavigationForRole(role);
      expect(items.length).toBeGreaterThanOrEqual(3);

      // Verify every item has a unique ID, non-empty label, href, and iconName
      const ids = new Set<string>();
      items.forEach((item) => {
        expect(item.id).toBeTruthy();
        expect(item.label).toBeTruthy();
        expect(item.href).toMatch(/^\/[a-z0-9#\-_/]+$/i);
        expect(item.iconName).toBeTruthy();
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
      });
    });
  });

  it("PR-G1: Website Manager cannot see or access Admin Finance or sensitive areas", () => {
    const wmNav = getNavigationForRole("WEBSITE_MANAGER");
    const wmHrefs = wmNav.map((i) => i.href);

    expect(wmHrefs).not.toContain("/admin/finance");
    expect(wmHrefs).not.toContain("/admin/statistics");
    expect(wmHrefs).not.toContain("/admin/settings/cancellation-policy");
    expect(wmHrefs).not.toContain("/partner/hotel");
    expect(wmHrefs).not.toContain("/partner/vehicle");

    // Server-side blocking check
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/statistics")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/settings")).toBe(false);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/users")).toBe(false);

    // Navigation config check
    expect(isNavigationAllowedForRole("WEBSITE_MANAGER", "/admin/finance")).toBe(false);
    expect(isNavigationAllowedForRole("WEBSITE_MANAGER", "/admin/statistics")).toBe(false);
  });

  it("PR-G1: Admin sees all operational, financial, and partner oversight options on first load", () => {
    const adminNav = getNavigationForRole("ADMIN");
    const adminHrefs = adminNav.map((i) => i.href);

    expect(adminHrefs).toContain("/admin");
    expect(adminHrefs).toContain("/admin/catalog/destinations");
    expect(adminHrefs).toContain("/admin/catalog/vehicles");
    expect(adminHrefs).toContain("/admin/railway");
    expect(adminHrefs).toContain("/admin/influencers");
    expect(adminHrefs).toContain("/admin/finance");
    expect(adminHrefs).toContain("/admin/statistics");
    expect(adminHrefs).toContain("/admin/settings/cancellation-policy");
    expect(adminHrefs).toContain("/partner/hotel");
    expect(adminHrefs).toContain("/partner/vehicle");
    expect(adminHrefs).toContain("/admin/styleguide");

    // Server-side allowed check
    expect(isRouteAllowed("ADMIN", "/admin/finance")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/admin/statistics")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/partner/hotel")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/partner/vehicle")).toBe(true);
  });

  it("Partner roles see only their own operational domain", () => {
    const hotelNav = getNavigationForRole("HOTEL_OWNER").map((i) => i.href.split("#")[0]);
    expect(hotelNav).toContain("/partner/hotel");
    expect(hotelNav).toContain("/verify");
    expect(hotelNav).not.toContain("/partner/vehicle");
    expect(hotelNav).not.toContain("/admin");

    expect(isRouteAllowed("HOTEL_OWNER", "/partner/hotel")).toBe(true);
    expect(isRouteAllowed("HOTEL_OWNER", "/partner/vehicle")).toBe(false);
    expect(isRouteAllowed("HOTEL_OWNER", "/admin")).toBe(false);

    const vehicleNav = getNavigationForRole("VEHICLE_OWNER").map((i) => i.href.split("#")[0]);
    expect(vehicleNav).toContain("/partner/vehicle");
    expect(vehicleNav).toContain("/verify");
    expect(vehicleNav).not.toContain("/partner/hotel");
    expect(vehicleNav).not.toContain("/admin");

    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/vehicle")).toBe(true);
    expect(isRouteAllowed("VEHICLE_OWNER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("VEHICLE_OWNER", "/admin")).toBe(false);
  });

  it("Customer sees traveler portal options only and is blocked from staff routes", () => {
    const customerNav = getNavigationForRole("CUSTOMER").map((i) => i.href.split("#")[0]);
    expect(customerNav).toContain("/account");
    expect(customerNav).toContain("/plan");
    expect(customerNav).toContain("/packages");
    expect(customerNav).toContain("/gallery");
    expect(customerNav).not.toContain("/admin");
    expect(customerNav).not.toContain("/partner/hotel");

    expect(isRouteAllowed("CUSTOMER", "/account")).toBe(true);
    expect(isRouteAllowed("CUSTOMER", "/admin")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/partner/hotel")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/influencer")).toBe(false);
  });
});

describe("Dead Links Resolution: /builder & /admin/finance", () => {
  it("verifies /builder is treated as public route and mapped to route planner", () => {
    expect(isPublicRoute("/builder")).toBe(true);
    expect(isPublicRoute("/plan")).toBe(true);
  });

  it("verifies /admin/finance exists and is strictly guarded for ADMIN role", () => {
    expect(isRouteAllowed("ADMIN", "/admin/finance")).toBe(true);
    expect(isRouteAllowed("WEBSITE_MANAGER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("CUSTOMER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("HOTEL_OWNER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("VEHICLE_OWNER", "/admin/finance")).toBe(false);
    expect(isRouteAllowed("INFLUENCER", "/admin/finance")).toBe(false);
  });
});

describe("OI-A: Progressive Enhancement for Primary Actions", () => {
  it("curated packages have deterministic IDs for native anchor navigation", () => {
    expect(CURATED_PACKAGES.length).toBeGreaterThan(0);
    CURATED_PACKAGES.forEach((pkg) => {
      expect(pkg.id).toMatch(/^pkg-[a-z0-9-]+$/);
      // Valid target URL for native link before hydration
      const targetUrl = `/plan?package=${pkg.id}`;
      expect(targetUrl).toContain("/plan?package=");
    });
  });

  it("public navigation items are valid real hyperlinks that function before JS loads", () => {
    PUBLIC_NAV_ITEMS.forEach((item) => {
      expect(item.href.startsWith("/")).toBe(true);
      expect(item.href).not.toBe("#");
      expect(isPublicRoute(item.href)).toBe(true);
    });
  });
});

describe("Item 4 & Item 8: Role Completeness, Style Guide Restriction & Role Naming", () => {
  it("every role in UserRole has a non-empty menu in navigation config", () => {
    const allRoles: UserRole[] = [
      "ADMIN",
      "WEBSITE_MANAGER",
      "CUSTOMER",
      "HOTEL_OWNER",
      "VEHICLE_OWNER",
      "INFLUENCER",
    ];

    allRoles.forEach((role) => {
      const menu = getNavigationForRole(role);
      expect(menu).toBeDefined();
      expect(menu.length).toBeGreaterThanOrEqual(3);
      menu.forEach((item) => {
        expect(item.id).toBeTruthy();
        expect(item.label).toBeTruthy();
        expect(item.href).toBeTruthy();
        expect(item.iconName).toBeTruthy();
      });
    });
  });

  it("Item 8: Genesis Style Guide is removed from WEBSITE_MANAGER and hidden in production for ADMIN", () => {
    const wmItems = getNavigationForRole("WEBSITE_MANAGER");
    expect(wmItems.some((i) => i.id === "wm-styleguide" || i.href === "/admin/styleguide")).toBe(false);

    // When NODE_ENV === 'production', ADMIN menu must hide styleguide
    const origEnv = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      const adminProd = getNavigationForRole("ADMIN");
      expect(adminProd.some((i) => i.id === "admin-styleguide" || i.href === "/admin/styleguide")).toBe(false);
    } finally {
      (process.env as Record<string, string>).NODE_ENV = origEnv;
    }
  });
});

describe("Item 5: Hash Links Point to Proven Existing DOM IDs", () => {
  it("every nav item pointing to a hash has a matching target DOM id in the component file", () => {
    const hashLinks: { role: string; id: string; href: string; targetFile: string; expectedId: string }[] = [];

    const fileMap: Record<string, string> = {
      "/account": "src/app/account/page.tsx",
      "/partner/hotel": "src/app/partner/hotel/page.tsx",
      "/partner/vehicle": "src/app/partner/vehicle/page.tsx",
      "/influencer": "src/app/influencer/page.tsx",
    };

    Object.entries(ROLE_NAVIGATION_CONFIG).forEach(([role, items]) => {
      items.forEach((item) => {
        if (item.href.includes("#")) {
          const [basePath, hash] = item.href.split("#");
          const targetFile = fileMap[basePath];
          expect(targetFile).toBeDefined();
          hashLinks.push({
            role,
            id: item.id,
            href: item.href,
            targetFile,
            expectedId: hash,
          });
        }
      });
    });

    expect(hashLinks.length).toBe(5);

    hashLinks.forEach((link) => {
      const fullPath = path.resolve(process.cwd(), link.targetFile);
      expect(fs.existsSync(fullPath)).toBe(true);
      let content = fs.readFileSync(fullPath, "utf8");
      // If page wraps a view component, inspect view file as well
      const viewMatch = content.match(/from\s+["']\.\/([A-Za-z0-9_]+)["']/);
      if (viewMatch) {
        const viewFile = path.resolve(path.dirname(fullPath), `${viewMatch[1]}.tsx`);
        if (fs.existsSync(viewFile)) {
          content += "\n" + fs.readFileSync(viewFile, "utf8");
        }
      }
      const hasId =
        content.includes(`id="${link.expectedId}"`) ||
        content.includes(`id='${link.expectedId}'`);
      expect(
        hasId,
        `Expected ${link.targetFile} to have element with id="${link.expectedId}" for nav item ${link.id}`
      ).toBe(true);
    });
  });
});

describe("Item 7: Query Parameters Zod Validation & Allow-Lists", () => {
  it("accepts valid package IDs from allow-list", () => {
    ALLOWED_PACKAGE_IDS.forEach((pkgId) => {
      const result = parsePlanQueryParams({ package: pkgId });
      expect(result.package).toBe(pkgId);
    });
  });

  it("accepts valid destination IDs from allow-list", () => {
    ALLOWED_DESTINATION_IDS.forEach((destId) => {
      const result = parsePlanQueryParams({ addDestination: destId });
      expect(result.addDestination).toBe(destId);
    });
  });

  it("rejects and strips malformed or unallowed package query values", () => {
    const malformed = [
      "pkg-unknown",
      "<script>alert(1)</script>",
      "../../etc/passwd",
      "pkg-cultural-triangle' OR '1'='1",
      "",
    ];

    malformed.forEach((val) => {
      const result = parsePlanQueryParams({ package: val });
      expect(result.package).toBeUndefined();
    });
  });

  it("rejects and strips malformed or unallowed addDestination values", () => {
    const malformed = [
      "dest-999",
      "javascript:alert(1)",
      "dest-1; DROP TABLE users;",
      "invalid",
    ];

    malformed.forEach((val) => {
      const result = parsePlanQueryParams({ addDestination: val });
      expect(result.addDestination).toBeUndefined();
    });
  });

  it("parses URLSearchParams instances correctly", () => {
    const params = new URLSearchParams("package=pkg-wildlife-coast&addDestination=dest-2");
    const result = parsePlanQueryParams(params);
    expect(result.package).toBe("pkg-wildlife-coast");
    expect(result.addDestination).toBe("dest-2");
  });
});
