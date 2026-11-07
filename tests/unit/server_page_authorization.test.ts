import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  getDefaultRedirectForRole,
  signSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { assertPageAccess } from "@/lib/auth/server-session";
import { DEV_SEEDED_USERS, resetSeededUsersForTesting } from "@/lib/auth/user-resolver";
import { GET as manifestGet, POST as manifestPost } from "@/app/api/account/manifest/route";
import { AccountPortalView } from "@/app/account/AccountPortalView";
import { NextRequest } from "next/server";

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
  };
});

// Mock next/headers
let mockCookieToken: string | undefined = undefined;

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => (name === SESSION_COOKIE_NAME && mockCookieToken ? { value: mockCookieToken } : undefined),
  })),
}));

describe("Item 3 & Item 4: Server-Side Page Authorization & Wrong-Role Redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieToken = undefined;
    resetSeededUsersForTesting();
  });

  describe("getDefaultRedirectForRole authoritatively resolves home portal per role", () => {
    it("maps ADMIN and WEBSITE_MANAGER to /admin", () => {
      expect(getDefaultRedirectForRole("ADMIN")).toBe("/admin");
      expect(getDefaultRedirectForRole("WEBSITE_MANAGER")).toBe("/admin");
    });

    it("maps CUSTOMER to /account", () => {
      expect(getDefaultRedirectForRole("CUSTOMER")).toBe("/account");
    });

    it("maps HOTEL_OWNER to /partner/hotel", () => {
      expect(getDefaultRedirectForRole("HOTEL_OWNER")).toBe("/partner/hotel");
    });

    it("maps VEHICLE_OWNER to /partner/vehicle", () => {
      expect(getDefaultRedirectForRole("VEHICLE_OWNER")).toBe("/partner/vehicle");
    });

    it("maps INFLUENCER to /influencer", () => {
      expect(getDefaultRedirectForRole("INFLUENCER")).toBe("/influencer");
    });
  });

  describe("assertPageAccess redirects unauthenticated vs wrong-role users", () => {
    it("redirects unauthenticated visitor to /auth/sign-in with returnTo parameter", async () => {
      mockCookieToken = undefined;

      await expect(
        assertPageAccess(["ADMIN"], { returnUrl: "/admin/finance" })
      ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in?returnTo=%2Fadmin%2Ffinance");

      expect(redirectMock).toHaveBeenCalledWith("/auth/sign-in?returnTo=%2Fadmin%2Ffinance");
    });

    it("Item 4 & Item H: redirects authenticated wrong-role user to their role home page with notice=forbidden flag", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-customer-001",
        email: "test.traveler@example.com",
        name: "Test Traveler",
        role: "CUSTOMER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      // Customer trying to access ADMIN-only page (/admin/finance)
      await expect(
        assertPageAccess(["ADMIN"], { returnUrl: "/admin/finance" })
      ).rejects.toThrow("NEXT_REDIRECT:/account?notice=forbidden");

      expect(redirectMock).toHaveBeenCalledWith("/account?notice=forbidden");
    });

    it("Item 3 & Item H: blocks WEBSITE_MANAGER from ADMIN-only page (/admin/finance) and redirects to /admin?notice=forbidden", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-manager-001",
        email: "ops@example.com",
        name: "Dilani Silva",
        role: "WEBSITE_MANAGER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      await expect(
        assertPageAccess(["ADMIN"], { returnUrl: "/admin/finance" })
      ).rejects.toThrow("NEXT_REDIRECT:/admin?notice=forbidden");

      expect(redirectMock).toHaveBeenCalledWith("/admin?notice=forbidden");
    });

    it("Item 3: blocks VEHICLE_OWNER from HOTEL_OWNER portal (/partner/hotel) and redirects to /partner/vehicle?notice=forbidden", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-chauffeur-001",
        email: "chaminda.chauffeur@example.com",
        name: "Chaminda Silva",
        role: "VEHICLE_OWNER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      await expect(
        assertPageAccess(["HOTEL_OWNER", "ADMIN"], { returnUrl: "/partner/hotel" })
      ).rejects.toThrow("NEXT_REDIRECT:/partner/vehicle?notice=forbidden");

      expect(redirectMock).toHaveBeenCalledWith("/partner/vehicle?notice=forbidden");
    });

    it("Item 3: blocks HOTEL_OWNER from VEHICLE_OWNER portal (/partner/vehicle) and redirects to /partner/hotel?notice=forbidden", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-hotel-001",
        email: "hotel.partner@example.com",
        name: "Heritance Kandalama Partner",
        role: "HOTEL_OWNER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      await expect(
        assertPageAccess(["VEHICLE_OWNER", "ADMIN"], { returnUrl: "/partner/vehicle" })
      ).rejects.toThrow("NEXT_REDIRECT:/partner/hotel?notice=forbidden");

      expect(redirectMock).toHaveBeenCalledWith("/partner/hotel?notice=forbidden");
    });

    it("Item C: immediately rejects blocked user holding a signed valid cookie on page load", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-customer-001",
        email: "test.traveler@example.com",
        name: "Test Traveler",
        role: "CUSTOMER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      // User was blocked in database/resolver after cookie was issued
      DEV_SEEDED_USERS["test.traveler@example.com"].status = "BLOCKED";

      // assertPageAccess must reject immediately with redirect to /auth/sign-in
      await expect(
        assertPageAccess(["CUSTOMER"], { returnUrl: "/account" })
      ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in?returnTo=%2Faccount");

      expect(redirectMock).toHaveBeenCalledWith("/auth/sign-in?returnTo=%2Faccount");
    });

    it("Item C: immediately rejects revoked session (bumped sessionVersion in DB) on page load", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-customer-001",
        email: "test.traveler@example.com",
        name: "Test Traveler",
        role: "CUSTOMER",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      // Admin or security revoked session by bumping sessionVersion to 2 in DB
      DEV_SEEDED_USERS["test.traveler@example.com"].sessionVersion = 2;

      await expect(
        assertPageAccess(["CUSTOMER"], { returnUrl: "/account" })
      ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in?returnTo=%2Faccount");

      expect(redirectMock).toHaveBeenCalledWith("/auth/sign-in?returnTo=%2Faccount");
    });

    it("Item D: sanitizes returnUrl against open-redirect payloads during unauthenticated redirects", async () => {
      mockCookieToken = undefined;

      // Malicious returnUrl with scheme-relative URL
      await expect(
        assertPageAccess(["ADMIN"], { returnUrl: "//evil.com" })
      ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in");

      expect(redirectMock).toHaveBeenCalledWith("/auth/sign-in");

      // Malicious returnUrl with external https scheme
      await expect(
        assertPageAccess(["ADMIN"], { returnUrl: "https://phishing.example.com" })
      ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in");

      expect(redirectMock).toHaveBeenCalledWith("/auth/sign-in");

      // Malicious returnUrl with javascript: pseudo-scheme
      await expect(
        assertPageAccess(["ADMIN"], { returnUrl: "javascript:alert(1)" })
      ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in");

      expect(redirectMock).toHaveBeenCalledWith("/auth/sign-in");
    });

    it("allows authorized role and returns verified session without redirect", async () => {
      mockCookieToken = await signSessionToken({
        userId: "usr-admin-001",
        email: "admin@example.com",
        name: "Nalin Perera (Admin)",
        role: "ADMIN",
        status: "ACTIVE",
        sessionVersion: 1,
        issuedAt: Math.floor(Date.now() / 1000),
        lastActive: Math.floor(Date.now() / 1000),
      });

      const result = await assertPageAccess(["ADMIN"], { returnUrl: "/admin/finance" });
      expect(result.role).toBe("ADMIN");
      expect(result.email).toBe("admin@example.com");
      expect(redirectMock).not.toHaveBeenCalled();
    });
  });
});

describe("Item 3: API Route Handler Authorization for Forbidden Roles", () => {
  it("GET /api/account/manifest returns 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/account/manifest?bookingRef=PL-2026-8812");
    const res = await manifestGet(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toBe("UNAUTHORIZED");
  });

  it("GET /api/account/manifest returns 403 for forbidden roles (e.g. INFLUENCER, HOTEL_OWNER)", async () => {
    const influencerToken = await signSessionToken({
      userId: "usr-influencer-001",
      email: "sarah.creator@example.com",
      name: "Sarah Jenkins",
      role: "INFLUENCER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: Math.floor(Date.now() / 1000),
      lastActive: Math.floor(Date.now() / 1000),
    });

    const req = new NextRequest("http://localhost:3000/api/account/manifest?bookingRef=PL-2026-8812", {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${influencerToken}`,
      },
    });

    const res = await manifestGet(req);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("FORBIDDEN");
  });

  it("POST /api/account/manifest returns 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/account/manifest", {
      method: "POST",
      body: JSON.stringify({ bookingRef: "PL-2026-8812" }),
    });
    const res = await manifestPost(req);
    expect(res.status).toBe(401);
  });

  it("POST /api/account/manifest returns 403 for forbidden role (e.g. VEHICLE_OWNER)", async () => {
    const chauffeurToken = await signSessionToken({
      userId: "usr-chauffeur-001",
      email: "chaminda.chauffeur@example.com",
      name: "Chaminda Silva",
      role: "VEHICLE_OWNER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: Math.floor(Date.now() / 1000),
      lastActive: Math.floor(Date.now() / 1000),
    });

    const req = new NextRequest("http://localhost:3000/api/account/manifest", {
      method: "POST",
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${chauffeurToken}`,
      },
      body: JSON.stringify({
        bookingRef: "PL-2026-8812",
        arrivalFlight: "UL 504",
        pagingName: "Mr. Test",
        passengers: [
          { fullName: "Test Passenger", nationality: "British", passportNumber: "P12345678" },
        ],
        emergencyContact: { name: "Contact", relationship: "Sister", phone: "+44712345678" },
      }),
    });

    const res = await manifestPost(req);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("FORBIDDEN");
  });
});

describe("Item 6: Demo Data Invariant in Production", () => {
  it("renders honest empty state and NEVER renders demo booking (PL-2026-8812) under NODE_ENV=production", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      (process.env as any).NODE_ENV = "production";

      const html = renderToString(React.createElement(AccountPortalView));

      // Must render honest empty state
      expect(html).toContain("You have no active tour bookings yet");
      expect(html).toContain("When you confirm an expedition with Pearlians");

      // Must NOT render seeded demo tour card, demo booking reference, or demo passenger names
      expect(html).not.toContain("PL-2026-8812");
      expect(html).not.toContain("Marcus Vance");
      expect(html).not.toContain("Priyantha Silva");
      expect(html).not.toContain("Heritance Kandalama &amp; The Grand Hotel");
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
    }
  });

  it("renders seeded demo tour card with explicit DEV_ONLY badge in development mode", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      (process.env as any).NODE_ENV = "development";

      const html = renderToString(React.createElement(AccountPortalView));

      // In dev mode: shows demo tour and dev badge
      expect(html).toContain("DEV_ONLY");
      expect(html).toContain("PL-2026-8812");
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
    }
  });
});
