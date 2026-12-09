# FleetIndia Quiet Ledger — full Compliance design pack

Product UI only. **Not** marketing/landing (`DESIGN.md` beige / Terminal Industries).

Issue: https://github.com/Fitwork-ai-solutions/FleetIndia/issues/2092  
PR: https://github.com/Fitwork-ai-solutions/FleetIndia/pull/2093

## What’s in this zip

| Folder | Contents |
|--------|----------|
| `docs/` | `DESIGN_SYSTEM.md` (start here) + `DESIGN_QUIET_LEDGER.md` (principles) |
| `tokens/` | Portable `tokens.css` / `tokens.ts` (`@fleetindia/design-system`) |
| `demos/` | Clickable HTML Quiet Ledger screens — open in a browser |
| `components/` | Office-web React reference implementations (Button, Input, Card, motion helpers, …) |
| `motion/` | Product keyframes CSS extracted from `globals.css` |
| `docs/COMPONENTS.md` | Button variants, control heights, component map |
| `docs/MOTION.md` | Animation catalogue + when to use each |

## Recommended order

1. Read `docs/DESIGN_SYSTEM.md`
2. Open `demos/billing-quiet-ledger.html` and `demos/motion-quiet-ledger.html` in Chrome
3. Copy `tokens/tokens.css` (or `tokens.ts`) into your app
4. Mirror button/input rules from `docs/COMPONENTS.md` + `components/button.tsx`
5. Use motion tokens only — honour `prefers-reduced-motion`

## Hard rules (short)

- Accent `#0a72ef` — **one** filled primary button per screen  
- Cards = 1px `#e5e5e5` border, radius **14**; controls height **36**, radius **8**  
- Light only; no marketing beige; no dark mode  
- Shadows only on floating UI (sheets / selection bar), never on in-page cards  
