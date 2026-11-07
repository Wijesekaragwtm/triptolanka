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
    11 × locator resolved to <html lang="en" class="__variable_482ce5 __variable_855f89">…</html>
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
  24  |     await expect(page.locator("h1")).toContainText("Curated Sri Lanka Journeys");
  25  | 
  26  |     // Check presence of curated packages
  27  |     await expect(page.getByText("7-Day Cultural Triangle & Hill Country")).toBeVisible();
  28  |     await expect(page.getByText("10-Day Wildlife Safari & Southern Coast")).toBeVisible();
  29  | 
  30  |     // Click customize on the first package
  31  |     const customizeButtons = page.getByRole("button", { name: /^Customize/i });
  32  |     await customizeButtons.first().click();
  33  | 
  34  |     // Verify redirected to planner
> 35  |     await expect(page).toHaveURL(/\/plan/);
      |                        ^ Error: expect(page).toHaveURL(expected) failed
  36  |   });
  37  | 
  38  |   test("3. 5-Step Journey Builder calculates pricing and steps through to Review", async ({
  39  |     page,
  40  |   }) => {
  41  |     await page.goto("/plan");
  42  |     await expect(page.locator("h1")).toContainText("Who is traveling?");
  43  | 
  44  |     // Step 1: Add traveler
  45  |     const increaseAdultsBtn = page.getByRole("button", { name: "Increase adults" });
  46  |     await increaseAdultsBtn.click(); // 2 -> 3 adults
  47  | 
  48  |     // Step 1 -> Step 2
  49  |     await page.getByRole("button", { name: "Continue" }).click();
  50  |     await expect(page.locator("h1")).toContainText("Select Destination Stops");
  51  | 
  52  |     // Add Sigiriya & Kandy
  53  |     await page.getByRole("button", { name: /Sigiriya/i }).click();
  54  |     await page.getByRole("button", { name: /Kandy/i }).click();
  55  | 
  56  |     // Step 2 -> Step 3
  57  |     await page.getByRole("button", { name: "Continue" }).click();
  58  |     await expect(page.locator("h1")).toContainText("Attraction Packages");
  59  | 
  60  |     // Step 3 -> Step 4
  61  |     await page.getByRole("button", { name: "Continue" }).click();
  62  |     await expect(page.locator("h1")).toContainText("Stay & Ride Selection");
  63  | 
  64  |     // Step 4 -> Step 5
  65  |     await page.getByRole("button", { name: "Continue" }).click();
  66  |     await expect(page.locator("h1")).toContainText("Review Your Journey");
  67  | 
  68  |     // Verify checkout proceed link is active
  69  |     const proceedBtn = page.getByRole("link", { name: /Proceed to Checkout/i });
  70  |     await expect(proceedBtn).toBeVisible();
  71  |   });
  72  | 
  73  |   test("4. Checkout page validates consent, calculates totals, and books soft hold", async ({
  74  |     page,
  75  |   }) => {
  76  |     // A production build (NODE_ENV=production) fails closed on checkout by design: it requires the
  77  |     // Netlify client-IP header and the database rate-limit RPC (Supabase). Without a real database
  78  |     // this journey cannot complete, so it only runs against the dev server (E2E_SERVER=dev) and must
  79  |     // be verified against the staging deployment (OPEN_ITEMS OI-001). This skip is explicit, never silent.
  80  |     test.skip(
  81  |       process.env.E2E_SERVER !== "dev",
  82  |       "Checkout journey needs a database-backed production environment; run with E2E_SERVER=dev or on staging."
  83  |     );
  84  |     await page.goto("/checkout");
  85  |     await expect(page.locator("h1")).toContainText("Arrival & Stay Logistics");
  86  | 
  87  |     // Soft hold badge is visible
  88  |     await expect(page.getByText(/Soft Hold: 15:00 active/i)).toBeVisible();
  89  | 
  90  |     // Consent checkbox toggle
  91  |     const checkbox = page.getByRole("checkbox");
  92  |     await expect(checkbox).not.toBeChecked();
  93  | 
  94  |     const payButton = page.getByRole("button", { name: /^Pay \$[0-9]+ Now/i });
  95  |     await expect(payButton).toBeDisabled();
  96  | 
  97  |     // Check consent
  98  |     await checkbox.check();
  99  |     await expect(payButton).toBeEnabled();
  100 | 
  101 |     // Execute checkout
  102 |     await payButton.click();
  103 | 
  104 |     // Successful booking confirmation screen
  105 |     await expect(page.getByRole("heading", { name: "Booking Confirmed!" })).toBeVisible({
  106 |       timeout: 10000,
  107 |     });
  108 |     await expect(page.getByText(/PEARL-2026-/)).toBeVisible();
  109 |   });
  110 | 
  111 |   test("5. Policies page displays dynamic cancellation tiers and privacy disclosures", async ({
  112 |     page,
  113 |   }) => {
  114 |     await page.goto("/policies");
  115 |     await expect(page.locator("h1")).toContainText("Policies & Legal Terms");
  116 | 
  117 |     // Check cancellation tiers
  118 |     await expect(page.getByText("60+ Days Prior")).toBeVisible();
  119 |     await expect(page.getByText("95% Refund")).toBeVisible();
  120 |     await expect(page.getByText("0 to 14 Days Prior")).toBeVisible();
  121 |     await expect(page.getByText("0% Refund", { exact: true })).toBeVisible();
  122 | 
  123 |     // Check Privacy tab
  124 |     await page.getByRole("button", { name: "Privacy & Security" }).click();
  125 |     await expect(page.getByText(/AES-256-GCM Passport Encryption/i)).toBeVisible();
  126 |   });
  127 | 
  128 |   test("6. Voucher verification displays cryptographic RBAC masking", async ({ page }) => {
  129 |     await page.goto("/verify/PL-2026-8812");
  130 |     await expect(page.getByText("Cryptographically Verified Voucher")).toBeVisible();
  131 |     await expect(page.getByText("Ref: PL-2026-8812").first()).toBeVisible();
  132 | 
  133 |     // Public view hides hotel and financials
  134 |     await expect(page.getByText("Hotel details masked for this role")).toBeVisible();
  135 |     await expect(page.getByText("Pricing & financials strictly hidden")).toBeVisible();
```