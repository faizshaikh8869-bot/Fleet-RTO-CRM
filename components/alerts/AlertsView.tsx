"use client";

import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { AlertChannel, DocumentAlert } from "@/lib/types";
import { getAlertExpiryStatus } from "@/lib/utils/alert-date";
import { AlertCard } from "./AlertCard";
import { SendAlertDialog } from "./SendAlertDialog";

interface AlertsViewProps {
  initialAlerts: DocumentAlert[];
}

const BOARD_COLUMNS = [
  { key: "expired", title: "Expired & Today", tone: "danger" as const, color: "#C01F2F", tint: "#FDECEE" },
  { key: "7day", title: "Within 7 days", tone: "warning" as const, color: "#B54708", tint: "#FFF1E6" },
  { key: "15day", title: "Within 15 days", tone: "neutral" as const, color: "#855D00", tint: "#FFF7D6" },
  { key: "30day", title: "Within 30 days", tone: "neutral" as const, color: "#2456E6", tint: "#EAF0FF" },
] as const;

type ColumnKey = typeof BOARD_COLUMNS[number]["key"];

function getBucketKey(diffDays: number): ColumnKey {
  if (diffDays <= 0) return "expired";
  if (diffDays <= 7) return "7day";
  if (diffDays <= 15) return "15day";
  return "30day";
}

export function AlertsView({ initialAlerts }: AlertsViewProps) {
  const [alerts, setAlerts] = useState<DocumentAlert[]>(initialAlerts);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ColumnKey>("expired");

  const selectedAlert =
    alerts.find((alert) => alert.id === selectedAlertId) ?? null;

  const columns = BOARD_COLUMNS.map((col) => {
    const columnAlerts = alerts.filter((alert) => {
      const status = getAlertExpiryStatus(alert.expiryDate);
      return getBucketKey(status.diffDays) === col.key;
    });

    return {
      ...col,
      alerts: columnAlerts,
      count: columnAlerts.length,
    };
  });

  function handleSent(
    alertId: string,
    channel: AlertChannel,
    sentAt: string
  ) {
    setAlerts((previous) =>
      previous.map((alert) =>
        alert.id === alertId
          ? { ...alert, lastAlert: { channel, sentAt } }
          : alert
      )
    );
  }

  const isMobile = typeof window !== "undefined" && window.innerWidth <= 700;

  return (
    <AppShell title="Document alerts">
      <section
        aria-label="Document alerts header"
        className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="min-w-0">
          <h2 className="font-headline text-headline-lg text-[var(--foreground)]">
            Document alerts
          </h2>
          <p className="mt-1 max-w-[62ch] font-body text-body-md text-[var(--muted-foreground)]">
            Warn clients before a vehicle document expires. Expiry is counted by
            calendar day in Asia/Kolkata, so the status stays correct for every
            RTO desk.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-start lg:self-auto">
          <ThemeToggle />
        </div>
      </section>

      <section aria-label="Alert summary" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--border)] pb-3">
        <p className="font-body text-body-sm text-[var(--muted-foreground)]">
          {alerts.length} documents in the reminder queue
        </p>
        <span className="hidden h-3 w-px bg-[var(--border)] sm:block" aria-hidden="true" />
        {columns.map((col) => (
          <SummaryItem key={col.key} tone={col.tone} count={col.count} label={col.title} />
        ))}
      </section>

      {isMobile ? (
        <MobileBoard columns={columns} activeTab={activeTab} setActiveTab={setActiveTab} onSendAlert={(alert) => setSelectedAlertId(alert.id)} />
      ) : (
        <DesktopBoard columns={columns} onSendAlert={(alert) => setSelectedAlertId(alert.id)} />
      )}

      {selectedAlert && (
        <SendAlertDialog
          key={selectedAlert.id}
          alert={selectedAlert}
          onClose={() => setSelectedAlertId(null)}
          onSent={handleSent}
        />
      )}
    </AppShell>
  );
}

function SummaryItem({
  tone,
  count,
  label,
}: {
  tone: "danger" | "warning" | "neutral";
  count: number;
  label: string;
}) {
  const dot =
    tone === "danger"
      ? "bg-[var(--danger)]"
      : tone === "warning"
      ? "bg-[var(--warning-dot)]"
      : "bg-[var(--border-strong)]";

  return (
    <span className="inline-flex items-center gap-1.5 font-body text-body-sm tabular-nums text-[var(--muted-foreground)]">
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span className="font-semibold text-[var(--foreground)]">{count}</span>
      <span>{label}</span>
    </span>
  );
}

type ColumnData = {
  key: ColumnKey;
  title: string;
  tone: "danger" | "warning" | "neutral";
  color: string;
  tint: string;
  alerts: DocumentAlert[];
  count: number;
};

function DesktopBoard({
  columns,
  onSendAlert,
}: {
  columns: ColumnData[];
  onSendAlert: (alert: DocumentAlert) => void;
}) {
  return (
    <section
      aria-label="Document alert board"
      className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-4"
      style={{ minWidth: "290px" }}
    >
      {columns.map((col) => (
        <Column key={col.key} column={col} onSendAlert={onSendAlert} />
      ))}
    </section>
  );
}

function Column({
  column,
  onSendAlert,
}: {
  column: ColumnData;
  onSendAlert: (alert: DocumentAlert) => void;
}) {
  const colors: Record<ColumnKey, { color: string; tint: string }> = {
    expired: { color: "#C01F2F", tint: "#FDECEE" },
    "7day": { color: "#B54708", tint: "#FFF1E6" },
    "15day": { color: "#855D00", tint: "#FFF7D6" },
    "30day": { color: "#2456E6", tint: "#EAF0FF" },
  };

  const c = colors[column.key];

  return (
    <section
      className="flex flex-col min-h-0"
      style={{
        "--c": c.color,
        "--tint": c.tint,
      } as React.CSSProperties}
    >
      <h2 className="flex items-center gap-2 px-4 py-3 text-[14px] font-headline font-[600] text-[var(--foreground)] border-b border-[var(--border-soft)]">
        <span style={{ width: "9px", height: "9px", borderRadius: "50%", backgroundColor: c.color }} />
        {column.title}
        <span className="ml-auto text-[var(--muted-foreground)]">{column.count}</span>
      </h2>
      <div className="list flex-1 overflow-y-auto p-3 space-y-3">
        {column.alerts.length === 0 ? (
          <p className="font-body text-body-sm text-[var(--muted-foreground)] text-center py-8">
            No alerts
          </p>
        ) : (
          column.alerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} onSendAlert={onSendAlert} />
          ))
        )}
      </div>
    </section>
  );
}

function MobileBoard({
  columns,
  activeTab,
  setActiveTab,
  onSendAlert,
}: {
  columns: ColumnData[];
  activeTab: ColumnKey;
  setActiveTab: (key: ColumnKey) => void;
  onSendAlert: (alert: DocumentAlert) => void;
}) {
  const colors: Record<ColumnKey, { color: string; tint: string }> = {
    expired: { color: "#C01F2F", tint: "#FDECEE" },
    "7day": { color: "#B54708", tint: "#FFF1E6" },
    "15day": { color: "#855D00", tint: "#FFF7D6" },
    "30day": { color: "#2456E6", tint: "#EAF0FF" },
  };

  const tabLabels: Record<string, string> = {
    expired: "Expired",
    "7day": "7 days",
    "15day": "15 days",
    "30day": "30 days",
  };

  return (
    <>
      <nav id="tabs" aria-label="Expiry range" className="grid grid-cols-4 gap-1.5 p-2">
        {columns.map((col) => {
          const c = colors[col.key];
          const isActive = activeTab === col.key;
          return (
            <button
              key={col.key}
              onClick={() => setActiveTab(col.key)}
              aria-pressed={isActive}
              className="min-h-[52px] px-1 py-2 rounded-[8px] text-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              style={{
                backgroundColor: isActive ? c.tint : "#FAFAFA",
                color: isActive ? c.color : "var(--muted-foreground)",
                borderColor: isActive ? c.color : "var(--border)",
                borderWidth: "1px",
                borderStyle: "solid",
              } as React.CSSProperties}
            >
              <b style={{ display: "block", fontSize: "18px" }}>{col.count}</b>
              <span style={{ fontSize: "12px" }}>{tabLabels[col.key]}</span>
            </button>
          );
        })}
      </nav>
      <main id="board" className="flex-1 min-h-0 p-3 overflow-y-auto">
        {columns.map((col) => {
          if (col.key !== activeTab) return null;
          const c = colors[col.key];
          return (
            <section key={col.key} className="on" style={{ "--c": c.color, "--tint": c.tint } as React.CSSProperties}>
              <div className="space-y-3">
                {col.alerts.length === 0 ? (
                  <p className="font-body text-body-sm text-[var(--muted-foreground)] text-center py-8">
                    No alerts
                  </p>
                ) : (
                  col.alerts.map((alert) => (
                    <AlertCard key={alert.id} alert={alert} onSendAlert={onSendAlert} />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </main>
    </>
  );
}