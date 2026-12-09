# Quiet Ledger — components & buttons

Reference sources in this pack: `components/*.tsx` (FleetIndia office web). Adapt to your stack; keep visual rules.

## Button (`components/button.tsx`)

**Heights:** default / lg / icon = **36px** (`h-9`); `sm` = **28px** only inside dense rows. Never 44px on web ERP.

**Radius:** `rounded-lg` → **8px**.

**Variants**

| Variant | Look | When |
|---------|------|------|
| `default` | Filled `#0a72ef` → hover `#0857c2` | **The** primary action on the screen |
| `destructive` | Filled `#ff5b4f` | Confirm delete / irreversible only |
| `outline` | Hairline border, white fill | Secondary |
| `secondary` | Muted grey fill | Tertiary |
| `ghost` | No border; muted text | Quiet secondary |
| `link` | Accent text + underline on hover | Inline text actions |

**Motion on press:** `active:scale-[0.97]` with `duration-150`; disabled under `motion-reduce`. Loading = spinner keeps width; `done` = green + tick-draw (#1658).

**Rule:** only one filled primary (`default`) visible at a time.

## Input / Select / DateField

Match button height **36px**, hairline `--input` / `--border`, radius 8. See `components/input.tsx`, `select.tsx`.

## Card

Hairline `--border` on white; radius **14** (`rounded-xl` / `--radius-xl`). **No** drop shadow in page flow. See `components/card.tsx`.

## Status & filters

| Component | Role |
|-----------|------|
| `status-dot.tsx` | Dot + word: pending / paid / waiting / late / neutral |
| `tag.tsx` | Soft pill for a fact that must stand out |
| `chip.tsx` | Round status filter next to list titles |
| `segmented-control.tsx` | 2–4 views of the same list |
| `stat-pill.tsx` | Hub money / count pills |

## Layout chrome

| Component | Role |
|-----------|------|
| `selection-bar.tsx` | Floating dark bar: N picked · total · action |
| `sheet.tsx` | Side sheet for detail (figure → action → facts) |
| `dialog.tsx` / `popover.tsx` | Modal / floating; elevated shadow OK |
| `toast.tsx` | Transient feedback |

## Micro-interaction helpers

| File | Behaviour |
|------|-----------|
| `success-check.tsx` | Success pop / fade |
| `count-up.tsx` | Number count + flash |
| `collapse-out.tsx` | Collapse exit |

Full motion catalogue: `docs/MOTION.md` + live demos in `demos/motion-quiet-ledger.html`.

