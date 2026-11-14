import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const EVIDENCE_DIR = path.join(process.cwd(), "docs/evidence/prod-readiness/brand-screenshots");

test.describe("Brand & Visual Appearance Screenshots (TripToLanka)", () => {
  test.beforeAll(async () => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  });

  const viewports = [
    { name: "desktop", width: 1280, height: 800 },
    { name: "mobile", width: 375, height: 667 }
  ];

  for (const vp of viewports) {
    for (const theme of ["light", "dark"]) {
      test(`capture home header & footer (${theme}, ${vp.name})`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.context().addCookies([
          { name: "tl_theme", value: theme, domain: "localhost", path: "/" }
        ]);
        await page.goto("/", { waitUntil: "networkidle" });

        // Capture full page and targeted header/footer
        await page.screenshot({
          path: path.join(EVIDENCE_DIR, `home-${theme}-${vp.name}.png`),
          fullPage: false
        });
      });

      test(`capture tour builder (${theme}, ${vp.name})`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.context().addCookies([
          { name: "tl_theme", value: theme, domain: "localhost", path: "/" }
        ]);
        await page.goto("/plan", { waitUntil: "networkidle" });
        await page.screenshot({
          path: path.join(EVIDENCE_DIR, `builder-${theme}-${vp.name}.png`),
          fullPage: false
        });
      });

      test(`capture checkout page (${theme}, ${vp.name})`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.context().addCookies([
          { name: "tl_theme", value: theme, domain: "localhost", path: "/" }
        ]);
        await page.goto("/checkout", { waitUntil: "networkidle" });
        await page.screenshot({
          path: path.join(EVIDENCE_DIR, `checkout-${theme}-${vp.name}.png`),
          fullPage: false
        });
      });

      test(`capture admin launch readiness console (${theme}, ${vp.name})`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.context().addCookies([
          { name: "tl_theme", value: theme, domain: "localhost", path: "/" },
          { name: "tl_session", value: "test-admin-token", domain: "localhost", path: "/" }
        ]);
        await page.goto("/admin/readiness", { waitUntil: "networkidle" });
        await page.screenshot({
          path: path.join(EVIDENCE_DIR, `admin-readiness-${theme}-${vp.name}.png`),
          fullPage: false
        });
      });
    }
  }
});
