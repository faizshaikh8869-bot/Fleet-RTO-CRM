"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Quiet Ledger (docs/DESIGN_QUIET_LEDGER.md): two to four views of the same list (Bills / By vehicle / By vendor).
 * A flat grey track, the chosen one white with a hairline. Controlled; for navigation between pages use links.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: readonly { id: T; label: string }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex gap-0.5 rounded-lg bg-[var(--muted-2)] p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
            value === o.id ? "bg-[var(--surface)] text-[var(--foreground)] ring-1 ring-[var(--border)]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
