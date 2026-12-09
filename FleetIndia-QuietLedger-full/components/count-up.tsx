"use client";

import * as React from "react";

import { DIVISION_REVEALED_EVENT, isDivisionSwitching } from "@/lib/motion/division-switch";
import { cn, formatNumber } from "@/lib/utils";

const DURATION = 600;
/** If the reveal signal never comes (it always should), count anyway after this long. */
const WAIT_LIMIT = 4000;

/**
 * #1658 - a figure that counts to its value instead of appearing. It counts up from 0 the first time it shows and
 * from the old figure to the new one whenever the value changes (and blinks once, so a change is noticed).
 * While the page is covered by the division-switch placeholder the figure waits, then counts once the placeholder lifts.
 * Reduce motion: it just shows the value. Server-rendered HTML already holds the final figure.
 */
export function CountUp({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [shown, setShown] = React.useState(value);
  const [flash, setFlash] = React.useState(0);
  const previous = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    const first = previous.current === null;
    const from = first ? 0 : (previous.current as number);
    previous.current = value;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || from === value) {
      setShown(value);
      return;
    }

    let raf = 0;
    let waitTimer: ReturnType<typeof setTimeout> | null = null;
    let onReveal: (() => void) | null = null;
    const run = () => {
      if (!first) setFlash((n) => n + 1);
      let start: number | null = null;
      const step = (ts: number) => {
        if (start === null) start = ts;
        const p = Math.min(1, (ts - start) / DURATION);
        const eased = 1 - Math.pow(1 - p, 3);
        setShown(from + (value - from) * eased);
        if (p < 1) raf = requestAnimationFrame(step);
        else setShown(value);
      };
      setShown(from);
      raf = requestAnimationFrame(step);
    };

    if (isDivisionSwitching()) {
      // keep showing the old figure behind the placeholder, then count when it lifts
      setShown(first ? 0 : from);
      onReveal = () => {
        if (waitTimer) clearTimeout(waitTimer);
        run();
      };
      window.addEventListener(DIVISION_REVEALED_EVENT, onReveal, { once: true });
      // #1742 — if reveal never fires (overlay race), still count after WAIT_LIMIT
      waitTimer = setTimeout(() => {
        if (onReveal) window.removeEventListener(DIVISION_REVEALED_EVENT, onReveal);
        run();
      }, WAIT_LIMIT);
    } else {
      run();
    }

    return () => {
      cancelAnimationFrame(raf);
      if (waitTimer) clearTimeout(waitTimer);
      if (onReveal) window.removeEventListener(DIVISION_REVEALED_EVENT, onReveal);
    };
  }, [value]);

  return (
    <span key={flash} className={cn("tabular-nums", flash > 0 && "count-flash rounded", className)}>
      {prefix}
      {formatNumber(shown, decimals)}
      {suffix}
    </span>
  );
}
