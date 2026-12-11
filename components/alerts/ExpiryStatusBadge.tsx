import { getAlertExpiryStatus } from "@/lib/utils/alert-date";
import type { ExpiryStatusInfo } from "@/lib/utils/alert-date";

const TONES: Record<
  ExpiryStatusInfo["tone"],
  { pill: string; dot: string }
> = {
  danger: {
    pill: "border-[var(--danger-border)] bg-[var(--danger-subtle)] text-[var(--danger)]",
    dot: "bg-[var(--danger)]",
  },
  warning: {
    pill: "border-[var(--warning-border)] bg-[var(--warning-subtle)] text-[var(--warning)]",
    dot: "bg-[var(--warning-dot)]",
  },
  neutral: {
    pill: "border-[var(--border)] bg-[var(--muted-2)] text-[var(--muted-foreground)]",
    dot: "bg-[var(--border-strong)]",
  },
};

interface ExpiryStatusBadgeProps {
  expiryDate: string;
  now?: Date;
  className?: string;
}

export function ExpiryStatusBadge({
  expiryDate,
  now,
  className = "",
}: ExpiryStatusBadgeProps) {
  const status = getAlertExpiryStatus(expiryDate, now);
  const tone = TONES[status.tone];

  return (
    <span
      className={`inline-flex min-h-5 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 ${tone.pill} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`}
      />
      {status.label}
    </span>
  );
}
