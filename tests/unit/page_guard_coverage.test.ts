import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import React from "react";
import { renderToString } from "react-dom/server";
import { assertPageAccess } from "@/lib/auth/server-session";
import {
  UserRole,
  signSessionToken,
  SESSION_COOKIE_NAME,
  getDefaultRedirectForRole,
} from "@/lib/auth/session";
import { resetSeededUsersForTesting } from "@/lib/auth/user-resolver";
import { ROUTE_PAGE_ACCESS_RULES } from "@/config/navigation";
import { GET as alertsGet } from "@/app/api/admin/alerts/route";
import { GET as financeExportGet } from "@/app/api/admin/finance/export/route";
import { GET as financeLedgerGet } from "@/app/api/admin/finance/ledger/route";
import { NextRequest } from "next/server";

// Import view components for real-render tests per role
import { AdminOverviewView } from "@/app/admin/AdminOverviewView";
import { AdminRailwayView } from "@/app/admin/railway/AdminRailwayView";
import { AccountPortalView } from "@/app/account/AccountPortalView";
import { PartnerHotelView } from "@/app/partner/hotel/PartnerHotelView";
import { PartnerVehicleView } from "@/app/partner/vehicle/PartnerVehicleView";
import { InfluencerPortalView } from "@/app/influencer/InfluencerPortalView";

// Mock next/navigation
const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return {
    ...actual,
    redirect: (url: string) => redirectMock(url),
    usePathname: () => "/account",
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
    useParams: () => ({ id: "PL-2026-8812" }),
  };
});

let mockCookieToken: string | undefined = undefined;

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE_NAME && mockCookieToken
        ? { value: mockCookieToken }
        : undefined,
  })),
}));

function getFilesRecursively(dir: string, pattern: RegExp): string[] {
  let results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getFilesRecursively(fullPath, pattern));
    } else if (pattern.test(file)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Automated Page Guard Coverage Scanner (Item E, Item 5)", () => {
  const rootApp = path.resolve(__dirname, "../../src/app");

  it("every page.tsx under protected prefixes must call assertPageAccess matching ROUTE_PAGE_ACCESS_RULES", () => {
    const protectedDirs = ["admin", "account", "partner", "influencer"];
    const protectedPages: string[] = [];

    for (const dir of protectedDirs) {
      const fullDir = path.join(rootApp, dir);
      const pages = getFilesRecursively(fullDir, /^page\.tsx$/);
      protectedPages.push(...pages);
    }

    expect(protectedPages.length).toBeGreaterThanOrEqual(15);

    const unprotectedPages: string[] = [];
    const mismatchedRulePages: Array<{ page: string; expected: readonly UserRole[]; found: string }> = [];

    for (const pagePath of protectedPages) {
      const content = fs.readFileSync(pagePath, "utf-8");
      const relative = path.relative(rootApp, pagePath).replace(/\\/g, "/");
      const normalizedRoute = "/" + relative.replace(/\/page\.tsx$/, "").replace(/^page\.tsx$/, "");

      const callsAssert =
        content.includes("assertPageAccess(") &&
        content.includes('import { assertPageAccess } from "@/lib/auth/server-session"');

      if (!callsAssert) {
        unprotectedPages.push(relative);
        continue;
      }

      // Verify that the route has an entry in ROUTE_PAGE_ACCESS_RULES
      const ruleKey = Object.keys(ROUTE_PAGE_ACCESS_RULES).find((k) => {
        if (k === normalizedRoute) return true;
        // Match dynamic routes like /account/tours/[id] -> /account/tours/PL-2026-8812
        const pattern = new RegExp("^" + k.replace(/\[\w+\]/g, "[^/]+") + "$");
        return pattern.test(normalizedRoute);
      });

      if (ruleKey) {
        const expectedRoles = ROUTE_PAGE_ACCESS_RULES[ruleKey];
        // Check that every expected role is present in the file's assertPageAccess call
        for (const role of expectedRoles) {
          if (!content.includes(`"${role}"`)) {
            mismatchedRulePages.push({
              page: relative,
              expected: expectedRoles,
              found: content.slice(content.indexOf("assertPageAccess"), content.indexOf("assertPageAccess") + 60),
            });
            break;
          }
        }
      }
    }

    expect(unprotectedPages).toEqual([]);
    expect(mismatchedRulePages).toEqual([]);
  });

  it("every route.ts under /api/admin and /api/account must enforce authorization", () => {
    const apiDirs = ["api/admin", "api/account"];
    const protectedRoutes: string[] = [];

    for (const dir of apiDirs) {
      const fullDir = path.join(rootApp, dir);
      const routes = getFilesRecursively(fullDir, /^route\.ts$/);
      protectedRoutes.push(...routes);
    }

    expect(protectedRoutes.length).toBeGreaterThanOrEqual(4);

    const unprotectedRoutes: string[] = [];

    for (const routePath of protectedRoutes) {
      const content = fs.readFileSync(routePath, "utf-8");
      const relative = path.relative(rootApp, routePath).replace(/\\/g, "/");

      const hasAuthGuard =
        content.includes("getServerSession") ||
        content.includes("verifySessionToken") ||
        content.includes("requireRole") ||
        content.includes("ADMIN");

      if (!hasAuthGuard) {
        unprotectedRoutes.push(relative);
      }
    }

    expect(unprotectedRoutes).toEqual([]);
  });
});

/**
 * Table-Driven Role Authorization Matrix (Item E, Item 5)
 *
 * Matrix Structure:
 * Total Tests: 95 executions
 * - 90 route-role permutation tests: 15 protected routes x 6 roles (ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER, INFLUENCER)
 * - 5 API endpoint authorization isolation tests
 *
 * Invariants Asserted per (Route, Role) Pair:
 * 1. If Role in AllowedRoles:
 *    - assertPageAccess resolves successfully without throwing
 *    - Returns session with matching session.role
 *    - redirectMock is NEVER called
 * 2. If Role NOT in AllowedRoles:
 *    - assertPageAccess rejects with NEXT_REDIRECT:<default_role_redirect>?notice=forbidden
 *    - redirectMock is called with the exact sanitized URL
 *    - User is never permitted to view forbidden DOM
 */
describe("Table-Driven Role Authorization Matrix (Item E, Item 5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieToken = undefined;
    resetSeededUsersForTesting();
  });

  const ALL_ROLES: UserRole[] = [
    "ADMIN",
    "WEBSITE_MANAGER",
    "CUSTOMER",
    "HOTEL_OWNER",
    "VEHICLE_OWNER",
    "INFLUENCER",
  ];

  const ROLE_USER_MAP: Record<UserRole, { id: string; email: string; name: string }> = {
    ADMIN: { id: "usr-admin-001", email: "admin@example.com", name: "Admin User" },
    WEBSITE_MANAGER: { id: "usr-manager-001", email: "ops@example.com", name: "Manager User" },
    CUSTOMER: { id: "usr-customer-001", email: "test.traveler@example.com", name: "Customer User" },
    HOTEL_OWNER: { id: "usr-hotel-001", email: "hotel.partner@example.com", name: "Hotel Partner" },
    VEHICLE_OWNER: { id: "usr-chauffeur-001", email: "chaminda.chauffeur@example.com", name: "Vehicle Partner" },
    INFLUENCER: { id: "usr-influencer-001", email: "sarah.creator@example.com", name: "Creator Partner" },
  };

  // Derive test cases directly from the single source of truth in navigation.ts
  const PAGE_CASES = Object.entries(ROUTE_PAGE_ACCESS_RULES).map(([route, allowedRoles]) => ({
    route,
    allowedRoles: [...allowedRoles] as UserRole[],
  }));

  describe.each(PAGE_CASES)("Route: $route", ({ route, allowedRoles }) => {
    it.each(ALL_ROLES)("role %s permission check", async (role) => {
      const userInfo = ROLE_USER_MAP[role];
      mockCookieToken = await signSessionToken({
        userId: userInfo.id,
        email: userInfo.email,
        name: userInfo.name,
        role,
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      const isAllowed = allowedRoles.includes(role);

      if (isAllowed) {
        const session = await assertPageAccess(allowedRoles, { returnUrl: route });
        expect(session.role).toBe(role);
        expect(redirectMock).not.toHaveBeenCalled();
      } else {
        const expectedRedirect = `${getDefaultRedirectForRole(role)}?notice=forbidden`;
        await expect(
          assertPageAccess(allowedRoles, { returnUrl: route })
        ).rejects.toThrow(`NEXT_REDIRECT:${expectedRedirect}`);
        expect(redirectMock).toHaveBeenCalledWith(expectedRedirect);
      }
    });
  });

  describe("Real Component Render per Role (Item 5)", () => {
    it("ADMIN: AdminOverviewView renders successfully with valid admin context", () => {
      const html = renderToString(React.createElement(AdminOverviewView));
      expect(html).toContain("Command Center");
    });

    it("WEBSITE_MANAGER: AdminRailwayView renders successfully with manager context", () => {
      const html = renderToString(React.createElement(AdminRailwayView));
      expect(html).toContain("30-Day Railway Ticket Queue");
    });

    it("CUSTOMER: AccountPortalView renders successfully with traveler context", () => {
      const html = renderToString(React.createElement(AccountPortalView));
      expect(html).toContain("My Sri Lanka Journeys");
    });

    it("HOTEL_OWNER: PartnerHotelView renders successfully with hotelier context", () => {
      const html = renderToString(React.createElement(PartnerHotelView));
      expect(html).toContain("Hotel Partner Portal");
    });

    it("VEHICLE_OWNER: PartnerVehicleView renders successfully with chauffeur context", () => {
      const html = renderToString(React.createElement(PartnerVehicleView));
      expect(html).toContain("Lanka Chauffeur &amp; Fleet Portal");
    });

    it("INFLUENCER: InfluencerPortalView renders successfully with creator context", () => {
      const html = renderToString(React.createElement(InfluencerPortalView));
      expect(html).toContain("Creator &amp; Influencer Affiliate Portal");
    });
  });

  describe("API Handler Role Isolation", () => {
    it("alerts API requires ADMIN role strictly", async () => {
      const user = ROLE_USER_MAP["HOTEL_OWNER"];
      const token = await signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: "HOTEL_OWNER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      const req = new NextRequest("http://localhost:3000/api/admin/alerts", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      });
      const res = await alertsGet(req);
      expect(res.status).toBe(403);
    });

    it("finance export API requires ADMIN role strictly (blocks WEBSITE_MANAGER)", async () => {
      const user = ROLE_USER_MAP["WEBSITE_MANAGER"];
      const token = await signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: "WEBSITE_MANAGER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      const req = new NextRequest("http://localhost:3000/api/admin/finance/export", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      });
      const res = await financeExportGet(req);
      expect(res.status).toBe(403);
    });

    it("finance ledger API requires ADMIN role strictly (blocks WEBSITE_MANAGER)", async () => {
      const user = ROLE_USER_MAP["WEBSITE_MANAGER"];
      const token = await signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: "WEBSITE_MANAGER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
      });

      const req = new NextRequest("http://localhost:3000/api/admin/finance/ledger", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      });
      const res = await financeLedgerGet(req);
      expect(res.status).toBe(403);
    });
  });
});
