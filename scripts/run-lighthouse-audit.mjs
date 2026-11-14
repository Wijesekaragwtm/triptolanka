import fs from "fs";
import path from "path";
import http from "http";
import { chromium } from "playwright";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";

const OUTPUT_DIR = path.resolve(process.cwd(), "docs/evidence/prod-readiness/lighthouse");
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const TARGET_ROUTES = [
  { name: "home", path: "/" },
  { name: "plan", path: "/plan" },
  { name: "packages", path: "/packages" },
  { name: "gallery", path: "/gallery" },
];

function waitForPort(port, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tryConnect = () => {
      const req = http.get(`http://localhost:${port}/api/health`, (res) => {
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timeout waiting for localhost:${port}`));
        } else {
          setTimeout(tryConnect, 500);
        }
      });
      req.end();
    };
    tryConnect();
  });
}

async function runLighthouseOnRoute(chromePort, url, formFactor) {
  const flags = {
    port: chromePort,
    output: "json",
    logLevel: "error",
    formFactor: formFactor, // 'mobile' | 'desktop'
    screenEmulation:
      formFactor === "desktop"
        ? {
            mobile: false,
            width: 1350,
            height: 940,
            deviceScaleFactor: 1,
            disabled: false,
          }
        : {
            mobile: true,
            width: 375,
            height: 667,
            deviceScaleFactor: 2,
            disabled: false,
          },
    throttlingMethod: "provided",
    throttling: {
      rttMs: 40,
      throughputKbps: 10240,
      cpuSlowdownMultiplier: 1,
      requestLatencyMs: 0,
      downloadThroughputKbps: 0,
      uploadThroughputKbps: 0,
    },
    onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
  };

  const runnerResult = await lighthouse(url, flags);
  return runnerResult;
}

async function main() {
  console.log("Waiting for Next.js production server on port 3000...");
  await waitForPort(3000);
  console.log("Next.js server is up!");

  const chromePath = chromium.executablePath();
  console.log("Using Chromium binary from Playwright:", chromePath);

  console.log("Launching headless Chrome for Lighthouse...");
  const chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags: ["--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });
  console.log(`Chrome launched on debug port: ${chrome.port}`);

  const summary = [];

  try {
    for (const route of TARGET_ROUTES) {
      for (const formFactor of ["mobile", "desktop"]) {
        const fullUrl = `http://localhost:3000${route.path}`;
        console.log(`Auditing [${formFactor.toUpperCase()}] ${route.path} ...`);

        const result = await runLighthouseOnRoute(chrome.port, fullUrl, formFactor);
        const lhr = result.lhr;

        const perfScore = Math.round((lhr.categories.performance?.score || 0) * 100);
        const a11yScore = Math.round((lhr.categories.accessibility?.score || 0) * 100);
        const bpScore = Math.round((lhr.categories["best-practices"]?.score || 0) * 100);
        const seoScore = Math.round((lhr.categories.seo?.score || 0) * 100);

        const lcpAudit = lhr.audits["largest-contentful-paint"];
        const lcpMs = Math.round(lcpAudit?.numericValue || 0);
        const clsAudit = lhr.audits["cumulative-layout-shift"];
        const clsValue = Number((clsAudit?.numericValue || 0).toFixed(3));
        const totalByteAudit = lhr.audits["total-byte-weight"];
        const totalBytes = totalByteAudit?.numericValue || 0;

        const fileName = `${route.name}-${formFactor}.json`;
        const outFilePath = path.join(OUTPUT_DIR, fileName);
        fs.writeFileSync(outFilePath, JSON.stringify(lhr, null, 2), "utf-8");

        summary.push({
          route: route.path,
          formFactor,
          performance: perfScore,
          accessibility: a11yScore,
          bestPractices: bpScore,
          seo: seoScore,
          lcpMs,
          cls: clsValue,
          totalBytes,
          totalKb: (totalBytes / 1024).toFixed(1) + " KB",
          reportFile: fileName,
        });

        console.log(
          `  -> Perf: ${perfScore} | A11y: ${a11yScore} | BP: ${bpScore} | SEO: ${seoScore} | LCP: ${lcpMs}ms | CLS: ${clsValue} | Total: ${(totalBytes / 1024).toFixed(1)} KB`
        );
      }
    }
  } finally {
    console.log("Killing Chrome...");
    await chrome.kill();
  }

  console.log("\n=================== LIGHTHOUSE AUDIT SUMMARY ===================");
  console.table(summary);

  const summaryPath = path.join(OUTPUT_DIR, "summary.json");
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), "utf-8");
  console.log(`Saved summary to ${summaryPath}`);
}

main().catch((err) => {
  console.error("Lighthouse audit failed:", err);
  process.exit(1);
});
