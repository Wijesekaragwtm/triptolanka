import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const ROUTES_TO_TEST = [
  "/",
  "/plan",
  "/packages",
  "/gallery",
  "/auth/sign-in",
  "/checkout",
  "/policies",
  "/admin/bookings",
  "/admin/readiness",
  "/admin/styleguide",
];

async function run() {
  console.log(`Starting Production CSP Browser Audit against ${BASE_URL}...`);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const violations = [];
  const consoleErrors = [];

  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error" || text.includes("Content Security Policy") || text.includes("CSP")) {
      consoleErrors.push({ url: page.url(), text, type: msg.type() });
    }
  });

  page.on("pageerror", (err) => {
    consoleErrors.push({ url: page.url(), text: err.message, type: "pageerror" });
  });

  const results = [];

  for (const route of ROUTES_TO_TEST) {
    const targetUrl = `${BASE_URL}${route}`;
    console.log(`Auditing ${route}...`);
    try {
      const resp = await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
      const status = resp?.status() ?? 0;
      const cspHeader = resp?.headers()["content-security-policy"] || "(none)";

      // Evaluate Cumulative Layout Shift (CLS)
      const cls = await page.evaluate(() => {
        return new Promise((resolve) => {
          let clsValue = 0;
          try {
            const observer = new PerformanceObserver((entryList) => {
              for (const entry of entryList.getEntries()) {
                if (!entry.hadRecentInput) {
                  clsValue += entry.value;
                }
              }
            });
            observer.observe({ type: "layout-shift", buffered: true });
            setTimeout(() => {
              observer.disconnect();
              resolve(clsValue);
            }, 500);
          } catch {
            resolve(0);
          }
        });
      });

      results.push({ route, status, cls, cspHeaderPresent: cspHeader !== "(none)" });
    } catch (err) {
      results.push({ route, status: "ERROR", error: err.message });
    }
  }

  await browser.close();

  console.log("\n=== AUDIT RESULTS ===");
  console.table(results);

  console.log(`\nTotal Console/CSP Errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    console.log("Errors detected:", consoleErrors);
  } else {
    console.log("✅ ZERO CSP violations or console errors detected across all tested routes!");
  }
}

run().catch((err) => {
  console.error("Browser audit failed:", err);
  process.exit(1);
});
