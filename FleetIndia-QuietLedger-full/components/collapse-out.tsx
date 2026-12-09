import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * #1658 - a list item that closes its own gap when it goes away (and opens again if the removal is undone).
 * Wrap one item of a vertical list; set `leaving` while it is being removed. Reduce motion: it just hides.
 */
export function CollapseOut({ leaving, children }: { leaving: boolean; children: React.ReactNode }) {
  return (
    <div
      aria-hidden={leaving || undefined}
      className={cn(
        "grid transition-[grid-template-rows,opacity,margin] duration-[260ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none",
        leaving ? "pointer-events-none !mt-0 grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
      )}
    >
      <div className={cn("min-h-0", leaving ? "overflow-hidden" : "overflow-visible")}>{children}</div>
    </div>
  );
}
