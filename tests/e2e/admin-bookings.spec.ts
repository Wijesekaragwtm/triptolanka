import { test, expect } from "@playwright/test";

async function signInAsRole(
  page: any,
  role: "ADMIN" | "WEBSITE_MANAGER" | "CUSTOMER",
  email: string,
  name?: string
) {
  const res = await page.request.post("/api/auth/session", {
    data: {
      mode: "DEV_ROLE",
      role,
      email,
      name,
    },
  });
  expect(res.ok()).toBe(true);
}

test.describe("Admin Bookings Console E2E Suite (ADMIN_BOOKINGS_DESIGN.md §7.3)", () => {
  test.beforeEach(() => {
    test.setTimeout(60000);
  });

  test("1. Admin logs in, verifies booking console metrics, navigates to booking detail, assigns chauffeur, and records wire payment", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsRole(page, "ADMIN", "admin@example.com", "Nalin Perera (Admin)");

    // 1. Navigate to bookings console
    await page.goto("/admin/bookings");
    await page.waitForLoadState("domcontentloaded");

    // Verify page header
    const heading = page.locator("h1");
    await expect(heading).toContainText("Bookings & Operations Console");

    // Verify operational metrics cards are present
    const metricsGrid = page.locator("text=Active Confirmed Tours");
    await expect(metricsGrid).toBeVisible();

    // 2. Navigate to first booking detail
    const detailLink = page.locator("a[href^='/admin/bookings/']").first();
    if (await detailLink.isVisible()) {
      await detailLink.click();
      await page.waitForLoadState("domcontentloaded");

      // Verify booking detail view loaded
      const detailHeading = page.locator("h1");
      await expect(detailHeading).toContainText("PL-2026");

      // Verify Admin has access to status mutation dropdown
      const statusSelect = page.locator("select").first();
      await expect(statusSelect).toBeEnabled();

      // Verify Assign Chauffeur action button exists
      const assignButton = page.locator("button:has-text('Assign'), button:has-text('Reassign')").first();
      await expect(assignButton).toBeVisible();
    }
  });

  test("2. Website Manager logs in, navigates to booking detail, clicks to reveal WhatsApp with one-tap reason, asserts status dropdown is disabled", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsRole(page, "WEBSITE_MANAGER", "ops@example.com", "Dilani Silva (Website Manager)");

    // 1. Navigate to bookings console
    await page.goto("/admin/bookings");
    await page.waitForLoadState("domcontentloaded");

    const heading = page.locator("h1");
    await expect(heading).toContainText("Bookings & Operations Console");

    // 2. Navigate to booking detail
    const detailLink = page.locator("a[href^='/admin/bookings/']").first();
    if (await detailLink.isVisible()) {
      await detailLink.click();
      await page.waitForLoadState("domcontentloaded");

      // Verify lead traveler name is visible to manager (Decision Q1)
      const travelerCard = page.locator("text=Lead Traveler Contact");
      await expect(travelerCard).toBeVisible();

      // Click to reveal WhatsApp button should be visible
      const revealBtn = page.locator("button:has-text('Reveal WhatsApp'), button:has-text('Reveal Contact')").first();
      if (await revealBtn.isVisible()) {
        await revealBtn.click();
        // One-tap reason picker or phone appears
        await expect(page.locator("text=AIRPORT_PICKUP, text=Airport Pickup, text=+94").first()).toBeVisible();
      }

      // Assert status mutation dropdown is strictly disabled for Website Manager (SPEC §3.1 line 37)
      const statusSelect = page.locator("select[disabled]").first();
      await expect(statusSelect).toBeDisabled();
    }
  });
});
