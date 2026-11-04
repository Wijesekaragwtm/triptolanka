const { chromium } = require("@playwright/test");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

function signToken(payload, secret = "dev_session_hmac_secret_32bytes_pearlians!") {
  const full = { ...payload, exp: Math.floor(Date.now() / 1000) + 7 * 86400 };
  const b64 = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(b64).digest("hex");
  return b64 + "." + sig;
}

const ROLES = {
  GUEST: null,
  ADMIN: signToken({
    userId: "usr-admin-001",
    email: "admin@pearlians.com",
    name: "Nalin Perera (Admin)",
    role: "ADMIN",
    status: "ACTIVE",
  }),
  WEBSITE_MANAGER: signToken({
    userId: "usr-manager-001",
    email: "ops@pearlians.com",
    name: "Dilani Silva (Website Manager)",
    role: "WEBSITE_MANAGER",
    status: "ACTIVE",
  }),
  CUSTOMER: signToken({
    userId: "usr-customer-001",
    email: "marcus.vance@example.com",
    name: "Marcus Vance",
    role: "CUSTOMER",
    status: "ACTIVE",
  }),
  HOTEL_OWNER: signToken({
    userId: "usr-hotel-001",
    email: "reservations@heritance.lk",
    name: "Heritance Kandalama Manager",
    role: "HOTEL_OWNER",
    status: "ACTIVE",
    linkedHotelId: "hotel-sigiriya-001",
  }),
  VEHICLE_OWNER: signToken({
    userId: "usr-chauffeur-001",
    email: "chaminda.chauffeur@example.com",
    name: "Chaminda Silva",
    role: "VEHICLE_OWNER",
    status: "ACTIVE",
    linkedVehicleId: "veh-van-001",
  }),
};

const ROUTES = [
  { path: "/", name: "home", role: "GUEST" },
  { path: "/packages", name: "packages", role: "GUEST" },
  { path: "/plan", name: "plan", role: "GUEST" },
  { path: "/checkout", name: "checkout", role: "GUEST" },
  { path: "/policies", name: "policies", role: "GUEST" },
  { path: "/auth/sign-in", name: "sign-in", role: "GUEST" },
  { path: "/verify/PL-2026-8812", name: "verify-voucher", role: "GUEST" },
  { path: "/admin", name: "admin-command-center", role: "ADMIN" },
  { path: "/admin/catalog/destinations", name: "admin-catalog-destinations", role: "ADMIN" },
  { path: "/admin/settings/cancellation-policy", name: "admin-settings-cancellation", role: "ADMIN" },
  { path: "/partner/hotel", name: "partner-hotel", role: "HOTEL_OWNER" },
  { path: "/partner/vehicle", name: "partner-vehicle", role: "VEHICLE_OWNER" },
  { path: "/account/tours/tour-demo-001", name: "customer-tour-hub", role: "CUSTOMER" },
  { path: "/account/tours/tour-demo-001/feedback", name: "customer-feedback", role: "CUSTOMER" },
];

const VIEWPORTS = [
  { width: 360, height: 780, name: "360px" },
  { width: 768, height: 1024, name: "768px" },
  { width: 1280, height: 800, name: "1280px" },
];

const OUTPUT_DIR = path.resolve(__dirname, "../docs/evidence/baseline");
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  console.log("Starting baseline capture...");

  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1,
        });

        if (route.role && ROLES[route.role]) {
          await context.addCookies([
            {
              name: "pearlians_session",
              value: ROLES[route.role],
              domain: "localhost",
              path: "/",
              httpOnly: true,
              sameSite: "Lax",
            },
          ]);
        }

        const page = await context.newPage();
        const url = `http://localhost:3000${route.path}`;
        try {
          await page.goto(url, { waitUntil: "networkidle", timeout: 15000 });
          if (theme === "dark") {
            await page.evaluate(() => {
              document.documentElement.classList.add("dark");
            });
            await page.waitForTimeout(200);
          }
          const filename = `${route.name}_${route.role}_${vp.name}_${theme}.png`;
          const filePath = path.join(OUTPUT_DIR, filename);
          await page.screenshot({ path: filePath, fullPage: false });
          console.log(`Saved: ${filename}`);
        } catch (err) {
          console.error(`Failed ${route.name} (${theme}, ${vp.name}):`, err.message);
        } finally {
          await context.close();
        }
      }
    }
  }

  await browser.close();
  console.log("Baseline capture complete!");
}

run().catch((e) => {
  console.error("Run error:", e);
  process.exit(1);
});
