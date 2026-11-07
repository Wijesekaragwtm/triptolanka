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
  - button "Recomputing Server Totals & Locking Inventory..." [disabled]:
    - img
    - text: Recomputing Server Totals & Locking Inventory...
- alert
```

# Test source

```ts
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
> 105 |     await expect(page.getByRole("heading", { name: "Booking Confirmed!" })).toBeVisible({
      |                                                                             ^ Error: expect(locator).toBeVisible() failed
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
  136 | 
  137 |     // Switch to Hotel Owner role
  138 |     await page.getByRole("button", { name: "Hotel" }).click();
  139 |     await expect(page.getByText("Deluxe Forest Pavilion (2 Rooms)")).toBeVisible();
  140 |     await expect(page.getByText("Pricing & financials strictly hidden")).toBeVisible();
  141 | 
  142 |     // Switch to Admin role
  143 |     await page.getByRole("button", { name: "Admin" }).click();
  144 |     await expect(page.getByText("Total Paid: $1450 USD")).toBeVisible();
  145 |   });
  146 | });
  147 | 
  148 | 
```