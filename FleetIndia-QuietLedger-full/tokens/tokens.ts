/**
 * Quiet Ledger — TypeScript exports mirroring tokens.css / globals.css.
 * Use in React Native or any TS consumer. Marketing/landing tokens are excluded.
 */

export const colors = {
  background: "#ffffff",
  surface: "#ffffff",
  foreground: "#171717",
  muted: "#fafafa",
  muted2: "#f4f4f5",
  mutedForeground: "#737373",
  border: "#e5e5e5",
  borderSoft: "#efefef",
  borderStrong: "#d4d4d4",
  input: "#e5e5e5",

  accent: "#0a72ef",
  accentHover: "#0857c2",
  accentForeground: "#ffffff",
  accentSubtle: "#e6f0fe",

  danger: "#ff5b4f",
  dangerSubtle: "#fff1f0",
  dangerBorder: "#ffd6d2",
  warning: "#b45309",
  warningSubtle: "#fffbeb",
  warningBorder: "#fde68a",
  warningDot: "#f59e0b",
  success: "#15803d",
  successSubtle: "#f0fdf4",
  successBorder: "#bbf7d0",
  sky: "#0369a1",
  skySubtle: "#f0f9ff",

  highlight: "#de1d8d",
  highlightSubtle: "#fdf0f8",
  highlightBorder: "#f9c9e5",

  ai: "#6d4aff",
  aiSubtle: "#f1edff",

  chart1: "#171717",
  chart2: "#0369a1",
  chart3: "#0a72ef",
  chart4: "#a3a3a3",
  chart5: "#d4d4d4",

  rail: "#ffffff",
  railElevated: "#fafafa",
  railForeground: "#171717",
  railMuted: "#737373",
  scrim: "rgba(10, 10, 10, 0.3)",
} as const;

/** Quiet Ledger product radii (web SoT). Mobile may use larger card radii for touch. */
export const radii = {
  xs: 4,
  sm: 5,
  md: 8, // controls
  lg: 8, // alias for control radius on web
  xl: 14, // cards / list shells
  pill: 9999,
} as const;

export const controlHeight = {
  default: 36,
  dense: 28,
} as const;

export const motion = {
  fast: 120,
  med: 180,
  slow: 280,
  ease: "cubic-bezier(0.2, 0.7, 0.2, 1)",
} as const;

/** Web type scale (Quiet Ledger). */
export const typographyWeb = {
  pageTitle: { fontSize: 28, fontWeight: 700 as const, lineHeight: 1.2 },
  sectionTitle: { fontSize: 14, fontWeight: 600 as const, lineHeight: 1.3 },
  body: { fontSize: 13.5, fontWeight: 400 as const, lineHeight: 1.45 },
  listSecondary: { fontSize: 12, fontWeight: 400 as const, lineHeight: 1.4 },
  label: {
    fontSize: 11,
    fontWeight: 600 as const,
    lineHeight: 1.3,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
  },
} as const;

/**
 * Mobile type tokens (driver / office apps) — larger for touch.
 * Colours still match Quiet Ledger; sizes differ from web ERP density.
 */
export const typographyMobile = {
  displayLg: { fontSize: 44, fontWeight: "300" as const, lineHeight: 48 },
  displayMd: { fontSize: 30, fontWeight: "300" as const, lineHeight: 34 },
  headingXl: { fontSize: 26, fontWeight: "600" as const, lineHeight: 32 },
  headingLg: { fontSize: 22, fontWeight: "500" as const, lineHeight: 28 },
  headingMd: { fontSize: 19, fontWeight: "500" as const, lineHeight: 25 },
  bodyLg: { fontSize: 17, fontWeight: "400" as const, lineHeight: 25 },
  bodyMd: { fontSize: 15, fontWeight: "400" as const, lineHeight: 21 },
  bodyStrong: { fontSize: 15, fontWeight: "600" as const, lineHeight: 21 },
  caption: { fontSize: 13, fontWeight: "400" as const, lineHeight: 17 },
  labelSm: { fontSize: 11.5, fontWeight: "600" as const, lineHeight: 15, letterSpacing: 0.4 },
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  huge: 64,
} as const;

export const shadow = {
  /** Cards in-page: hairline only (use border colour). */
  card: "none",
  /** Floating UI: sheets, popovers, selection bar. */
  elevated: "0px 8px 24px rgba(0, 0, 0, 0.08)",
} as const;

export const fonts = {
  sans: '"Geist Sans", ui-sans-serif, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
} as const;
