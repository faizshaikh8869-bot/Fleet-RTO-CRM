import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Quiet Ledger (docs/DESIGN_QUIET_LEDGER.md): state as a small dot and a plain word, not a coloured badge.
 * Badges are for what needs a label to stand out (an estimate); a row's state is a dot.
 */
export type StatusTone = "pending" | "paid" | "waiting" | "late" | "neutral" | "ok" | "info";

const DOT: Record<StatusTone, string> = {
  pending: "bg-[var(--warning-dot)]",
  paid: "bg-[var(--success)]",
  waiting: "bg-transparent ring-[1.5px] ring-inset ring-[var(--muted-foreground)]",
  late: "bg-[var(--danger)]",
  neutral: "bg-[var(--border-strong)]",
  ok: "bg-[var(--success)]",
  info: "bg-[var(--accent)]",
};

export function StatusDot({ tone, children, className }: { tone: StatusTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px]", tone === "late" ? "text-[var(--danger)]" : "text-[var(--muted-foreground)]", className)}>
      <span aria-hidden className={cn("h-[7px] w-[7px] shrink-0 rounded-full", DOT[tone])} />
      {children}
    </span>
  );
}
