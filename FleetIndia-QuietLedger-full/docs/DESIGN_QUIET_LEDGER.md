# Quiet Ledger — the design direction for Fleet India

Chosen by Aniket on 2026-10-19 from the Maintenance Billing redesign (#1419). It is the direction for the whole product:
calm, exact, a ledger you can read at a glance. Reference: [`docs/design/billing-quiet-ledger.html`](design/billing-quiet-ledger.html)
(a clickable demo; open it in a browser). First built screen: Maintenance Billing (`/maintenance/billing`, `/maintenance/billing/purchases`).
Creation screens mockup (#1446): [`docs/design/creation-quiet-ledger.html`](design/creation-quiet-ledger.html) — New LR / New PR / New DS (New Trip and trip page already shipped).

> The test for any screen: *could a new accountant tell, in two seconds, what needs their attention and what to press?*
> If a thing is decoration, remove it.

## Principles

1. **Hairlines, not shadows.** A card is a 1px border (`--border`) on white. Shadows exist only for things that float
   above the page: side sheets, popovers, the pay bar. Never a shadow on a card that sits in the page.
2. **One radius per job.** `8px` for controls (buttons, inputs, selects), `14px` for cards and list shells, `9999px` for pills
   and chips. No other radii.
3. **One control height.** `36px` (`h-9`) for inputs, selects and the buttons next to them. `28px` (`h-7`) only for a
   button inside a dense row. Nothing at 44px.
4. **State is a dot and a word.** Unpaid = amber dot + "Unpaid". Paid = green dot + "Paid 12 Oct". Overdue = red dot.
   Use a tag (`<Tag>`) only for a fact that needs to stand out on a row ("Estimate", "Open"). No red badges for ordinary state.
5. **Numbers are the content.** Tabular figures everywhere. Whole rupees in lists (`₹18,000`), paise only when there are paise.
   Dates are short in lists (`2 Oct`), long in a sheet (`2 Oct 2026`). Identifiers (WO/…, invoice numbers) in the mono face.
6. **Quiet until needed.** Row checkboxes appear on hover or once something is picked. Secondary actions are text links.
   The one primary action on a screen is the only filled blue button in view.
7. **One place to act.** Picking rows opens one dark bar at the bottom with the count, the total and the action. The form
   for the action opens as a card above it. Nothing pushes the list down.
8. **Details live in a side sheet,** not a new page, until the thing needs its own page. Sheet order: the figure and its
   state, then the action, then the facts.
9. **Light only.** The product has no dark mode today; do not add dark tokens until it does.

## Tokens (`src/app/globals.css`)

| Token | Value | Use |
|---|---|---|
| `--foreground` / `--background` | `#171717` / `#fff` | text, canvas |
| `--muted-foreground` | `#737373` | secondary text |
| `--border` | `#e5e5e5` | card edges, dividers between sections |
| `--border-soft` | `#efefef` | lines *inside* a card (between rows) |
| `--muted` | `#fafafa` | hover row, quiet panel |
| `--muted-2` | `#f4f4f5` | chip/track fill |
| `--accent` | `#0a72ef` | the one action colour, links, selected tick |
| `--warning-dot` | `#f59e0b` | "unpaid / pending" dot |
| `--success` | `#15803d` | "paid" dot, positive money |
| `--danger` | `#ff5b4f` | overdue dot, destructive buttons only |
| `--highlight` (pink) | `#de1d8d` | "needs attention" (estimates) |
| `--sky` | `#0369a1` | informational (billed) |

Border colours (#1459): every border is `--border` by default (a rule in the base layer), and a border-colour class now overrides it, as written:
`border-[var(--accent)]` for a selected card, `border-[var(--danger)]` for an invalid field, `divide-[var(--border-soft)]` for the lines inside a
card, `border-transparent` for a button that needs no outline. Printed documents (`.print-sheet`) and the public landing page (`.fi-landing`) keep
their grey lines on purpose; see the block under the default rule in `globals.css`.

Type scale: page title 28/700, section title 14/600, body 13.5, list secondary 12–12.5, label 11 uppercase (+0.06em) only
for sheet section headers and table heads. Do not introduce new pixel sizes.

## Components (`src/components/ui/`)

| Component | What it is | First used |
|---|---|---|
| `StatPill` / `StatPills` | round icon + label + figure + quiet note; pressed = filled dark. `href` or `onClick` | Billing |
| `Chip` | round status filter next to a list title | Billing, Purchase bills |
| `SegmentedControl` | 2–4 views of the same list | Billing (Bills / By vehicle / By vendor) |
| `StatusDot` | dot + word state (`pending paid waiting late neutral`) | Billing |
| `Tag` | soft pill for a fact about a row | Billing |
| `SelectionBar` | floating dark bar for "N picked · total · action", with a panel above | Billing |
| `PeriodPicker`/`HubPeriodFilter` `quiet` | round borderless period chips | Billing |
| `QUIET_FIELD` (billing/approve-form) | the 36px hairline field look to pass as `className` | Billing |

Page anatomy: **title row** (title left, tabs right) → **period row** → **pills** → **list header** (title, chips, view switch)
→ **search + Filters** → **count line** → **grouped cards**. The Driver Settlements hub has the same skeleton in the old style.

## Rollout (epic #1420)

0. Billing (done, #1419).
1. Foundations (PR #1422): radius scale and card shadows are token-level (`globals.css`), `Button`/`Input`/`Select`/`Combobox`/`DateField`
   share one height, Card/Panel/Dialog/Sheet/Label/Badge/Alert/SegmentedTabs restyled, base `h1` is 28px. A **ratchet test**
   (`src/lib/design/raw-colors.test.ts`, baseline `docs/design/raw-color-baseline.json`) fails if any file gets MORE raw palette
   colours (`text-gray-500`, `bg-red-50`...) than it has now, and fails if the baseline is stale; after cleaning a file run
   `npm run design:baseline`. Originally: make `Button`, `Input`, `Select`, `Combobox`, `Badge`, `Card`, `Dialog`, `Sheet`, `Popover`, `Table` follow the
   radius/height/shadow rules above, so every screen improves at once. Add a lint rule against raw palette classes
   (`text-gray-500`, `bg-red-50`, `border-amber-200`, `bg-[#…]`) so new code uses tokens.
2. Shell: sidebar, top bar, page header (one title size).
3. Dashboard and Business Pulse.
4. The hubs (DS, Payment Receipts, MVS, Trips, Work Orders) adopt pills, chips, grouped cards.
5. Forms and detail pages.
6. Icons: one set, one size, one stroke; vehicle glyphs for work types.
