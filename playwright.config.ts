import { defineConfig, devices } from "@playwright/test";

/**
 * E2E server mode (Hotfix-5 review item 2):
 *  - E2E_SERVER=prod (default): `next build` then `next start` (production build, NODE_ENV=production).
 *  - E2E_SERVER=dev: `next dev` (kept only to reproduce the dev-server baseline).
 * Retries are always 0 so a failure is never masked.
 */
const serverMode = process.env.E2E_SERVER === "dev" ? "dev" : "prod";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000",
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
  webServer: {
    command: serverMode === "dev" ? "npm run dev" : "npm run build && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    timeout: serverMode === "dev" ? 120 * 1000 : 600 * 1000,
  },
});
