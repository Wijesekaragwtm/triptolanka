# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: journey.spec.ts >> Pearlians Core User Journeys & Production Readiness >> 4. Checkout page validates consent, calculates totals, and books soft hold
- Location: tests\e2e\journey.spec.ts:73:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: 'Booking Confirmed!' })
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: 'Booking Confirmed!' }) with timeout 10000ms
  - waiting for getByRole('heading', { name: 'Booking Confirmed!' })

```

```yaml
- banner:
  - link "Back to journey builder":
    - /url: /plan
    - img
  - text: Checkout & Logistics (Stage 3)
  - combobox "Checkout Currency":
    - option "USD" [selected]
    - option "LKR"
    - option "EUR"
    - option "GBP"
    - option "AUD"
    - option "INR"
  - img
  - text: "Soft Hold: 15:00 active"
- main:
  - alert: Server checkout validation failed.
  - heading "Arrival & Stay Logistics" [level=1]
  - text: Pickup Option
  - combobox "Pickup Option":
    - option "Bandaranaike Airport (BIA)" [selected]
    - option "Local Colombo/Negombo Hotel"
  - text: Hotel Address (if applicable)
  - textbox "Hotel Address (if applicable)":
    - /placeholder: Hotel name and address
  - text: Large Suitcases
  - spinbutton "Large Suitcases": "2"
  - text: Cabin Bags
  - spinbutton "Cabin Bags": "2"
  - text: Special Occasion
  - combobox "Special Occasion":
    - option "None" [selected]
    - option "Honeymoon"
    - option "Wedding Anniversary"
    - option "Birthday Celebration"
  - img
  - text: "Intelligent Bedding Allocation: 1 Double Room(s) automatically assigned for your party of 2. Auto Computed (OSC-5)"
  - heading "Primary Guest Information" [level=2]
  - img
  - text: WhatsApp OTP Verified Full Legal Name
  - textbox "e.g. Marcus Vance": Marcus Vance
  - text: WhatsApp Mobile (with Country Code)
  - textbox "+44 7700 900077"
  - text: Country of Residence
  - textbox "United Kingdom"
  - text: Passport / Residency Tier Foreign Passport Holder Arrival Flight Number (UL, EK, QR)
  - textbox "e.g. UL 504": UL 504
  - text: Estimated Arrival Time
  - textbox: 08:15
  - heading "Select Payment Plan" [level=2]
  - button "30% Advance Deposit Most Popular Pay $27 USD now to confirm your driver & rooms. Settle remaining $63 USD 30 days before start.":
    - text: 30% Advance Deposit Most Popular
    - paragraph: Pay $27 USD now to confirm your driver & rooms. Settle remaining $63 USD 30 days before start.
  - button "100% Upfront Payment Save 5% Extra Pay in full today to enjoy a sequential 5% upfront discount and instant gap-free commercial tax invoice.":
    - text: 100% Upfront Payment Save 5% Extra
    - paragraph: Pay in full today to enjoy a sequential 5% upfront discount and instant gap-free commercial tax invoice.
  - heading "Payment Method" [level=2]
  - button "Credit/Debit Card":
    - img
    - text: Credit/Debit Card
  - button "SWIFT Wire Transfer":
    - img
    - text: SWIFT Wire Transfer
  - button "Split With Friends":
    - img
    - text: Split With Friends
  - checkbox "I accept the Terms of Service, Privacy Policy, and the active Tiered Cancellation Policy." [checked]
  - text: I accept the
  - link "Terms of Service":
    - /url: /policies
  - text: ","
  - link "Privacy Policy":
    - /url: /policies
  - text: ", and the active"
  - link "Tiered Cancellation Policy":
    - /url: /policies
  - text: .
  - button "Pay $27 Now ($27 USD)":
    - img
    - text: Pay $27 Now ($27 USD)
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
  35  |     await expect(page).toHaveURL(/\/plan/);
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
  76  |     await page.goto("/checkout");
  77  |     await expect(page.locator("h1")).toContainText("Arrival & Stay Logistics");
  78  | 
  79  |     // Soft hold badge is visible
  80  |     await expect(page.getByText(/Soft Hold: 15:00 active/i)).toBeVisible();
  81  | 
  82  |     // Consent checkbox toggle
  83  |     const checkbox = page.getByRole("checkbox");
  84  |     await expect(checkbox).not.toBeChecked();
  85  | 
  86  |     const payButton = page.getByRole("button", { name: /^Pay \$[0-9]+ Now/i });
  87  |     await expect(payButton).toBeDisabled();
  88  | 
  89  |     // Check consent
  90  |     await checkbox.check();
  91  |     await expect(payButton).toBeEnabled();
  92  | 
  93  |     // Execute checkout
  94  |     await payButton.click();
  95  | 
  96  |     // Successful booking confirmation screen
> 97  |     await expect(page.getByRole("heading", { name: "Booking Confirmed!" })).toBeVisible({
      |                                                                             ^ Error: expect(locator).toBeVisible() failed
  98  |       timeout: 10000,
  99  |     });
  100 |     await expect(page.getByText(/PEARL-2026-/)).toBeVisible();
  101 |   });
  102 | 
  103 |   test("5. Policies page displays dynamic cancellation tiers and privacy disclosures", async ({
  104 |     page,
  105 |   }) => {
  106 |     await page.goto("/policies");
  107 |     await expect(page.locator("h1")).toContainText("Policies & Legal Terms");
  108 | 
  109 |     // Check cancellation tiers
  110 |     await expect(page.getByText("60+ Days Prior")).toBeVisible();
  111 |     await expect(page.getByText("95% Refund")).toBeVisible();
  112 |     await expect(page.getByText("0 to 14 Days Prior")).toBeVisible();
  113 |     await expect(page.getByText("0% Refund", { exact: true })).toBeVisible();
  114 | 
  115 |     // Check Privacy tab
  116 |     await page.getByRole("button", { name: "Privacy & Security" }).click();
  117 |     await expect(page.getByText(/AES-256-GCM Passport Encryption/i)).toBeVisible();
  118 |   });
  119 | 
  120 |   test("6. Voucher verification displays cryptographic RBAC masking", async ({ page }) => {
  121 |     await page.goto("/verify/PL-2026-8812");
  122 |     await expect(page.getByText("Cryptographically Verified Voucher")).toBeVisible();
  123 |     await expect(page.getByText("Ref: PL-2026-8812").first()).toBeVisible();
  124 | 
  125 |     // Public view hides hotel and financials
  126 |     await expect(page.getByText("Hotel details masked for this role")).toBeVisible();
  127 |     await expect(page.getByText("Pricing & financials strictly hidden")).toBeVisible();
  128 | 
  129 |     // Switch to Hotel Owner role
  130 |     await page.getByRole("button", { name: "Hotel" }).click();
  131 |     await expect(page.getByText("Deluxe Forest Pavilion (2 Rooms)")).toBeVisible();
  132 |     await expect(page.getByText("Pricing & financials strictly hidden")).toBeVisible();
  133 | 
  134 |     // Switch to Admin role
  135 |     await page.getByRole("button", { name: "Admin" }).click();
  136 |     await expect(page.getByText("Total Paid: $1450 USD")).toBeVisible();
  137 |   });
  138 | });
  139 | 
  140 | 
```