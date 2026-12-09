import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Quiet Ledger (docs/DESIGN_QUIET_LEDGER.md): a small soft pill for a fact about a row ("Estimate", "Open", "Cash memo").
 * Softer than <Badge>, which stays for the uppercase labels the older screens use.
 */
const TONES = {
  neutral: "bg-[var(--muted-2)] text-[var(--muted-foreground)]",
  accent: "bg-[var(--accent-subtle)] text-[var(--accent)]",
  danger: "bg-[var(--danger-subtle)] text-[var(--danger)]",
  warning: "bg-[var(--warning-subtle)] text-[var(--warning)]",
  sky: "bg-[var(--sky-subtle)] text-[var(--sky)]",
} as const;

export function Tag({ tone = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof TONES }) {
  return <span className={cn("inline-flex h-[18px] items-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold", TONES[tone], className)} {...props} />;
}
