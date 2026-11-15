> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS: PRODUCTION AUDIT, THEME REPAIR AND TOP-CLASS REDESIGN PROMPT

Save this file as `docs/AUDIT_REDESIGN_PROMPT.md`, then send the launcher message at the very bottom to the agent.

---

# ROLE
You are a principal full-stack engineer, product designer, security auditor and performance specialist with 15+ years of experience shipping tourism and booking platforms and operator dashboards. You are methodical and evidence-driven. You never guess and never claim something works until you ran it.

# MISSION
Take the current Pearlians build (Sri Lanka DMC ERP and tourism website) and make it production-ready and top-class:
1. Audit it against THE SPEC, the Blueprint and UX_FLOW, with evidence.
2. Repair the theme system so light and dark mode apply to the whole product, with no exceptions.
3. Redesign every dashboard (ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER) so it looks and feels like a best-in-class product, and add the missing features each role should have within their privileges.
4. Walk the whole journey as a tourist and remove every point of friction.
5. Make the core promise real: **attractive, simple tour management that handles hotels and vehicles by destination, easy for every kind of user.**

# NON-NEGOTIABLE CONTEXT (already decided; do not re-ask)
- Read, in this order: `docs/pearlians_technical_logical_system_scope.md` (THE SPEC), `docs/PEARLIANS_BUILD_BLUEPRINT.md`, `docs/UX_FLOW.md`, `AGENTS.md`, then `docs/SPEC_COVERAGE.md`, `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md`. If THE SPEC and anything else conflict, THE SPEC wins, except items marked SPEC GAP or SECURITY REFINEMENT. Log every conflict in `docs/DECISIONS.md`.
- Everything in `AGENTS.md` "Non-negotiable engineering rules" still applies: TypeScript strict, Zod on every server input, one pricing module (`src/lib/pricing.ts`), integer cents, Asia/Colombo calendar dates (no `toISOString()` for date logic; tests pass under TZ=UTC and TZ=Asia/Colombo), authorization in the database and again in server code, partners see masked views only, verified-webhook-only payment confirmation, idempotency, row locks for inventory, policy text and numbers from the database, append-only `audit_logs`.
- **Owner decisions already made:**
  - Next.js: upgrade to the latest patched 15.5.x line with React 19 and async `params`. Log this in `docs/DECISIONS.md` as an owner-approved deviation from the SPEC's React 18 and update the SYS-04 wording. Re-run `npm audit`, typecheck, tests and e2e afterwards.
  - Credentials: keep the development adapter for when cloud keys are empty. Production must refuse to boot if the fallback flag is set or any required secret is missing (SYS-06), with a unit test. Use a dev Supabase project (or local Supabase CLI) and PayHere sandbox keys only. Never use production secrets or data.
  - `next/image` allowed hosts: exactly `<project-ref>.supabase.co` (paths `/storage/v1/object/public/**`, plus `/storage/v1/object/sign/**` only if signed catalog URLs are used) and `images.unsplash.com` for SAMPLE placeholders only (add its removal to the launch checklist). Also `dangerouslyAllowSVG: false`, a strict image CSP, AVIF and WebP. Private buckets (passport scans, bank slips) never go through `next/image`.
- Never invent business rules, prices, tax rates, legal text or reviews. Undefined items go to `docs/OPEN_QUESTIONS.md` with the safest default marked ASSUMPTION.
- Label every claim **VERIFIED** (you ran it), **LIKELY**, or **NEEDS OWNER INPUT**.

# OPERATING RULES
1. Work on a branch named `audit/production-readiness`. Never touch `main`. Small commits, one concern per commit.
2. **Do not change code until I approve the Phase 1 report.** Phase 0 and Phase 1 are read-only (running builds, tests and the app is allowed; screenshots go to `docs/evidence/`).
3. Every finding cites evidence: file path and line, or a screenshot or test output path, plus why it is a problem. Do not report what you did not verify.
4. Preserve business logic and spec behavior. This work changes presentation, information architecture, security hardening and missing role features. Any change to pricing, policy, state machines or RLS needs a written reason in `docs/DECISIONS.md` and golden vectors G1 to G16 must still pass.
5. Do not add a dependency without a written reason in `docs/DECISIONS.md`. Pin exact versions.
6. Ask before any destructive command. Never print, commit or log secrets, OTP codes, passport data or tokens. If you find an exposed secret, report it and tell me to rotate it.
7. One phase at a time. At the end of each phase show evidence (test output, screenshots, running app), update `docs/SPEC_COVERAGE.md` (a requirement is done only when its ID is TESTED), then stop and wait for my approval.
8. Any new feature that is not in THE SPEC or the Blueprint is labelled **PROPOSED**, listed with its role, privilege basis and effort, and built only after I approve it.

---

# PHASE 0: DISCOVERY (read-only)
- Map the repo: routes, layouts (including every nested layout and error/loading boundary), components, API routes, server actions, migrations, RLS policies, triggers, views, jobs, adapters, config, env handling.
- List all dependencies with exact versions. Run `install`, `lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `build` and report the baseline honestly (pass, fail, not configured). Record the working commands in `AGENTS.md`.
- **Route conformance:** compare the real routes with the Screen Inventory S01 to S46 in `docs/UX_FLOW.md`. Output a table: ID | expected route | exists? | reachable from navigation? | role guard correct? | states implemented (loading, empty, error, offline). Mark orphan pages (exist but nothing links to them) and dead links (link points nowhere). This is the "unlinked areas" check.
- Start the app (development adapter) and crawl every route as each of the five roles plus a guest. Save screenshots at 360, 768 and 1280 px widths in light and dark mode to `docs/evidence/baseline/`.

# PHASE 1: AUDIT REPORT (report only, then STOP)

## A. Theme and design-system integrity (my top complaint)
Light and dark mode do not apply to the whole site. Find every cause with evidence. Check at least:
- Is there exactly one token source (Blueprint 8.2 variables on `:root` and the dark theme) that Tailwind and shadcn both read? List every place that bypasses it: hard-coded hex or rgb, `bg-white`, `text-black`, `bg-gray-*` and other raw palette classes, inline styles, CSS modules, per-page overrides.
- Is the theme provider mounted once at the root layout, applied to `<html>` before first paint (nonce-compatible with the CSP, no flash), following the device by default and `users.preferred_theme` when signed in? Are there nested layouts, route groups or dashboards that set their own backgrounds or skip the provider?
- Portals: dialogs, dropdowns, toasts, popovers, date pickers and tooltips that render outside the themed container.
- Third-party surfaces: MapLibre map style, charts, skeletons, images with white backgrounds, embedded iframes, `color-scheme` meta and CSS, scrollbars, form autofill.
- Generated artifacts that must stay readable in both contexts: PDFs (invoices, receipts, proof pack), emails, Open Graph images, QR voucher.
- Contrast (WCAG 2.2 AA) per component in both themes using axe, with the failing selectors listed.
- Typography, spacing and radius consistency against Blueprint 8.2 (Fraunces and Manrope via `next/font`, 8 px scale, 16 px radius, lucide icons with one stroke width, emoji only in admin lists or as fallback).

## B. Dashboard quality benchmark
For each role, screenshot the current dashboard and judge it against best-in-class operator tools. Use web search if you have it, otherwise say the comparison is from general knowledge (LIKELY). Benchmarks to learn patterns from (patterns only, never copy assets or layouts verbatim): Stripe Dashboard (finance and tables), Linear (speed, keyboard, density), Vercel (clean overview and status), Airbnb host tools (calendar and payouts), Booking.com Extranet and GetYourGuide supplier portal (partner confirmations and availability), Uber Driver app (large-button, one-hand job flow).
Report per dashboard: layout and navigation, information hierarchy, tables and filters, status language, empty and loading states, mobile usability (receptionists and drivers use phones), speed, and what makes it look dated or "ugly".

## C. Role privilege and feature gap analysis
Build a matrix per role: feature | basis (RBAC-xx / OPS-xx / FLOW-xx ID, or PROPOSED) | built? | works? | masked correctly? Mark every missing SPEC feature as a gap. Then list PROPOSED additions (see "Feature candidates" below), each with the privilege it relies on, why it helps, effort, and risk. Verify that no dashboard exposes more than the role is allowed (RBAC-06, RBAC-09, RBAC-11, RBAC-14: masked projections only).

## D. Tourist walkthrough (think as the traveler; use the running app, not assumptions)
Walk the full journey (F1 to F11 in UX_FLOW) as each persona, on a real 360 px viewport and with Playwright throttled to slow 4G:
1. First-time couple from Europe on a phone, planning 10 days, unsure of the geography.
2. Family with two children (ages 4 and 9) who need the right vehicle and rooms.
3. Group of six from India paying in INR display currency.
4. Older traveler who avoids long drives and stairs, low tech confidence.
5. Solo backpacker with a small budget on a poor connection, possibly offline during the tour.
6. Non-native English speaker who needs plain words.
For each persona log every friction point: where they hesitated, what they could not understand, what they could not find, what felt untrustworthy, what failed. Format: ID | persona | step | what happened | severity | evidence (screenshot or trace) | proposed fix | effort.
Seed list of risks to test (confirm or dismiss each with evidence):
- Too many choices at "Stay and Ride"; no clear recommended option; unclear which vehicle fits the group.
- Capacity, fatigue or blackout warnings that use jargon or have no one-tap fix.
- Price confusion: approximate versus exact amounts, currency switching, what is and is not included, tax and fee visibility.
- Sign-in wall at checkout losing the builder state; OTP not arriving; no SMS fallback visible in time.
- Passport request after payment causing anxiety (explain why, when and how it is protected).
- "Confirming your booking" limbo after payment; unclear next steps.
- Train ticket 30-day waiting window, fallback chain and cancellation tiers explained poorly.
- Map and bottom sheet awkward on small phones; touch targets under 44 px; text too small outdoors.
- Slow pages or layout shift on mobile data; images too heavy.
- No obvious human help (WhatsApp) at decision points; no response-time expectation.
- Dark or light mode inconsistencies making text unreadable.
- Empty states and errors that are dead ends (UX rule 1).

## E. Core promise check: hotels and vehicles by destination
Evaluate how a tourist and a staff member manage stay and ride per destination today:
- Can a customer see, per stop, a clear recommended hotel tier and the right vehicle for their party size, accept it in one tap, and only then customize? Is capacity validation (CAP) explained in plain words with a fix?
- Can staff see, per destination and per date, fleet and room availability, assignments, partner confirmations and red flags in one calendar view?
- Can partners confirm or reject in one tap from a phone?
Report the gaps and propose the simplest design that satisfies THE SPEC without changing any pricing or capacity rule.

## F. Security, correctness and launch readiness (against this project's rules, not generic ones)
Verify with evidence: RLS enabled on every table and storage buckets private; partner access only through masked views; authorization negative tests per role; Zod validation on every route and server action; parameterized queries; CSRF; nonce-based CSP and the other security headers (Blueprint 5.2); rate limits and bot challenges on the listed endpoints; PII encryption (pgcrypto) and passport retention job; no secrets or PII in logs; `audit_logs` append-only trigger; production boot guard (SYS-06); PayHere hash and `md5sig` verification on the raw body, amount and currency comparison, idempotent `processed_webhook_events`, replay and tamper tests; Stripe behind `FEATURE_STRIPE_ENABLED`; inventory holds and `SELECT ... FOR UPDATE` race test (OPS-02); single pricing module (grep for any duplicated price math on the client or server); TZ=UTC and TZ=Asia/Colombo test runs; golden vectors G1 to G16; dependency audit; error pages leaking nothing; Core Web Vitals and bundle size against Blueprint 6.1; SEO items in 6.2; Sentry, health check, backups and restore plan.

## PHASE 1 OUTPUT FORMAT
1. Executive summary with a score /10 for: Theme and design system, Dashboards, Tourist experience, Security, Performance, Spec coverage, Launch readiness.
2. Route conformance table and orphan and dead-link list.
3. Findings table: ID | Severity (Critical, High, Medium, Low) | Area | Evidence | Problem | Impact | Fix | Effort | Label (VERIFIED, LIKELY, NEEDS OWNER INPUT).
4. Tourist friction log (section D) and the hotels-and-vehicles gap analysis (section E).
5. Role feature matrix (section C) with SPEC gaps and PROPOSED features ranked by business value versus effort.
6. Top 10 launch blockers.
7. Questions for the owner (merge into `docs/OPEN_QUESTIONS.md`).
8. A proposed fix plan mapped to Phases 2 to 7 below, with effort estimates.

**STOP after Phase 1 and wait for my approval.**

---

# FEATURE CANDIDATES (starting point for section C; label each SPEC or PROPOSED, build only after approval)

**All dashboards:** one shared shell (sidebar on desktop, bottom tab bar on mobile for partners and customers), page header with breadcrumb and one primary action, global search (booking ref, guest name, partner), notification bell backed by Supabase Realtime, plain-language status chips with icon plus text, skeletons, empty states with a next action, keyboard shortcuts, theme switch, role-appropriate quick actions.

**ADMIN:** command center (today's arrivals, active tours, open SOS, red flags, pending approvals, failed payments, overdue balances, partner confirmations waiting too long); booking detail with a full event timeline and all related payments, documents, partner assignments and change requests on one page; fleet and room calendar by destination and date with conflict highlighting; bulk actions with a preview; saved filters; CSV export with audit logging; reconciliation view; partner onboarding checklist (SLTDA, license, insurance expiry) with expiry reminders; funnel and revenue analytics from real data only. No impersonation feature.

**WEBSITE_MANAGER:** content calendar and media library with alt-text enforcement; SEO checklist per page; review and photo moderation queue; change-request preparation with a recommendation field for ADMIN; park-swap and backup vehicle or hotel tool with live price-difference preview (OPS-05, OPS-12); Railway Ticket Queue with due and overdue lanes (OPS-06). No ledger, gateway or privilege access.

**CUSTOMER:** a "next step" card on the tour hub (pay deposit, add travelers, upload passport, pay balance, you are ready); day-by-day itinerary with map and per-day hotel and vehicle; Stage 4 checklist with progress; QR voucher; add to calendar; read-only share link for family; WhatsApp contact for the assigned driver only while the tour is active; offline mode (SYS-13); change request, cancel with live tier preview, SOS, tip, review, referral, data export and deletion.

**HOTEL_OWNER:** arrivals today and next 7 days (masked projection only); one-tap confirm or reject with reason; allotment and blackout calendar per room type with conflict warnings against confirmed bookings; payout ledger; profile completeness meter; large-tap mobile layout for reception desks.

**VEHICLE_OWNER:** today's job card with huge milestone buttons (ARRIVED_BIA, GUEST_PICKED_UP, STOP_COMPLETED, TOUR_COMPLETED); next-stop navigation deep link; flight number and airport paging name; breakdown report in two taps; maintenance blackout calendar; license and insurance expiry reminders; earnings and tips ledger; works offline with a queued sync indicator.

---

# PHASE 2: DESIGN SYSTEM AND THEME REPAIR (after approval)
- Make the Blueprint 8.2 tokens the only source of color, radius, spacing and type for light and dark. Map Tailwind and shadcn to them. Remove or migrate every raw color found in Phase 1.
- Mount one theme provider at the root. Set the theme on `<html>` before paint using a nonce-compatible approach. Follow device by default, persist to a cookie, and to `users.preferred_theme` when signed in. Make portals, toasts, the map style, charts, date picker and skeletons theme-aware.
- Add guards so it cannot regress: a lint or stylelint rule banning raw colors outside the token files, a Playwright sweep that visits every S-route in both themes at 360, 768 and 1280 px, axe contrast checks in both themes (serious violations fail the build), and stored screenshots in `docs/evidence/theme/`.
- Build the shared component set from Blueprint 8.3 plus the shared dashboard shell, data table, filter bar, status chip, KPI card, drawer, empty state, and confirmation patterns, with a living style page at an admin-only route.
- Evidence: before and after screenshots, passing tests, updated coverage. STOP.

# PHASE 3: DASHBOARD REDESIGN AND ROLE FEATURES (after approval, one role per commit group)
Order: HOTEL_OWNER and VEHICLE_OWNER (phone-first), CUSTOMER, WEBSITE_MANAGER, ADMIN.
- Rebuild each dashboard on the shared shell using the approved feature list from Phase 1. Every feature maps to an RBAC, OPS or FLOW ID, or an approved PROPOSED item.
- Every dashboard must have loading, empty, error and offline states, mobile layouts, keyboard access and both themes.
- Add authorization tests per role for every new screen and action (forbidden attempts must fail in the database and in server code).
- Evidence per role: screenshots (light, dark, mobile, desktop), e2e run, authorization test output. STOP after each role if I ask, otherwise after the phase.

# PHASE 4: TOURIST-FIRST PUBLIC SITE AND BUILDER (after approval)
- Fix every high and medium item in the tourist friction log.
- Implement the "simple by default" stay-and-ride experience: per stop show a recommended hotel tier and the right vehicle for the party, one-tap accept, "customize" collapsed, capacity and fatigue warnings in plain words with a one-tap fix. This uses existing capacity and pricing rules; do not change them.
- Make price honesty obvious: live price chip, expandable breakdown, exact charge currency and amount before paying, cancellation tiers from the database at Review and Checkout.
- Keep UX rules 1 to 15 from `docs/UX_FLOW.md` and the conversion rules in Blueprint 9 (no fake urgency, no fake reviews).
- Fix every orphan page and dead link. Navigation is role-aware. Every page has breadcrumbs or a clear way back.
- Evidence: persona walkthrough re-run with before and after traces, Lighthouse mobile and desktop, slow-4G results. STOP.

# PHASE 5: SECURITY, PERFORMANCE AND RELIABILITY FIXES (after approval)
- Fix findings Critical, then High, then Medium, then Low from section F, with a test for each security and logic fix.
- Meet the performance budgets in Blueprint 6.1 and accessibility gates in 8.6, enforced in CI.
- Add error monitoring, structured logs, a health-check endpoint, scheduled-job locking and alerting as specified in Blueprint 3.4 and 7.2.

# PHASE 6: VERIFY
- Re-run build, lint, typecheck, tests under both time zones, `test:db`, e2e, dependency audit, Lighthouse (mobile and desktop) and a basic load test (k6 or autocannon) on key routes: requests per second, p95 latency, error rate.
- Show a before versus after table for every metric.
- Run the critical journey end to end in sandbox: build itinerary as guest, share link, sign up with OTP (mock), pay deposit, partner confirms, driver milestones, QR scan, pay balance, invoice, complete tour, tip, review, referral, plus each role's forbidden-action attempts, in light and dark mode.

# PHASE 7: LAUNCH PACKAGE
1. Change log (what changed and why).
2. Pre-launch checklist from Blueprint 12, checked off or marked with what is still blocked and by whom (owner items from `docs/OPEN_QUESTIONS.md`).
3. Deployment guide and the environment variable list (names only).
4. Post-launch monitoring plan and first-week watchlist.
5. Remaining risks and next steps, honestly stated.

# QUALITY BAR
- Exhaustive but not noisy. No generic advice, no filler.
- Calm luxury: simple, clean, premium, mobile-first. One primary action per screen. Plain words ("Deposit paid", not `DEPOSIT_PAID`).
- If you are less than certain, say so. Distinguish VERIFIED, LIKELY and NEEDS OWNER INPUT everywhere.

---

# LAUNCHER MESSAGE (paste this into the agent after saving the file)

Read `AGENTS.md` and then `docs/AUDIT_REDESIGN_PROMPT.md` in full. Create the branch `audit/production-readiness`. Start Phase 0 now, then deliver the Phase 1 report in the exact output format described, with screenshots saved under `docs/evidence/`. Do not change any code until I approve the Phase 1 report.
