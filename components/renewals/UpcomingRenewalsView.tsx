"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import type { RenewalKanbanCard, UrgencyBucket, WorkflowStage } from "@/lib/types";

interface UpcomingRenewalsViewProps {
  cards: RenewalKanbanCard[];
}

const EXPIRY_COLUMNS: {
  bucket: UrgencyBucket;
  title: string;
  dotClass: string;
}[] = [
  { bucket: "1day", title: "Expiring in 1 Day", dotClass: "bg-light-error" },
  { bucket: "7day", title: "Expiring in 7 Days", dotClass: "bg-warning" },
  { bucket: "10day", title: "Expiring in 10 Days", dotClass: "bg-pending" },
  { bucket: "30day", title: "Expiring in 15+ Days", dotClass: "bg-success" },
];

const WORKFLOW_COLUMNS: {
  stage: WorkflowStage;
  title: string;
  dotClass: string;
  count: number;
}[] = [
  {
    stage: "Not started",
    title: "Not started",
    dotClass: "bg-light-on-surface",
    count: 4,
  },
  {
    stage: "On Progress",
    title: "On Progress",
    dotClass: "bg-pending",
    count: 4,
  },
  {
    stage: "On Review",
    title: "On Review",
    dotClass: "bg-warning",
    count: 6,
  },
  {
    stage: "Completed",
    title: "Completed",
    dotClass: "bg-success",
    count: 8,
  },
];

export function UpcomingRenewalsView({ cards }: UpcomingRenewalsViewProps) {
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"expiry" | "client">("expiry");
  const [selectedCard, setSelectedCard] = useState<RenewalKanbanCard | null>(
    null
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cards.filter((c) => {
      const matchSearch =
        !q ||
        c.clientName.toLowerCase().includes(q) ||
        c.vehicleReg.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q);
      const matchPriority =
        priorityFilter === "all" || c.priority === priorityFilter;
      return matchSearch && matchPriority;
    });
    if (sortBy === "client") {
      return [...list].sort((a, b) => a.clientName.localeCompare(b.clientName));
    }
    return list;
  }, [cards, search, priorityFilter, sortBy]);

  return (
    <AppShell
      title="Upcoming Renewals"
      searchQuery={search}
      onSearchChange={setSearch}
    >
      {/* Page Title & Action Bar */}
      <section
        aria-label="Renewals Board Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Renewals
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Track expiring vehicle documents across 1-day, 7-day, 10-day, and
            15-day urgency windows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Assigned Agents Stack */}
          <div className="flex items-center -space-x-2" aria-label="Active RTO Agents">
            <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary border-2 border-light-surface-container-lowest flex items-center justify-center font-label text-label-sm">
              VD
            </span>
            <span className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container border-2 border-light-surface-container-lowest flex items-center justify-center font-label text-label-sm">
              RK
            </span>
            <span className="w-8 h-8 rounded-full bg-warning-container text-on-warning-container border-2 border-light-surface-container-lowest flex items-center justify-center font-label text-label-sm">
              SP
            </span>
            <span className="w-8 h-8 rounded-full bg-light-surface-container text-light-on-surface border-2 border-light-surface-container-lowest flex items-center justify-center font-label text-label-sm tabular-nums">
              +3
            </span>
          </div>

          <Link
            href="/clients/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span className="font-label text-label-lg">Add Client</span>
          </Link>

          <Link
            href="/renewal-reminders"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">Reminders</span>
          </Link>
        </div>
      </section>

      {/* View Switcher & Board Controls */}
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
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="flex-1 sm:flex-none h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] font-label text-label-md text-[var(--muted-foreground)] pl-3 pr-7 focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
          >
            <option value="all">Filter: All Priorities</option>
            <option value="Critical">Critical Only</option>
            <option value="High">High Only</option>
            <option value="Medium">Medium Only</option>
            <option value="Normal">Normal Only</option>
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

      {/* 4-Column Renewals Kanban Board */}
      <section
        aria-label="Document Expiry Board"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 items-start"
      >
        {EXPIRY_COLUMNS.map((col) => {
          const colCards = filteredCards.filter((c) => c.bucket === col.bucket);
          return (
            <div
              key={col.bucket}
              className="min-w-0 bg-[var(--muted)] border border-[var(--border)] rounded-[14px] p-2.5 xl:p-3 flex flex-col gap-3"
            >
              <header className="px-1 py-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dotClass}`}
                    aria-hidden="true"
                  />
                  <h3 className="font-headline text-label-lg text-light-on-surface">
                    {col.title}
                  </h3>
                </div>
                <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface tabular-nums">
                  {colCards.length}
                </span>
              </header>

              {colCards.map((card) => (
                <article
                  key={card.id}
                  onClick={() => setSelectedCard(card)}
                  className="cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-3.5 flex flex-col gap-2.5 hover:border-light-primary/50 transition-colors duration-state-change"
                >
                  <div className="flex items-center flex-wrap gap-2 text-light-on-surface-variant">
                    <span className="inline-flex items-center gap-1 font-label text-label-sm">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        {card.icon}
                      </span>
                      <span>{card.docCategory}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-label text-label-sm ${
                        card.priority === "Critical"
                          ? "text-light-error"
                          : card.priority === "High"
                          ? "text-warning"
                          : "text-success"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        flag
                      </span>
                      <span>{card.priority}</span>
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface">
                      {card.vehicleReg}
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <h4 className="font-headline text-label-lg text-light-on-surface">
                      {card.title}
                    </h4>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      ↳ {card.clientName} • {card.vehicleModel}
                    </p>
                  </div>

                  <footer className="pt-2 border-t border-light-outline-variant/40 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-label text-label-sm ${card.agentBgClass}`}
                      >
                        {card.agentInitials}
                      </span>
                      <span className="inline-flex items-center gap-1 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          calendar_today
                        </span>
                        <span>{card.expiryDate}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-light-on-surface-variant tabular-nums">
                      <span className="inline-flex items-center gap-0.5 font-label text-label-sm">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          attach_file
                        </span>
                        {card.attachmentsCount}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-label text-label-sm">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          chat_bubble_outline
                        </span>
                        {card.commentsCount}
                      </span>
                    </div>
                  </footer>
                </article>
              ))}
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
          <h3 className="font-headline text-title-md text-light-on-surface">
            Renewal Workflow Stages
          </h3>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            22 active &amp; completed filings
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 items-start">
          {WORKFLOW_COLUMNS.map((wcol) => {
            const stageCards = filteredCards.filter(
              (c) => c.workflowStage === wcol.stage
            );
            return (
              <div
                key={wcol.stage}
                className="min-w-0 bg-[var(--muted)] border border-[var(--border)] rounded-[14px] p-2.5 xl:p-3 flex flex-col gap-2.5"
              >
                <header className="px-1 py-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${wcol.dotClass}`}
                      aria-hidden="true"
                    />
                    <h4 className="font-headline text-label-lg text-light-on-surface">
                      {wcol.title}
                    </h4>
                  </div>
                  <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface tabular-nums">
                    {wcol.count}
                  </span>
                </header>

                {stageCards.slice(0, 2).map((card) => (
                  <article
                    key={`wf-${card.id}`}
                    onClick={() => setSelectedCard(card)}
                    className="cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-lg p-3.5 flex flex-col gap-1.5 hover:border-light-primary/50 transition-colors duration-state-change"
                  >
                    <span className="font-mono text-label-sm text-light-on-surface-variant">
                      {card.vehicleReg} • {card.docCategory}
                    </span>
                    <p className="font-headline text-label-md text-light-on-surface">
                      {card.workflowSubtitle ?? card.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      ↳ {card.clientName} • Assigned to {card.agentInitials}
                    </p>
                  </article>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {/* Vehicle Document Viewer Modal */}
      <Modal
        open={Boolean(selectedCard)}
        onClose={() => setSelectedCard(null)}
        titleId="doc-modal-title"
      >
        {selectedCard && (
          <>
            <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-label text-label-md text-light-on-surface-variant">
                  {selectedCard.clientName}
                </p>
                <h3
                  id="doc-modal-title"
                  className="font-headline text-title-md text-light-on-surface"
                >
                  {selectedCard.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="Close document viewer"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/60">
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Vehicle Number
                  </p>
                  <p className="font-mono text-mono-md text-light-on-surface mt-0.5">
                    {selectedCard.vehicleReg}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Document Number
                  </p>
                  <p className="font-mono text-mono-md text-light-on-surface mt-0.5">
                    {selectedCard.docNo}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Issue Date
                  </p>
                  <p className="font-body text-body-md text-light-on-surface tabular-nums mt-0.5">
                    {selectedCard.issueDate}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Expiry Date
                  </p>
                  <p className="font-body text-body-md text-light-on-surface tabular-nums mt-0.5">
                    {selectedCard.expiryDate}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-3 rounded border border-light-outline-variant/60 bg-light-surface-container-lowest">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Timeline Status
                </span>
                <span className="font-label text-label-md text-warning tabular-nums">
                  {selectedCard.remainingText} ({selectedCard.workflowStage})
                </span>
              </div>
              <div className="pt-3 border-t border-light-outline-variant/60 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedCard(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
                >
                  Close
                </button>
                <Link
                  href={`/documents/${selectedCard.docNo}`}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
                >
                  Renew Document
                </Link>
              </div>
            </div>
          </>
        )}
      </Modal>
    </AppShell>
  );
}
