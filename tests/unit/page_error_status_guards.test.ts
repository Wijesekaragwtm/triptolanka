import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { assertPageAccess } from "@/lib/auth/server-session";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import * as userResolver from "@/lib/auth/user-resolver";
import SuspendedPage from "@/app/auth/suspended/page";
import UnavailablePage from "@/app/unavailable/page";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return {
    ...actual,
    redirect: (url: string) => redirectMock(url),
    notFound: () => {
      throw new Error("NEXT_NOT_FOUND");
    },
  };
});

let mockTokenValue: string | undefined = undefined;

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE_NAME && mockTokenValue
        ? { value: mockTokenValue }
        : undefined,
  })),
}));

describe("Page Error Status & Outage Guards (Item 3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTokenValue = undefined;
    vi.restoreAllMocks();
  });

  it("Database lookup failure (503): redirects to /unavailable (NOT /auth/sign-in)", async () => {
    mockTokenValue = await signSessionToken({
      userId: "test-user-001",
      email: "user@example.com",
      name: "Test User",
      role: "CUSTOMER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: Math.floor(Date.now() / 1000),
      lastActive: Math.floor(Date.now() / 1000),
    });

    // Mock validateActiveUserSession returning 503 SERVICE_UNAVAILABLE
    vi.spyOn(userResolver, "validateActiveUserSession").mockResolvedValueOnce({
      valid: false,
      reason: "LOOKUP_FAILED",
      httpStatus: 503,
    });

    await expect(
      assertPageAccess(["CUSTOMER"], { returnUrl: "/account" })
    ).rejects.toThrow("NEXT_REDIRECT:/unavailable");

    expect(redirectMock).toHaveBeenCalledWith("/unavailable");
    expect(redirectMock).not.toHaveBeenCalledWith(expect.stringContaining("/auth/sign-in"));
  });

  it("Suspended / Blocked user: redirects to /auth/suspended (NOT /auth/sign-in redirect loop)", async () => {
    mockTokenValue = await signSessionToken({
      userId: "test-user-suspended",
      email: "suspended@example.com",
      name: "Suspended User",
      role: "CUSTOMER",
      status: "ACTIVE", // Active in token, but suspended in database
      sessionVersion: 1,
      issuedAt: Math.floor(Date.now() / 1000),
      lastActive: Math.floor(Date.now() / 1000),
    });

    vi.spyOn(userResolver, "validateActiveUserSession").mockResolvedValueOnce({
      valid: false,
      reason: "ACCOUNT_SUSPENDED",
      httpStatus: 403,
    });

    await expect(
      assertPageAccess(["CUSTOMER"], { returnUrl: "/account" })
    ).rejects.toThrow("NEXT_REDIRECT:/auth/suspended");

    expect(redirectMock).toHaveBeenCalledWith("/auth/suspended");
    expect(redirectMock).not.toHaveBeenCalledWith(expect.stringContaining("/auth/sign-in"));
  });

  it("Suspended account status page renders clear explanation and support contact", () => {
    const html = renderToString(React.createElement(SuspendedPage));
    expect(html).toContain("Account Suspended");
    expect(html).toContain(process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "concierge@example.com");
    expect(html).toContain("Return to Homepage");
  });

  it("Unavailable outage page renders 503 status explanation and retry guidance", () => {
    const html = renderToString(React.createElement(UnavailablePage));
    expect(html).toContain("Temporarily Unavailable");
    expect(html).toContain("Try Again");
  });

  it("Item J: /unavailable middleware strictly returns an actual HTTP 503 status code with Retry-After: 30", async () => {
    const { middleware } = await import("@/middleware");
    const { NextRequest } = await import("next/server");

    const req = new NextRequest("http://localhost:3000/unavailable", {
      headers: {
        host: "localhost:3000",
      },
    });

    const res = await middleware(req);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(res.headers.get("content-type")).toContain("text/html");
  });

  it("Fix 8: /admin/styleguide must return 404 in production via notFound()", async () => {
    const origEnv = process.env.NODE_ENV;
    try {
      (process.env as any).NODE_ENV = "production";
      const AdminStyleguidePage = (await import("@/app/admin/styleguide/page")).default;
      await expect(AdminStyleguidePage()).rejects.toThrow("NEXT_NOT_FOUND");
    } finally {
      (process.env as any).NODE_ENV = origEnv;
    }
  });
});
