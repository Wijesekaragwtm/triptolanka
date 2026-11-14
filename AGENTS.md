# AGENTS.md: TripToLanka (Sri Lanka DMC ERP and tourism website)

## Read first, in this order
1. `docs/pearlians_technical_logical_system_scope.md` = THE SPEC. Source of truth for business logic.
2. `docs/PEARLIANS_BUILD_BLUEPRINT.md` = the build plan: coverage matrix (Section 2), gap rules (Section 4), security (5), quality (7), design (8), phases (11).
3. `docs/UX_FLOW.md` = every user journey, screen, state and message. Build screens and flows exactly as described; if a flow conflicts with THE SPEC, THE SPEC wins.
4. `docs/SPEC_COVERAGE.md`, `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md` = live trackers you maintain.

If THE SPEC and the blueprint conflict, THE SPEC wins, except blueprint items marked SPEC GAP or SECURITY REFINEMENT. Log every conflict in `docs/DECISIONS.md` and ask the owner.

## How to work
- One phase at a time (Blueprint Section 11). Finish, show evidence (test output, running app), then stop and wait for approval.
- Never invent business rules, prices, tax rates, legal text or reviews. If something is undefined, add it to `docs/OPEN_QUESTIONS.md`, use the safest default, mark it ASSUMPTION.
- Mark claims as VERIFIED (you ran it), LIKELY, or NEEDS OWNER INPUT. Never say it works until you ran it.
- Work on git branches, small commits, one concern per commit. Never touch main directly.
- Add a dependency only with a written reason in `docs/DECISIONS.md`. Pin exact versions.
- Ask before running destructive commands. Never use production secrets or production data.

## Non-negotiable engineering rules
- TypeScript strict. Validate every input with Zod on the server. Parameterized queries only.
- ONE pricing module: `src/lib/pricing.ts`, used by client estimates and server totals. The server recomputes price at checkout and never trusts client totals.
- Money: integer cents or a decimal library. Never floating point sums. Contract currency is USD. Display currencies: USD, LKR, EUR, GBP, AUD, INR (convert only for display and payment).
- Dates are calendar dates in Asia/Colombo. Never use `toISOString()` for date logic. Tests must pass under TZ=UTC and TZ=Asia/Colombo.
- Authorization is enforced in the database (RLS, triggers, masked views) and again in server code. Partners see masked views only, never base tables.
- Payment confirmation comes only from a verified webhook or server-side status check. Verify signatures on the raw body. Make every webhook, payment and refund idempotent.
- Inventory: soft hold before payment, row locks (`SELECT ... FOR UPDATE`) for the final lock, never overbook.
- Cancellation and refund tiers, settings and policy text come from the database and are editable by ADMIN. Never hard-code policy numbers or policy text.
- Secrets only in env or secret manager, server-side. Never log secrets, OTP codes, passport data or tokens. Production must refuse to boot with the local-storage fallback enabled.
- `audit_logs` is append-only.

## Design rules (summary; full detail in Blueprint Section 8)
Modern, simple, clean, premium, mobile-first. Pearl background, ocean teal primary, gold accent, Fraunces headings, Manrope body, lucide icons, route-line-and-pearl motif, generous whitespace. WCAG 2.2 AA. Respect reduced motion. No fake urgency, no fake reviews.

## Quality gates
- Tests for every rule, including failure paths. Golden vectors G1 to G16 (Blueprint 7.3) must pass.
- Performance budgets and accessibility checks run in CI (Blueprint 6.1, 8.6).
- A requirement is done only when its ID is TESTED in `docs/SPEC_COVERAGE.md`.

## Commands (fill in after Phase 0)
`install`: `npm install`
`dev`: `npm run dev`
`build`: `npm run build`
`lint`: `npm run lint`
`typecheck`: `npm run typecheck`
`test`: `npm test`
`test:db`: `npm run test:db`
`test:e2e`: `npm run test:e2e`

