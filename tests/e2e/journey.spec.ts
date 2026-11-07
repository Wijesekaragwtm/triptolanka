import { test, expect } from "@playwright/test";

test.describe("Pearlians Core User Journeys & Production Readiness", () => {
  test("1. Home page loads with brand motifs, headings, and primary navigation", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Pearlians/i);
    await expect(page.locator("h1")).toContainText(
      "Craft your bespoke Sri Lanka journey with instant, honest pricing."
    );

    const buildLink = page.getByRole("link", { name: /Build Custom Tour/i });
    await expect(buildLink).toBeVisible();

    const packagesLink = page.getByRole("link", { name: /Explore Signature Journeys/i });
    await expect(packagesLink).toBeVisible();
  });

  test("2. Curated packages page allows filtering and launching builder", async ({
    page,
  }) => {
    await page.goto("/packages");
    // Wait for hydration: the SSR heading is visible before React attaches click handlers.
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Curated Sri Lanka Journeys");

    // Check presence of curated packages
    await expect(page.getByText("7-Day Cultural Triangle & Hill Country")).toBeVisible();
    await expect(page.getByText("10-Day Wildlife Safari & Southern Coast")).toBeVisible();

    // Click customize on the first package
    const customizeButtons = page.getByRole("button", { name: /^Customize/i });
    await customizeButtons.first().click();

    // Verify redirected to planner
    // Dev server compiles /plan on first navigation (slow on a cold server); production build is instant.
    await expect(page).toHaveURL(/\/plan/, { timeout: 30000 });
  });

  test("3. 5-Step Journey Builder calculates pricing and steps through to Review", async ({
    page,
  }) => {
    await page.goto("/plan");
    await expect(page.locator("h1")).toContainText("Who is traveling?");

    // Step 1: Add traveler
    const increaseAdultsBtn = page.getByRole("button", { name: "Increase adults" });
    await increaseAdultsBtn.click(); // 2 -> 3 adults

    // Step 1 -> Step 2
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("h1")).toContainText("Select Destination Stops");

    // Add Sigiriya & Kandy
    await page.getByRole("button", { name: /Sigiriya/i }).click();
    await page.getByRole("button", { name: /Kandy/i }).click();

    // Step 2 -> Step 3
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("h1")).toContainText("Attraction Packages");

    // Step 3 -> Step 4
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("h1")).toContainText("Stay & Ride Selection");

    // Step 4 -> Step 5
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("h1")).toContainText("Review Your Journey");

    // Verify checkout proceed link is active
    const proceedBtn = page.getByRole("link", { name: /Proceed to Checkout/i });
    await expect(proceedBtn).toBeVisible();
  });

  test("4. Checkout page validates consent, calculates totals, and books soft hold", async ({
    page,
  }) => {
    // A production build (NODE_ENV=production) fails closed on checkout by design: it requires the
    // Netlify client-IP header and the database rate-limit RPC (Supabase). Without a real database
    // this journey cannot complete, so it only runs against the dev server (E2E_SERVER=dev) and must
    // be verified against the staging deployment (OPEN_ITEMS OI-001). This skip is explicit, never silent.
    test.skip(
      process.env.E2E_SERVER !== "dev",
      "Checkout journey needs a database-backed production environment; run with E2E_SERVER=dev or on staging."
    );
    await page.goto("/checkout");
    // Wait for hydration before interacting (SSR markup is visible before handlers attach).
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Arrival & Stay Logistics");

    // Soft hold badge is visible
    await expect(page.getByText(/Soft Hold: 15:00 active/i)).toBeVisible();

    // Consent checkbox toggle
    const checkbox = page.getByRole("checkbox");
    await expect(checkbox).not.toBeChecked();

    const payButton = page.getByRole("button", { name: /^Pay \$[0-9]+ Now/i });
    await expect(payButton).toBeDisabled();

    // Check consent
    await checkbox.check();
    await expect(payButton).toBeEnabled();

    // Execute checkout
    await payButton.click();

    // Successful booking confirmation screen
    await expect(page.getByRole("heading", { name: "Booking Confirmed!" })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/PEARL-2026-/)).toBeVisible();
  });

  test("5. Policies page displays dynamic cancellation tiers and privacy disclosures", async ({
    page,
  }) => {
    await page.goto("/policies");
    await expect(page.locator("h1")).toContainText("Policies & Legal Terms");

    // Check cancellation tiers
    await expect(page.getByText("60+ Days Prior")).toBeVisible();
    await expect(page.getByText("95% Refund")).toBeVisible();
    await expect(page.getByText("0 to 14 Days Prior")).toBeVisible();
    await expect(page.getByText("0% Refund", { exact: true })).toBeVisible();

    // Check Privacy tab
    await page.getByRole("button", { name: "Privacy & Security" }).click();
    await expect(page.getByText(/AES-256-GCM Passport Encryption/i)).toBeVisible();
  });

  test("6. Voucher verification displays cryptographic RBAC masking", async ({ page }) => {
    await page.goto("/verify/PL-2026-8812");
    await expect(page.getByText("Cryptographically Verified Voucher")).toBeVisible();
    await expect(page.getByText("Ref: PL-2026-8812").first()).toBeVisible();

    // Public view hides hotel and financials
    await expect(page.getByText("Hotel details masked for this role")).toBeVisible();
    await expect(page.getByText("Pricing & financials strictly hidden")).toBeVisible();

    // Switch to Hotel Owner role
    await page.getByRole("button", { name: "Hotel" }).click();
    await expect(page.getByText("Deluxe Forest Pavilion (2 Rooms)")).toBeVisible();
    await expect(page.getByText("Pricing & financials strictly hidden")).toBeVisible();

    // Switch to Admin role
    await page.getByRole("button", { name: "Admin" }).click();
    await expect(page.getByText("Total Paid: $1450 USD")).toBeVisible();
  });
});

