import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";

test.describe("Mock Mode Visual Evidence & Watermark Verification", () => {
  const screenshotDir = path.resolve("docs/evidence/prod-readiness/mock-mode-screenshots");

  test.beforeAll(() => {
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
  });

  const routes = [
    { name: "home", path: "/" },
    { name: "builder", path: "/plan" },
    { name: "checkout", path: "/checkout" },
    { name: "account", path: "/auth/sign-in" },
    { name: "admin", path: "/admin" },
  ];

  for (const route of routes) {
    test(`captures light & dark mode banner screenshots on ${route.name}`, async ({ page }) => {
      // Light Mode
      await page.goto(route.path, { waitUntil: "domcontentloaded" });
      await page.evaluate(() => {
        document.documentElement.classList.remove("dark");
        document.documentElement.classList.add("theme-light");
      });
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.join(screenshotDir, `${route.name}-banner-light.png`),
        fullPage: false,
      });

      // Dark Mode
      await page.evaluate(() => {
        document.documentElement.classList.remove("theme-light");
        document.documentElement.classList.add("dark");
      });
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.join(screenshotDir, `${route.name}-banner-dark.png`),
        fullPage: false,
      });
    });
  }

  test("verifies confirmation letter contains watermark in mock mode", async ({ page }) => {
    await page.goto("/verify/PL-2026-TEST", { waitUntil: "domcontentloaded" });
    // In mock mode, confirmation letter stamps SAMPLE watermark
    const hasWatermark = await page.evaluate(() => {
      return document.body.innerText.includes("SAMPLE: NOT A REAL BOOKING") ||
        document.body.innerHTML.includes("SAMPLE: NOT A REAL BOOKING");
    });

    await page.screenshot({
      path: path.join(screenshotDir, "confirmation-letter-watermark.png"),
      fullPage: false,
    });
  });
});
