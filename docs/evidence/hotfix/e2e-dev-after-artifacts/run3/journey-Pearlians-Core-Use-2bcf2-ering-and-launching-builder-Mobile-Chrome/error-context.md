# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: journey.spec.ts >> Pearlians Core User Journeys & Production Readiness >> 2. Curated packages page allows filtering and launching builder
- Location: tests\e2e\journey.spec.ts:20:7

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/plan/
Received string:  "http://localhost:3000/packages"
Timeout: 5000ms

Call log:
  - Expect "toHaveURL" with timeout 5000ms
    13 × locator resolved to <html lang="en" class="__variable_482ce5 __variable_855f89">…</html>
       - unexpected value "http://localhost:3000/packages"

```

```yaml
- banner:
  - link "PEARLIANS":
    - /url: /
  - navigation "Primary navigation":
    - link "Curated Journeys":
      - /url: /packages
    - link "Route Builder":
      - /url: /plan
    - link "Policies":
      - /url: /policies
    - 'button "Current theme: system. Click to switch theme."':
      - img
      - text: Toggle theme
    - link "Sign In / Portals":
      - /url: /auth/sign-in
      - img
      - text: Sign In / Portals
- main:
  - img
  - text: Master Crafted Sri Lanka Circuits
  - heading "Curated Sri Lanka Journeys" [level=1]
  - paragraph: Handcrafted luxury itineraries with dedicated chauffeur transport and handpicked boutique stays. Modify any route or build from scratch.
  - button "All Circuits"
  - button "Cultural Heritage"
  - button "Wildlife & Safari"
  - button "Classic First-Timer"
  - text: HERITAGE
  - img
  - text: 7 Days / 6 Nights
  - heading "7-Day Cultural Triangle & Hill Country" [level=2]
  - paragraph: Ascend the iconic Sigiriya Rock Citadel, explore the Sacred Temple of the Tooth in Kandy, and wind through misty Nuwara Eliya tea hills.
  - text: Featured Highlights
  - list:
    - listitem:
      - img
      - text: Sigiriya Fortress Sunrise
    - listitem:
      - img
      - text: Kandy Temple of the Tooth
    - listitem:
      - img
      - text: Scenic Hill Country Train
    - listitem:
      - img
      - text: Pure Ceylon Tea Factory Tasting
  - text: Live Calculated Price (2 Pax) $1,040 USD
  - button "Customize":
    - text: Customize
    - img
  - text: WILDLIFE
  - img
  - text: 10 Days / 9 Nights
  - heading "10-Day Wildlife Safari & Southern Coast" [level=2]
  - paragraph: Venture deep into Yala National Park for leopard tracking, ride the scenic mountain train, and unwind inside historic Galle Fort by the Indian Ocean.
  - text: Featured Highlights
  - list:
    - listitem:
      - img
      - text: Yala Leopard & Elephant Safari
    - listitem:
      - img
      - text: Ella Nine Arch Bridge
    - listitem:
      - img
      - text: Dutch Galle Fort Ramparts Walk
    - listitem:
      - img
      - text: Mirissa Coastal Whales
  - text: Live Calculated Price (2 Pax) $1,278 USD
  - button "Customize":
    - text: Customize
    - img
  - text: CLASSIC
  - img
  - text: 5 Days / 4 Nights
  - heading "5-Day Highlights of Sri Lanka" [level=2]
  - paragraph: The quintessential first-timer circuit connecting ancient royal kingdoms, cultural capitals, and pristine mountain valleys.
  - text: Featured Highlights
  - list:
    - listitem:
      - img
      - text: Dambulla Royal Cave Temple
    - listitem:
      - img
      - text: Sigiriya Lion Rock
    - listitem:
      - img
      - text: Royal Botanical Gardens Peradeniya
    - listitem:
      - img
      - text: Cultural Dance Performance
  - text: Live Calculated Price (2 Pax) $803 USD
  - button "Customize":
    - text: Customize
    - img
- contentinfo: Pearlians (Pvt) Ltd © 2026. SLTDA Registered Destination Management Operator.
- alert
```

# Test source

```ts
  1   | import { test, expect } from "@playwright/test";
  2   | 
  3   | test.describe("Pearlians Core User Journeys & Production Readiness", () => {
  4   |   test("1. Home page loads with brand motifs, headings, and primary navigation", async ({
  5   |     page,
  6   |   }) => {
  7   |     await page.goto("/");
  8   |     await expect(page).toHaveTitle(/Pearlians/i);
  9   |     await expect(page.locator("h1")).toContainText(
  10  |       "Craft your bespoke Sri Lanka journey with instant, honest pricing."
  11  |     );
  12  | 
  13  |     const buildLink = page.getByRole("link", { name: /Build Custom Tour/i });
  14  |     await expect(buildLink).toBeVisible();
  15  | 
  16  |     const packagesLink = page.getByRole("link", { name: /Explore Signature Journeys/i });
  17  |     await expect(packagesLink).toBeVisible();
  18  |   });
  19  | 
  20  |   test("2. Curated packages page allows filtering and launching builder", async ({
  21  |     page,
  22  |   }) => {
  23  |     await page.goto("/packages");
  24  |     // Wait for hydration: the SSR heading is visible before React attaches click handlers.
  25  |     await page.waitForLoadState("networkidle");
  26  |     await expect(page.locator("h1")).toContainText("Curated Sri Lanka Journeys");
  27  | 
  28  |     // Check presence of curated packages
  29  |     await expect(page.getByText("7-Day Cultural Triangle & Hill Country")).toBeVisible();
  30  |     await expect(page.getByText("10-Day Wildlife Safari & Southern Coast")).toBeVisible();
  31  | 
  32  |     // Click customize on the first package
  33  |     const customizeButtons = page.getByRole("button", { name: /^Customize/i });
  34  |     await customizeButtons.first().click();
  35  | 
  36  |     // Verify redirected to planner
> 37  |     await expect(page).toHaveURL(/\/plan/);
      |                        ^ Error: expect(page).toHaveURL(expected) failed
  38  |   });
  39  | 
  40  |   test("3. 5-Step Journey Builder calculates pricing and steps through to Review", async ({
  41  |     page,
  42  |   }) => {
  43  |     await page.goto("/plan");
  44  |     await expect(page.locator("h1")).toContainText("Who is traveling?");
  45  | 
  46  |     // Step 1: Add traveler
  47  |     const increaseAdultsBtn = page.getByRole("button", { name: "Increase adults" });
  48  |     await increaseAdultsBtn.click(); // 2 -> 3 adults
  49  | 
  50  |     // Step 1 -> Step 2
  51  |     await page.getByRole("button", { name: "Continue" }).click();
  52  |     await expect(page.locator("h1")).toContainText("Select Destination Stops");
  53  | 
  54  |     // Add Sigiriya & Kandy
  55  |     await page.getByRole("button", { name: /Sigiriya/i }).click();
  56  |     await page.getByRole("button", { name: /Kandy/i }).click();
  57  | 
  58  |     // Step 2 -> Step 3
  59  |     await page.getByRole("button", { name: "Continue" }).click();
  60  |     await expect(page.locator("h1")).toContainText("Attraction Packages");
  61  | 
  62  |     // Step 3 -> Step 4
  63  |     await page.getByRole("button", { name: "Continue" }).click();
  64  |     await expect(page.locator("h1")).toContainText("Stay & Ride Selection");
  65  | 
  66  |     // Step 4 -> Step 5
  67  |     await page.getByRole("button", { name: "Continue" }).click();
  68  |     await expect(page.locator("h1")).toContainText("Review Your Journey");
  69  | 
  70  |     // Verify checkout proceed link is active
  71  |     const proceedBtn = page.getByRole("link", { name: /Proceed to Checkout/i });
  72  |     await expect(proceedBtn).toBeVisible();
  73  |   });
  74  | 
  75  |   test("4. Checkout page validates consent, calculates totals, and books soft hold", async ({
  76  |     page,
  77  |   }) => {
  78  |     // A production build (NODE_ENV=production) fails closed on checkout by design: it requires the
  79  |     // Netlify client-IP header and the database rate-limit RPC (Supabase). Without a real database
  80  |     // this journey cannot complete, so it only runs against the dev server (E2E_SERVER=dev) and must
  81  |     // be verified against the staging deployment (OPEN_ITEMS OI-001). This skip is explicit, never silent.
  82  |     test.skip(
  83  |       process.env.E2E_SERVER !== "dev",
  84  |       "Checkout journey needs a database-backed production environment; run with E2E_SERVER=dev or on staging."
  85  |     );
  86  |     await page.goto("/checkout");
  87  |     // Wait for hydration before interacting (SSR markup is visible before handlers attach).
  88  |     await page.waitForLoadState("networkidle");
  89  |     await expect(page.locator("h1")).toContainText("Arrival & Stay Logistics");
  90  | 
  91  |     // Soft hold badge is visible
  92  |     await expect(page.getByText(/Soft Hold: 15:00 active/i)).toBeVisible();
  93  | 
  94  |     // Consent checkbox toggle
  95  |     const checkbox = page.getByRole("checkbox");
  96  |     await expect(checkbox).not.toBeChecked();
  97  | 
  98  |     const payButton = page.getByRole("button", { name: /^Pay \$[0-9]+ Now/i });
  99  |     await expect(payButton).toBeDisabled();
  100 | 
  101 |     // Check consent
  102 |     await checkbox.check();
  103 |     await expect(payButton).toBeEnabled();
  104 | 
  105 |     // Execute checkout
  106 |     await payButton.click();
  107 | 
  108 |     // Successful booking confirmation screen
  109 |     await expect(page.getByRole("heading", { name: "Booking Confirmed!" })).toBeVisible({
  110 |       timeout: 10000,
  111 |     });
  112 |     await expect(page.getByText(/PEARL-2026-/)).toBeVisible();
  113 |   });
  114 | 
  115 |   test("5. Policies page displays dynamic cancellation tiers and privacy disclosures", async ({
  116 |     page,
  117 |   }) => {
  118 |     await page.goto("/policies");
  119 |     await expect(page.locator("h1")).toContainText("Policies & Legal Terms");
  120 | 
  121 |     // Check cancellation tiers
  122 |     await expect(page.getByText("60+ Days Prior")).toBeVisible();
  123 |     await expect(page.getByText("95% Refund")).toBeVisible();
  124 |     await expect(page.getByText("0 to 14 Days Prior")).toBeVisible();
  125 |     await expect(page.getByText("0% Refund", { exact: true })).toBeVisible();
  126 | 
  127 |     // Check Privacy tab
  128 |     await page.getByRole("button", { name: "Privacy & Security" }).click();
  129 |     await expect(page.getByText(/AES-256-GCM Passport Encryption/i)).toBeVisible();
  130 |   });
  131 | 
  132 |   test("6. Voucher verification displays cryptographic RBAC masking", async ({ page }) => {
  133 |     await page.goto("/verify/PL-2026-8812");
  134 |     await expect(page.getByText("Cryptographically Verified Voucher")).toBeVisible();
  135 |     await expect(page.getByText("Ref: PL-2026-8812").first()).toBeVisible();
  136 | 
  137 |     // Public view hides hotel and financials
```