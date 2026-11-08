import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";
import AxeBuilder from "@axe-core/playwright";

const EVIDENCE_DIR = path.resolve(process.cwd(), "docs/evidence/genesis-migration/styleguide");

// Helper to sign in as ADMIN via dev session endpoint
async function signInAsAdmin(page: any) {
  const res = await page.request.post("/api/auth/session", {
    data: {
      mode: "DEV_ROLE",
      role: "ADMIN",
      email: "admin@example.com",
      name: "System Administrator",
    },
  });
  expect(res.ok()).toBe(true);
}

test.describe("Genesis Living Styleguide Evidence Suite (Build Step 1)", () => {
  test.beforeAll(() => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  });

  test.beforeEach(() => {
    test.setTimeout(120000);
  });

  const viewports = [
    { name: "mobile-360px", width: 360, height: 740 },
    { name: "tablet-768px", width: 768, height: 1024 },
    { name: "desktop-1280px", width: 1280, height: 800 },
  ];

  for (const vp of viewports) {
    test(`captures /admin/styleguide in Light Mode at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await signInAsAdmin(page);

      // Set light theme cookie
      await page.context().addCookies([
        {
          name: "pearlians_theme",
          value: "light",
          domain: "localhost",
          path: "/",
        },
      ]);

      await page.goto("/admin/styleguide", { waitUntil: "networkidle" });
      await expect(page.locator("h1")).toContainText("Genesis Design System & Living Style Guide");

      const screenshotPath = path.join(EVIDENCE_DIR, `styleguide-light-${vp.name}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      expect(fs.existsSync(screenshotPath)).toBe(true);
    });

    test(`captures /admin/styleguide in Dark Mode at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await signInAsAdmin(page);

      // Set dark theme cookie
      await page.context().addCookies([
        {
          name: "pearlians_theme",
          value: "dark",
          domain: "localhost",
          path: "/",
        },
      ]);

      await page.goto("/admin/styleguide", { waitUntil: "networkidle" });
      await expect(page.locator("h1")).toContainText("Genesis Design System & Living Style Guide");

      // Verify html or root element has dark or theme-dark class
      const rootClass = await page.evaluate(() => document.documentElement.className);
      expect(rootClass.includes("dark") || rootClass.includes("theme-dark")).toBe(true);

      const screenshotPath = path.join(EVIDENCE_DIR, `styleguide-dark-${vp.name}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      expect(fs.existsSync(screenshotPath)).toBe(true);
    });
  }

  test("runs automated axe accessibility audit on /admin/styleguide in Light & Dark modes", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsAdmin(page);

    // 1. Audit Light Mode
    await page.context().addCookies([{ name: "pearlians_theme", value: "light", domain: "localhost", path: "/" }]);
    await page.goto("/admin/styleguide", { waitUntil: "networkidle" });
    const lightAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const lightSeriousOrCritical = lightAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(lightSeriousOrCritical).toEqual([]);

    // 2. Audit Dark Mode
    await page.context().addCookies([{ name: "pearlians_theme", value: "dark", domain: "localhost", path: "/" }]);
    await page.goto("/admin/styleguide", { waitUntil: "networkidle" });
    const darkAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const darkSeriousOrCritical = darkAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(darkSeriousOrCritical).toEqual([]);
  });
});
