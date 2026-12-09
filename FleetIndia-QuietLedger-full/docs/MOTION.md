# Quiet Ledger — motion & animation

Tokens (also in `tokens/tokens.css`):

| Token | Value |
|-------|--------|
| `--motion-fast` | 120ms |
| `--motion-med` | 180ms |
| `--motion-slow` | 280ms |
| `--motion-ease` | `cubic-bezier(0.2, 0.7, 0.2, 1)` |

Always honour `prefers-reduced-motion` (collapse durations to ~0).

## Live demos

Open **`demos/motion-quiet-ledger.html`** — 10 high-leverage demos (#1658): press scale, tick-draw, row-in, toast, badge-pop, etc.

## Product keyframes (`motion/quiet-ledger-keyframes.css`)

| Keyframe | Typical use |
|----------|-------------|
| `rise` | Page / panel enter |
| `overlay-in` / `content-in` | Overlay + content stagger |
| `row-in` | List row appear |
| `tick-draw` | Save success check on button |
| `count-flash` | Figure update flash |
| `badge-pop` | Badge appear |
| `bell-wiggle` | Notification affordance |
| `toast-in` / `toast-life` | Toast enter + life bar |
| `popover-in` | Popover |
| `success-check-fade-in` / `success-check-pop` | Success check UI |
| `insight-shimmer` | AI insight loading |
| `doc-preview-bar-slide` | Doc preview loading bar |

## Button / control motion (no separate keyframe)

- Color/border transitions ~150ms  
- `active:scale(0.97)` on press  
- Spinner while `loading`; tick-draw while `done`

## Do / don’t

**Do:** short, purposeful motion that confirms state (saved, selected, appeared).  
**Don’t:** marketing landing animations (`.fi-*` in `globals.css`), long decorative loops, or motion that ignores reduced-motion.

Marketing/landing motion is intentionally **excluded** from this pack.
