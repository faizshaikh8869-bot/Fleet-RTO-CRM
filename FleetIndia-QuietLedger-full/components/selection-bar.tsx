"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Quiet Ledger (docs/DESIGN_QUIET_LEDGER.md): when rows are ticked, one dark pill floats at the bottom with what is picked
 * and the action. The action's own form opens as a card above the pill, so nothing pushes the list down.
 * Render it only while something is selected.
 */
export function SelectionBar({
  summary,
  actions,
  panel,
  className,
}: {
  summary: React.ReactNode;
  actions: React.ReactNode;
  /** Opens above the pill (a form). */
  panel?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
      <div className={cn("pointer-events-auto grid w-full max-w-[560px] gap-2.5", className)}>
        {panel ? <div className="grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-border-elevated">{panel}</div> : null}
        <div className="flex items-center gap-3 rounded-full bg-[var(--foreground)] py-2 pl-5 pr-2 text-[var(--background)] shadow-border-elevated">
          <div className="min-w-0 flex-1 tabular">{summary}</div>
          <div className="flex items-center gap-1">{actions}</div>
        </div>
      </div>
    </div>
  );
}
