import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Quiet Ledger (docs/DESIGN_QUIET_LEDGER.md): the money pills at the top of a hub, the shape the Driver Settlements hub
 * introduced (DsStatStrip), generalised. A round icon, a label, one figure, an optional quiet count. Pressed = filled dark.
 * Give it `href` (a link) or `onClick` (a button).
 */
export type StatPillTone = "warn" | "ok" | "sky" | "pink" | "bad" | "ink";

const ICON_TONE: Record<StatPillTone, string> = {
  warn: "bg-[var(--warning-subtle)] text-[var(--warning)]",
  ok: "bg-[var(--success-subtle)] text-[var(--success)]",
  sky: "bg-[var(--sky-subtle)] text-[var(--sky)]",
  pink: "bg-[var(--highlight-subtle)] text-[var(--highlight)]",
  bad: "bg-[var(--danger-subtle)] text-[var(--danger)]",
  ink: "bg-[var(--muted-2)] text-[var(--foreground)]",
};

type Common = {
  icon: React.ComponentType<{ className?: string }>;
  tone: StatPillTone;
  label: string;
  value: React.ReactNode;
  /** Quiet text after the figure: "13 bills". */
  note?: string;
  pressed?: boolean;
  title?: string;
};

export function StatPill(
  props: Common & ({ href: string; onClick?: never } | { onClick: () => void; href?: never } | { href?: never; onClick?: never }),
) {
  const { icon: Icon, tone, label, value, note, pressed = false, title } = props;
  // With neither `href` nor `onClick` it is a plain figure (FASTag summary): no hover, not a control.
  const interactive = Boolean(props.href || props.onClick);
  const className = cn(
    "flex items-center gap-2.5 rounded-full border py-[5px] pl-[5px] pr-4 text-left text-[13px] transition-colors",
    pressed
      ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]"
      : cn("border-[var(--border)] bg-[var(--surface)]", interactive && "hover:bg-[var(--muted)]"),
  );
  const body = (
    <>
      <span className={cn("flex h-7 w-7 items-center justify-center rounded-full", pressed ? "bg-white/15 text-[var(--background)]" : ICON_TONE[tone])}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className={pressed ? "opacity-70" : "text-[var(--muted-foreground)]"}>{label}</span>
      <span className="font-semibold tabular">{value}</span>
      {note ? <span className={cn("tabular", pressed ? "opacity-70" : "text-[var(--muted-foreground)]")}>· {note}</span> : null}
    </>
  );
  if ("href" in props && props.href) {
    return (
      <Link href={props.href} title={title} aria-current={pressed ? "true" : undefined} className={className}>
        {body}
      </Link>
    );
  }
  if (!props.onClick) {
    return (
      <div title={title} className={className}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" title={title} aria-pressed={pressed} onClick={props.onClick} className={className}>
      {body}
    </button>
  );
}

export function StatPills({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap gap-2", className)}>{children}</div>;
}
