"use client";

import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusDot } from "@/components/ui/quiet-ledger";
import type {
  DashboardLedgerItem,
  DashboardServiceMetric,
  RtoWorkingDay,
  ScheduledVisit,
} from "@/lib/types";

interface DashboardViewProps {
  services: DashboardServiceMetric[];
  workingDays: RtoWorkingDay[];
  visits: ScheduledVisit[];
  ledger: DashboardLedgerItem[];
}

export function DashboardView({
  services,
  workingDays,
  visits,
  ledger,
}: DashboardViewProps) {
  return (
    <AppShell title="Dashboard">
      {/* Page Intro & Quick Actions */}
      <section
        aria-label="Dashboard Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            RTO Business &amp; Monthly Operations
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant text-balance">
            Track net agent profit, monthly work done, pending client payments,
            and RTO working days for December 2026.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/upcoming-renewals"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              event_upcoming
            </span>
            <span className="font-label text-label-lg">Upcoming Renewals</span>
          </Link>
          <Link
            href="/renewal-reminders"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">Send Reminders</span>
          </Link>
          <Link
            href="/clients/new"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span className="font-label text-label-lg">Add Client</span>
          </Link>
        </div>
      </section>

      {/* Top KPI Summary Cards (4 Cards) */}
      <section
        aria-label="Key Performance Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <KpiCard
          label="Net Profit (Dec)"
          icon="payments"
          iconBoxClassName="bg-success-container text-on-success-container"
          value="₹1,48,500"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
              +22% vs Nov
            </span>
          }
          subtitle="After ₹3,84,000 RTO govt. fees & challans"
        />

        <KpiCard
          label="Client Billing (Dec)"
          icon="account_balance_wallet"
          value="₹5,32,500"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
              ₹64.5k due
            </span>
          }
          subtitle="₹4,68,000 collected across 142 filings"
        />

        <KpiCard
          label="Work Done (Dec)"
          icon="task_alt"
          value="142"
          badge={
            <span className="font-label text-label-sm text-success tabular-nums whitespace-nowrap shrink-0">
              88.8% of 160
            </span>
          }
          subtitle="18 renewals & passing tasks in queue"
        />

        <KpiCard
          label="RTO Working Days"
          icon="calendar_month"
          iconBoxClassName="bg-pending-container text-on-pending-container"
          value="18 / 22"
          badge={
            <span className="px-2 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
              6 visits today
            </span>
          }
          subtitle="Mon–Sat open (2nd & 4th Sat closed)"
        />
      </section>

      {/* Middle Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Monthly Profit & Work Done by RTO Service */}
        <section
          aria-label="Monthly Profit and Work Done by RTO Service"
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-light-on-surface">
                Monthly Profit &amp; Work Done by Service
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Net agent commission after RTO government fees (01–08 Dec 2026)
              </p>
            </div>
            <Link
              href="/upcoming-renewals"
              className="font-label text-label-md text-light-primary hover:underline whitespace-nowrap shrink-0"
            >
              View Queue →
            </Link>
          </div>

          <div className="flex flex-col gap-4">
            {services.map((srv) => (
              <div key={srv.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    {srv.name}
                  </span>
                  <span className="font-label text-label-sm text-success tabular-nums whitespace-nowrap shrink-0">
                    {srv.profitFormatted}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-light-surface-container-low overflow-hidden">
                  <div
                    className={`h-full rounded-full ${srv.barColorClass}`}
                    style={{ width: `${srv.progressPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-light-outline-variant/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Total Monthly Net Margin:
              </span>
              <span className="font-headline text-title-md text-success tabular-nums">
                ₹1,48,500
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Avg. Profit / Filing:
              </span>
              <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                ₹1,046
              </span>
            </div>
          </div>
        </section>

        {/* Right: RTO Working Days & Client Renewal Visits */}
        <section
          aria-label="RTO Working Days and Client Renewal Visits"
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-light-on-surface">
                RTO Working Days &amp; Client Visits
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Dec 2026 • Pune RTO (MH-12) &amp; PCMC (MH-14)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap shrink-0">
              Open Today
            </span>
          </div>

          <div className="p-3 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/60 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-label text-label-sm">
                This Week (07–13 Dec)
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                2nd Sat (12 Dec) Closed
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {workingDays.map((d) => {
                if (d.isToday) {
                  return (
                    <div
                      key={d.date}
                      className="py-2 px-1 rounded bg-light-primary text-light-on-primary flex flex-col items-center gap-0.5"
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
                      className="py-2 px-1 rounded bg-light-error-container/50 border border-light-outline-variant/40 flex flex-col items-center gap-0.5"
                    >
                      <span className="font-label text-label-sm text-light-on-error-container">
                        {d.day}
                      </span>
                      <span className="font-label text-label-md text-light-on-error-container tabular-nums">
                        {d.date}
                      </span>
                      <span className="font-label text-label-sm text-light-on-error-container">
                        Off
                      </span>
                    </div>
                  );
                }
                return (
                  <div
                    key={d.date}
                    className="py-2 px-1 rounded bg-light-surface-container-lowest border border-light-outline-variant/50 flex flex-col items-center gap-0.5"
                  >
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {d.day}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface tabular-nums">
                      {d.date}
                    </span>
                    <span className="font-label text-label-sm text-light-primary tabular-nums">
                      {d.visitsCount}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <p className="font-label text-label-md text-light-on-surface">
              Upcoming Client Renewal Visits (Today &amp; Tomorrow)
            </p>
            {visits.map((visit) => (
              <div
                key={visit.id}
                className="p-3 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/50 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface truncate">
                    {visit.clientName} •{" "}
                    <span className="font-mono text-mono-md">
                      {visit.vehicleReg}
                    </span>
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {visit.description}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded font-label text-label-sm whitespace-nowrap shrink-0 ${
                    visit.isToday
                      ? "bg-light-primary-container text-light-on-primary-container"
                      : "bg-warning-container text-on-warning-container"
                  }`}
                >
                  {visit.timeLabel}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Monthly Completed Work & Profit Ledger Table */}
      <section
        aria-label="Monthly Completed Work and Profit Ledger"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg flex flex-col"
      >
        <div className="px-5 py-4 border-b border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-headline text-title-md text-light-on-surface">
              Monthly Work &amp; Profit Ledger
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Recent RTO filings showing government fee, client billing, and net
              agent profit
            </p>
          </div>
          <Link
            href="/clients"
            className="font-label text-label-md text-light-primary hover:underline"
          >
            View All Clients →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 bg-light-surface-container-low/50">
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Work Done
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Vehicle &amp; Client
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Filing Date
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right whitespace-nowrap">
                  Govt. Fee
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right whitespace-nowrap">
                  Billed
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right whitespace-nowrap">
                  Profit
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Payment
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/50">
              {ledger.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-light-surface-container-low/40 transition-colors"
                >
                  <td className="px-4 py-3.5 font-label text-label-md text-light-on-surface whitespace-nowrap">
                    {row.workDone}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-mono-md text-light-on-surface whitespace-nowrap">
                      {row.vehicleReg}
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {row.clientName}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    {row.filingDate}
                  </td>
                  <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface-variant text-right tabular-nums whitespace-nowrap">
                    {row.govtFee}
                  </td>
                  <td className="px-4 py-3.5 font-label text-label-md text-light-on-surface text-right tabular-nums whitespace-nowrap">
                    {row.billed}
                  </td>
                  <td className="px-4 py-3.5 font-label text-label-md text-success text-right tabular-nums whitespace-nowrap">
                    {row.profit}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <StatusDot
                      tone={row.paymentStatus === "Paid" ? "paid" : "pending"}
                    >
                      {row.paymentLabel}
                    </StatusDot>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <Link
                      href={`/documents/${row.docId}`}
                      className="font-label text-label-md text-light-primary hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
