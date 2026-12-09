import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Quiet Ledger (docs/DESIGN_QUIET_LEDGER.md): the round filter chip next to a list title (the Driver Settlements hub chips),
 * as one component. Pressed = filled dark. For a status filter, not for an action.
 */
export function Chip({ pressed, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
        pressed
          ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]",
        className,
      )}
      {...props}
    />
  );
}
