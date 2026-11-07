import { describe, it, expect } from "vitest";
import { isRouteAllowed, isPublicRoute } from "@/middleware";
import type { UserRole } from "@/lib/auth/session";

describe("Item 6: Comprehensive Route Access Matrix (Role-by-Route)", () => {
  describe("Public Routes (Open to all roles and unauthenticated guests)", () => {
    const publicPaths = [
      "/",
      "/packages",
      "/places/sigiriya",
      "/gallery",
      "/plan",
      "/builder",
      "/policies",
      "/auth/sign-in",
      "/auth/sign-up",
      "/verify/PL-2026-8812",
      "/api/health",
      "/api/vehicles",
      "/api/auth/session",
    ];

    it("identifies all public routes correctly in middleware", () => {
      publicPaths.forEach((path) => {
        expect(isPublicRoute(path), `Expected ${path} to be public`).toBe(true);
      });
    });
  });

  describe("Admin-Exclusive Routes (ADMIN only)", () => {
    const adminExclusivePaths = [
      "/admin/finance",
      "/admin/statistics",
      "/admin/settings/cancellation-policy",
      "/admin/users",
      "/api/admin/finance/ledger",
      "/api/admin/finance/export",
      "/api/admin/alerts",
    ];

    it("allows ADMIN access to all admin-exclusive routes", () => {
      adminExclusivePaths.forEach((path) => {
        expect(isRouteAllowed("ADMIN", path), `Expected ADMIN to access ${path}`).toBe(true);
      });
    });

    it("strictly blocks WEBSITE_MANAGER from admin-exclusive routes", () => {
      adminExclusivePaths.forEach((path) => {
        expect(isRouteAllowed("WEBSITE_MANAGER", path), `Expected WEBSITE_MANAGER to be blocked from ${path}`).toBe(false);
      });
    });

    it("strictly blocks CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER, INFLUENCER from admin routes", () => {
      const nonAdminRoles: UserRole[] = [
        "CUSTOMER",
        "HOTEL_OWNER",
        "VEHICLE_OWNER",
        "INFLUENCER",
      ];

      adminExclusivePaths.forEach((path) => {
        nonAdminRoles.forEach((role) => {
          expect(isRouteAllowed(role, path), `Expected ${role} to be blocked from ${path}`).toBe(false);
        });
      });
    });
  });

  describe("General Admin & Operations Routes (ADMIN & WEBSITE_MANAGER)", () => {
    const generalStaffPaths = [
      "/admin",
      "/admin/railway",
      "/admin/catalog/destinations",
      "/admin/catalog/vehicles",
      "/admin/influencers",
    ];

    it("allows both ADMIN and WEBSITE_MANAGER", () => {
      generalStaffPaths.forEach((path) => {
        expect(isRouteAllowed("ADMIN", path)).toBe(true);
        expect(isRouteAllowed("WEBSITE_MANAGER", path)).toBe(true);
      });
    });

    it("strictly blocks non-staff roles from general admin routes", () => {
      const nonStaffRoles: UserRole[] = [
        "CUSTOMER",
        "HOTEL_OWNER",
        "VEHICLE_OWNER",
        "INFLUENCER",
      ];

      generalStaffPaths.forEach((path) => {
        nonStaffRoles.forEach((role) => {
          expect(isRouteAllowed(role, path), `Expected ${role} to be blocked from ${path}`).toBe(false);
        });
      });
    });
  });

  describe("Partner Portals (HOTEL_OWNER & VEHICLE_OWNER)", () => {
    it("HOTEL_OWNER can access /partner/hotel but is blocked from /partner/vehicle", () => {
      expect(isRouteAllowed("HOTEL_OWNER", "/partner/hotel")).toBe(true);
      expect(isRouteAllowed("HOTEL_OWNER", "/partner/vehicle")).toBe(false);
      expect(isRouteAllowed("HOTEL_OWNER", "/influencer")).toBe(false);
      expect(isRouteAllowed("HOTEL_OWNER", "/admin")).toBe(false);
    });

    it("VEHICLE_OWNER can access /partner/vehicle but is blocked from /partner/hotel", () => {
      expect(isRouteAllowed("VEHICLE_OWNER", "/partner/vehicle")).toBe(true);
      expect(isRouteAllowed("VEHICLE_OWNER", "/partner/hotel")).toBe(false);
      expect(isRouteAllowed("VEHICLE_OWNER", "/influencer")).toBe(false);
      expect(isRouteAllowed("VEHICLE_OWNER", "/admin")).toBe(false);
    });
  });

  describe("Influencer Portal (INFLUENCER)", () => {
    it("INFLUENCER can access /influencer but is blocked from partner and staff portals", () => {
      expect(isRouteAllowed("INFLUENCER", "/influencer")).toBe(true);
      expect(isRouteAllowed("INFLUENCER", "/partner/hotel")).toBe(false);
      expect(isRouteAllowed("INFLUENCER", "/partner/vehicle")).toBe(false);
      expect(isRouteAllowed("INFLUENCER", "/admin")).toBe(false);
    });
  });

  describe("Customer Account Portal (CUSTOMER)", () => {
    it("CUSTOMER can access /account but is blocked from partner, influencer, and staff portals", () => {
      expect(isRouteAllowed("CUSTOMER", "/account")).toBe(true);
      expect(isRouteAllowed("CUSTOMER", "/partner/hotel")).toBe(false);
      expect(isRouteAllowed("CUSTOMER", "/partner/vehicle")).toBe(false);
      expect(isRouteAllowed("CUSTOMER", "/influencer")).toBe(false);
      expect(isRouteAllowed("CUSTOMER", "/admin")).toBe(false);
    });
  });
});
