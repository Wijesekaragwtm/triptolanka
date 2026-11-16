# Genesis Design System Migration Checklist & Lint Rule Exemption Ledger

**Document Version:** 1.0.0  
**Status:** ACTIVE LIVING LEDGER  
**Target Architecture:** Genesis Design System (Build Step 1 Foundation, Step 2 Console)

---

## 1. Migration Phase Overview & Status

| Phase | Description | Scope / Artifacts | Status |
| :--- | :--- | :--- | :--- |
| **Step 1** | Foundation Tokens & Fonts | CSS variables, Tailwind semantic mapping, self-hosted WOFF2 fonts, living style guide (`/admin/styleguide`), AST guardrail rule | **BUILT (Step 1)** |
| **Step 2** | Admin Bookings Console | Migration 014, `/admin/bookings`, `/admin/bookings/[id]`, driver assignment, supplier confirm, wire & refund workflows | **READY TO BUILD** |
| **Step 3** | Admin Catalog & Operations | `/admin/catalog/*`, vehicle categories, seasonal pricing matrices, cancellation policy editor | **QUEUED** |
| **Step 4** | Traveler Portal (My Bookings) | `/account`, `/account/tours/[id]`, A4 letter download, itinerary view | **BUILT (PR-G7)** |
| **Step 5** | Public Marketing & Tour Plan | `/`, `/plan`, `/destinations`, `/experiences`, `/about`, `/contact` | **QUEUED** |
| **Step 6** | Transactional Communications | Resend HTML email templates, SMS/WhatsApp notifications, dispatch print | **QUEUED** |

---

## 2. AST Lint Rule Exemptions (`eslint-rules/no-raw-colors.js`)

The `no-raw-colors` AST lint rule forbids inline raw hex codes (`#XXXXXX`) and hardcoded Tailwind palette classes (e.g. `bg-blue-500`, `text-gray-900`) across all user-facing component code, forcing the usage of semantic Genesis tokens.

The following files and paths are strictly cataloged with their operational justification and phase for removal:

| Exempted File / Path | Reason for Exemption | Phase for Removal / Action |
| :--- | :--- | :--- |
| `<REPO_ROOT>/src/app/globals.css` | **Token Source of Truth:** Declares root CSS variables (`--primary: #5B5DE8`, `--bg: #FAF9F5`, `--surface: #FFFFFF`, etc.) for light and dark themes. | **PERMANENT.** Tokens must be declared with their raw color values here. |
| `<REPO_ROOT>/tailwind.config.ts` | **Tailwind Token Mapping:** Maps CSS variables to Tailwind utility classes (`primary: "var(--primary)"`). | **PERMANENT.** Configuration file that binds variables to class names. |
| `<REPO_ROOT>/src/lib/email/email.ts` | **HTML Email Client Compatibility:** Transactional email clients (Outlook, Gmail, Yahoo) reject CSS custom properties (`var(--...)`) and require static fallback inline styles. | **PHASE 6:** Refactor into a dedicated email template compiler that derives static hex values from the token definitions at build time. |
| `<REPO_ROOT>/src/lib/email/emailService.ts` | **Transactional Email Templates:** Notification templates with inline styles for partner dispatch and traveler booking receipts. | **PHASE 6:** Migrate to compiled template generator. |
| `<REPO_ROOT>/tests/**` (`*.test.ts`, `*.test.tsx`) | **Negative Test Fixtures:** Unit tests explicitly assert that illegal raw hex colors and forbidden Tailwind classes are caught by the AST lint rule and boundary scanners. | **PERMANENT.** Test fixtures require deliberate raw hex inputs to verify rejection. |
| `<REPO_ROOT>/scripts/**` (`*.mjs`, `*.js`) | **Tooling & Audit Runners:** Standalone Node scripts (e.g. `scripts/measure-token-contrast.mjs`, `scripts/check-media-gate.mjs`) that perform mathematical analysis of color values. | **PERMANENT.** Scripts operate outside the frontend bundle. |

---

## 3. Strict Invariant
Outside the explicit allowlist above, **zero** raw hex colors and **zero** raw Tailwind palette classes are permitted in `src/`. Any addition must either consume Genesis tokens (`var(--...)`, `bg-primary`, `text-primary-ink`, `bg-surface`, `border-subtle`, `text-status-success`, etc.) or be rejected at commit and CI gates.

---

## 4. Route Inventory Reconciliation (From 39 to 41 Routes)

In Step 2 (Migration 014), exactly **two new routes** were added to the application, moving the total compiled Next.js routes from 39 to 41:

| Route Path | Type | File Location | Purpose & RBAC | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/admin/bookings` | UI Page | `src/app/admin/bookings/page.tsx` | **Admin Operations Console Overview:** 4 KPI cards (active tours, pending suppliers, train queue, on-island active), status filters, search, quick views, responsive paginated table. RBAC: `ADMIN`, `WEBSITE_MANAGER`. | **BUILT (Step 2)** |
| `/admin/bookings/[id]` | UI Page | `src/app/admin/bookings/[id]/page.tsx` | **Admin Booking Detail & Operations Action View:** Journey milestones, driver dispatch panel, supplier confirmation checklists, high-value bank wire modal, cancellation/refund modal, WhatsApp reveal modal, print dispatch sheet. RBAC: `ADMIN`, `WEBSITE_MANAGER`. | **BUILT (Step 2)** |

| `/admin/readiness` | UI Page | `src/app/admin/readiness/page.tsx` | **Launch Readiness Console:** Evaluates launch blockers against live DB and env vars. *Note: Uses legacy Blueprint tokens (`font-serif`, `bg-ocean`, `bg-pearl`) and is queued for Step 3 Genesis migration.* | **QUEUED (Step 3)** |

### Comprehensive Route Breakdown (50 Total Routes in `next build`):
- **33 UI Pages:**
  1. `/` (Home)
  2. `/_not-found` (404 Error Page)
  3. `/plan` (Itinerary planner)
  4. `/packages` (Curated packages)
  5. `/places/[slug]` (Place detail)
  6. `/gallery` (Media gallery)
  7. `/policies` (Customer policy terms)
  8. `/checkout` (Payment checkout)
  9. `/verify/[ref]` (Digital voucher verification)
  10. `/account` (Customer bookings portal)
  11. `/account/tours/[id]` (Customer tour detail)
  12. `/account/tours/[id]/feedback` (Post-tour review)
  13. `/influencer` (Creator affiliate portal)
  14. `/partner/hotel` (Hotel partner portal)
  15. `/partner/vehicle` (Vehicle partner portal)
  16. `/auth/sign-in` (Staff/user sign-in)
  17. `/auth/sign-up` (User sign-up)
  18. `/auth/suspended` (Suspended account landing)
  19. `/unavailable` (503 service unavailable)
  20. `/demo-gate` *(Mock Mode page: shared demo gate screen)*
  21. `/admin` (Admin dashboard)
  22. `/admin/bookings` (Admin Operations Console)
  23. `/admin/bookings/[id]` (Admin Booking Detail)
  24. `/admin/readiness` (Launch Readiness Console - uses legacy classes queued for Step 3)
  25. `/admin/styleguide` (Genesis Design System style guide)
  26. `/admin/mock-outbox` *(Mock Mode page: simulated email/SMS console)*
  27. `/admin/finance` (Admin financial ledger)
  28. `/admin/statistics` (Admin analytics)
  29. `/admin/railway` (Railway queue console)
  30. `/admin/influencers` (Influencer management)
  31. `/admin/catalog/destinations` (Catalog destinations)
  32. `/admin/catalog/vehicles` (Catalog vehicles)
  33. `/admin/settings/cancellation-policy` (Cancellation policy editor)
- **15 API Route Handlers:**
  34. `/api/health`
  35. `/api/checkout`
  36. `/api/checkout/mock-pay` *(Mock Mode API: authentic payment attempt & signed IPN)*
  37. `/api/demo-gate` *(Mock Mode API: validates shared passphrase & sets gate cookie)*
  38. `/api/auth/session`
  39. `/api/auth/bootstrap`
  40. `/api/auth/mfa`
  41. `/api/vehicles`
  42. `/api/admin/alerts`
  43. `/api/admin/mock-outbox` *(Mock Mode API: outbox list & purge API)*
  44. `/api/admin/finance/ledger`
  45. `/api/admin/finance/export`
  46. `/api/account/manifest`
  47. `/api/webhooks/payhere`
  48. `/r/[code]` (Influencer referral redirect handler)
- **2 Static Metadata Files:**
  49. `/robots.txt`
  50. `/sitemap.xml`

*Automated Route Reconciliation & Diff vs Baseline (`staging-prep-merged`):*
Generated deterministically via `scripts/extract-build-routes.mjs` cross-checking `src/app` filesystem definitions against Next.js build output:

- **Total Routes: 50** = **33 UI Pages** (`page.tsx` + `not-found.tsx`) + **15 API Handlers** (`route.ts`) + **2 Static Metadata Files** (`robots.ts`, `sitemap.ts`).
- **Baseline (`staging-prep-merged`): 37 routes** (22 UI Pages + 2 Built-in/Meta + 10 API Handlers + 3 Meta/Pages).
- **Exact Diff (+13 Added Routes, 0 Removed):**
  1. `+ [PAGE] /admin/bookings` (DYNAMIC) — Admin operations console (PR-G7 / Genesis Table)
  2. `+ [PAGE] /admin/bookings/[id]` (DYNAMIC) — Admin booking detail & dispatch view
  3. `+ [PAGE] /admin/finance` (DYNAMIC) — Financial ledger & accounting exports console
  4. `+ [PAGE] /admin/mock-outbox` (DYNAMIC) — Mock mode communication outbox console
  5. `+ [PAGE] /admin/readiness` (DYNAMIC) — Launch readiness & infrastructure verification console
  6. `+ [API]  /api/admin/finance/export` (DYNAMIC) — Financial CSV/ledger export endpoint
  7. `+ [API]  /api/admin/finance/ledger` (DYNAMIC) — Financial ledger read endpoint
  8. `+ [API]  /api/admin/mock-outbox` (DYNAMIC) — Mock outbox query & purge endpoint
  9. `+ [API]  /api/checkout/mock-pay` (DYNAMIC) — Mock payment capture & signed IPN dispatch
  10. `+ [API]  /api/demo-gate` (DYNAMIC) — Shared demo passphrase verification & cookie issuer
  11. `+ [PAGE] /auth/suspended` (DYNAMIC) — Suspended user account landing page
  12. `+ [PAGE] /demo-gate` (DYNAMIC) — Demo passphrase gate screen
  13. `+ [PAGE] /unavailable` (DYNAMIC) — 503 database outage / fail-closed landing page
