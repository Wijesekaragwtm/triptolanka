import { test, expect } from "@playwright/test";
import { formatBookingRef } from "../../src/config/brand";

const PUBLIC_ROUTES = [
  "/",
  "/plan",
  "/packages",
  "/gallery",
  "/policies",
  "/unavailable",
  "/auth/sign-in",
  "/auth/sign-up",
  "/verify/TL-2026-TEST"
];

test.describe("TripToLanka Brand & Document Text Verification", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`public route ${route} has zero occurrences of Pearlians or PL-`, async ({ page }) => {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const bodyText = await page.textContent("body");
      
      expect(bodyText).not.toBeNull();
      // Case-insensitive test for retired brand name
      expect(bodyText).not.toMatch(/\bPearlians\b/i);
      // Test for retired booking ref prefix pattern
      expect(bodyText).not.toMatch(/\bPL-20\d\d-/i);
    });
  }

  test("booking reference format generates TL- prefix and rejects PL- prefix", async () => {
    const formatted = formatBookingRef("8812", 2026);
    expect(formatted).toBe("TL-2026-8812");
    expect(formatted).not.toContain("PL-");
  });

  test("360px viewport screenshot for admin readiness", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/admin/readiness", { waitUntil: "networkidle" });
    await page.screenshot({ path: "docs/evidence/prod-readiness/brand-screenshots/admin-readiness-light-360px.png", fullPage: true });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.screenshot({ path: "docs/evidence/prod-readiness/brand-screenshots/admin-readiness-dark-360px.png", fullPage: true });
  });
});

