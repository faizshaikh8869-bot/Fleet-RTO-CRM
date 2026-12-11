"use client";

import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusDot } from "@/components/ui/quiet-ledger";
import { NumberPlate } from "@/components/alerts/NumberPlate";
import { MOCK_DOCUMENT_ALERTS, MOCK_VEHICLES } from "@/lib/mock-data";
import type { RtoWorkingDay } from "@/lib/types";
import { formatAlertDate, getAlertExpiryStatus } from "@/lib/utils/alert-date";

interface DashboardViewProps {
  workingDays: RtoWorkingDay[];
}

const DOC_CATEGORIES = [
  {
    id: "cat-1",
    name: "Fitness Certificate & Passing",
    compliant: 388,
    total: 412,
    dueSoon: 6,
    percent: 94,
    barClass: "bg-[var(--success)]",
  },
  {
    id: "cat-2",
    name: "Commercial Vehicle Insurance",
    compliant: 396,
    total: 412,
    dueSoon: 4,
    percent: 96,
    barClass: "bg-[var(--accent)]",
  },
  {
    id: "cat-3",
    name: "Goods & National Permits",
    compliant: 374,
    total: 390,
    dueSoon: 3,
    percent: 95,
    barClass: "bg-[var(--sky)]",
  },
  {
    id: "cat-4",
    name: "Road Tax & RC Records",
    compliant: 405,
    total: 412,
    dueSoon: 2,
    percent: 98,
    barClass: "bg-[var(--accent)]",
  },
  {
    id: "cat-5",
    name: "PUC & Emission Certificates",
    compliant: 380,
    total: 412,
    dueSoon: 3,
    percent: 92,
    barClass: "bg-[var(--warning-dot)]",
  },
];

export function DashboardView({ workingDays }: DashboardViewProps) {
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
          value={String(MOCK_VEHICLES.length)}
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
          value="18"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--warning-subtle)] text-[var(--warning)] font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
              4 due today
            </span>
          }
          subtitle="Insurance, PUC, Fitness & Permits"
        />

        <KpiCard
          label="Expired Documents"
          icon="error"
          iconBoxClassName="bg-[var(--danger-subtle)] text-[var(--danger)]"
          value="3"
          valueClassName="text-[var(--danger)]"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--danger-subtle)] text-[var(--danger)] font-label text-label-sm whitespace-nowrap shrink-0">
              Action needed
            </span>
          }
          subtitle="Immediate owner follow-up required"
        />

        <KpiCard
          label="Alerts Sent Today"
          icon="mark_chat_read"
          iconBoxClassName="bg-[var(--success-subtle)] text-[var(--success)]"
          value="14"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-[var(--sky-subtle)] text-[var(--sky)] font-label text-label-sm whitespace-nowrap shrink-0">
              SMS · WA · Email
            </span>
          }
          subtitle="Automated & manual owner alerts"
        />
      </section>

      {/* Middle Grid: Document Compliance by Category + RTO Working Days & Vehicle Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Document Compliance by Type */}
        <section
          aria-label="Document Compliance by Type"
          className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-5 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-[var(--foreground)]">
                Vehicle Document Compliance by Type
              </h3>
              <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                Active vs. expiring certificates across all tracked vehicles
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
            {DOC_CATEGORIES.map((cat) => (
              <div key={cat.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-[var(--foreground)]">
                    {cat.name}{" "}
                    <span className="text-[var(--muted-foreground)] font-normal tabular-nums">
                      ({cat.compliant}/{cat.total})
                    </span>
                  </span>
                  <span className="font-label text-label-sm text-[var(--warning)] tabular-nums whitespace-nowrap shrink-0">
                    {cat.dueSoon} expiring soon
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--muted-2)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${cat.barClass}`}
                    style={{ width: `${cat.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-body text-body-sm text-[var(--muted-foreground)]">
                Overall Fleet Compliance:
              </span>
              <span className="font-headline text-title-md text-[var(--success)] tabular-nums">
                95.1%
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

        {/* Right: RTO Working Days & Upcoming Vehicle Document Deadlines */}
        <section
          aria-label="RTO Working Days and Upcoming Vehicle Deadlines"
          className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-[var(--foreground)]">
                RTO Working Days &amp; Queue
              </h3>
              <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                Dec 2026 • Pune RTO (MH-12) &amp; PCMC (MH-14)
              </p>
            </div>
            <StatusDot tone="ok">Open Today</StatusDot>
          </div>

          <div className="p-3 rounded-[10px] bg-[var(--muted)] border border-[var(--border)] flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[var(--muted-foreground)]">
              <span className="font-label text-label-sm">
                This Week (07–13 Dec)
              </span>
              <span className="font-label text-label-sm">
                2nd Sat (12 Dec) Closed
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {workingDays.map((d) => {
                if (d.isToday) {
                  return (
                    <div
                      key={d.date}
                      className="py-2 px-1 rounded-[8px] bg-[var(--accent)] text-white flex flex-col items-center gap-0.5"
                    >
                      <span className="font-label text-label-sm">{d.day}</span>
                      <span className="font-label text-label-md tabular-nums">
                        {d.date}
                      </span>
                      <span className="font-label text-label-sm tabular-nums">
                        {d.visitsCount}
                      </span>
                    </div>
                  );
                }
                if (d.isClosed) {
                  return (
                    <div
                      key={d.date}
                      className="py-2 px-1 rounded-[8px] bg-[var(--danger-subtle)] border border-[var(--danger-border)] flex flex-col items-center gap-0.5"
                    >
                      <span className="font-label text-label-sm text-[var(--danger)]">
                        {d.day}
                      </span>
                      <span className="font-label text-label-md text-[var(--danger)] tabular-nums">
                        {d.date}
                      </span>
                      <span className="font-label text-label-sm text-[var(--danger)]">
                        Off
                      </span>
                    </div>
                  );
                }
                return (
                  <div
                    key={d.date}
                    className="py-2 px-1 rounded-[8px] bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center gap-0.5"
                  >
                    <span className="font-label text-label-sm text-[var(--muted-foreground)]">
                      {d.day}
                    </span>
                    <span className="font-label text-label-md text-[var(--foreground)] tabular-nums">
                      {d.date}
                    </span>
                    <span className="font-label text-label-sm text-[var(--accent)] tabular-nums">
                      {d.visitsCount}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <p className="font-label text-label-md text-[var(--foreground)]">
              Priority Vehicle Documents
            </p>
            {MOCK_DOCUMENT_ALERTS.slice(0, 3).map((item) => {
              const st = getAlertExpiryStatus(item.expiryDate);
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
                      {item.vehicleType} • {item.clientName}
                    </p>
                  </div>
                  <StatusDot
                    tone={
                      st.tone === "danger"
                        ? "late"
                        : st.tone === "warning"
                        ? "pending"
                        : "ok"
                    }
                  >
                    {st.label}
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
              {MOCK_DOCUMENT_ALERTS.map((row) => {
                const st = getAlertExpiryStatus(row.expiryDate);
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
                      {row.vehicleType}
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
                      <StatusDot
                        tone={
                          st.tone === "danger"
                            ? "late"
                            : st.tone === "warning"
                            ? "pending"
                            : "ok"
                        }
                      >
                        {st.label}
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
