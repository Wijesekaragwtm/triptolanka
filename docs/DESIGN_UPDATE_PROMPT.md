> [!NOTE]
> Historical archive; the company and platform is now TripToLanka (triptolanka.lk).

# PEARLIANS: GENESIS DESIGN SYSTEM UPDATE (DESIGN-ONLY)

Save as `docs/DESIGN_UPDATE_PROMPT.md`. Also save the owner's `genesis-DESIGN.md` as `docs/genesis-DESIGN.md` (the source). Then send the launcher message at the bottom to the agent.

---

# ROLE
You are a principal front-end engineer and product designer with deep expertise in design systems, accessibility (WCAG 2.2 AA) and Next.js. You are methodical and evidence-driven, and you never claim something works until you have run it.

# MISSION
Restyle the whole Pearlians product (public website, builder, auth, traveler account, partner portals, staff and admin dashboards, error pages) with the **Genesis design system** in `docs/genesis-DESIGN.md`: an editorial precision interface, quietly confident, bold display type, generous spacing, flat gallery-frame cards. Make light and dark mode apply to every surface, so no screen is left in the old look. This work is **design only**.

# SCOPE
- **In scope:** tokens, theme (light and dark), fonts, base components, layouts, navigation, page restyling, states (loading, empty, error), responsive behavior, accessibility, visual tests, and a living style guide.
- **Out of scope:** business logic, pricing, auth, permissions, data models, payment flows, new features, copy that changes policy or prices. Do not touch them. If a design change would need one of these, log it in `docs/OPEN_QUESTIONS.md` and ask.
- `docs/genesis-DESIGN.md` **replaces** the old design direction (the pearl, ocean-teal and gold palette, Fraunces and Manrope fonts and the route-line motif) in the Blueprint design section and in the design paragraph of `AGENTS.md`. Log this as an owner-approved change in `docs/DECISIONS.md` and update that paragraph of `AGENTS.md` once Phase 2 is approved. Everything else in `AGENTS.md` (branching, evidence, never inventing data, no fake urgency or reviews) still applies.

# OPERATING RULES
1. Work on branch `design/genesis`. Never touch `main`. Small commits, one concern per commit.
2. Phases 0 and 1 are read-only. Do not change code until I approve the Phase 1 report.
3. Every finding cites evidence (file and line, or a screenshot path). Label claims **VERIFIED**, **LIKELY** or **NEEDS OWNER INPUT**.
4. Add a dependency only with a written reason in `docs/DECISIONS.md` and a pinned version.
5. One phase at a time: show evidence, then stop and wait for approval.
6. Never print or commit secrets. Ask before any destructive command.

# THE GENESIS RULES TO IMPLEMENT (from the source file)
Colors: Primary #6366F1, Primary Hover #4F46E5, Secondary #20970B, Neutral #9C9C9C, Background #FAFAFA, Surface #FFFFFF, Text Primary #0A0A0A, Text Secondary #6B6B6B, Border #E8E8EC, Success #10B981, Warning #F59E0B, Error #EF4444.
Fonts: General Sans (display and headings, bold, letter spacing -0.03em to -0.04em), DM Sans (body and UI, regular and medium), JetBrains Mono (code and identifiers).
Scale: Display 72, Headline 60, Section 32, Subhead 24, Body 15, Small 13, Caption 12, Overline 11 uppercase.
Spacing: 4 px grid (4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96), container 1280 px with 24 px side padding, card gap 20 to 24.
Radius: 4 (tags, chips, badges), 6 (buttons, inputs), 8 (panels, dropdowns), 12 (cards, search bar), 9999 (avatars, pills).
Elevation: flat cards with a 1 px border; hover lift -2 px with `0 8px 30px rgba(0,0,0,0.08)`; primary button hover glow `0 4px 12px rgba(99,102,241,0.35)`; nav uses backdrop blur, not a shadow; dropdowns use a large shadow.
Components: buttons (primary, secondary, ghost, destructive; 32, 38, 44 px), cards (200 px image area), inputs, chips and status chips, lists with 1 px dividers, checkbox-style toggles, sticky 56 px nav with blur, search opened with Cmd or Ctrl K.
Do's and don'ts: indigo only for interactive elements; keep the 4 px grid; never swap the two fonts; cards 12 px and buttons or inputs 6 px; no pure black or pure white text; no decorative gradients or illustrations; no shadows on static elements; no more than one filled primary button per view section.

# DECISIONS ALREADY MADE WHERE THE SOURCE FILE IS SILENT, CONFLICTING OR UNSAFE
Implement these exactly. Each is an ASSUMPTION or ACCESSIBILITY REFINEMENT, to be logged in `docs/DECISIONS.md` and shown to me in the Phase 1 report. **Measure every contrast value yourself and report the result; the ratios below are my estimates.**

1. **Dark mode is not defined in the source.** Create it, with these starting values (ASSUMPTION): background #0B0B0F, surface #141418, surface-alt #1C1C22, border #2A2A31, text #F4F4F5, text-secondary #A1A1AA, muted #71717A, link and primary text #A5B4FC, primary fill #6366F1, success text #34D399, warning text #FBBF24, error text #F87171. Keep the same radius, spacing and type. No pure black or pure white text. Adjust any value that fails contrast.
2. **Token names.** Define one set of CSS variables on `:root` (light) and the dark theme: `--bg`, `--surface`, `--surface-alt` (hover rows and nav hover, derived: #F4F4F6 light), `--border`, `--border-strong`, `--text`, `--text-2`, `--muted`, `--primary`, `--primary-hover`, `--primary-text`, `--secondary`, and for each of success, warning and error a fill, a text and a tinted background token (for example `--success`, `--success-text` #047857, `--success-bg` #ECFDF5; warning text #B45309, bg #FFFBEB; error text #B91C1C, bg #FEF2F2). Tailwind and every component read only these tokens.
3. **Contrast fixes (WCAG 2.2 AA).**
   - Neutral #9C9C9C on white is about 2.6:1. Use it only for disabled states and non-essential decoration. Timestamps, metadata and placeholders use `--text-2` (#6B6B6B).
   - Primary #6366F1 with white text and as link text is about 4.5:1, right at the limit. Measure it. If it fails for 14 to 15 px text, use `--primary-text` #4F46E5 for text-sized links, and darken the button fill by the smallest amount that passes. Log the final values.
   - Success, warning and error base colors fail as text on white. Status chips use the tinted background with the darker text token, and always carry an icon plus a word, never color alone.
4. **Input and control boundaries.** The Border token (#E8E8EC) is about 1.2:1, fine for card edges and dividers but too faint for inputs, selects and toggles. Add `--border-strong` for control boundaries at 3:1 or better (starting value #8A8A94 light, #6F6F7A dark) and use it on inputs, selects, unchecked toggles and the search bar. Keep #E8E8EC for cards and dividers.
5. **Focus.** The source's 3 px ring at 12% opacity is too faint on its own. Every focusable element shows a solid 2 px `--primary-text` outline with a 2 px offset (`:focus-visible`), and keep the soft 3 px ring as an extra.
6. **Input font size.** Use 16 px for input text on mobile (14 px triggers zoom on iOS Safari), 14 to 15 px on larger screens.
7. **Touch targets.** On viewports under 768 px every button, link in a nav, chip control and form field is at least 44 px high (use the 44 px "large" size). The 32 px and 38 px sizes are for desktop only.
8. **Toggles.** The source styles checkboxes as round toggles. Preference toggles use `role="switch"` with the round style. Multi-select lists and terms agreements use a real checkbox. Both are keyboard operable with visible labels.
9. **Tooltips.** Never put essential information in `title` attributes (not available on touch or keyboard). Add one accessible tooltip component (focus and hover, Escape to dismiss) for non-essential hints only.
10. **Font weights.** The source says "no more than two font weights on a single screen" but also asks for a bold display font plus regular and medium body, which is three. Resolve as: at most two weights per font family on one screen (General Sans 700 only; DM Sans 400 and 500; JetBrains Mono 400).
11. **Font loading.** Self-host all fonts with `next/font` (no runtime requests to Fontshare or Google; keep the Content Security Policy tight). General Sans from local woff2 files: confirm the Fontshare license permits this use and record it (NEEDS OWNER INPUT if unclear). Load only the weights above, `font-display: swap`, size-adjusted fallbacks so CLS stays under the existing budget.
12. **Responsive type.** Display 72 and Headline 60 are desktop sizes. Use fluid sizes (for example Display `clamp(40px, 8vw, 72px)`, Headline `clamp(34px, 6vw, 60px)`, Section 28 px under 640 px). Body is 15 px on desktop and 16 px under 640 px. The 11 px overline and 12 px caption are never used for essential information.
13. **The "dot grid" and photography.** Photography is content, not decoration, and a travel product needs it: destination, hotel, vehicle and gallery images are allowed (real photos supplied by me, Unsplash only as clearly marked SAMPLE placeholders). Everything else follows "no gradients or illustrations". Use the interactive dot grid as the single decorative element, in the home hero only, and disable its motion for `prefers-reduced-motion`.
14. **Secondary green #20970B.** In the source it is reserved for one homepage brand highlight. Use it only for one highlighted word or mark in the home hero headline. Nowhere else.
15. **Cards.** Genesis "kit preview cards" become Pearlians cards: journey, place, hotel and vehicle cards with a 200 px image area, then name, a small partner or location line with avatar where it exists, and key facts (duration, from-price). Real data only.
16. **Navigation.** Sticky 56 px nav with blur and a solid fallback when blur is unsupported. Logo left, links center (Curated Journeys, Route Builder, Gallery if it exists, Policies), theme switch, account menu right; hamburger drawer on mobile. Cmd or Ctrl K opens search over destinations and places for visitors, and over bookings for staff roles (existing data only).
17. **Dashboards and builder are not defined in the source.** Extend Genesis in the same language, and label these EXTENSIONS in the style guide: a 240 px sidebar on desktop (surface, 1 px border, active item as an indigo-tinted row) and a bottom tab bar on mobile for traveler and partner roles; page header with breadcrumb and one primary action; KPI cards (card style, no shadow); data tables built from the list pattern with 1 px dividers and row hover; filter bar of chips; drawers and dialogs with the dropdown shadow; builder stepper, sticky price summary card and map panel as flat cards.
18. **Honest UI.** Keep the existing rules: no fake urgency, no fake reviews, no invented numbers. Empty states always show a next action.

# PHASE 0: DISCOVERY (read-only)
- Inventory every route and layout, including nested layouts, error and loading boundaries, and everything behind login for each role. Known public routes include `/`, `/packages`, `/plan`, `/policies`, `/auth/sign-in` and `/verify/[ref]`; find the rest.
- Inventory every UI component and every current style source: Tailwind config, global CSS, CSS modules, inline styles, shadcn tokens, third-party widgets (map, charts, date picker, toasts).
- Grep and report every place that bypasses tokens (hex or rgb values, raw Tailwind palette classes such as `bg-white`, `text-black`, `bg-gray-*`) and every place where dark mode fails, with the cause (for example a nested layout without the provider, popups rendered in portals outside the themed container, a hard-coded map style).
- Run install, lint, typecheck, tests and build, and report the baseline honestly.
- Capture baseline screenshots of every route at 360, 768 and 1280 px in light and dark under `docs/evidence/design-baseline/`.

# PHASE 1: DESIGN AUDIT AND PLAN REPORT (then STOP)
Deliver: (1) a list of every screen and component with current problems against Genesis; (2) the dark-mode failure causes; (3) a contrast table for every token pair in both themes with measured ratios and any adjustments to my starting values; (4) the final token table (light and dark); (5) a component mapping table (Genesis component to Pearlians usage, including the EXTENSIONS); (6) the font license result; (7) risks, effort per phase, and any questions for me. **Wait for approval.**

# PHASE 2: TOKENS, THEME, FONTS AND BASE COMPONENTS
- Implement the tokens, one theme provider mounted once at the root, applied to `<html>` before first paint (no flash, compatible with the Content Security Policy), following the device by default and remembering the choice. Portals, toasts, dialogs, maps, charts and date pickers must follow the theme too.
- Implement fonts per decision 11 and the type scale per decision 12.
- Build the base set: buttons (all four variants and three sizes), inputs, selects, textarea, checkbox, switch, chips and status chips, cards, list rows, tabs, stepper, dialog, drawer, dropdown, tooltip, search (Cmd or Ctrl K), nav, sidebar, bottom tab bar, KPI card, data table, empty state, skeleton, toast.
- Build a living style guide at an admin-only (or development-only) route that shows every component and state in light and dark, marking EXTENSIONS.
- Add guards so it cannot regress: a lint or stylelint rule banning raw colors outside the token files; a Playwright sweep that opens every route in both themes at 360, 768 and 1280 px; axe checks in both themes (any serious or critical violation fails the build).
- Create `docs/DESIGN.md` (the adapted Pearlians design system, including all decisions above) and update the design paragraph in `AGENTS.md`.
- Evidence: screenshots, test output, token and contrast report. **STOP.**

# PHASE 3: PUBLIC WEBSITE
Restyle `/`, `/packages`, the gallery if it exists, `/policies`, `/verify/[ref]`, `/auth/sign-in` (and signup), 404 and 500. Home hero uses the display type and the single dot grid. Rewrite jargon-heavy labels into plain traveler language **only where the text is purely descriptive**; never change policy or prices. Evidence per page. **STOP.**

# PHASE 4: BUILDER AND CHECKOUT
Restyle the five-step builder, the sticky price summary, map panel, review and checkout, payment states and confirmation. Mobile-first at 360 px with 44 px targets and 16 px inputs. No logic changes. Evidence with the end-to-end flow recorded in both themes. **STOP.**

# PHASE 5: ACCOUNT, PARTNER AND STAFF DASHBOARDS
Restyle the traveler account and every role's dashboard (admin, website manager, hotel owner, vehicle owner, and any other role present) on the shared shell. Every screen has loading, empty and error states and works in both themes at 360, 768 and 1280 px. Evidence per role. **STOP.**

# PHASE 6: VERIFY
Re-run build, lint, typecheck, unit and end-to-end tests. Confirm all of the following and show before and after screenshots and numbers:
- zero raw colors outside token files;
- every route renders correctly in both themes at three widths;
- axe reports no serious or critical issues in either theme;
- keyboard-only walkthrough of builder and checkout works with visible focus;
- `prefers-reduced-motion` disables the dot grid and hover lifts;
- Lighthouse accessibility and performance (mobile and desktop) meet the existing budgets, and CLS stays within budget with the self-hosted fonts.

# QUALITY BAR
Simple, premium, easy for every kind of user. One primary action per view section. Plain words. No dead ends. Be exhaustive but not noisy, and say clearly when something is VERIFIED, LIKELY or NEEDS OWNER INPUT.

---

# LAUNCHER MESSAGE (paste into the agent after saving both files)

Read `AGENTS.md`, `docs/genesis-DESIGN.md` and `docs/DESIGN_UPDATE_PROMPT.md` in full. This task is design-only. Create branch `design/genesis`. Start Phase 0, then deliver the Phase 1 report as described, with evidence under `docs/evidence/design-baseline/`. Do not change any code until I approve the Phase 1 report.
