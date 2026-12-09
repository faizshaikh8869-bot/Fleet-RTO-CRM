# FleetIndia Product Design System — Quiet Ledger

**Audience:** Compliance and any product that must match FleetIndia office/driver UI 1:1.

**This is the product system.** Root [`DESIGN.md`](../DESIGN.md) is **marketing/landing only** (Terminal Industries beige under `.fi-landing`). Do not mix the two.

Canonical tokens: [`packages/design-system/`](../packages/design-system/). Principles + rollout: [`DESIGN_QUIET_LEDGER.md`](DESIGN_QUIET_LEDGER.md).

> Screen test: *could a new accountant tell, in two seconds, what needs their attention and what to press?* If it is decoration, remove it.

---

## 1. Visual theme and atmosphere

Calm, exact, ledger-like. Near-white canvas (`#ffffff`), near-black ink (`#171717`), hairline borders, one Develop Blue accent. No dark mode. No purple/glow marketing chrome on product screens. Numbers and state do the talking; chrome stays quiet until the user picks rows or opens a sheet.

Reference demos: [`docs/design/billing-quiet-ledger.html`](design/billing-quiet-ledger.html), [`docs/design/creation-quiet-ledger.html`](design/creation-quiet-ledger.html).

---

## 2. Color palette and roles

| Role | Token | Hex | Use |
|------|-------|-----|-----|
| Ink | `--foreground` | `#171717` | Body text |
| Canvas | `--background` / `--surface` | `#ffffff` | Page, cards |
| Secondary text | `--muted-foreground` | `#737373` | Meta, hints |
| Hairline | `--border` | `#e5e5e5` | Card edges, section dividers |
| Soft hairline | `--border-soft` | `#efefef` | Lines *inside* a card |
| Hover / quiet panel | `--muted` | `#fafafa` | Row hover |
| Chip track | `--muted-2` | `#f4f4f5` | Tracks, chip fills |
| Primary action | `--accent` | `#0a72ef` | One filled button, links, selected |
| Accent hover | `--accent-hover` | `#0857c2` | Primary hover |
| Accent wash | `--accent-subtle` | `#e6f0fe` | Soft selected wash |
| Danger | `--danger` | `#ff5b4f` | Overdue, destructive only |
| Warning text | `--warning` | `#b45309` | Warning copy |
| Pending dot | `--warning-dot` | `#f59e0b` | Unpaid / pending |
| Success | `--success` | `#15803d` | Paid / positive |
| Needs attention | `--highlight` | `#de1d8d` | Estimates, review flags |
| Info | `--sky` | `#0369a1` | Informational (billed) |
| AI | `--ai` | `#6d4aff` | Miles / AI only |

Full CSS + TS: `packages/design-system/tokens.css`, `tokens.ts`.

---

## 3. Typography

**Families:** Geist Sans + Geist Mono (tabular figures for money/IDs). Mono for WO/invoice identifiers.

**Web scale (ERP density):**

| Role | Size / weight |
|------|----------------|
| Page title | 28 / 700 |
| Section title | 14 / 600 |
| Body | 13.5 |
| List secondary | 12–12.5 |
| Label | 11 uppercase, +0.06em letter-spacing (sheet headers / table heads only) |

**Mobile:** larger touch scale in `typographyMobile` (17 body, etc.) — same colours, different sizes.

Money: whole rupees in lists (`₹18,000`); paise only when present. Dates short in lists (`2 Oct`), long in sheets (`2 Oct 2026`).

---

## 4. Component stylings

| Pattern | Spec |
|---------|------|
| Button / Input / Select | Height **36px**; radius **8px**; hairline border |
| Dense row button | Height **28px** only |
| Card / list shell | 1px `--border` on white; radius **14px**; **no** drop shadow |
| Chip / pill / Tag | Radius **9999**; soft fill (`--muted-2` or status subtle) |
| StatusDot | Dot + word (`pending` / `paid` / `waiting` / `late` / `neutral`) |
| SelectionBar | Floating dark bar: count · total · action; form card above it |
| StatPill | Round icon + label + figure; pressed = filled dark |
| SegmentedControl | 2–4 views of the same list |
| Primary CTA | Only **one** filled `--accent` button in view |

Office web primitives live under `src/components/ui/` (`StatPill`, `Chip`, `SegmentedControl`, `StatusDot`, `Tag`, `SelectionBar`, …).

---

## 5. Layout principles

Page anatomy (hubs):

1. **Title row** — title left, tabs right  
2. **Period row**  
3. **Stat pills**  
4. **List header** — title, chips, view switch  
5. **Search + Filters**  
6. **Count line**  
7. **Grouped cards**

Details open in a **side sheet** until the entity needs its own page. Sheet order: figure + state → action → facts. One place to act: picking rows opens the bottom selection bar; do not push the list down with inline bulk chrome.

---

## 6. Depth and elevation

- **In-page cards:** hairline border only (`--shadow-border: none`).
- **Floating UI** (sheets, popovers, pay/selection bar): `--shadow-border-elevated` (`0 8px 24px rgba(0,0,0,0.08)`).
- Never put a soft shadow on a card that sits in the page flow.

---

## 7. Do’s and don’ts

**Do**

- Use Quiet Ledger tokens from this package  
- Keep light-only product UI  
- Prefer StatusDot for ordinary state; Tag for a standing-out fact  
- Honour `prefers-reduced-motion` (motion tokens collapse to 0)

**Don’t**

- Copy root `DESIGN.md` / `--fi-paper` beige into product screens  
- Add dark mode tokens  
- Use raw Tailwind greys/reds (`text-gray-500`, `bg-red-50`, `bg-[#…]`)  
- Multiple filled primary buttons on one screen  
- Extra radii beyond 8 / 14 / pill  
- 44px control heights on web ERP

---

## 8. Responsive / touch

- **Office web:** dense ERP; 36px controls; side sheets on desktop.  
- **Driver / Office mobile:** same palette; larger type (`typographyMobile`) and touch targets; slight elevation on press is OK on native even when web cards stay flat.

---

## 9. Agent prompt guide (copy-paste)

```
Build UI matching FleetIndia Quiet Ledger (product), NOT marketing DESIGN.md.

- Canvas #fff, ink #171717, border #e5e5e5, accent #0a72ef, danger #ff5b4f, highlight #de1d8d
- Cards: 1px border, radius 14; controls: height 36, radius 8; chips: pill
- One filled blue primary button per screen; hairlines not shadows on cards
- Light only; no Terminal Industries beige; no dark mode
- Import tokens from @fleetindia/design-system (tokens.css or tokens.ts)
- Screen test: accountant sees what needs attention and what to press in two seconds
```

Handoff folder: [`docs/design-system-handoff/`](design-system-handoff/). Issue: #2092.
