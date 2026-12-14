"use client";

import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusDot } from "@/components/ui/quiet-ledger";
import { NumberPlate } from "@/components/alerts/NumberPlate";
import type { DocumentAlert } from "@/lib/types";
import { formatAlertDate } from "@/lib/utils/alert-date";

export type DashboardSummary = {
  totalClients: number;
  totalVehicles: number;
  totalActiveDocuments: number;
  failedReminders: number;
  expiry: Record<string, number>;
};

interface DashboardViewProps {
  summary?: DashboardSummary;
  alerts: DocumentAlert[];
}

function expiryLabel(daysLeft?: number): string {
  if (daysLeft == null) return "—";
  if (daysLeft <= 0) return "Expired";
  return daysLeft === 1 ? "1 day left" : `${daysLeft} days left`;
}

function expiryTone(daysLeft?: number): "late" | "pending" | "ok" {
  if (daysLeft != null && daysLeft <= 0) return "late";
  if (daysLeft != null && daysLeft <= 7) return "pending";
  return "ok";
}

export function DashboardView({ summary, alerts }: DashboardViewProps) {


  const expiry = summary?.expiry ?? {};
  const expiredToday = Number(expiry.expired_and_today ?? 0);
  const expiring30 =
    Number(expiry["1_to_7"] ?? 0) +
    Number(expiry["8_to_15"] ?? 0) +
    Number(expiry["16_to_30"] ?? 0);
  const buckets = [
    { id: "expired", label: "Expired / today", value: expiredToday, barClass: "bg-[var(--danger)]" },
    { id: "1-7", label: "1 to 7 days", value: Number(expiry["1_to_7"] ?? 0), barClass: "bg-[var(--warning-dot)]" },
    { id: "8-15", label: "8 to 15 days", value: Number(expiry["8_to_15"] ?? 0), barClass: "bg-[var(--accent)]" },
    { id: "16-30", label: "16 to 30 days", value: Number(expiry["16_to_30"] ?? 0), barClass: "bg-[var(--success)]" },
  ];
  const maxBucket = Math.max(1, ...buckets.map((b) => b.value));
  const priorityAlerts = alerts.slice(0, 3);
  return (
    <AppShell title="Dashboard">
      {/* Page Intro & Quick Actions */}
      <section
        aria-label="Dashboard Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-lg text-[var(--foreground)]">
            Fleet Documents &amp; Compliance Overview
          </h2>
          <p className="font-body text-body-md text-[var(--muted-foreground)] text-balance">
            Track vehicle numbers, vehicle models, active RTO documents, and
            upcoming expiry alerts across your agency.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/upcoming-renewals"
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              notifications_active
            </span>
            <span className="font-label text-label-lg">Alert System</span>
          </Link>
          <Link
            href="/renewal-reminders"
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">Renewal Reminders</span>
          </Link>
          <Link
            href="/clients/new"
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span className="font-label text-label-lg">Add Client</span>
          </Link>
        </div>
      </section>

      {/* Top KPI Summary Cards (Vehicle & Document Compliance Focus — no Profit/Loss) */}
      <section
        aria-label="Key Compliance Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <KpiCard
          label="Registered Vehicles"
          icon="local_shipping"
          iconBoxClassName="bg-[var(--accent-subtle)] text-[var(--accent)]"
          value={String(summary?.totalVehicles ?? 0)}
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--success-subtle)] text-[var(--success)] font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
              All Active
            </span>
          }
          subtitle="Commercial & private trucks tracked"
        />

        <KpiCard
          label="Expiring Within 30d"
          icon="schedule"
          iconBoxClassName="bg-[var(--warning-subtle)] text-[var(--warning)]"
          value={String(expiring30)}
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--warning-subtle)] text-[var(--warning)] font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
              {expiredToday} expired / today
            </span>
          }
          subtitle="Insurance, PUC, Fitness & Permits"
        />

        <KpiCard
          label="Expired Documents"
          icon="error"
          iconBoxClassName="bg-[var(--danger-subtle)] text-[var(--danger)]"
          value={String(expiredToday)}
          valueClassName="text-[var(--danger)]"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--danger-subtle)] text-[var(--danger)] font-label text-label-sm whitespace-nowrap shrink-0">
              Action needed
            </span>
          }
          subtitle="Immediate owner follow-up required"
        />

        <KpiCard
          label="Failed Reminders"
          icon="mark_chat_read"
          iconBoxClassName="bg-[var(--success-subtle)] text-[var(--success)]"
          value={String(summary?.failedReminders ?? 0)}
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--sky-subtle)] text-[var(--sky)] font-label text-label-sm whitespace-nowrap shrink-0">
              SMS · WA · Email
            </span>
          }
          subtitle="Reminders that need a retry"
        />
      </section>

      {/* Middle Grid: Document Compliance by Category + RTO Working Days & Vehicle Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Expiring Documents by Bucket */}
        <section
          aria-label="Expiring Documents by Bucket"
          className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-5 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-[var(--foreground)]">
                Expiring Documents by Bucket
              </h3>
              <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                Documents by days remaining, from your agency data
              </p>
            </div>
            <Link
              href="/upcoming-renewals"
              className="font-label text-label-md text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
            >
              Open Alert System →
            </Link>
          </div>

          <div className="flex flex-col gap-4">
            {buckets.map((cat) => (
              <div key={cat.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-[var(--foreground)]">
                    {cat.label}{" "}
                    <span className="text-[var(--muted-foreground)] font-normal tabular-nums">
                      ({cat.value})
                    </span>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--muted-2)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${cat.barClass}`}
                    style={{ width: `${Math.round((cat.value / maxBucket) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-body text-body-sm text-[var(--muted-foreground)]">
                Expiring within 30 days:
              </span>
              <span className="font-headline text-title-md text-[var(--success)] tabular-nums">
                {expiring30}
              </span>
            </div>
            <Link
              href="/vehicles"
              className="font-label text-label-md text-[var(--accent)] hover:underline"
            >
              Browse All Vehicles →
            </Link>
          </div>
        </section>

        {/* Right: Priority Vehicle Documents */}
        <section
          aria-label="Priority Vehicle Documents"
          className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-[var(--foreground)]">
                Priority Vehicle Documents
              </h3>
              <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                Soonest expiry first
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {priorityAlerts.length === 0 && (
              <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                Nothing expiring in the next 30 days.
              </p>
            )}
            {priorityAlerts.map((item) => {
              return (
                <Link
                  key={item.id}
                  href="/upcoming-renewals"
                  className="p-3 rounded-[10px] bg-[var(--muted)] border border-[var(--border)] hover:border-[var(--border-strong)] flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-label text-label-md text-[var(--foreground)]">
                        {item.documentName}
                      </span>
                      <span className="font-mono text-mono-md text-[var(--accent)]">
                        {item.vehicleNumber}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-[var(--muted-foreground)] truncate mt-0.5">
                      {item.clientName}
                    </p>
                  </div>
                  <StatusDot tone={expiryTone(item.daysLeft)}>
                    {expiryLabel(item.daysLeft)}
                  </StatusDot>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Primary Data Table: Vehicle Documents, Vehicle Number & Vehicle Name */}
      <section
        aria-label="Vehicle Documents and Expiry Ledger"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-[14px] flex flex-col min-w-0"
      >
        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-headline text-title-md text-[var(--foreground)]">
              Vehicle Documents &amp; Expiry Ledger
            </h3>
            <p className="font-body text-body-sm text-[var(--muted-foreground)]">
              Prioritized by vehicle number, vehicle model, document type, and
              expiry status
            </p>
          </div>
          <Link
            href="/upcoming-renewals"
            className="font-label text-label-md text-[var(--accent)] hover:underline"
          >
            Send Alerts in Alert System →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                  Vehicle Number
                </th>
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                  Vehicle Name
                </th>
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                  Vehicle Document
                </th>
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                  Owner / Client
                </th>
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                  Expiry Date
                </th>
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                  Status
                </th>
                <th className="px-4 py-3 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] text-right whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-soft)]">
              {alerts.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center font-body text-body-md text-[var(--muted-foreground)]"
                  >
                    No documents expiring in the next 30 days.
                  </td>
                </tr>
              )}
              {alerts.map((row) => {
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-[var(--muted)] transition-colors"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        href={`/vehicles/${row.vehicleNumber.replace(/[^a-zA-Z0-9]/g, "")}`}
                      >
                        <NumberPlate
                          vehicleNumber={row.vehicleNumber}
                          isCommercial={row.isCommercial}
                        />
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 font-label text-label-md text-[var(--foreground)] whitespace-nowrap">
                      {row.vehicleType || "—"}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-label text-label-md text-[var(--foreground)]">
                        {row.documentName}
                      </div>
                      <div className="font-mono text-mono-md text-[var(--muted-foreground)]">
                        {row.documentNumber ?? "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-body text-body-md text-[var(--muted-foreground)] whitespace-nowrap">
                      {row.clientName}
                    </td>
                    <td className="px-4 py-3.5 font-body text-body-md text-[var(--foreground)] tabular-nums whitespace-nowrap">
                      {formatAlertDate(row.expiryDate)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusDot tone={expiryTone(row.daysLeft)}>
                        {expiryLabel(row.daysLeft)}
                      </StatusDot>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link
                        href={`/documents/${row.documentNumber ?? row.id}`}
                        className="font-label text-label-md text-[var(--accent)] hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
