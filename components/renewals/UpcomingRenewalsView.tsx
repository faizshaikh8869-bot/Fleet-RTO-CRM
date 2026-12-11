"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import type { AlertChannel, DocumentAlert, WorkflowStage } from "@/lib/types";
import { getAlertExpiryStatus } from "@/lib/utils/alert-date";
import { AlertCard } from "./AlertCard";
import { SendAlertDialog } from "./SendAlertDialog";

interface UpcomingRenewalsViewProps {
  initialAlerts: DocumentAlert[];
}

type BoardColumnKey = "urgent" | "7day" | "30day" | "valid";

const EXPIRY_COLUMNS: {
  key: BoardColumnKey;
  title: string;
  dotClass: string;
}[] = [
  {
    key: "urgent",
    title: "Expired & Today",
    dotClass: "bg-[var(--danger)]",
  },
  {
    key: "7day",
    title: "Expiring in 1–7 Days",
    dotClass: "bg-[var(--warning-dot)]",
  },
  {
    key: "30day",
    title: "Expiring in 8–30 Days",
    dotClass: "bg-[var(--sky)]",
  },
  {
    key: "valid",
    title: "Over 30 Days",
    dotClass: "bg-[var(--success)]",
  },
];

const WORKFLOW_COLUMNS: {
  stage: WorkflowStage;
  title: string;
  dotClass: string;
}[] = [
  {
    stage: "Not started",
    title: "Not started",
    dotClass: "bg-[var(--foreground)]",
  },
  {
    stage: "On Progress",
    title: "On Progress",
    dotClass: "bg-[var(--sky)]",
  },
  {
    stage: "On Review",
    title: "On Review",
    dotClass: "bg-[var(--warning-dot)]",
  },
  {
    stage: "Completed",
    title: "Completed",
    dotClass: "bg-[var(--success)]",
  },
];

function getColumnForAlert(alert: DocumentAlert): BoardColumnKey {
  const { diffDays } = getAlertExpiryStatus(alert.expiryDate);
  if (diffDays <= 0) return "urgent";
  if (diffDays <= 7) return "7day";
  if (diffDays <= 30) return "30day";
  return "valid";
}

export function UpcomingRenewalsView({
  initialAlerts,
}: UpcomingRenewalsViewProps) {
  const [alerts, setAlerts] = useState<DocumentAlert[]>(initialAlerts);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"expiry" | "client">("expiry");

  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);

  const activeAlert = useMemo(
    () => alerts.find((a) => a.id === activeAlertId) ?? null,
    [alerts, activeAlertId]
  );

  const filteredAlerts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = alerts.filter((a) => {
      const matchSearch =
        !q ||
        a.clientName.toLowerCase().includes(q) ||
        a.vehicleNumber.toLowerCase().includes(q) ||
        a.documentName.toLowerCase().includes(q);
      const status = getAlertExpiryStatus(a.expiryDate);
      const matchFilter =
        statusFilter === "all" || status.tone === statusFilter;
      return matchSearch && matchFilter;
    });

    if (sortBy === "client") {
      return [...list].sort((a, b) => a.clientName.localeCompare(b.clientName));
    }
    return [...list].sort(
      (a, b) =>
        getAlertExpiryStatus(a.expiryDate).diffDays -
        getAlertExpiryStatus(b.expiryDate).diffDays
    );
  }, [alerts, search, statusFilter, sortBy]);

  function handleOpenDialog(alert: DocumentAlert, trigger: HTMLButtonElement) {
    setTriggerEl(trigger);
    setActiveAlertId(alert.id);
  }

  function handleAlertSent(
    alertId: string,
    channel: AlertChannel,
    sentAt: string
  ) {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId ? { ...a, lastAlert: { channel, sentAt } } : a
      )
    );
  }

  return (
    <AppShell
      title="Alert System"
      searchQuery={search}
      onSearchChange={setSearch}
    >
      {/* Page Title & Action Bar */}
      <section
        aria-label="Alert System Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-lg text-[var(--foreground)]">
            Alert System
          </h2>
          <p className="font-body text-body-md text-[var(--muted-foreground)]">
            Monitor expiring vehicle documents in Asia/Kolkata and send SMS,
            WhatsApp, or Email alerts directly to owners.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center -space-x-2" aria-label="Active RTO Agents">
            <span className="w-8 h-8 rounded-full bg-[var(--accent)] text-white border-2 border-[var(--surface)] flex items-center justify-center font-label text-label-sm">
              VD
            </span>
            <span className="w-8 h-8 rounded-full bg-[var(--muted-2)] text-[var(--foreground)] border-2 border-[var(--surface)] flex items-center justify-center font-label text-label-sm">
              RK
            </span>
            <span className="w-8 h-8 rounded-full bg-[var(--warning-subtle)] text-[var(--warning)] border-2 border-[var(--surface)] flex items-center justify-center font-label text-label-sm">
              SP
            </span>
            <span className="w-8 h-8 rounded-full bg-[var(--muted)] text-[var(--foreground)] border-2 border-[var(--surface)] flex items-center justify-center font-label text-label-sm tabular-nums">
              +3
            </span>
          </div>

          <Link
            href="/clients/new"
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span className="font-label text-label-lg">Add Client</span>
          </Link>

          <Link
            href="/renewal-reminders"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">Renewal Reminders</span>
          </Link>
        </div>
      </section>

      {/* View Switcher & Board Controls (Board only — Overview, List, Table removed) */}
      <section
        aria-label="View Controls"
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[var(--border)] pb-3"
      >
        <div
          className="flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Renewals Views"
        >
          <button
            type="button"
            role="tab"
            aria-selected="true"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              view_kanban
            </span>
            <span>Board</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            aria-label="Filter by expiry urgency"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 sm:flex-none h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] font-label text-label-md text-[var(--muted-foreground)] pl-3 pr-7 focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
          >
            <option value="all">Filter: All Urgencies</option>
            <option value="danger">Expired &amp; Today</option>
            <option value="warning">Expiring (1–30 Days)</option>
            <option value="neutral">Over 30 Days</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setSortBy((prev) => (prev === "expiry" ? "client" : "expiry"))
            }
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              swap_vert
            </span>
            <span>Sort: {sortBy === "expiry" ? "Expiry" : "Client"}</span>
          </button>
        </div>
      </section>

      {/* 4-Column Renewals Alert Board (4 columns on lg/1024px+ for small PCs & laptops) */}
      <section
        aria-label="Document Expiry Alert Board"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 items-start"
      >
        {EXPIRY_COLUMNS.map((col) => {
          const colAlerts = filteredAlerts.filter(
            (a) => getColumnForAlert(a) === col.key
          );
          return (
            <div
              key={col.key}
              className="min-w-0 bg-[var(--muted)] border border-[var(--border)] rounded-[14px] p-2.5 xl:p-3 flex flex-col gap-3"
            >
              <header className="px-1 py-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dotClass}`}
                    aria-hidden="true"
                  />
                  <h3 className="font-headline text-label-lg text-[var(--foreground)] truncate">
                    {col.title}
                  </h3>
                </div>
                <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded bg-[var(--surface)] border border-[var(--border)] font-label text-label-sm text-[var(--foreground)] tabular-nums shrink-0">
                  {colAlerts.length}
                </span>
              </header>

              {colAlerts.length === 0 ? (
                <div className="py-6 px-3 text-center font-body text-[12px] text-[var(--muted-foreground)] border border-dashed border-[var(--border)] rounded-[10px]">
                  No documents in this window
                </div>
              ) : (
                colAlerts.map((alert) => (
                  <AlertCard
                    key={alert.id}
                    alert={alert}
                    onSendAlert={handleOpenDialog}
                  />
                ))
              )}
            </div>
          );
        })}
      </section>

      {/* Renewal Workflow Stages */}
      <section
        id="workflow-stages"
        aria-label="Renewal Workflow Stages"
        className="flex flex-col gap-3 pt-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-title-md text-[var(--foreground)]">
            Renewal Workflow Stages
          </h3>
          <span className="font-body text-body-sm text-[var(--muted-foreground)] tabular-nums">
            {filteredAlerts.length} tracked filings
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 items-start">
          {WORKFLOW_COLUMNS.map((wcol) => {
            const stageAlerts = filteredAlerts.filter(
              (a) => (a.workflowStage ?? "Not started") === wcol.stage
            );
            return (
              <div
                key={wcol.stage}
                className="min-w-0 bg-[var(--muted)] border border-[var(--border)] rounded-[14px] p-2.5 xl:p-3 flex flex-col gap-2.5"
              >
                <header className="px-1 py-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${wcol.dotClass}`}
                      aria-hidden="true"
                    />
                    <h4 className="font-headline text-label-lg text-[var(--foreground)] truncate">
                      {wcol.title}
                    </h4>
                  </div>
                  <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded bg-[var(--surface)] border border-[var(--border)] font-label text-label-sm text-[var(--foreground)] tabular-nums shrink-0">
                    {stageAlerts.length}
                  </span>
                </header>

                {stageAlerts.map((alert) => (
                  <AlertCard
                    key={`wf-${alert.id}`}
                    alert={alert}
                    onSendAlert={handleOpenDialog}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {/* Send Alert Dialog (focus trap, Esc close, return focus to trigger) */}
      <SendAlertDialog
        alert={activeAlert}
        triggerRef={triggerEl}
        onClose={() => setActiveAlertId(null)}
        onAlertSent={handleAlertSent}
      />
    </AppShell>
  );
}
