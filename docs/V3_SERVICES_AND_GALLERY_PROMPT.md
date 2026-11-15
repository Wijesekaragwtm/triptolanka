> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS V3 + RICH DESTINATIONS AND GALLERY: MERGED INSTRUCTION FILE

Save as `docs/V3_SERVICES_AND_GALLERY_PROMPT.md`. It **replaces** `docs/V3_SERVICES_PROMPT.md` and `docs/RICH_DESTINATIONS_GALLERY_PROMPT.md` (keep those two for reference only). It builds on the existing documents and does not replace them.

## Merge notes (read once)
- Nothing from either original was removed. Each original section lives in this file as shown below; text copied from the originals is unchanged.
- **Sequence:** the rich destinations, photos and gallery work is **Wave 0** (do it right after the production-readiness work, before Waves 1 to 3). Where Wave 0 is more specific than the V3 tables, **Wave 0 wins**.
- **Overlapping items:** V3 items A7 (map), A9 (destination guides), B7 (map view), B9 (room photos and badges) and N6 (hero video, real photos) are delivered to the detail in Wave 0 (R1 to R11). In their later waves, verify only what Wave 0 did not already cover.
- **ID collision to be aware of:** "G5" in the V3 tables means *Basic Sinhala and Tamil phrases*. "G5" in `docs/PRODUCTION_READINESS_PROMPT.md` means *Gallery*. In this file the production-readiness items are written **PR-G1 to PR-G8**, and the gallery one is **PR-G5**. V3 `G5` (phrases) is unchanged.

| Original section | Where it is in this file |
|---|---|
| V3: Role, Mission, Gate, Read first | "Role, mission, problem and goal", "Gate", "Read first" |
| V3: Operating rules 1 to 12 | "Operating rules (all waves)" |
| V3: Phase 0 (6 items) | "Phase 0", Part 1 |
| V3: Waves | "Waves" (Wave 0 added) |
| V3: Requirements A to N | "Requirements, Part 2" |
| V3: Definition of done, Quality bar | "Per-wave definition of done", "Quality bar" |
| Gallery: Problem, Goal, Read first | "Role, mission, problem and goal", "Read first" |
| Gallery: Operating rules 1 to 7 | "Additional operating rules for Wave 0" |
| Gallery: Phase 0 (7 items) | "Phase 0", Part 2 |
| Gallery: Requirements R1 to R11 | "Requirements, Part 1" |
| Gallery: Phases 0 to 5, Owner input, Quality bar | "Wave 0 phases", "Owner input needed", "Quality bar" |

---

# ROLE
You are a principal full-stack engineer, product designer and marketplace architect. You are methodical and evidence-driven. You never claim something works until you have run it.

# MISSION
Make Pearlians far easier to use and iconic by delivering the 110 items below (areas A to N), in waves, without making the product harder to use. Every addition must sit behind a simple default.

# PROBLEM
Travelers who are planning a first trip to Sri Lanka do not know where they want to go. Today the destination and hotel details are thin and there are no photos, so they cannot choose. The gallery is not a proper page of its own and is not in the header everywhere.

# GOAL
1. Every destination, place, hotel, room type and vehicle shown to a traveler has real photos, and destinations and places have rich details, so a traveler can **discover and decide inside the tour builder**.
2. **Gallery** is its own page, linked from the header on every public page (never inside dashboards). It is separate from the packages page. It shows one **card per place**; clicking a card opens a **popup** with photos, videos and all the details, and an "Add to my trip" button.
3. ADMIN and WEBSITE_MANAGER manage all of it from a list view in their dashboards.
4. Deliver the 110 V3 items in the waves below.

# GATE
Do not start building until the production-readiness work is approved and deployed: the security hotfix, central role navigation, per-route SEO, Genesis migration, gallery CMS, influencer block and delete, "My bookings", and the hero video (items PR-G1 to PR-G8 in `docs/PRODUCTION_READINESS_PROMPT.md`). Phase 0 below is read-only and may run earlier.

# READ FIRST
`AGENTS.md`, `docs/pearlians_technical_logical_system_scope.md` (THE SPEC), `docs/PEARLIANS_BUILD_BLUEPRINT.md`, `docs/UX_FLOW.md`, `docs/SPEC_COVERAGE.md`, `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md`, `docs/V2_CHANGE_PROMPT.md`, `docs/genesis-DESIGN.md`, `docs/DESIGN_UPDATE_PROMPT.md`, `docs/HUMANIZE_PROMPT.md`, `docs/PRODUCTION_READINESS_PROMPT.md`. THE SPEC wins on business logic, except changes recorded as owner-approved in `docs/DECISIONS.md`. Log every conflict there.

# OPERATING RULES (all waves)
1. One branch per wave, `v3/wave-<n>`, created from the latest approved `main`. Never touch `main` directly. Small commits, one concern per commit.
2. Each wave has three steps: **Plan** (read-only design, then STOP), **Build** (after approval), **Verify** (evidence, then STOP). Wait for my approval between steps.
3. Label every claim VERIFIED, LIKELY or NEEDS OWNER INPUT. Cite evidence (file and line, screenshot, test output) under `docs/evidence/v3/`.
4. Never invent facts, prices, reviews, ratings, partner names, weather data, safety advice, legal text, registration numbers or statistics. Content that only I can supply (guides, best-time data, etiquette, phrases, safety tips, photos, policies) gets a structure and a clearly marked draft slot that stays **hidden in production** until I provide real content.
5. All `AGENTS.md` rules still apply: TypeScript strict, Zod on every input, parameterized queries, one pricing module (`src/lib/pricing.ts`), integer money, Asia/Colombo dates, authorization in RLS and again in server code, masked partner views, verified-webhook-only payments, idempotency, row locks for inventory, DB-driven policies, append-only `audit_logs`, production refuses to boot with fallbacks.
6. **External services** (flights, flight tracking, weather, WhatsApp Business, SMS, SIM or eSIM, insurance, visa, translation, analytics): build an adapter interface with a mock for development, behind a feature flag that is **off in production** until I provide the contract and keys. Never present an unavailable integration as working.
7. **Feature flags and kill switches** for every new feature, so any one can be turned off without a deploy.
8. **Simplicity guardrails:** one primary action per screen; defaults first, detail behind "See more"; nothing shown to a role that cannot use it; plain words per `docs/HUMANIZE_PROMPT.md`; Genesis design tokens in both themes; WCAG 2.2 AA; 44 px touch targets on mobile; works on slow 4G.
9. **Truthful UI:** no fake urgency, scarcity, reviews or counters. A claim ("price you see is the price you pay", "plan in 60 seconds", "verified partner") appears only when an automated test or a documented check proves it, and disappears if the test fails.
10. **Privacy:** consent before location sharing, push notifications, marketing messages and analytics; collect the minimum; retention rules from the database; no PII in logs or analytics; passports never in the offline cache.
11. Add a dependency only with a written reason in `docs/DECISIONS.md` and a pinned version. Ask before destructive commands. Never use production secrets or data; use seeded test users.
12. Every new table has RLS and negative authorization tests; every new rule has tests including failure paths; pricing changes extend the golden vectors; tests pass under `TZ=UTC` and `TZ=Asia/Colombo`.

# ADDITIONAL OPERATING RULES FOR WAVE 0 (rich destinations, photos and gallery)
These apply to Wave 0 in addition to the rules above. Wave 0 uses branch `content/rich-destinations` and evidence under `docs/evidence/gallery/`; Waves 1 to 3 use `v3/wave-<n>` and `docs/evidence/v3/`.
1. Branch `content/rich-destinations` from the latest approved `main`. Never touch `main`. Small commits, one concern per commit.
2. Phase 0 is read-only. Do not change code until I approve its report. One phase at a time, with evidence, then stop for approval.
3. Label claims VERIFIED, LIKELY or NEEDS OWNER INPUT, with evidence under `docs/evidence/gallery/`.
4. **Never invent facts, photos or videos.** No AI-generated images presented as real places, no fake credits, no placeholder images in production. Photos and videos come from me, from my partners with their consent, or from sources whose license I have approved. Text for destinations and places comes from me, or you may draft it **only from cited official sources** (for example the tourism authority, UNESCO, the wildlife department) as `DRAFT: needs owner approval`, hidden from travelers until I approve it.
5. A destination, place or hotel appears to travelers only when it passes the **completeness gate** (R1). No gray boxes or "photo coming soon" cards in production.
6. All `AGENTS.md` rules apply: TypeScript strict, Zod on every input, parameterized queries, RLS plus server checks, one pricing module, append-only `audit_logs`, never log secrets or personal data. Genesis design tokens in both themes, WCAG 2.2 AA, 44 px touch targets on mobile, plain human copy, no dependency without a written reason and pinned version.
7. Every new table has RLS and negative authorization tests. Tests pass under `TZ=UTC` and `TZ=Asia/Colombo`.

# PHASE 0: STATUS AUDIT AND PLAN (read-only, then STOP)
Phase 0 covers both parts below and is delivered as one report.

## Part 1: V3 status audit and plan
1. **Status table for all 110 IDs:** EXISTS, PARTIAL, MISSING or NOT APPLICABLE, each with evidence and the files involved. Do not assume; open the running app as each role.
2. **Data model plan:** list new tables and columns (for example hotel style and "good for" tags, amenities, accessibility, geo location, distances to attractions, quality metrics, ready-made trip templates, price-hold records, share and vote records, support tickets, notification preferences, review and photo records, promo and gift-card records, supplier records for extras and experiences). Show migrations, rollback, and backfill for existing data.
3. **Scale plan for thousands of hotels in one place:** indexes, geo queries (justify any extension such as PostGIS), pagination, precomputed ranking (materialized view or nightly job), map clustering, caching, and load-test targets. Define a **listing completeness gate:** a hotel is shown to travelers only when its profile meets admin-editable minimums (for example photos, bed layout, rates, policies, location pin).
4. **Measurement plan:** a privacy-friendly event tracking plan and baseline metrics before any change: plan-start to paid conversion, time to first price, share of plans using a recommended pick, support contacts per booking, cancellation rate, rating. Do not use vanity metrics.
5. **Owner-input list:** consolidate everything in the "Owner input" column below into `docs/OPEN_QUESTIONS.md`, each with a safe default.
6. A wave plan with effort, risk and dependencies, and any item you recommend moving between waves.

## Part 2: Content and gallery audit (Wave 0)
Deliver:
1. **Content inventory.** For every destination, attraction, hotel, room type and vehicle category in the catalog: which of the fields in R1 exist, how many photos and videos exist, whether alt text, credit and license exist. Output a coverage table and a "gaps for the owner" list ordered by how many travelers it blocks.
2. **Current-state review.** Screenshots (360, 768, 1280 px; light and dark) of the builder destination step, place and attraction selection, hotel and vehicle selection, `/gallery`, `/places/[slug]` and `/packages`. State exactly what is thin or broken.
3. **Header audit.** Which public routes show the header and which show the Gallery link today; confirm dashboards do not.
4. **Data model plan.** New tables and columns for R1 and R2, migrations with rollback, and the backfill for existing rows.
5. **Storage and delivery plan.** Buckets (private upload, public published), image sizes and formats, video handling (R2), CDN and caching, the `next/image` host list (the exact Supabase project host; `images.unsplash.com` for SAMPLE only), CSP changes for media.
6. **Performance plan** and budgets for the gallery and the builder with photos.
7. **Effort and risks per phase.**

# WAVES
- **Wave 0: Rich destinations, photos and the Gallery** (R1 to R11 below, which also delivers A7, A9, B7, B9 and N6 to the detail given there). Branch `content/rich-destinations`.
- **Wave 1: Choose well and trust** (A2, A4, A6, A11, B1 to B6, B9, C1, C2, E1, F1, G2, H1, I1, I2, I6, J1, K1, N1, N2, N8).
- **Wave 2A: The traveler journey** (A1, A3, A5, A7 to A10, B7, B8, C3 to C8, D1 to D4, E2, E3, E4, E6, F2 to F6, G1, G3, G4, G6, G7, H2, H3, H5, H6, I3 to I5, N3 to N7, N9).
- **Wave 2B: Partners, staff, support and growth** (H4, J2 to J5, K2 to K6, L1 to L3, L5, L6, M1, M4, M5, M8).
- **Wave 3: Later** (D5, E5, E7, G5, K7, L4, M2, M3, M6, M7).

# REQUIREMENTS, PART 1: CONTENT AND GALLERY (WAVE 0)

## R1. Rich content model and completeness gate
- **Destination** (for example a town or region): name, slug, region, hero image, one-line "known for", "why go" (2 to 4 sentences), best for (interest tags), best months, typical stay in nights, weather note, practical tips, getting around, how long from the previous common stop, pairs well with, coordinates, status, sources.
- **Place** (attraction or sight inside a destination): name, slug, destination, category (wildlife, culture, beach, hills, food, adventure, wellness), summary, long description, highlights (list), best time of day and months, typical visit duration, how to get there, entry and ticket information (linked to the attraction options and prices from the pricing module, never copied by hand), accessibility notes, dress code and etiquette, nearby places, coordinates, cover image, status.
- **Hotel:** gallery of photos, room types each with their own photos and bed layout, amenities, area description, location pin, distances to the main places, cancellation rule, real review summary only when real reviews exist.
- **Vehicle category:** photos (exterior and interior), seats, luggage, features.
- **Completeness gate (admin-editable minimums, shown as a meter in the dashboard):** a destination or place is published to travelers only with a hero image, alt text, summary, and at least the minimum photo count; a hotel needs the minimum photos (including room photos), bed layout, rates, policies and location pin. Anything below the gate is invisible to travelers and flagged for staff.

## R2. Media handling
- A single `media_items` model for images and videos: type, storage path, alt text (required to publish), caption, credit, license and source, consent confirmation, width and height (for layout stability), focal point, sort order, owner entity (destination, place, hotel, room type, vehicle), status (draft, in review, published, archived), uploaded by, timestamps.
- Upload safety: allowed types checked by content (not just extension), size limits, EXIF and GPS data stripped, safe generated filenames, private upload then publish, no executable or SVG uploads, rate limits.
- Delivery: responsive sizes, AVIF and WebP, blur placeholders, lazy loading, correct width and height to avoid layout shift.
- **Videos:** short clips only (limits are admin settings; suggest 60 seconds and a size cap), with a poster image, captions or a text description, loaded only when opened, never autoplay with sound, not loaded on data saver until tapped. Allow either uploaded MP4 and WebM files or a privacy-friendly embed that loads only after the traveler clicks; update the CSP accordingly and record the choice in `docs/DECISIONS.md`.
- Every published item needs credit and license. SAMPLE or placeholder media is allowed only in development and a release check fails if any exists in production data.

## R3. Header and navigation
- "Gallery" is a top-level link in the public header on **every public route** (home, journeys, plan your trip, gallery, place pages, policies, sign-in and sign-up, voucher verification, checkout, error pages), in the desktop nav and the mobile drawer, with an active state.
- Dashboards (every role) do not show the public header or a Gallery link. They keep a "Back to website" link. Gallery management lives in the dashboards (R7).
- Test: every public route renders the Gallery link; no dashboard route does.

## R4. The Gallery page (`/gallery`, separate from `/packages`)
- It does not contain package details. It is about **places**.
- A grid of **cards, one per place**: cover photo (consistent ratio), place name, destination, category chip, "12 photos, 2 videos", Genesis card style with hover lift.
- Filters and search: destination or region, category, best month, text search; result count; paginated "Load more" (not endless scroll); an empty state with "Clear filters".
- Fast and stable: skeleton cards, no layout shift, only above-the-fold images eager.
- Keyboard and screen-reader friendly: each card is one link or button with a clear name.

## R5. The place popup, with deep links
- Clicking a card opens a **popup (dialog)** over the gallery. The same content is also a normal full page at `/places/[slug]`, so the link can be shared and indexed. Implement with an intercepted route so a direct visit shows the full page and a click from the gallery shows the popup. Closing returns to the gallery with its filters and scroll position, and the browser back button closes the popup.
- **Popup content:** a media carousel mixing photos and videos with a thumbnail strip, swipe on touch and arrow keys; title, destination, category chips; sections for About, Highlights, Best time, How long to spend, Getting there, Tickets and entry (price "from" computed by the pricing module, with its basis), Accessibility, Dress code and etiquette, Nearby places (cards that open their own popup), a mini map, and "Journeys that include this place" as links to the packages page.
- **Sticky action bar:** primary button "Add to my trip" (adds the place to the current draft in the correct route order with any warnings, or starts a new draft); secondary Share (copy link). One primary action only.
- Mobile: full-screen sheet with a visible close button and swipe-down to close.
- Accessibility: focus trap, labelled dialog, Esc to close, focus returns to the card, carousel controls with names, captions available, `prefers-reduced-motion` respected, works in both themes.

## R6. Discovery inside the tour builder
- **Destination step ("Where would you like to go?")** becomes a visual discovery step: destination cards with hero photo, "known for", best months, typical nights and a "from" price where the pricing module can compute one. Tapping a card opens the same rich popup (R5 layout) with "Add to my trip". Filters by interest and season; a map with photo pins; a "Not sure? Answer 3 questions" entry to the quiz (A1) if it exists; ready-made trips (A2) above the grid if they exist.
- **Place and attraction step:** each option shows a photo, a one-line summary, the duration and its options (variants or ticket types) with prices; tapping opens the popup.
- **Hotel step:** a photo carousel on each card (minimum photo count from the gate), a lightbox, room types with photos and bed layout, amenities, map and distance to the main places, cancellation rule. Keep the three recommended picks and the five filters from `docs/V3_SERVICES_PROMPT.md` (B1 to B6) as the default view.
- **Vehicle step:** category photos (exterior and interior), seats, luggage, comparison.
- **Guidance:** "Typical stay" and "Pairs well with" hints on each stop so first-time visitors know how long to stay and what to combine. Real data only.
- The builder never lists a destination, place or hotel that fails the completeness gate.

## R7. Management in dashboards (ADMIN and WEBSITE_MANAGER only)
- A "Gallery and content" list view: filter by destination, place, status and completeness; add, edit, delete (soft delete with restore), reorder by drag and keyboard, bulk upload, publish and unpublish.
- Required before publishing: alt text, credit and license, consent where people appear. Crop and focal-point control. A completeness meter per destination, place and hotel.
- Every change writes an audit log entry. Other roles are forbidden by RLS and server checks, with negative tests. Guests and travelers see only published items.

## R8. Partner uploads
- Hotels upload property and room photos and set the bed layout during onboarding and from their portal, with clear guidance (minimum size, what to photograph). Vehicle partners upload vehicle photos and a driver photo with consent.
- Uploads start as "in review"; staff approve before travelers see them. Rejections include a reason and a way to resubmit.

## R9. SEO and performance
- Place pages: unique title and description, `TouristAttraction` and `ImageObject` (and `VideoObject` where applicable) structured data, image sitemap entries, canonical URLs from the `SITE_URL` setting. No thin pages: a page below the gate is not indexed and not linked.
- Budgets: gallery grid and place popup meet the existing Core Web Vitals and bundle budgets on a throttled mobile connection; the popup loads only the first image eagerly and prefetches the next; videos are never preloaded.

## R10. Content pipeline (also write `docs/CONTENT_GUIDE.md`)
- A shot list per destination and place: one cover image, 6 to 10 gallery photos, one short video, plus minimum resolution (long edge at least 2,000 px), no watermarks, people only with consent, and required credit and license.
- A sourcing checklist: my own photography, partner photos with written permission, photos from a hired photographer, and licensed images with the license recorded. Unsplash and similar sources are placeholders only until I approve their license terms for production.
- A priority order: start with the destinations and places that most travelers visit, taken from the catalog and from booking data.
- An admin report: what is missing, per destination, so the owner can plan shoots and requests.

## R11. Tests and acceptance
- Every public route shows the Gallery link; no dashboard route does.
- `/gallery` is separate from `/packages` and lists place cards with filters and pagination.
- A card click opens the popup; Esc and the back button close it; focus returns to the card; direct visit to `/places/[slug]` renders the full page; "Add to my trip" opens or updates the builder draft with the place in route order.
- The builder destination, place, hotel and vehicle steps show photos for every listed item; nothing below the completeness gate is listed.
- Axe passes in both themes; keyboard-only walkthrough of gallery, popup and builder; reduced-motion respected; screen-reader labels checked.
- Lighthouse mobile and desktop and slow-4G checks meet the budgets; videos load only on demand.
- Upload safety tests (wrong type, oversized, SVG, EXIF removal); alt text, credit and license required before publish; RLS and server negative tests for every role; soft delete and restore; audit logs written.
- A release check fails if production data contains SAMPLE media, missing alt text or missing credit and license.


# REQUIREMENTS, PART 2: V3 BY AREA (WAVES 1 TO 3)
Acceptance criteria are the minimum. "Owner" means input only I can give; use the stated default until then.

## A. Helping travelers decide
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| A1 | Three-question trip quiz (who, style, budget) | Skippable, no PII, ends in a ready-made trip or a pre-filled builder; answers saved to the draft | none | 2A |
| A2 | Ready-made trips by interest (honeymoon, family, wildlife, culture, beach, budget, solo), length and season | Templates in the database, editable by ADMIN and WEBSITE_MANAGER; "From" price computed by the pricing module with its basis stated; "Customize" opens the builder with the template loaded | Owner: trip content and photos | 1 |
| A3 | Best time to visit by month | Per destination, month data (weather, crowds, festivals, park closures) from owner or official sources with a source and date; links to the closure and Poya calendar | Owner: data (hidden until supplied) | 2A |
| A4 | Pace meter (Relaxed, Balanced, Packed) | Computed from driving hours, stops and activity hours per day; thresholds are admin settings aligned with the fatigue rules; a text explanation, not color alone; tests with fixtures | none | 1 |
| A5 | One-tap "make it cheaper" or "make it more luxurious" | Swaps hotel tier, vehicle category or activities within constraints; shows the price difference from the pricing module; never changes anything without confirmation; undo | none | 2A |
| A6 | Price calendar and per-person, per-day price view | Cheapest start dates over a range from the pricing module and real availability; cached with invalidation; clear that cheaper does not mean unavailable | none | 1 |
| A7 | Map of all stops with drive times and photos | MapLibre, accessible list alternative, theme-aware style, works on a small screen | map tile provider terms | 2A |
| A8 | Wishlist and compare two trips | Saved places and trips for signed-in users; side-by-side price, days, pace | none | 2A |
| A9 | Destination guides, hidden gems, food guide, short videos | CMS-managed pages with required alt text and captions on videos; size limits | Owner: real content | 2A |
| A10 | Share a plan with family, with voting | Read-only share link (short token, no PII); participants vote on options without accounts; votes rate limited; the owner finalizes | none | 2A |
| A11 | Honest "included and not included" on every price | One source from the database used in builder, review, emails, PDF and voucher; test that all agree | Owner: wording | 1 |

## B. Choosing among many hotels
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| B1 | Three picks per stop: Best value, Most comfortable, Best located | Deterministic and explainable; picks differ from each other; handles fewer than three; respects party size, room allocation, accessibility and dates; one tap to accept; "See all" paginated below; golden fixtures | none | 1 |
| B2 | "Why we picked it" line | Generated only from real data fields (distance, family rooms, meals, rating); no invented text | none | 1 |
| B3 | Only checked hotels with rooms free on the traveler's dates | Uses allotments with the existing inventory rules; before dates are set, show "check dates"; completeness gate enforced | none | 1 |
| B4 | At most five filters | Budget, style, area, family or accessibility, meals; state kept in the URL; fast on thousands of rows | none | 1 |
| B5 | Compare 2 or 3 hotels | Side by side, price per person per night, bed layout, cancellation rule; keyboard accessible | none | 1 |
| B6 | Ranking by real quality | Score from rating (verified, with a small-sample adjustment), reply speed, confirmation rate, cancellation rate and profile completeness; weights are admin settings; partners can see their own components; no paid placement unless I decide, and then labelled "Sponsored" | Owner: approve weights | 1 |
| B7 | Map view with distance to what the traveler is visiting | Clustered pins, list alternative, distances from stored coordinates | none | 2A |
| B8 | Hotel types explained | Boutique, tea-estate bungalow, eco-lodge, villa, homestay, beach resort, with plain definitions | Owner: wording | 2A |
| B9 | Room photos, bed layout, cancellation rule and "good for" badges | Badges derived from data (for example family rooms, step-free, quiet location); editable by the hotel and approved by staff | none | 1 |

## C. Transport
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| C1 | Vehicle suggestion by group and luggage | Vehicle data includes seats and large bags; suggestion explained in plain words; plain comparison table | none | 1 |
| C2 | Driver profile | Photo, first name, languages, years, rating from real partner data with consent; shown after assignment; before booking show the vehicle category only | none | 1 |
| C3 | Child seats, wheelchair-friendly vehicles, language match | Requests flow to partners; assignment rules respect them; flagged if unmet | none | 2A |
| C4 | Scenic trains and seats; domestic flights | Trains per existing railway flow; flights are request-based with a manual quote unless I choose an integration | Owner: flights decision | 2A |
| C5 | Meet and greet, flight-delay handling, live driver ETA | Flight status adapter (mock in development); driver location shared only during the pickup window with consent; ETA page; no retention beyond policy | Owner: flight-data provider and cost | 2A |
| C6 | Arrive at one airport, leave from another | Builder and pricing support it; tested | none | 2A |
| C7 | Replacement driver or vehicle flow | Traveler informed automatically with new details; audit logged | none | 2A |
| C8 | Tolls and highway costs explained | Included or excluded text from the database per policy | Owner: policy | 2A |

## D. Experiences and add-ons
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| D1 | Experiences catalog (safaris, whale watching, surfing, diving, hiking, cooking classes, tea factory visits, ayurveda, bird watching, cycling, cultural shows) | Uses the options model (variants or ticket-only); admin-managed supplier records (no login needed at first); seasonal availability | Owner: suppliers and prices | 2A |
| D2 | Special touches (honeymoon decor, cake, beach dinner, photographer) | Add-ons priced by the pricing module with the platform margin | Owner: suppliers | 2A |
| D3 | Time slots, ticket types, permits, dress code, etiquette | Fields and content per attraction; shown in builder and confirmation | Owner: content | 2A |
| D4 | Seasonal notices | Driven by the A3 data and the closure calendar; shown at selection time | Owner: data | 2A |
| D5 | SIM or eSIM, currency exchange, luggage storage, insurance, visa help | Optional "Extras" entries fulfilled by partners or link-outs with clear disclosure; insurance only through a licensed partner; visa links point to official government pages only | Owner: agreements and licensing | 3 |

## E. Booking and payment
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| E1 | Guest checkout, Google and Apple sign-in, saved travelers | Verify each works; saved travelers editable and encrypted where personal | Apple developer account | 1 |
| E2 | Split payment, deposit and balance reminders | Per THE SPEC; reminders through the notification centre | none | 2A |
| E3 | Hold a price for 24 to 48 hours | Price lock and soft inventory hold with a TTL setting; limits per user and rate limits against hoarding; expiry reminder; tests | none | 2A |
| E4 | Bank transfer and local payment options, with clear status | Statuses: awaiting slip, under review, confirmed; admin review screen; audit logged | Owner: bank details | 2A |
| E5 | Promo codes, gift cards, gift-a-trip | Promo codes through the pricing module (margin floor respected, no stacking by default); gift cards with expiry and terms from the accountant, fraud limits, liability recorded | Owner and accountant: terms | 3 |
| E6 | Refund tracker | Shows real refund and payout states from the ledger | none | 2A |
| E7 | Group and corporate bookings with a quote request | Quote form creates a lead in the staff inbox with owner, status and follow-up | none | 3 |

## F. Before the trip
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| F1 | Confirmation PDF, voucher QR, "your next step" card | Per `docs/V2_CHANGE_PROMPT.md` WS6; honest status wording; both themes on screen, light in print | none | 1 |
| F2 | Checklist: documents, visa links, packing, money and tipping guide | Official links only; packing list from the database | Owner: content | 2A |
| F3 | Reminders at 30, 7 and 1 days | Through the notification centre with the traveler's preferences | none | 2A |
| F4 | Self-service small changes, add a traveler, add to calendar | Small changes without a ticket where rules allow; others create a change request with price preview | none | 2A |
| F5 | Dietary, celebration and mobility notes to hotels and drivers | Passed through masked partner views only | none | 2A |
| F6 | Airport arrival guide and emergency contacts | Verified numbers from official sources, shown on the trip page and PDF | Owner: confirm numbers | 2A |

## G. During the trip
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| G1 | Today's plan, driver and hotel in one offline screen | Installable PWA; caches only what is needed (no passports); freshness and sync indicators | none | 2A |
| G2 | One-tap help by WhatsApp and SOS that works offline | SOS falls back to pre-filled SMS or WhatsApp with last-known location and dial buttons; clear text that it does not replace emergency services | Owner: confirmed contacts | 1 |
| G3 | Mid-trip check-in message | Template through the notification centre; a bad answer opens a ticket with a priority | WhatsApp provider | 2A |
| G4 | Alerts for weather, park closures, delays | Park closures from the calendar; weather through an adapter | Owner: weather provider | 2A |
| G5 | Basic Sinhala and Tamil phrases | Content module with audio optional | Owner: reviewed translations | 3 |
| G6 | Digital tipping | Per the existing tip flow; ledger to the partner; clear that it is optional | none | 2A |
| G7 | Problem playbooks | In-app guidance for "hotel not as promised" and "driver late" that opens a ticket | Owner: content | 2A |

## H. After the trip
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| H1 | Verified reviews with photos | Only from travelers with a completed tour; moderation queue; photo consent; no incentivized reviews without disclosure; hotels and drivers may reply | none | 1 |
| H2 | Separate ratings for driver, hotel and activity | Feeds the B6 score and partner scorecards | none | 2A |
| H3 | Trip summary and memory page | Map, days and photos with a share link that excludes personal data | none | 2A |
| H4 | Rebooking offer and loyalty rewards | Rules engine with credits tied to completed tours, expiry and no cash value; default off | Owner and accountant: rules | 2B |
| H5 | Referral rewards | Per the existing referral and influencer rules, with no stacking | none | 2A |
| H6 | Feedback sent to partners | Aggregated, respectful, no traveler PII | none | 2A |

## I. Trust and safety
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| I1 | Verified-partner badges | Criteria are an admin-editable checklist; a badge appears only when every check is complete and current; expiry removes it | Owner: criteria | 1 |
| I2 | Plain-language policies and an "if something goes wrong" page | "In short" summaries built from live policy values; full text unchanged | Owner: approves wording | 1 |
| I3 | Real company, registration and license details | Fields hidden until I supply real values | Owner: numbers | 2A |
| I4 | Safety tips and scam awareness | Content module (solo women, families, older travelers) | Owner: reviewed content | 2A |
| I5 | Complaints process with promised response times | Public page and ticket category; times from admin settings; breaches alert staff | Owner: promised times | 2A |
| I6 | No fake urgency or reviews | Automated check on public routes for countdowns, scarcity text and static review content | none | 1 |

## J. Support
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| J1 | WhatsApp Business plus a help center | Click-to-chat at decision points; searchable help articles; contact details from settings | Owner: number and hours | 1 |
| J2 | Support tickets with response-time targets | Statuses, assignment, internal notes, SLA timers, escalation; customers see their tickets | none | 2B |
| J3 | Callback request | Form creates a ticket with time-zone-aware preferred time | none | 2B |
| J4 | Status page | A simple public page fed by health checks and manual notices | none | 2B |
| J5 | Notification centre across email, WhatsApp and push | Per-user preferences, quiet hours, templates stored in the database, consent records; push only after consent | WhatsApp provider | 2B |

## K. Features by role
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| K1 | Traveler | My bookings (all statuses), document vault, wishlist, saved travelers, referral earnings | none | 1 |
| K2 | Hotel | Rates and calendar, photos, arrivals, payouts, performance, reviews, last-minute room offers, staff accounts, iCal sync | none | 2B |
| K3 | Driver or vehicle owner | Job cards, route prices, document-expiry alerts, earnings, ratings, navigation links, multi-vehicle fleets | none | 2B |
| K4 | Influencer | Link and QR, stats, ready-made posts and photos with disclosure text, promo codes, payout history, rules page | Owner: assets and terms | 2B |
| K5 | Website manager | Content calendar, media library, review moderation, impact finder, task queue | none | 2B |
| K6 | Admin | Command center, finance and reconciliation, partner scorecards, fraud monitor, audit log viewer, system health, exports | none | 2B |
| K7 | New roles: travel agent (B2B), guide, support agent, read-only accountant, partner staff | Design document first: RBAC matrix, RLS, screens; build only roles I approve | Owner: which roles | 3 |

## L. Growth and marketing
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| L1 | Landing pages per destination, interest and season | Unique useful content per page (no thin pages), structured data, sitemap, internal links | Owner: content | 2B |
| L2 | Blog and short videos; Google Business and TripAdvisor presence | Blog workflow; a checklist of the steps I must take on those platforms | Owner: accounts | 2B |
| L3 | Consent-based email and WhatsApp reminders for unfinished plans | Opt-in only, easy unsubscribe, frequency caps, honest wording | WhatsApp provider | 2B |
| L4 | Partnerships (agents, universities, airlines, wedding planners, layover visitors) | A partner-offer page and tracking links using the referral system | Owner: deals | 3 |
| L5 | Responsible-tourism page | Content from me; no unverifiable claims | Owner: facts | 2B |
| L6 | Seasonal campaigns and festival pages | Campaign pages with scheduled start and end; honest dates | Owner: calendar | 2B |

## M. Operations and business
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| M1 | Partner vetting, scorecards, spot checks | Vetting checklist and audit trail in admin; scorecards from real metrics; spot-check scheduling | Owner: checks | 2B |
| M2 | Supply planning per destination and season | Dashboard of supply (rooms, vehicles) versus demand by destination and month | none | 3 |
| M3 | Backup plans for monsoon, closures, strikes, flight disruption | "Disruption mode" tool: find affected bookings, bulk notify, suggest alternatives; plus a written playbook | Owner: playbook | 3 |
| M4 | Pricing rules: early-bird, group, last-minute, peak, margin floor | In the pricing module with settings, golden vectors and the profit guard; admin preview of the effect | Owner: rules | 2B |
| M5 | Payout schedule and accounting export | Schedule setting; CSV export mapped with my accountant | Accountant | 2B |
| M6 | Staff playbooks | Markdown playbooks in the repo and the help area for staff | Owner: processes | 3 |
| M7 | Insurance, terms, privacy and refund policy | A structure with placeholders only; text reviewed by a professional; nothing invented | Owner: professionals | 3 |
| M8 | KPI dashboard | Visits, plans started, paid bookings, cancellations, ratings from the measurement plan; consent-aware | none | 2B |

## N. Iconic and easy
| ID | Requirement | Acceptance | Owner input / dependency | Wave |
|---|---|---|---|---|
| N1 | "Plan in 60 seconds" | Scripted Playwright journey on throttled 4G shows a median of 60 seconds or less from landing to a first price; claim shown only while the test passes | none | 1 |
| N2 | "The price you see is the price you pay" | Test proves the checkout total equals the displayed total in every display currency with taxes and fees shown up front; the claim is hidden if any extra fee appears | none | 1 |
| N3 | Signature route-line animation while the trip builds | Functional feedback, subtle, respects `prefers-reduced-motion`; recorded in `docs/DECISIONS.md` as an owner-approved exception to the Genesis decoration rule | none | 2A |
| N4 | Pace meter as a signature feature | Presented consistently in builder, trip page and PDF (A4) | none | 2A |
| N5 | "Meet your driver" and a local-host promise | Real data and consent only; promise wording from me | Owner: wording | 2A |
| N6 | Hero video, real photos, one consistent design | Video behind a flag until licensed; Genesis consistency checked in both themes | Owner: license and photos | 2A |
| N7 | Installable PWA, fast on slow networks | Manifest, service worker, icons, offline pages; Lighthouse PWA and performance budgets met | none | 2A |
| N8 | Plain words, accessibility, step-free travel | WCAG 2.2 AA in both themes; reading-level report; screen-reader pass on builder and checkout; accessibility filter data | none | 1 |
| N9 | Recommendations from real bookings | Shown only above an admin-set minimum number of real bookings, aggregated, no individual data; hidden otherwise | none | 2A |

# WAVE 0 PHASES
- **Phase 0:** audit and plan (above). STOP.
- **Phase 1: Data and media foundation:** R1 and R2 with migrations, storage, upload safety, completeness gate and tests. STOP.
- **Phase 2: Gallery page, popup and header:** R3, R4, R5, R9. STOP.
- **Phase 3: Builder discovery and richer hotel and vehicle cards:** R6. STOP.
- **Phase 4: Management and partner uploads:** R7, R8, plus the content guide and admin completeness report. STOP.
- **Phase 5: Verify:** all of R11, before and after screenshots and metrics, and an owner checklist of the content still missing. STOP.


# OWNER INPUT NEEDED
The V3 owner-input list is consolidated in Phase 0 (Part 1, item 5) from the "Owner input" column. For Wave 0:
- Real photos and short videos, with credit and license, starting with the most-visited destinations and places.
- Written text for destinations and places, or approval of drafts built from cited official sources.
- The decision on uploaded videos versus embeds.
- Permission and consent for any photos of people, drivers and hotel staff.
- Minimum photo counts and video limits (defaults will be proposed in Phase 0).
- The list of destinations and places to cover first.

# PER-WAVE DEFINITION OF DONE
- Every ID in the wave is EXISTS and TESTED in `docs/SPEC_COVERAGE.md`, or has an approved deferral with a reason.
- Unit, database, RLS (negative) and end-to-end tests pass under both time zones; golden vectors extended.
- Lint, typecheck and build pass with no ignore flags; dependency audit shows no High or Critical findings.
- Accessibility (axe in both themes), Lighthouse mobile and desktop and slow-4G checks meet the existing budgets.
- Copy follows `docs/HUMANIZE_PROMPT.md`; every claim is verified or hidden.
- Load test results for the new search, ranking and calendar features at the scale in the Phase 0 plan.
- Before and after metrics against the baseline from Phase 0, honestly reported.
- A short owner checklist of anything still waiting on me.
- For Wave 0, the acceptance tests in R11 also apply and must pass.

# QUALITY BAR
Easy for every kind of user, calm and premium, honest in every sentence. If an item would make the product more confusing, say so and propose a simpler version instead of building it as written.

A first-time visitor who knows nothing about Sri Lanka should be able to open the builder, see beautiful and honest photos with clear details, understand where to go and for how long, and add a place to their trip in two taps. If any part makes this harder, propose a simpler version.

---

# LAUNCHER MESSAGE (paste into the agent after saving the file)

Read `AGENTS.md` and `docs/V3_SERVICES_AND_GALLERY_PROMPT.md` in full. Do not change any code or build anything yet. Run Phase 0 (read-only), both parts: the status table for all 110 IDs, the data model plan, the scale plan, the measurement plan, the owner-input list and the wave plan; plus the content inventory and coverage table, current-state screenshots, the header audit, the storage and performance plans and the owner gap list for Wave 0. Create branch `content/rich-destinations` for Wave 0. Save evidence under `docs/evidence/gallery/` and `docs/evidence/v3/` and stop for my approval.
