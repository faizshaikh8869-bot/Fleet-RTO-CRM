# `@fleetindia/design-system`

Portable **Quiet Ledger** product tokens for FleetIndia and Compliance.

> **Not** the marketing/landing system. Root `DESIGN.md` (Terminal Industries beige) is marketing-only. Product UI uses this package + `docs/DESIGN_SYSTEM.md`.

## 5-minute setup

### Web / CSS

```css
@import "@fleetindia/design-system/tokens.css";
/* or copy tokens.css into your app */
```

Use CSS variables: `color: var(--foreground)`, `border: 1px solid var(--border)`, primary button fill `var(--accent)`.

### TypeScript / React Native

```ts
import { colors, radii, controlHeight, typographyWeb } from "@fleetindia/design-system";
// backgroundColor: colors.background, borderRadius: radii.xl, height: controlHeight.default
```

## Source of truth

| Layer | Path |
|-------|------|
| Human + agent guide | `docs/DESIGN_SYSTEM.md` |
| Principles / rollout | `docs/DESIGN_QUIET_LEDGER.md` |
| This package | `packages/design-system/` |
| Live office web (still canonical hex until apps import this package) | `src/app/globals.css` |

When changing a hex: update `tokens.css` + `tokens.ts` together, then sync web `globals.css` and mobile/office themes.

## Hard rules

- Light only — no dark mode
- One filled primary blue button per screen (`#0a72ef`)
- Cards = 1px `--border`, not shadows
- Radii: **8** controls, **14** cards, **9999** pills
- Control height **36px** (28px only inside dense rows)
- Do not use raw Tailwind palette greys/reds (`text-gray-500`, `bg-red-50`)
