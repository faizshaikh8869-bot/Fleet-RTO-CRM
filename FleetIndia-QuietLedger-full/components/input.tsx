"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { DateField, MonthField } from "./date-field";
import { TimeField } from "./time-field";

// text-base (16px) below sm: prevents iOS Safari's auto-zoom-on-focus (guide
// §4) — text-sm (14px) is fine once there's room for a real layout at sm+.
const base =
  "flex h-10 w-full rounded-lg border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-base transition-colors sm:h-9 sm:text-sm hover:border-[var(--border-strong)] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[var(--muted-foreground)] focus-visible:border-[var(--muted-foreground)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

/** `type="date"` / `"month"` / `"time"` render our pickers (#1319 / #1741), never the browser's. */
const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ type, ...props }, ref) => {
    if (type === "date") return <DateField ref={ref} {...props} />;
    if (type === "month") return <MonthField ref={ref} {...props} />;
    if (type === "time") return <TimeField ref={ref} {...props} />;
    return <TextInput ref={ref} type={type} {...props} />;
  },
);
Input.displayName = "Input";

const TextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    const innerRef = React.useRef<HTMLInputElement | null>(null);
    // #1073 — a focused number field treats trackpad scroll as a spinner.
    // The listener has to be non-passive or preventDefault is ignored.
    React.useEffect(() => {
      const node = innerRef.current;
      if (!node || type !== "number") return;
      const blockWheel = (event: WheelEvent) => event.preventDefault();
      node.addEventListener("wheel", blockWheel, { passive: false });
      return () => node.removeEventListener("wheel", blockWheel);
    }, [type]);

    return (
      <input
        type={type}
        ref={(node) => {
          innerRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        className={cn(base, className)}
        {...props}
      />
    );
  },
);
TextInput.displayName = "TextInput";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(base, "h-auto min-h-[80px]", className)} {...props} />
  ),
);
Textarea.displayName = "Textarea";

export { Input, Textarea };
