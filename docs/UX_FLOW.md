# PEARLIANS: UX FLOW SPECIFICATION

Companion to `PEARLIANS_BUILD_BLUEPRINT.md` and `pearlians_technical_logical_system_scope.md` (THE SPEC).
Purpose: define every user journey, decision, state and message so the agent builds a clear, fast, trustworthy booking experience.
Visual style, tokens and components are in Blueprint Section 8. This file defines behavior and flow, not pixels.

---

## 0. CONVENTIONS

- **Flow IDs** `F1` to `F15`. **Screen IDs** `S01` and up (inventory in Section 5).
- **Requirement IDs** in brackets, for example `[PRICE-01]`, point to the coverage matrix in Blueprint Section 2. A bracket with only a number, for example `[4.3]`, points to that section of the Blueprint.
- Each flow lists: Goal, Entry points, Preconditions, Steps, Decisions and branches, Success result, Failure and edge handling, Data saved, Analytics events.
- "Server decides" means the screen only displays what the server returned. The browser never decides price, availability, permissions or payment success.
- Words in `{braces}` are values filled from the database (policy tiers, prices, dates, names).

## 1. GLOBAL UX RULES (APPLY TO EVERY SCREEN)

1. **No dead ends.** Every error or empty state shows what happened, why, and one clear next action.
2. **Never lose work.** Builder state autosaves locally on every change. If the visitor is logged in it also saves to the server as a DRAFT tour. Sign-in, sign-up, OTP, payment redirects and refreshes must restore the exact state [FLOW-03].
3. **Price is always visible and always honest.** The live price chip shows the total in the selected currency. Tapping it opens the full breakdown. Non-USD amounts carry the "approximately" sign until checkout, where the exact charge currency and amount are shown before paying [4.4].
4. **Currency and language persistence.** Chosen currency saves to the profile if logged in, otherwise to a cookie. It survives every page. Default is detected from locale, never forced.
5. **Progressive disclosure.** Ask for the minimum at each step: configuration needs no account; checkout asks only logistics; passport data is requested only after payment [FLOW-01, FLOW-13].
6. **One primary action per screen**, always in the same place (bottom of the thumb zone on mobile).
7. **Blockers are explained, never silent.** A disabled "Continue" always shows the reason right next to it, with a one-tap fix when one exists (more vehicles, bigger room, add a stopover) [CAP-04, CAP-06, ROUTE-08].
8. **Server confirmation language.** After payment say "We are confirming your booking" until the verified webhook arrives, then "Booking confirmed". Never claim confirmed from the browser redirect alone [OPS-01].
9. **Time handling.** All dates are calendar dates in Sri Lanka time. Show the tour's local dates; show deadlines with their time zone label.
10. **Loading.** Skeletons within 100 ms, never blank screens. Pricing shows a subtle "updating" state, never a frozen old number presented as current.
11. **Offline.** A confirmed tour opens offline (itinerary, voucher QR, emergency numbers, driver and hotel details). Actions that need a connection show "Will send when you are back online" where queued (SOS, milestones) and are clearly disabled otherwise [SYS-13].
12. **Trust moments** appear at decision points: cancellation tiers at Review and Checkout, secure-payment note at payment, response time near contact.
13. **Honesty rules.** No fake scarcity, fake timers or invented reviews. Scarcity text appears only when `room_inventory` or fleet data truly shows it.
14. **Accessibility.** Keyboard completes every flow. Price changes are announced politely. Errors are linked to their fields. Touch targets at least 44 px [8.6].
15. **Tone of voice.** Warm, clear, calm. Short sentences. Plain words. No jargon like "payment_status". Say "Deposit paid" not "DEPOSIT_PAID".

## 2. SITE MAP AND ACCESS

```mermaid
flowchart TD
  Home["Home"] --> Dest["Destinations"]
  Home --> Pack["Ready-made journeys"]
  Home --> Guides["Guides"]
  Home --> Plan["Plan: journey builder"]
  Dest --> DestD["Destination detail"]
  DestD --> Attr["Attraction detail"]
  Pack --> PackD["Journey detail"]
  Guides --> GuideD["Guide article"]
  DestD --> Plan
  Attr --> Plan
  PackD --> Plan
  GuideD --> Plan
  Plan --> Checkout["Checkout"]
  Checkout --> Pay["Payment"]
  Pay --> Result["Booking confirmed"]
  Result --> Account["My tours"]
  Home --> Lookup["Find my booking"]
  Lookup --> Account
  Account --> Tour["Tour detail"]
  Tour --> Manifest["Traveler details checklist"]
  Tour --> Changes["Change or cancel"]
  Tour --> Voucher["QR voucher"]
  Tour --> Safety["SOS"]
  Tour --> After["Review, tip, referral"]
```

| Area | Who | Notes |
|---|---|---|
| Public site, builder | Anyone | No account needed to configure and see the price |
| Checkout | Signed-in user | Auth gate appears here, not earlier [FLOW-04] |
| Split-pay link, booking lookup, QR voucher view | Anyone with a valid token | Token links, no account [FLOW-08] |
| `/account/*` | CUSTOMER | Own data only |
| `/partner/hotel/*` | HOTEL_OWNER (approved) | Masked data only |
| `/partner/vehicle/*` | VEHICLE_OWNER (approved) | Masked data only |
| `/admin/*` | ADMIN, WEBSITE_MANAGER | Per-role menu; MFA required |
| `/verify/{ref}` | Anyone; full detail for authorized roles | [5.5] |

## 3. MASTER JOURNEY (ALL FOUR PHASES)

```mermaid
flowchart LR
  A["Discover"] --> B["Build journey"]
  B --> C["Save or share draft"]
  C --> D["Sign in or sign up"]
  D --> E["Checkout details"]
  E --> F["Pay deposit or full"]
  F --> G["Booking confirmed"]
  G --> H["Traveler details and flights"]
  H --> I["Pay balance"]
  I --> J["Pre-arrival reminders"]
  J --> K["Tour in progress"]
  K --> L["Tour completed"]
  L --> M["Review, tip, referral"]
  M --> B
```

Phase mapping [SYS-01]: Phase 1 pre-booking validation = A to C; Phase 2 checkout, payment and dispatch = D to G; Phase 3 pre-arrival and mid-tour = H to K; Phase 4 post-tour = L to M.

---

## 4. FLOWS

Flows F1 to F15 follow. Each is complete on its own.

## F1. DISCOVERY AND LANDING

**Goal:** a first-time visitor understands what TripToLanka offers within 5 seconds and starts building a journey.
**Entry points:** search engines (destination, guide, itinerary pages), social links, WhatsApp shared drafts, referral links, direct.
**Steps**
1. Visitor lands on Home or any content page.
2. Sees one headline, one sentence, one primary action "Build your Sri Lanka journey".
3. Can instead open a ready-made journey, a destination or a guide.
4. Every content page ends with "Add to my journey" or "Start with this journey", which loads the builder pre-filled.
**Branches**
- Arrives via referral link `?ref=CODE`: code is stored in the session and shown as "{giver} invited you: {amount} off your first journey" at the builder Review step and checkout; not claimed until eligible [4.7].
- Arrives via shared draft link: go to F3 (open shared draft).
- Currency or language not detected: default to USD and English, remember any later choice.
**Success:** builder opens with the chosen starting point.
**Edge handling:** unknown URL shows a friendly 404 with search, popular destinations and the builder button. Removed content returns 410 or a redirect to the nearest page.
**Events:** `page_view`, `package_selected`, `builder_started` (with source).

## F2. JOURNEY BUILDER (THE SIGNATURE FLOW)

**Goal:** a visitor creates a valid, priced itinerary in about one minute with no account.
**Preconditions:** none. The builder works anonymously.
**Layout behavior:** desktop = map plus step panel side by side; mobile = map header plus bottom sheet. A step indicator shows 5 steps and lets the visitor jump back. The live price chip sits in a fixed spot on every step.

```mermaid
flowchart TD
  S1["Step 1 Travelers"] --> S2["Step 2 Places"]
  S2 --> S3["Step 3 Experiences"]
  S3 --> S4["Step 4 Stay and Ride"]
  S4 --> S5["Step 5 Review"]
  S5 --> Chk{"Any blocker?"}
  Chk -- "Yes" --> Fix["Show reason and one-tap fix"]
  Fix --> S4
  Chk -- "No" --> Go["Continue to checkout"]
  S5 --> Save["Save draft"]
  S5 --> Share["Share link"]
```

**Step 1: Travelers**
- Adults (12+), Children (6 to 11.99) each with an age field, Infants (under 6), residency tier (Foreign, SAARC, Sri Lankan with NIC) with a short explanation of why it matters (park fees) [CAP-01, FLOW-01].
- Changing a child's age may move them between brackets; the screen shows the bracket label immediately.
- Pickup mode choice (airport or a local hotel) and drop-off mode are asked here as simple toggles because they change the route; details such as the hotel address come at checkout [ROUTE-07].

**Step 2: Places**
- Visitor taps destinations on the map or list. Selected stops appear in a timeline automatically sorted by `route_order_index` [ROUTE-01].
- Suggestions: "Popular next stops near your route" using the proximity rule [ROUTE-02].
- Each added stop instantly shows: nights, transit time and distance from the previous stop.
- Fatigue warning: if any leg exceeds 5 hours or 200 km, an inline banner says so and offers "Add {stopover} on the way" [ROUTE-08].
- Removing a stop re-sorts and recalculates silently, with an "Undo" toast.

**Step 3: Experiences**
- For each stop, attraction cards with packages, duration, time slot (dawn, afternoon, full day, flexible) and price per adult and child.
- Selecting packages updates the stop's days using the 8-hour rule; the timeline shows the new dates [ROUTE-05, ROUTE-06].
- Clear notes: best months, dress code, monsoon advisory, jeep and permit information.
- If a chosen safari may be closed (park closure flag), show a calm advisory, not an error.

**Step 4: Stay and Ride**
- Per stop: hotel choice (or "I will arrange my own"), room type, room quantity, bedding preference summary, meal plan (BB, HB, FB).
- Vehicle: one vehicle for the whole tour (default) or per stop; type and quantity; "I will arrange my own" option [PRICE-02].
- Capacity feedback is live: "Seats: 6 needed, 5 provided" with the fix "Use 2 vehicles" or "Choose a larger vehicle". Same for rooms: "Beds: 4 needed, 3 provided" with "Add 1 room" or "Choose a bigger room" [CAP-04, CAP-06].
- Rooms and vehicles flagged unavailable for the dates (if a date is known) show "Not available for your dates" with alternatives [OPS-02 pre-check, advisory only].

**Step 5: Review**
- Day-by-day itinerary, dates, total days, map route with distance and driving time.
- Price breakdown by category with discount lines: group discount (when more than 5 adults plus children), full-payment saving (shown as an option), promo code field [PRICE-12 to PRICE-16].
- Payment options preview: pay {deposit} now and {balance} later, or pay in full and save {amount}.
- The cancellation tiers as a small table generated from the active policy [4.3].
- Promo or referral code field with instant validation and clear failure reasons (expired, minimum spend not met, used up).
- Buttons: Continue to checkout (primary), Save draft, Share link.

**Decisions and branches**
- Any blocker present: primary button disabled, reason and fix beside it. The blocker list is always visible at the top of Review.
- `ROUTE_RATE_MISSING` (no price for a route and vehicle pair): show "We need to confirm this route price. Send us your plan and we will reply within {hours}", create a `contact_enquiries` row with the draft attached, and keep the visitor in the builder. Never show a zero price.
- OSRM unavailable: use cached or estimated distances, mark "estimated", price is unaffected because pricing uses the route matrix [SYS-07].
- Exchange rates stale: show USD only with a small notice; never show outdated conversions.

**Success:** a valid priced draft exists in state and local storage.
**Failure and edge handling:** unsupported date (blackout), too many stops for one day, start date in the past, empty journey (Continue disabled with "Add at least one place").
**Data saved:** builder state (local); server DRAFT tour once signed in.
**Events:** `stop_added`, `package_selected`, `price_breakdown_viewed`, `currency_changed`, `builder_blocker_shown` (with type), `draft_saved`.
**Requirement IDs:** FLOW-01, ROUTE-01 to ROUTE-08, CAP-01 to CAP-07, PRICE-01 to PRICE-16.

## F3. SAVE, SHARE AND OPEN A SHARED DRAFT

**Goal:** plan together before anyone commits, and never lose a plan.
**Steps (save)**
1. Visitor taps Save draft.
2. If signed in: saved as a DRAFT tour, confirmation toast, appears in My tours.
3. If not signed in: saved locally, and a gentle prompt offers "Email me this plan" (collects email with consent; sends a deep link).
**Steps (share)**
1. Visitor taps Share link. A stateless `?draft=` link is generated [FLOW-02].
2. Share sheet offers WhatsApp first, then copy link and email.
3. Preview text: journey title, days, stops and the price-from.
**Steps (open a shared draft)**
1. Recipient opens the link. The builder loads the exact itinerary read-write in their own session.
2. A banner says "This journey was shared with you. Changes you make will not change the original."
3. The recipient can adjust travelers, dates and anything else, and proceed.
**Edge handling:** invalid, too large or tampered link shows "This link looks incomplete. Start from our popular journeys" with the builder and ready-made journeys. Prices inside a link are ignored and recalculated.
**Events:** `draft_shared`, `shared_draft_opened`.

## F4. AUTH GATE (SIGN UP, SIGN IN, OTP, GUEST LOOKUP)

**Goal:** get the visitor signed in at checkout without losing anything and with the fewest steps.
**Trigger:** "Continue to checkout" while `currentUser` is null [FLOW-04]. The pending tour is saved to `sessionStorage` key `pearlians_pending_tour` first [FLOW-03].

```mermaid
flowchart TD
  Start["Continue to checkout"] --> Auth{"Signed in?"}
  Auth -- "Yes" --> Checkout["Checkout"]
  Auth -- "No" --> Choose["Choose how to continue"]
  Choose --> OAuth["Google or Apple"]
  Choose --> Email["Email and password"]
  Choose --> Guest["I already booked: find my booking"]
  OAuth --> Phone{"Phone verified?"}
  Email --> Reg["Create account"]
  Reg --> Phone
  Phone -- "No" --> Otp["Enter 6-digit WhatsApp code"]
  Otp --> Ok{"Code valid?"}
  Ok -- "Yes" --> Restore["Restore pending tour"]
  Ok -- "No" --> Retry["Retry, resend, or use SMS"]
  Retry --> Otp
  Phone -- "Yes" --> Restore
  Restore --> Checkout
  Guest --> Magic["Email magic link"]
  Magic --> Booking["View or pay balance"]
```

**Steps (new account)**
1. Choose Google, Apple, or email.
2. Email path: full name, email, WhatsApp number with country code picker, password, confirm password. Live checklist for the password rule (8 or more characters, uppercase, number, symbol) with green ticks [FLOW-05].
3. A 6-digit code is sent by WhatsApp. Screen shows the number it was sent to, a countdown for resend (60 seconds), and "Use SMS instead" [FLOW-06, 4.9].
4. Valid code: phone marked verified, the pending tour is restored and bound to the user, and the visitor lands on Checkout with a brief "Welcome, {first name}. Your journey is saved."
**Steps (returning user):** email and password or OAuth; new-device sign-in shows a notice; OTP only if the phone is not yet verified.
**Steps (guest lookup) [FLOW-08]:** enter booking reference and email, receive a single-use expiring link, land on the booking to view details or pay the balance. The response is the same whether or not the booking exists (no account enumeration).
**Error states**
- Wrong code: "That code did not match. {n} attempts left." After max attempts: "Too many tries. Request a new code in {mm:ss}."
- Code expired: one-tap resend.
- WhatsApp not delivered after 30 seconds: offer SMS automatically.
- Email already registered: offer sign-in and password reset instead of a dead end.
- OAuth cancelled: return to the choice screen with the draft intact.
**Edge handling:** if the pending tour was lost (cleared storage), restore from the server DRAFT if one exists, otherwise show "We could not find your plan" with a back-to-builder action.
**Events:** `auth_gate_shown`, `otp_sent`, `otp_verified`, `signup_completed`.

---

## F5. CHECKOUT (STAGE 3: LOGISTICS ONLY)

**Goal:** finish checkout in under 60 seconds on a phone [FLOW-13]. No passport data here.
**Preconditions:** signed in, phone verified, builder state valid with no blockers (checked again on the server) [CAP-07].
**Steps**
1. **Summary strip:** itinerary headline, dates, travelers, total, with an "Edit journey" link that returns to the builder without losing anything.
2. **Trip logistics** [FLOW-09]:
   - Tour start date (calendar). Validated against hotel blackout dates and fleet availability as soon as chosen [FLOW-10]. Unavailable dates are shown with the reason ("Hotel {name} is closed") and the nearest available dates.
   - Pickup: airport (BIA) or a local Colombo or Negombo hotel (address field appears). Drop-off the same way.
   - Luggage: large suitcases, cabin bags, oversized gear tick-list (surfboards, camera tripods, golf bags). Capacity re-checks live.
   - Bedding preference (king, twin, triple, interconnecting), child cot request (only if infants are present).
   - Special occasion (honeymoon, anniversary, birthday, babymoon), dietary flags and allergies (clear icons, multi-select), mobility notes, guide language.
3. **Payment plan:** two clear cards:
   - Pay {30% amount} now, {balance} later (balance due {date}).
   - Pay {full amount} now and save {5% saving amount}.
   The totals shown are server-calculated. A promo or referral code can still be applied here.
4. **Group split option:** "Split this payment with friends" toggle (F6 explains the flow).
5. **Policies and consent:** the cancellation tiers table (from the database), links to Terms and Privacy, and one required checkbox covering Terms, Privacy Policy and the Cancellation Policy [FLOW-11]. The accepted policy version is stored.
6. **Pay button:** label shows the exact amount and currency ("Pay 510 USD" or "Pay LKR 153,000"). Under it a one-line note when conversion applies: "Charged in {currency}. Your bank may show a slightly different amount." No claims about fees unless true.

**Hold behavior [4.1]**
- Pressing Pay validates everything on the server, places a hold on rooms and vehicles, then opens the payment page.
- A calm line appears: "We are holding your rooms and vehicle for {mm:ss}." Real timer, shown only once payment starts.
- If a hold cannot be placed: show exactly which item is unavailable and the alternatives (another room type, another vehicle, nearby dates). No payment is created.

**Branches**
- Price changed since the builder (rates edited): show the new price and require one tap to accept; never charge a different amount silently [PRICE-01].
- Date invalid or in the past: field error with next valid date.
- Promo invalid: specific reason, checkout continues.
- Session expired: sign in again; checkout state returns.
**Data saved:** logistics saved to the DRAFT tour on blur so a refresh loses nothing.
**Events:** `checkout_started`, `plan_selected`, `promo_applied`, `consent_accepted`, `payment_started`.

## F6. PAYMENT (CARD, WALLET, WIRE TRANSFER, SPLIT)

```mermaid
flowchart TD
  Pay["Pay button"] --> Hold{"Hold placed?"}
  Hold -- "No" --> Alt["Show unavailable item and alternatives"]
  Hold -- "Yes" --> Method{"Payment method"}
  Method --> Card["Card or wallet via PayHere or Stripe"]
  Method --> Wire["Bank wire transfer"]
  Method --> Split["Split with friends"]
  Card --> Gw["Secure gateway page"]
  Gw --> Back["Return to TripToLanka"]
  Back --> Wait["We are confirming your booking"]
  Wait --> Hook{"Verified webhook?"}
  Hook -- "Paid" --> Done["Booking confirmed"]
  Hook -- "Failed" --> Fail["Payment failed, retry while hold lasts"]
  Hook -- "No answer yet" --> Poll["Keep checking, email when confirmed"]
  Wire --> Slip["Upload bank slip"]
  Slip --> Verify["Waiting for payment verification"]
  Verify --> Done
  Split --> Links["Create share links"]
  Links --> Collect["Collect payments"]
  Collect --> Enough{"Amount due reached?"}
  Enough -- "Yes" --> Done
  Enough -- "Expired" --> Refund["Release hold and refund payers"]
```

**Card or wallet**
1. Server creates the payment session from server-computed amounts; the browser only receives a redirect or hosted fields. Card data never touches our servers [4.8].
2. After the gateway, the visitor returns to a **result page** that never decides success itself. It shows "We are confirming your booking" and checks status. States:
   - **Confirmed** (verified webhook): confetti-free, calm success. Shows booking reference, QR voucher, itinerary, next steps, "Add to calendar", WhatsApp contact. Email and WhatsApp confirmation sent.
   - **Still confirming** after 30 seconds: reassure ("Your payment is being checked. You will get an email as soon as it is confirmed. You will not be charged twice.") and keep polling gently.
   - **Failed or cancelled:** show the gateway's reason in plain words; "Try again" returns to payment while the hold is valid; otherwise "Your hold ended. Check availability again" and restore the cart.
   - **Paid but unavailable** (race or expired hold) [4.1]: say honestly "Your payment was received but one item is no longer available. We are arranging an alternative and will contact you within {hours}. If we cannot, you will be refunded in full." Create a staff alert immediately. Never leave the customer in silence.
3. Duplicate-click protection: the Pay button disables after the first press and shows progress.

**Bank wire transfer [SYS-10]**
1. Customer sees bank details and a unique payment reference, the exact amount in USD and the equivalent, and the hold length (72 hours).
2. Upload slip (photo or PDF, size and type limits with friendly errors).
3. Status "Waiting for payment verification". Staff verify and the status becomes "Payment received". Customer is notified. If the amount differs, the customer gets a clear message with the shortfall or credit.

**Split billing [FLOW-12, 4.2]**
1. Primary booker picks the number of people (2 to 20). Shares default equal, editable, always summing exactly to the amount due. The last share absorbs cents.
2. Each person gets a personal link (`BookingRef-SPLIT-k`). Share sheet opens with WhatsApp first.
3. Dashboard strip "3 of 4 paid. {amount} remaining. Holding your booking until {datetime}".
4. Each payer lands on a minimal page: journey title, dates, their share, pay button, no account needed, receipt by email.
5. When the amount due is reached the booking confirms for everyone. If time runs out, paid shares are refunded automatically and everyone is told.
**Events:** `payment_succeeded`, `payment_failed`, `split_created`, `split_share_paid`.

## F7. BOOKING CONFIRMED AND TRAVELER DETAILS (STAGE 4)

**Goal:** collect required traveler data after payment, in small friendly steps, with reminders until complete [FLOW-14 to FLOW-16].
**Entry:** Confirmation page "Complete your traveler details", My tours checklist, reminder emails and WhatsApp messages.
**Checklist screen:** a progress ring and 4 groups, each with status (Not started, In progress, Done):
1. **Travelers** (one card per traveler, N cards): full legal name, passport or NIC number, nationality, date of birth, passport photo page upload. Camera capture is offered on phones. Each card saves independently.
2. **Flights:** arrival flight number and exact time, departure flight number and exact time, airport paging board name, SIM card request toggle.
3. **Emergency contact:** name, relationship, phone number (with international code).
4. **Review and confirm:** summary and a "Details are correct" confirmation.
**Behavior**
- Autosave per field group; leaving never loses data.
- A short privacy note beside passport fields explains why it is needed (permits and train bookings), that it is stored encrypted, and when it is deleted [5.4].
- Upload errors are specific: wrong type, too large, unreadable; preview before submit.
- Names must match the travel document; field help says so.
- If staff have already processed permits or tickets for a traveler, edits become a change request (F9) instead of a direct edit.
- Completion unlocks a green "Ready for your trip" state and removes reminders.
**Reminders** at 30, 14, 7 and 3 days before start until complete [4.10]. Final reminder escalates to a staff outreach task.
**Events:** `manifest_started`, `manifest_completed`, `flight_details_saved`.

## F8. PAY THE BALANCE

**Goal:** settle the remaining 70% online, any time, with or without logging in [OPS-14].
**Entry:** My tours banner, balance reminder messages (45, 35, 30 days before and after the due date), booking lookup magic link.
**Steps**
1. Banner shows balance, due date ({start date minus balance_due_days_before}), and status.
2. Pay screen shows exact currency and amount converted at today's rate, plus a clear "Rate at time of payment" line.
3. Gateway payment, then the same result states as F6.
4. On success: status becomes "Fully paid", the commercial tax invoice is issued, and a confirmation is sent.
**Edge handling:** overdue balance never cancels automatically (owner decision pending); staff are alerted and the customer sees a polite message with a WhatsApp contact. Partial payment of a balance is not allowed unless staff enable it.
**Events:** `balance_paid`.

## F9. CHANGE REQUEST AND CANCELLATION

After payment the tour is locked [RBAC-08]. Customers do not edit the itinerary directly; they send a change request.

**Change request**
1. Tour detail, tab "Changes", button "Request a change".
2. Choose type: dates, stops, hotels, vehicles, number of travelers, other. A guided form pre-fills the current itinerary.
3. Submit. Status timeline: Received, Being reviewed, Quote ready, Approved, Applied.
4. When staff quote a price difference the customer sees the new total and the difference, and approves or declines. If more is owed, a payment screen follows; if less, the refund or credit is explained.
5. Confirmed change updates itinerary, vouchers and partner assignments; customer and partners are notified.

**Cancellation**

```mermaid
flowchart TD
  Start["Cancel tour"] --> Calc["Show days before start and matching tier"]
  Calc --> Amount["Show exact refund amount and currency"]
  Amount --> Choice{"Refund or tour credit?"}
  Choice --> Confirm["Confirm cancellation"]
  Confirm --> Req["Request created, partners warned"]
  Req --> Appr{"Approved by staff?"}
  Appr -- "Yes" --> Ref["Refund sent, credit note issued"]
  Appr -- "Needs review" --> Hold["Staff review, customer updated"]
  Ref --> End["Tour cancelled, inventory released"]
```

1. Tour detail, "Cancel this tour" is visible but quiet (not hidden, not promoted).
2. The screen explains in plain language: "You are cancelling {n} days before your start date. Under our policy that means {percent}% back: {amount}."
3. The full tier table is shown with the matching row highlighted. Text and numbers come from the policy snapshot saved when the customer paid, not the current policy [4.3].
4. If staff-initiated or supplier cancelled, the customer gets 100% back or a credit of their choice.
5. Any manual adjustment (costs already incurred) is shown as a separate line with the reason before the customer confirms.
6. Confirm step requires one explicit action ("Yes, cancel my tour"). Then status "Cancellation requested" and a timeline.
7. After approval and gateway refund: "Refund sent. Timing depends on your bank or card provider." No exact day promises.
**Edge handling:** cancellation on or after the start date is handled by staff (no self-serve); refund failure shows "We are processing your refund manually" and keeps the customer informed.
**Events:** `change_requested`, `cancel_previewed`, `cancel_confirmed`.

## F10. PRE-ARRIVAL AND TOUR IN PROGRESS

**Pre-arrival timeline (customer sees "What happens next")**
- Booking confirmed: voucher and QR.
- Details complete: green check.
- Balance paid: green check.
- 48 hours before: pickup details, driver name, phone, photo, vehicle plate, meeting point.
- 24 hours before: reminder with the same details and weather note.
- Assignment changes: instant notice if a driver or hotel changes, with new details.

**QR voucher [OPS-07, OPS-08]**
- Large, high-contrast QR with booking reference, saved offline.
- When a driver or receptionist scans: signed-in authorized partner or staff see the live status (paid or balance due, passenger count, vehicle, hotel); anyone else sees only "Valid booking {reference}, guest {first name}" [5.5]. Every scan is logged.

**Offline [SYS-13]:** after one online visit the tour page, voucher, itinerary, contacts and emergency numbers work without signal. A small "Offline" indicator appears; unavailable actions are labelled.

**SOS [OPS-11]** (visible only during the tour dates)

```mermaid
flowchart TD
  Tap["Tap SOS"] --> Sure["Press and hold to confirm"]
  Sure --> Gps["Capture location"]
  Gps --> Net{"Connection?"}
  Net -- "Yes" --> Send["Alert TripToLanka team and your driver"]
  Net -- "No" --> Queue["Save alert, send when signal returns"]
  Send --> Show["Show call buttons: Tourist Police 1912, Ambulance 1990"]
  Queue --> Show
  Show --> Ack["Team acknowledges"]
  Ack --> Update["Customer sees: our team has seen your alert"]
```

- Accidental taps are prevented by press-and-hold.
- Call buttons are always one tap, even offline, and are the first thing shown.
- Location permission prompt appears the first time with a plain explanation; if denied, SOS still alerts with last known info and the emergency contact.
- The customer sees live status: Sent, Seen by team, Resolved. Staff can call back.

**Park closure or itinerary swap [OPS-12]:** staff propose a replacement (for example Yala Block 1 to Udawalawe). The customer receives a clear message: what changes, why, price difference (if any), and a one-tap Approve or Talk to us. Driver and hotel manifests update in real time once approved.

**Breakdown or partner no-show [OPS-04, OPS-05]:** the partner reports it, staff reassign in one click, the customer gets "Your new driver is {name}, arriving in about {minutes}" with phone and plate. The tour never shows as cancelled.

**Mid-tour milestones (customer view):** arrival confirmed, guest picked up, stops completed, tour completed, based on driver milestone logs. Optional and quiet; no live tracking promises.
**Events:** `voucher_viewed`, `qr_scanned`, `sos_sent`, `itinerary_change_approved`.

## F11. POST-TOUR: REVIEW, TIP, REFERRAL, NEXT TRIP

**Goal:** turn happy travelers into reviews, referrals and repeat bookings [OPS-15, OPS-16].
**Trigger:** tour status COMPLETED. A message arrives about 24 hours later.
**Steps**
1. **Rate your journey:** star rating and optional text; wildlife and trip photos upload (type and size limits, preview). Status after submit: "Thank you. Your review will appear after a quick check." The traveler can see Pending, Approved, or Hidden with a reason if hidden.
2. **Tip your driver:** preset amounts in the traveler's currency plus a custom amount; clear note that 100% goes to the driver (per setting); separate receipt. Available for 30 days.
3. **Refer a friend:** personal code and one-tap WhatsApp share: "Give {50 USD}, Get {50 USD}". Rules in plain language: friend's minimum spend, reward arrives after the friend's tour completes.
4. **Plan your next trip:** "Use this journey as a template" copies the itinerary to a new draft.
**Edge handling:** skipped steps are never nagged more than the reminder schedule; unsubscribe from marketing is one tap, transactional messages continue.
**Events:** `review_submitted`, `tip_paid`, `referral_shared`, `next_trip_started`.

---

## F12. HOTEL OWNER FLOW

**Goal:** confirm or reject room bookings fast, keep availability accurate, see payouts. Phone-first (receptionists).
**Onboarding [RBAC-10]**
1. Registers with name, email, phone, hotel name, SLTDA number. Status "Waiting for approval". Pending users see only this status and a contact option, never data.
2. ADMIN verifies the SLTDA number and links the hotel. The partner is notified and signs in to the dashboard.
**Daily use**
1. **Arrivals** list (today, tomorrow, next 30 days) with masked cards: booking reference, lead guest first name, adults/kids/infants, check-in and check-out, ETA, room type and quantity, bedding, meal plan, dietary and allergy icons, special occasion, driver quarters status [RBAC-11]. No emails, billing details, passport numbers or prices ever appear.
2. **New assignment** appears instantly with a badge. Actions: **Confirm** (one tap) or **Cannot accommodate** (choose a reason and optionally a message). Rejection flags the booking red for staff and prompts reassignment [OPS-04].
3. **Allotments calendar:** per room type per date, tap a day to change available rooms, drag to set a range, "Close dates" for blackouts. Cannot reduce below confirmed rooms; the screen says why [4.1].
4. **Payouts:** ledger of accruals, eligible dates, paid batches; statements downloadable.
**Rules the screens enforce**
- A confirmation not answered within the SLA triggers reminders and then staff escalation; the partner sees a visible countdown ("Please confirm within {time}").
- Partner can only see data tied to their linked hotel.
**Empty states:** "No arrivals in this period" with a link to update availability.
**Events:** `hotel_confirmed`, `hotel_rejected`, `allotment_changed`.

## F13. VEHICLE OWNER (DRIVER) FLOW

**Goal:** accept jobs, know exactly where to be, log milestones, report problems. Works with weak signal.
**Onboarding [RBAC-13]:** registers with name, phone, vehicle, SLTDA/DWC license and insurance expiry. Waiting for approval until ADMIN verifies and links the vehicle. Expired insurance blocks new assignments and shows a clear renewal prompt 30 days before expiry.
**Assignments**
1. List of upcoming assignments sorted by date. Each card: booking reference, guest first name, dates, passenger count, luggage and oversized counts, child seat needs [RBAC-14].
2. Detail: airport pickup and drop-off date and time, flight numbers, paging board name, day-by-day route with attractions and times, WhatsApp contact (visible only during the active tour window).
3. Actions: **Confirm**, **Not available** (reason), **Report breakdown** (urgent, flags the booking red for staff) [RBAC-15].
**Milestones** (large buttons, each asks one confirm, each logs time and location): Arrived at BIA, Guest picked up, Stop completed (per stop), Tour completed [OPS-09]. If offline the action is queued with its true timestamp and synced later, with a visible "Waiting to sync" label.
**Maintenance blackout:** pick dates the vehicle is unavailable; cannot overlap confirmed assignments (screen explains the conflict).
**Earnings:** payout and tip ledger.
**Events:** `vehicle_confirmed`, `breakdown_reported`, `milestone_logged`.

## F14. STAFF FLOWS (ADMIN AND WEBSITE_MANAGER)

**Daily command center (Overview)**
- Today: arrivals, tours in progress, departures.
- Red flags: partner rejections, breakdowns, tours marked "needs attention", paid-but-unavailable, failed refunds.
- Open SOS alerts at the very top with call and acknowledge actions.
- Approvals queue: partners awaiting verification, wire transfers to verify, change requests, cancellations and refunds, reviews to moderate.
- Railway Ticket Queue items due, reconciliation mismatches, low inventory.
Each item opens straight into its resolving screen; completing it removes it.

**Partner rejection or breakdown: one-click reassignment [OPS-05]**
1. Staff open the red-flagged booking.
2. The system lists replacements of the same category that are available for the exact dates, ranked by availability and past reliability; unavailable ones are greyed with the reason.
3. Staff select one and confirm. The old partner is released and notified; the new partner gets a pending assignment; the customer is notified only if details changed (driver name, hotel). The booking status for the customer never changes.

**Park closure swap [OPS-12]:** select the booking or all affected bookings for a date, choose the replacement park, see recalculated permit fees and price difference per booking, confirm; customers get approval requests if price changes; manifests update.

**Railway Ticket Queue [OPS-06]**
1. At train date minus 31 days an item appears with the passenger manifest and the customer's fallback preference chain.
2. Staff attempt the booking; mark **Booked** with reference, or **Use fallback** (next in the chain). Customer is notified of the outcome.
3. Items shown in order of urgency; overdue items turn red.

**Cancellation and refund approval [4.3, 4.8]**
1. Request arrives with the policy snapshot, days before start, matched tier, refund amount and currency.
2. Staff may add an adjustment only with a written reason; the customer sees it.
3. Approve triggers the gateway refund (or a manual task if the gateway lacks an API), inventory release, partner notices, credit note, ledger entries.

**Wire transfer verification [4.7]:** open the slip, compare to the bank statement, enter received amount, currency and date, approve or reject with a reason.

**Cancellation Policy editor [4.3]**

```mermaid
flowchart TD
  List["Policy versions list"] --> New["Create new version from current"]
  New --> Edit["Edit tiers: days and percent"]
  Edit --> Valid{"Rules valid?"}
  Valid -- "No" --> Errs["Show errors: missing 0-day tier, duplicate days, refund goes down with more notice"]
  Errs --> Edit
  Valid -- "Yes" --> Calc["Try the calculator: cancelled N days before"]
  Calc --> Text["Preview generated customer text"]
  Text --> Act["Activate with effective date"]
  Act --> Log["Audit log entry, applies to new bookings only"]
```

**Catalog and pricing edits:** edit, preview on the public page, publish; the public page updates within seconds. Rate edits show a warning: "Applies to new quotes only. Confirmed bookings keep their price."
**Role boundaries in the UI:** WEBSITE_MANAGER never sees finance ledger, gateway keys, payouts or the full user directory; those menu items do not render, and direct URLs return "You do not have access" [RBAC-04, RBAC-06].
**Sensitive actions** (refund, role change, export, payout, unlock a locked tour) require re-entering credentials or MFA, then write to the audit log.

## F15. ERROR AND EDGE EXPERIENCES

| Situation | What the user sees | What the system does |
|---|---|---|
| Hold expires during payment entry | "Your hold ended. Let us check availability again." One-tap re-check; if still free, a new hold is placed | Releases old hold, re-validates, keeps the form data |
| Price or rate changed while checking out | New total with the difference, requires one tap to accept | Re-prices on the server, never charges the old number |
| Last room taken by someone else | The item and its alternatives; the rest of the plan is kept | Lock at the database, no payment created |
| Payment failed | Plain-language reason, retry or other method | Marks attempt failed, keeps hold until expiry |
| Payment taken but item unavailable | Honest message, contact within {hours}, refund promise | Saga: reassign, else auto-refund, staff alert [4.1] |
| Webhook delayed | "We are confirming your booking", email on confirmation | Poll, reconciliation job resolves within the hour |
| Same email booked twice (duplicate click) | The existing booking | Idempotency key returns the first result |
| OTP never arrives | "Use SMS" appears after 30 seconds | Adapter fallback, rate limits |
| Account not found on lookup | Same neutral message as success | No enumeration |
| Route price missing | "We are confirming this route price" and the plan is sent to staff | `ROUTE_RATE_MISSING`, enquiry created, never price at zero |
| OSRM down | Distances marked estimated | Cached or estimated values; pricing unaffected |
| Exchange rates stale | USD only with a small notice | Alert to ADMIN |
| Image or upload fails | File-specific message and retry | Resumable upload, size and type checks |
| Offline during SOS | Call buttons still work, alert queued | Syncs when signal returns |
| Session expired | Sign-in prompt, state restored afterwards | Pending tour kept |
| Forbidden page by role | "You do not have access to this page" with a way back | RLS and server checks |
| 404 | Friendly page with search and popular journeys | Logged for redirect map |
| Server error | Apology, request ID, retry | Sentry event |
| Partner has not responded in time | Staff see an escalation; customer sees nothing alarming | Reminders, escalation job |
| Tour start within blackout dates | Dates blocked with reason and nearest alternatives | Server validation [FLOW-10] |
| Child age moves traveler to another bracket | Bracket label updates and price updates, with a note | Pricing and capacity recalculated |
| Infants present and cot not requested | Gentle prompt only | None |
| Two tabs open | Latest save wins with a "updated elsewhere" notice | Optimistic locking by version |

---

## 5. SCREEN INVENTORY

| ID | Route | Role | Purpose | Primary action | Key states |
|---|---|---|---|---|---|
| S01 | `/` | Public | Landing, start journey | Build your journey | default |
| S02 | `/destinations` | Public | Browse destinations | Open a destination | loading, empty filter |
| S03 | `/destinations/[slug]` | Public | Destination detail | Add to my journey | default, advisory shown |
| S04 | `/attractions/[slug]` | Public | Attraction, packages and fees | Add to my journey | default |
| S05 | `/packages` | Public | Ready-made journeys | Open a journey | default |
| S06 | `/packages/[slug]` | Public | Journey detail, price-from | Start with this journey | default |
| S07 | `/guides`, `/guides/[slug]` | Public | Helpful content | Start planning | default |
| S08 | `/plan` | Public | Journey builder, 5 steps | Continue | blockers, warnings, estimating, offline |
| S09 | `/checkout` | Customer | Stage 3 logistics and payment choice | Pay {amount} | hold active, price changed, invalid date |
| S10 | `/pay/result` | Customer or token | Payment outcome | View my booking | confirming, confirmed, failed, paid but unavailable |
| S11 | `/split/[token]` | Token | Pay one share | Pay my share | open, paid, expired |
| S12 | `/booking` | Public | Find my booking | Send me a link | neutral response |
| S13 | `/auth/sign-in` | Public | Sign in | Sign in | error, locked |
| S14 | `/auth/sign-up` | Public | Create account | Continue | password checklist, duplicate email |
| S15 | `/auth/verify-phone` | Customer | WhatsApp OTP | Verify | resend wait, wrong code, SMS fallback |
| S16 | `/auth/reset` | Public | Reset password | Send link | neutral response |
| S17 | `/about`, `/contact` | Public | Trust and contact | WhatsApp us | default |
| S18 | `/policies/[type]` | Public | Terms, privacy, cookies, cancellation | none | generated from database |
| S19 | `/verify/[ref]` | Public or partner | QR check | none | valid, invalid, expired, full view |
| S20 | 404 and error | Public | Recovery | Back to builder | 404, 410, 500 |
| S21 | `/account` | Customer | My tours | Open a tour | none yet, drafts, active, past |
| S22 | `/account/tours/[id]` | Customer | Tour hub: itinerary, voucher, payments, changes | contextual | draft, deposit paid, fully paid, in progress, completed, cancelled |
| S23 | `/account/tours/[id]/travelers` | Customer | Stage 4 checklist | Save | not started, in progress, done |
| S24 | `/account/tours/[id]/pay-balance` | Customer | Settle balance | Pay | due, overdue, paid |
| S25 | `/account/tours/[id]/changes` | Customer | Change requests | Request a change | none, in review, quote ready |
| S26 | `/account/tours/[id]/cancel` | Customer | Cancellation preview | Confirm cancellation | tier preview, requested, refunded |
| S27 | `/account/tours/[id]/sos` | Customer | Safety | Hold to send SOS | sent, queued, acknowledged |
| S28 | `/account/tours/[id]/after` | Customer | Review, tip, referral | Submit | pending moderation |
| S29 | `/account/profile`, `/privacy` | Customer | Profile, data export, deletion | Save | request received |
| S30 | `/partner/hotel` | Hotel owner | Arrivals and confirmations | Confirm | pending approval, new assignment |
| S31 | `/partner/hotel/allotments` | Hotel owner | Availability calendar | Save | conflict with confirmed rooms |
| S32 | `/partner/hotel/payouts` | Hotel owner | Ledger | none | none yet |
| S33 | `/partner/vehicle` | Vehicle owner | Assignments | Confirm | pending approval, insurance expired |
| S34 | `/partner/vehicle/[id]` | Vehicle owner | Job detail and milestones | Log milestone | offline queue |
| S35 | `/partner/vehicle/earnings` | Vehicle owner | Payouts and tips | none | none yet |
| S36 | `/admin` | Staff | Command center | Resolve top item | red flags, open SOS |
| S37 | `/admin/bookings` and detail | Staff | Operate bookings | Resolve | filters, bulk preview |
| S38 | `/admin/catalog/*` | Staff | Destinations, attractions, hotels, vehicles | Save | validation |
| S39 | `/admin/pricing/*` | Staff | Matrix, seasons, train rates, promos, taxes | Save | applies to new quotes warning |
| S40 | `/admin/finance/*` | Admin | Payments, refunds, payouts, reconciliation | Approve | mismatches |
| S41 | `/admin/settings/cancellation-policy` | Admin | Policy editor | Activate | errors, preview |
| S42 | `/admin/settings/*` | Admin | Settings, currencies, gateways | Save | audit trail |
| S43 | `/admin/users` | Admin | User directory | Approve or link | pending partners |
| S44 | `/admin/railway` | Staff | Railway Ticket Queue | Mark booked | due, overdue |
| S45 | `/admin/reviews`, `/admin/content` | Staff | Moderation and CMS | Publish | pending |
| S46 | `/admin/audit` | Admin | Audit logs | Export | filters |

## 6. STATE PATTERNS (EVERY LIST AND FORM FOLLOWS THESE)

| State | Rule |
|---|---|
| Loading | Skeleton in the final layout within 100 ms; never a spinner on a blank page |
| Empty | Say what belongs here, why it is empty, and one action ("Add your first place") |
| Error (recoverable) | Plain cause, retry button, preserved input |
| Error (blocked by rule) | The rule in one sentence, the fix, a contact option |
| Success | Short confirmation, what happens next, one next action |
| Pending (waiting on someone else) | Who we are waiting for, since when, what the user can do meanwhile |
| Offline | Indicator, what still works, what is queued |
| Permission denied | "You do not have access", a way back, no technical detail |

## 7. KEY MESSAGES (TEMPLATES; TEXT COMES FROM THE DATABASE WHERE NOTED)

| Moment | Message |
|---|---|
| Capacity blocker | "{n} seats needed, {m} provided. Add a vehicle or pick a bigger one." |
| Fatigue warning | "{A} to {B} is about {hours} hours by road. Add {stopover} on the way for a more relaxed trip." |
| Hold | "We are holding your rooms and vehicle for {mm:ss}." |
| Price changed | "A rate changed while you were planning. The new total is {amount}. Please confirm to continue." |
| Confirming | "We are confirming your booking. This usually takes a few seconds." |
| Paid but unavailable | "We received your payment, but one item is no longer available. We are arranging an alternative and will contact you within {hours}. If we cannot, you will be refunded in full." |
| Cancellation preview | "You are cancelling {n} days before your start date. Under our policy you get {percent}% back: {amount}." (policy text generated from the tiers) |
| Group split progress | "{k} of {n} paid. {amount} remaining. We are holding your booking until {datetime}." |
| Pending partner | "Your account is waiting for approval. We will email you as soon as it is done." |
| SOS sent | "Help is being alerted. If you are in danger, call 1912 (Tourist Police) or 1990 (Ambulance) now." |
| Non-USD price | "approx. {amount}" until checkout, then "You will be charged {amount} {currency}" |

## 8. TOUCHPOINT TIMELINE (WHAT EACH PERSON HEARS, AND WHEN)

| When | Customer | Partners | Staff |
|---|---|---|---|
| Draft saved and idle | Reminders at 1, 24, 72 hours (consent only) | none | none |
| Payment received | Confirmation, voucher, invoice or receipt | New assignment | New booking |
| T-45, T-35, T-30 days | Balance reminders | none | Overdue alert after the due date |
| T-31 days (train legs) | none | none | Railway Ticket Queue alert |
| T-30, T-14, T-7, T-3 days | Traveler details reminders until complete | none | Outreach task if still incomplete |
| T-48 and T-24 hours | Pickup and driver details | Reminder of the job | none |
| Tour days | SOS available, milestone updates | Milestones | Red flags, SOS |
| T+1 day | Review, tip, referral prompts | none | Moderation queue |
| T+3 days and onward | Referral reward status, next trip prompt | Payout becomes eligible | Payout batch |

## 9. MEASURING THE FLOW

Funnel steps to track (consent-gated, no personal data in events): visit, builder started, first stop added, price viewed, Review step reached, draft saved or shared, checkout started, OTP verified, payment started, payment succeeded, traveler details completed, balance paid, review submitted, referral shared.
Report per step: drop-off rate, median time, device split, source, currency, and the top blocker types shown. Set conversion targets only after 4 weeks of baseline data, then improve one weakest step per month.

## 10. UX ACCEPTANCE CHECKLIST

- A new visitor can build and price a journey on a 360 px phone without signing in.
- The builder survives refresh, sign-in, OTP and a payment redirect with the same state.
- Every disabled button shows its reason; every blocker with a fix offers a one-tap fix.
- Checkout from the Review step to the payment page takes under 60 seconds with realistic input.
- No passport field appears before payment.
- The cancellation text shown at checkout, in emails and on the cancel screen is identical because it is generated from the same stored tiers.
- Payment result pages never claim success without server verification.
- A partner can never see a field outside the masked projection, verified in the UI and the API.
- The confirmed tour, voucher, contacts and emergency numbers work in airplane mode after one online visit.
- SOS works with no signal for calling, and queues the alert.
- Every flow completes with keyboard only; error text is announced to screen readers; contrast and touch-target rules in Blueprint 8.6 pass.
- Every error in flow F15 has been triggered in testing and shows the specified message.
