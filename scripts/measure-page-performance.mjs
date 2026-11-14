import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import http from "http";

async function measurePage(browser, options) {
  const { url, isMobile, viewport, userAgent, name, sessionCookie } = options;
  const context = await browser.newContext({
    viewport,
    isMobile,
    hasTouch: isMobile,
    userAgent,
    extraHTTPHeaders: sessionCookie ? { Cookie: `pearlians_session=${sessionCookie}` } : {},
  });

  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const resourceSizes = { document: 0, script: 0, stylesheet: 0, font: 0, other: 0, total: 0 };
  page.on("response", async (res) => {
    try {
      const type = res.request().resourceType();
      const headers = res.headers();
      const length = parseInt(headers["content-length"] || "0", 10);
      if (length > 0) {
        resourceSizes.total += length;
        if (resourceSizes[type] !== undefined) resourceSizes[type] += length;
        else resourceSizes.other += length;
      }
    } catch {
      // response might be aborted or internal
    }
  });

  // Navigate
  const navStart = Date.now();
  await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
  const navDuration = Date.now() - navStart;

  // Extract in-browser Performance metrics
  const perfData = await page.evaluate(() => {
    const navEntries = performance.getEntriesByType("navigation");
    const nav = navEntries[0] || {};
    const paintEntries = performance.getEntriesByType("paint");
    const fcp = paintEntries.find((p) => p.name === "first-contentful-paint");

    return {
      ttfb: Math.round(nav.responseStart - nav.requestStart),
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
      loadTime: Math.round(nav.loadEventEnd - nav.startTime),
      fcp: fcp ? Math.round(fcp.startTime) : null,
    };
  });

  // Extract CLS
  const cls = await page.evaluate(() => {
    return new Promise((resolve) => {
      let clsValue = 0;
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
        resolve(Math.round(clsValue * 1000) / 1000);
      }, 500);
    });
  });

  // Axe Accessibility Audit
  let a11yViolations = [];
  try {
    const axeResults = await new AxeBuilder({ page }).analyze();
    a11yViolations = axeResults.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      nodesCount: v.nodes.length,
    }));
  } catch (err) {
    console.warn("Axe audit error:", err.message);
  }

  await context.close();

  return {
    name,
    url,
    device: isMobile ? "Mobile" : "Desktop",
    metrics: {
      ...perfData,
      cls,
      navDuration,
    },
    resources: resourceSizes,
    consoleErrors,
    a11yViolations,
  };
}

async function main() {
  const baseUrl = process.env.BASE_URL || "http://localhost:3000";
  console.log(`Starting Performance & Quality Audit against ${baseUrl}...`);

  // Verify server is up
  try {
    await fetch(baseUrl);
  } catch (err) {
    console.error(`ERROR: Target server at ${baseUrl} is unreachable. Ensure 'next start' is running.`);
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: true });

  // Generate dev admin token for styleguide
  let adminCookie = null;
  try {
    const tokenRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "DEV_ROLE", role: "ADMIN", email: "admin@example.com" }),
    });
    if (tokenRes.ok) {
      const setCookie = tokenRes.headers.get("set-cookie");
      if (setCookie) {
        const match = setCookie.match(/pearlians_session=([^;]+)/);
        if (match) adminCookie = match[1];
      }
    }
  } catch {
    // If not in dev mode, test without cookie
  }

  const audits = [
    {
      name: "Home Page (Desktop)",
      url: `${baseUrl}/`,
      isMobile: false,
      viewport: { width: 1280, height: 800 },
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0",
    },
    {
      name: "Home Page (Mobile)",
      url: `${baseUrl}/`,
      isMobile: true,
      viewport: { width: 375, height: 667 },
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
    },
    {
      name: "Genesis Style Guide (Desktop)",
      url: `${baseUrl}/admin/styleguide`,
      isMobile: false,
      viewport: { width: 1280, height: 800 },
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0",
      sessionCookie: adminCookie,
    },
    {
      name: "Genesis Style Guide (Mobile)",
      url: `${baseUrl}/admin/styleguide`,
      isMobile: true,
      viewport: { width: 375, height: 667 },
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
      sessionCookie: adminCookie,
    },
  ];

  const results = [];
  for (const audit of audits) {
    console.log(`Auditing ${audit.name}...`);
    const r = await measurePage(browser, audit);
    results.push(r);
  }

  await browser.close();

  console.log("\n================================================================================");
  console.log("             PAGE PERFORMANCE & CORE WEB VITALS AUDIT REPORT");
  console.log("================================================================================");
  for (const r of results) {
    console.log(`\n--- [${r.name}] ---`);
    console.log(`Device: ${r.device} | URL: ${r.url}`);
    console.log(`TTFB: ${r.metrics.ttfb} ms`);
    console.log(`First Contentful Paint (FCP): ${r.metrics.fcp} ms`);
    console.log(`DOM Content Loaded: ${r.metrics.domContentLoaded} ms`);
    console.log(`Load Event: ${r.metrics.loadTime} ms`);
    console.log(`Cumulative Layout Shift (CLS): ${r.metrics.cls} (Budget <= 0.10) -> ${r.metrics.cls <= 0.1 ? "PASS" : "FAIL"}`);
    console.log(`Transferred Assets: Total ${(r.resources.total / 1024).toFixed(1)} KB (JS: ${(r.resources.script / 1024).toFixed(1)} KB, CSS: ${(r.resources.stylesheet / 1024).toFixed(1)} KB, Fonts: ${(r.resources.font / 1024).toFixed(1)} KB)`);
    console.log(`Console Errors: ${r.consoleErrors.length}`);
    console.log(`Axe Accessibility Violations: ${r.a11yViolations.length}`);
    if (r.a11yViolations.length > 0) {
      r.a11yViolations.forEach((v) => console.log(`   - [${v.impact}] ${v.id}: ${v.description} (${v.nodesCount} nodes)`));
    }
  }
  console.log("\n================================================================================");
}

main().catch((err) => {
  console.error("Audit failed:", err);
  process.exit(1);
});
