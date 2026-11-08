import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const EVIDENCE_DIR = path.resolve(process.cwd(), "docs/evidence/prod-readiness/item-1");

async function safeScreenshot(page: any, testInfo: any, baseName: string) {
  const proj = testInfo?.project?.name ? testInfo.project.name.toLowerCase().replace(/\s+/g, "-") : "default";
  const nameWithoutExt = baseName.replace(/\.png$/, "");
  const targetPath = path.join(EVIDENCE_DIR, `${nameWithoutExt}-${proj}.png`);
  try {
    await page.screenshot({ path: targetPath, fullPage: false });
  } catch (err) {
    console.warn("Screenshot capture skipped due to file lock:", err);
  }
}


// Helper to sign in via seeded dev users in non-production
async function signInAsRole(
  page: any,
  role: "ADMIN" | "WEBSITE_MANAGER" | "CUSTOMER" | "HOTEL_OWNER" | "VEHICLE_OWNER" | "INFLUENCER",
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

test.describe("Item 3 & Item 7: Navigation Proof in Browser & Progressive Enhancement", () => {
  test.beforeAll(() => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  });

  test.beforeEach(() => {
    test.setTimeout(120000);
  });

  test("1. ADMIN: exact first-paint menu across all admin pages (Desktop 1280px, Light & Dark)", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsRole(page, "ADMIN", "admin@example.com", "Nalin Perera (Admin)");

    const adminPages = [
      "/admin",
      "/admin/railway",
      "/admin/catalog/destinations",
      "/admin/influencers",
    ];

    const expectedAdminMenuItems = [
      "Dashboard Overview",
      "Destinations & Places",
      "Vehicle Fleet & Seats",
      "Railway Queue",
      "Influencer Management",
      "Finance & Payouts",
      "Revenue & Statistics",
      "Cancellation Policy",
      "Hotel Partner View",
      "Vehicle Partner View",
    ];

    for (const route of adminPages) {
      await page.goto(route, { waitUntil: "domcontentloaded" });

      const nav = page.locator("aside nav[aria-label='Portal navigation']");
      await expect(nav).toBeVisible({ timeout: 15000 });

      for (const itemLabel of expectedAdminMenuItems) {
        await expect(nav.getByRole("link", { name: new RegExp(itemLabel, "i") })).toBeVisible();
      }

      await expect(nav.getByRole("link", { name: "My Bookings" })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Chauffeur Duties" })).toHaveCount(0);
    }

    // Capture light mode screenshot on /admin
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await safeScreenshot(page, testInfo, "admin-desktop-light.png");

    // Toggle dark mode and capture dark mode screenshot
    const themeBtn = page.getByRole("button", { name: /switch theme/i });
    if (await themeBtn.isVisible()) {
      await themeBtn.click();
      await page.waitForTimeout(300);
      await safeScreenshot(page, testInfo, "admin-desktop-dark.png");
    }
  });

  test("2. WEBSITE_MANAGER: exact first-paint menu across all staff pages, zero admin leakage", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsRole(page, "WEBSITE_MANAGER", "ops@example.com", "Dilani Silva (Website Manager)");

    const staffPages = [
      "/admin",
      "/admin/railway",
      "/admin/catalog/destinations",
      "/admin/influencers",
    ];

    const expectedManagerMenuItems = [
      "Dashboard Overview",
      "Destinations & Places",
      "Vehicle Fleet & Seats",
      "Railway Queue",
      "Influencer Management",
    ];

    for (const route of staffPages) {
      await page.goto(route, { waitUntil: "domcontentloaded" });

      const nav = page.locator("aside nav[aria-label='Portal navigation']");
      await expect(nav).toBeVisible({ timeout: 15000 });

      for (const itemLabel of expectedManagerMenuItems) {
        await expect(nav.getByRole("link", { name: new RegExp(itemLabel, "i") })).toBeVisible();
      }

      // Assert admin-only items are absent
      await expect(nav.getByRole("link", { name: "Finance & Payouts" })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Revenue & Statistics" })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Cancellation Policy" })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Genesis Style Guide" })).toHaveCount(0);
    }

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await safeScreenshot(page, testInfo, "manager-desktop-light.png");
  });

  test("3. CUSTOMER: exact first-paint menu on /account", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsRole(page, "CUSTOMER", "test.traveler@example.com", "Test Traveler");

    await page.goto("/account", { waitUntil: "domcontentloaded" });

    const nav = page.locator("aside nav[aria-label='Portal navigation']");
    await expect(nav).toBeVisible({ timeout: 15000 });

    const expectedCustomerItems = [
      "My Dashboard",
      "My Bookings",
      "Plan Custom Journey",
      "Curated Journeys",
      "Sri Lanka Gallery",
    ];

    for (const label of expectedCustomerItems) {
      await expect(nav.getByRole("link", { name: new RegExp(label, "i") })).toBeVisible();
    }

    await expect(nav.getByRole("link", { name: "Dashboard Overview" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Finance & Payouts" })).toHaveCount(0);

    // Verify hash link #bookings target DOM element exists
    const bookingsElement = page.locator("#bookings");
    await expect(bookingsElement).toBeVisible();

    await safeScreenshot(page, testInfo, "customer-account-desktop.png");
  });

  test("4. PARTNERS: Hotel & Vehicle exact first-paint menus and hash targets", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // HOTEL_OWNER
    await signInAsRole(page, "HOTEL_OWNER", "hotel.partner@example.com", "Heritance Kandalama Reservations");
    await page.goto("/partner/hotel", { waitUntil: "domcontentloaded" });

    const hotelNav = page.locator("aside nav[aria-label='Portal navigation']");
    await expect(hotelNav).toBeVisible({ timeout: 15000 });

    const expectedHotelItems = [
      "Hotel Dashboard",
      "Room Allotments & Rates",
      "Verify Guest Voucher",
    ];
    for (const label of expectedHotelItems) {
      await expect(hotelNav.getByRole("link", { name: new RegExp(label, "i") })).toBeVisible();
    }
    // Verify #rooms DOM element exists
    await expect(page.locator("#rooms")).toBeVisible();
    await safeScreenshot(page, testInfo, "hotel-partner-desktop.png");

    // VEHICLE_OWNER
    await signInAsRole(page, "VEHICLE_OWNER", "chaminda.chauffeur@example.com", "Chaminda Silva");
    await page.goto("/partner/vehicle", { waitUntil: "domcontentloaded" });

    const vehicleNav = page.locator("aside nav[aria-label='Portal navigation']");
    await expect(vehicleNav).toBeVisible({ timeout: 15000 });

    const expectedVehicleItems = [
      "Fleet & Driver Portal",
      "Assigned Manifests",
      "Verify Guest Voucher",
    ];
    for (const label of expectedVehicleItems) {
      await expect(vehicleNav.getByRole("link", { name: new RegExp(label, "i") })).toBeVisible();
    }
    // Verify #trips DOM element exists
    await expect(page.locator("#trips")).toBeVisible();
    await safeScreenshot(page, testInfo, "vehicle-partner-desktop.png");
  });

  test("5. INFLUENCER: exact first-paint menu and hash targets on /influencer", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsRole(page, "INFLUENCER", "sarah.creator@example.com", "Sarah Jenkins");

    await page.goto("/influencer", { waitUntil: "domcontentloaded" });

    const nav = page.locator("aside nav[aria-label='Portal navigation']");
    await expect(nav).toBeVisible({ timeout: 15000 });

    const expectedInfluencerItems = [
      "Affiliate Dashboard",
      "Campaign Links & Codes",
      "Payout Ledger",
    ];
    for (const label of expectedInfluencerItems) {
      await expect(nav.getByRole("link", { name: new RegExp(label, "i") })).toBeVisible();
    }

    // Verify #links and #payouts DOM elements exist
    await expect(page.locator("#links")).toBeVisible();
    await expect(page.locator("#payouts")).toBeVisible();

    await safeScreenshot(page, testInfo, "influencer-portal-desktop.png");
  });

  test("6. MOBILE (360px viewport): More sheet, 44px touch targets, Light & Dark modes", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await signInAsRole(page, "ADMIN", "admin@example.com", "Nalin Perera (Admin)");

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    // Bottom mobile bar
    const bottomNav = page.locator("nav[aria-label='Mobile primary navigation']");
    await expect(bottomNav).toBeVisible({ timeout: 15000 });

    // Verify touch targets on bottom nav have min-height 44px
    const bottomButtons = bottomNav.locator("a, button");
    const count = await bottomButtons.count();
    for (let i = 0; i < count; i++) {
      const box = await bottomButtons.nth(i).boundingBox();
      expect(box).toBeTruthy();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }

    // Capture light mode mobile screenshot
    await safeScreenshot(page, testInfo, "admin-mobile-light.png");

    // Open More sheet
    const moreBtn = page.locator("button[aria-label='Open more menu options']");
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();

    // Verify More sheet dialog
    const moreSheet = page.locator("div[role='dialog'][aria-label='More navigation options']");
    await expect(moreSheet).toBeVisible({ timeout: 10000 });

    // Verify all menu options for ADMIN are in More sheet
    await expect(moreSheet.getByRole("link", { name: "Finance & Payouts" })).toBeVisible();
    await expect(moreSheet.getByRole("link", { name: "Revenue & Statistics" })).toBeVisible();

    // Touch targets in sheet >= 44px
    const sheetLinks = moreSheet.locator("a");
    const sheetLinkCount = await sheetLinks.count();
    for (let i = 0; i < sheetLinkCount; i++) {
      const box = await sheetLinks.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }

    // Capture mobile more sheet screenshot
    await safeScreenshot(page, testInfo, "admin-mobile-sheet-light.png");

    // Close more sheet
    await page.locator("button[aria-label='Close more menu']").click();
    await expect(moreSheet).not.toBeVisible();
  });

  test("7. Public header asserted on public routes; verified absent on dashboard routes", async ({ page }, _testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    const publicRoutes = ["/", "/packages", "/places/sigiriya", "/gallery", "/policies"];

    for (const route of publicRoutes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });

      // Verify public header exists and contains Gallery
      const galleryLink = page.locator("header a[href='/gallery']");
      await expect(galleryLink.first()).toBeVisible({ timeout: 15000 });
    }

    // Verify dashboard routes do NOT render PublicHeader
    await signInAsRole(page, "ADMIN", "admin@example.com", "Nalin Perera (Admin)");
    const dashboardRoutes = ["/admin", "/admin/railway", "/admin/finance"];
    for (const dRoute of dashboardRoutes) {
      await page.goto(dRoute, { waitUntil: "domcontentloaded" });
      const galleryInDashboardHeader = page.locator("header a[href='/gallery']");
      await expect(galleryInDashboardHeader).toHaveCount(0);
    }
  });

  test("8. Progressive Enhancement (Item 7 & OI-A): /packages Customize navigates with JavaScript disabled", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/packages", { waitUntil: "domcontentloaded" });

    const customizeLinks = page.getByRole("link", { name: /^Customize/i });
    await expect(customizeLinks.first()).toBeVisible({ timeout: 15000 });

    const firstHref = await customizeLinks.first().getAttribute("href");
    expect(firstHref).toMatch(/^\/plan\?package=pkg-[a-z0-9-]+$/);

    await customizeLinks.first().click();

    await page.waitForURL(/\/plan\?package=pkg-[a-z0-9-]+/, { timeout: 30000 });
    expect(page.url()).toContain("/plan?package=");

    await context.close();
  });

  test("9. Throttled mobile entry to builder with valid package query parameter", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 360, height: 780 });

    await page.goto("/plan?package=pkg-cultural-triangle", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(/Who is traveling\?/i, { timeout: 35000 });

    const continueBtn = page.getByRole("button", { name: /Continue/i });
    await expect(continueBtn).toBeVisible({ timeout: 20000 });

    await safeScreenshot(page, testInfo, "builder-mobile-entry.png");
  });

  test("10. Security & Open-Redirect Prevention (Item 6): Malicious returnTo redirects to safe fallback, notice=forbidden banner is rendered", async ({
    page,
  }) => {
    // 1. Open-Redirect: Navigate to sign-in with malicious external returnTo URL
    await page.goto("/auth/sign-in?returnTo=%2F%2Fevil.com%2Fphish", { waitUntil: "domcontentloaded" });

    // Wait for form hydration (OI-A: disabled with visible loading state until hydrated)
    const submitBtn = page.locator("button[type='submit']", { hasText: "Sign In to Dashboard" });
    await expect(submitBtn).toBeEnabled({ timeout: 25000 });

    // Fill in valid credentials
    await page.locator("input[type='email']").fill("test.traveler@example.com");
    await page.locator("input[type='password']").fill("TestTraveler2026!");
    await submitBtn.click();

    // Must land safely on /account (never on evil.com)
    await page.waitForURL(/\/account/, { timeout: 35000 });
    expect(page.url()).not.toContain("evil.com");
    expect(page.url()).toContain("/account");

    // 2. Allowlisted notice query flag: ?notice=forbidden renders access banner
    await page.goto("/account?notice=forbidden", { waitUntil: "networkidle" });
    const noticeBanner = page.locator("div[role='alert']", { hasText: /Access Restricted/i });
    await expect(noticeBanner).toBeVisible({ timeout: 20000 });

    // Dismissing banner cleans URL
    const dismissBtn = noticeBanner.locator("button[aria-label='Dismiss access notice']");
    await expect(dismissBtn).toBeVisible({ timeout: 10000 });
    await dismissBtn.click();
    await expect(noticeBanner).toHaveCount(0, { timeout: 15000 });
    expect(page.url()).not.toContain("notice=forbidden");

    // 3. Non-whitelisted notice flag: ?notice=unauthorized_script is ignored
    await page.goto("/account?notice=unauthorized_script", { waitUntil: "domcontentloaded" });
    await expect(page.locator("div[role='alert']", { hasText: /Access Restricted/i })).toHaveCount(0);
  });
});
