import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E Configuration (OI-B & chore/staging-prep):
 * - If E2E_BASE_URL (or PLAYWRIGHT_TEST_BASE_URL) is set:
 *   Playwright targets that deployed URL directly; webServer is undefined (no local server started).
 * - Otherwise, Playwright starts a local server:
 *   - E2E_SERVER=dev: `npm run dev`
 *   - E2E_SERVER=prod (default): `npm run build && npm run start`
 * Retries are strictly 0 across all modes so failures are never masked.
 */
const externalBaseUrl = process.env.E2E_BASE_URL || process.env.PLAYWRIGHT_TEST_BASE_URL;
const serverMode = process.env.E2E_SERVER === "dev" ? "dev" : "prod";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"]],
  use: {
    baseURL: externalBaseUrl || "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "Mobile Chrome",
      use: { ...devices["Pixel 5"] },
    },
    {
      name: "Desktop Chrome",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: serverMode === "dev" ? "npm run dev" : "npm run build && npm run start",
        url: "http://localhost:3000",
        reuseExistingServer: false,
        timeout: serverMode === "dev" ? 120 * 1000 : 600 * 1000,
        env: {
          ...process.env,
          DEV_TEST_PASSWORD: process.env.DEV_TEST_PASSWORD || "TestTraveler2026!",
        },
      },
});
