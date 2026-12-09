import type { HTMLAttributes, ReactNode } from "react";

export type StatusTone =
  | "pending"
  | "paid"
  | "waiting"
  | "late"
  | "neutral"
  | "ok"
  | "info";

const DOT: Record<StatusTone, string> = {
  pending: "bg-[var(--warning-dot)]",
  paid: "bg-[var(--success)]",
  waiting:
    "bg-transparent ring-[1.5px] ring-inset ring-[var(--muted-foreground)]",
  late: "bg-[var(--danger)]",
  neutral: "bg-[var(--border-strong)]",
  ok: "bg-[var(--success)]",
  info: "bg-[var(--accent)]",
};

export function StatusDot({
  tone,
  children,
  className = "",
}: {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] ${
        tone === "late"
          ? "text-[var(--danger)]"
          : "text-[var(--muted-foreground)]"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-[7px] w-[7px] shrink-0 rounded-full ${DOT[tone]}`}
      />
      {children}
    </span>
  );
}

const TONES = {
  neutral: "bg-[var(--muted-2)] text-[var(--muted-foreground)]",
  accent: "bg-[var(--accent-subtle)] text-[var(--accent)]",
  danger: "bg-[var(--danger-subtle)] text-[var(--danger)]",
  warning: "bg-[var(--warning-subtle)] text-[var(--warning)]",
  sky: "bg-[var(--sky-subtle)] text-[var(--sky)]",
  success: "bg-[var(--success-subtle)] text-[var(--success)]",
} as const;

export function Tag({
  tone = "neutral",
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof TONES }) {
  return (
    <span
      className={`inline-flex h-[18px] items-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}
