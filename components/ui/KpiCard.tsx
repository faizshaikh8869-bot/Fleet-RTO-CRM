import type { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  icon: string;
  iconBoxClassName?: string;
  value: string;
  valueClassName?: string;
  badge?: ReactNode;
  subtitle: string;
}

export function KpiCard({
  label,
  icon,
  iconBoxClassName = "bg-[var(--muted-2)] text-[var(--foreground)]",
  value,
  valueClassName = "text-[var(--foreground)]",
  badge,
  subtitle,
}: KpiCardProps) {
  return (
    <article className="h-full bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-5 flex flex-col justify-between gap-3">
      <header className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-[var(--muted-foreground)]">
          {label}
        </span>
        <span
          className={`w-8 h-8 rounded-[8px] flex items-center justify-center shrink-0 ${iconBoxClassName}`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {icon}
          </span>
        </span>
      </header>
      <div className="flex items-center justify-between gap-2">
        <p
          className={`font-headline text-headline-lg tabular-nums whitespace-nowrap ${valueClassName}`}
        >
          {value}
        </p>
        {badge}
      </div>
      <p className="font-body text-body-sm text-[var(--muted-foreground)]">
        {subtitle}
      </p>
    </article>
  );
}
