"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusDot } from "@/components/ui/quiet-ledger";
import { sendBulkReminders } from "@/lib/services/crm-service";
import type { AlertChannel, ReminderQueueItem } from "@/lib/types";
import { getDocumentStatusBadge } from "@/lib/utils/status";

interface RenewalRemindersViewProps {
  initialQueue: ReminderQueueItem[];
}

const TEMPLATE_PRESETS: Record<string, string> = {
  urgent:
    "Dear {{user_name}}, the {{document_name}} for {{vehicle_name}} ({{vehicle_number}}) expires on {{expiry_date}}. Please contact us to renew it.",
  polite:
    "Hello {{user_name}}, friendly reminder: {{document_name}} for {{vehicle_name}} ({{vehicle_number}}) is due on {{expiry_date}}. Reply to confirm renewal.",
  overdue:
    "URGENT {{user_name}}: {{document_name}} for {{vehicle_name}} ({{vehicle_number}}) expired on {{expiry_date}}. Please renew immediately.",
  custom:
    "Dear {{user_name}}, please confirm renewal for {{vehicle_name}} ({{vehicle_number}}) — {{document_name}} due {{expiry_date}}.",
};

const PLACEHOLDERS = [
  "{{user_name}}",
  "{{vehicle_number}}",
  "{{vehicle_name}}",
  "{{document_name}}",
  "{{expiry_date}}",
];

function interpolateTemplate(
  template: string,
  item: ReminderQueueItem
): string {
  return template
    .replaceAll("{{user_name}}", item.clientName)
    .replaceAll("{{vehicle_number}}", item.vehicleReg)
    .replaceAll("{{vehicle_name}}", item.vehicleModel)
    .replaceAll("{{document_name}}", item.docType)
    .replaceAll("{{expiry_date}}", item.expiryDate);
}

export function RenewalRemindersView({
  initialQueue,
}: RenewalRemindersViewProps) {
  const [queue, setQueue] = useState<ReminderQueueItem[]>(initialQueue);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialQueue.map((q) => q.id)
  );
  const [bucketFilter, setBucketFilter] = useState<string>("all");
  const [docTypeFilter, setDocTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [channel, setChannel] = useState<AlertChannel>("whatsapp");
  const [promptKey, setPromptKey] = useState("urgent");
  const [promptText, setPromptText] = useState(TEMPLATE_PRESETS.urgent);
  const [sentTodayCount, setSentTodayCount] = useState(14);
  const [bannerText, setBannerText] = useState<string | null>(null);

  // Send Alert Confirmation Modal State
  const [confirmTargetIds, setConfirmTargetIds] = useState<string[] | null>(
    null
  );
  const [modalChannel, setModalChannel] = useState<AlertChannel>("whatsapp");
  const [isSending, setIsSending] = useState(false);

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return queue.filter((item) => {
      const matchBucket =
        bucketFilter === "all" || item.bucket === bucketFilter;
      const matchDoc =
        docTypeFilter === "all" || item.docType === docTypeFilter;
      const matchSearch =
        !q ||
        item.clientName.toLowerCase().includes(q) ||
        item.vehicleReg.toLowerCase().includes(q) ||
        item.vehicleModel.toLowerCase().includes(q) ||
        item.docType.toLowerCase().includes(q);
      return matchBucket && matchDoc && matchSearch;
    });
  }, [queue, bucketFilter, docTypeFilter, search]);

  const allFilteredSelected =
    filteredQueue.length > 0 &&
    filteredQueue.every((item) => selectedIds.includes(item.id));

  const confirmRecipients = useMemo(() => {
    if (!confirmTargetIds) return [];
    return queue.filter((item) => confirmTargetIds.includes(item.id));
  }, [confirmTargetIds, queue]);

  const sampleRecipient = useMemo(
    () =>
      queue.find((q) => selectedIds.includes(q.id)) ?? filteredQueue[0] ?? queue[0],
    [queue, selectedIds, filteredQueue]
  );

  // Esc key closes confirmation modal
  useEffect(() => {
    if (!confirmTargetIds) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSending) setConfirmTargetIds(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmTargetIds, isSending]);

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAllFiltered(checked: boolean) {
    const filteredIds = filteredQueue.map((i) => i.id);
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    } else {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    }
  }

  function handlePromptChange(nextKey: string) {
    setPromptKey(nextKey);
    setPromptText(TEMPLATE_PRESETS[nextKey] ?? "");
  }

  function insertPlaceholder(token: string) {
    setPromptText((prev) =>
      prev.endsWith(" ") || prev.length === 0 ? `${prev}${token}` : `${prev} ${token}`
    );
  }

  function openConfirmModal(ids: string[]) {
    if (ids.length === 0) return;
    setModalChannel(channel);
    setConfirmTargetIds(ids);
  }

  async function handleConfirmSend() {
    if (!confirmTargetIds || confirmTargetIds.length === 0) return;
    setIsSending(true);
    try {
      await sendBulkReminders({
        ids: confirmTargetIds,
        channel: modalChannel,
        messageTemplate: promptText,
      });
      setQueue((prev) =>
        prev.map((item) =>
          confirmTargetIds.includes(item.id)
            ? { ...item, status: "sent" }
            : item
        )
      );
      setSentTodayCount((c) => c + confirmTargetIds.length);
      const channelLabel =
        modalChannel === "sms"
          ? "SMS"
          : modalChannel === "whatsapp"
          ? "WhatsApp"
          : "Email";
      setBannerText(
        `${channelLabel} alert sent to ${confirmTargetIds.length} ${
          confirmTargetIds.length === 1 ? "recipient" : "recipients"
        }.`
      );
      setConfirmTargetIds(null);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <AppShell
      title="Renewal Reminders"
      searchQuery={search}
      onSearchChange={setSearch}
    >
      {/* Page Intro & Primary Action */}
      <section
        aria-label="Renewal Reminder Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h2 className="font-headline text-headline-lg text-[var(--foreground)]">
            Renewal Reminders &amp; Bulk Alerts
          </h2>
          <p className="font-body text-body-md text-[var(--muted-foreground)]">
            Select one or multiple recipients, customize the message template
            with dynamic variables, and confirm delivery via SMS, WhatsApp, or
            Email.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openConfirmModal(selectedIds)}
            disabled={selectedIds.length === 0}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors duration-state-change ease-state-change whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">
              Send Alert ({selectedIds.length} Selected)
            </span>
          </button>
        </div>
      </section>

      {bannerText && (
        <div
          className="p-4 rounded-[14px] bg-[var(--success-subtle)] text-[var(--success)] border border-[var(--success-border)] flex items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <p className="font-label text-label-md">{bannerText}</p>
          </div>
          <button
            type="button"
            onClick={() => setBannerText(null)}
            className="p-1.5 rounded-[8px] hover:bg-black/5"
            aria-label="Dismiss alert"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {/* Reminder Summary KPIs */}
      <section
        aria-label="Reminder Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <KpiCard
          label="Overdue / Expired"
          icon="error"
          iconBoxClassName="bg-[var(--danger-subtle)] text-[var(--danger)]"
          value="18"
          valueClassName="text-[var(--danger)]"
          subtitle="Immediate renewal required"
        />
        <KpiCard
          label="Expiring Tomorrow"
          icon="alarm"
          iconBoxClassName="bg-[var(--danger-subtle)] text-[var(--danger)]"
          value="4"
          subtitle="Due within 24 hours"
        />
        <KpiCard
          label="Due Within 7 Days"
          icon="schedule"
          iconBoxClassName="bg-[var(--warning-subtle)] text-[var(--warning)]"
          value="9"
          valueClassName="text-[var(--warning)]"
          subtitle="Priority client follow-up"
        />
        <KpiCard
          label="Alerts Sent Today"
          icon="mark_chat_read"
          iconBoxClassName="bg-[var(--success-subtle)] text-[var(--success)]"
          value={String(sentTodayCount)}
          subtitle="SMS, WhatsApp & Email delivered"
        />
      </section>

      {/* Alert Controls: Message Channel Selector + Prompt Template Editor */}
      <section
        aria-label="Message Channel and Prompt Template"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-5 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[8px] bg-[var(--accent-subtle)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chat
              </span>
            </span>
            <div>
              <h3 className="font-headline text-title-md text-[var(--foreground)]">
                Message Channel &amp; Prompt Template
              </h3>
              <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                Choose SMS, WhatsApp, or Email and personalize with dynamic
                placeholders
              </p>
            </div>
          </div>

          {/* Channel Selector (SMS, WhatsApp, Email) */}
          <div
            className="flex items-center gap-1 p-1 rounded-[8px] bg-[var(--muted)] border border-[var(--border)]"
            role="radiogroup"
            aria-label="Message Channel"
          >
            {(
              [
                { key: "sms", label: "SMS", icon: "sms" },
                { key: "whatsapp", label: "WhatsApp", icon: "chat" },
                { key: "email", label: "Email", icon: "mail" },
              ] as const
            ).map((ch) => (
              <button
                key={ch.key}
                type="button"
                role="radio"
                aria-checked={channel === ch.key}
                onClick={() => setChannel(ch.key)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] font-label text-label-md transition-colors ${
                  channel === ch.key
                    ? "bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] font-semibold"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {ch.icon}
                </span>
                <span>{ch.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            <label
              htmlFor="prompt-select"
              className="font-label text-label-md text-[var(--foreground)]"
            >
              Preset Template
            </label>
            <select
              id="prompt-select"
              value={promptKey}
              onChange={(e) => handlePromptChange(e.target.value)}
              className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 font-body text-body-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
            >
              <option value="urgent">Urgent Expiry Alert</option>
              <option value="polite">Polite 7-Day Renewal Reminder</option>
              <option value="overdue">Overdue Compliance Notice</option>
              <option value="custom">Custom Message Prompt</option>
            </select>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-[var(--muted-foreground)]">
                Click to insert dynamic placeholder:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLACEHOLDERS.map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => insertPlaceholder(token)}
                    className="px-2 py-1 rounded-[6px] bg-[var(--muted-2)] hover:bg-[var(--accent-subtle)] hover:text-[var(--accent)] font-mono text-[11.5px] text-[var(--foreground)] border border-[var(--border)] transition-colors"
                  >
                    {token}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-2">
            <label
              htmlFor="prompt-text"
              className="font-label text-label-md text-[var(--foreground)]"
            >
              Message Template
            </label>
            <textarea
              id="prompt-text"
              rows={3}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--muted)] p-3 font-body text-body-sm text-[var(--foreground)] focus:bg-[var(--surface)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] focus:outline-none"
            />
            {sampleRecipient && (
              <div className="p-2.5 rounded-[8px] bg-[var(--muted)] border border-[var(--border-soft)]">
                <span className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] block mb-0.5">
                  Live Sample Preview ({sampleRecipient.clientName})
                </span>
                <p className="font-body text-[12.5px] text-[var(--foreground)]">
                  {interpolateTemplate(promptText, sampleRecipient)}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recipient Selection Table (Vehicle Number, Vehicle Name, Document prioritized) */}
      <section
        aria-label="Priority Renewal Queue"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-[14px] flex flex-col min-w-0"
      >
        <div className="p-4 sm:px-5 border-b border-[var(--border)] flex flex-col gap-3">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filter by expiry window"
            >
              {[
                { key: "all", label: `All Due (${queue.length})` },
                { key: "expired", label: "Expired" },
                { key: "1day", label: "1 Day" },
                { key: "7day", label: "7 Days" },
                { key: "30day", label: "30 Days" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setBucketFilter(tab.key)}
                  className={`h-9 px-3 rounded-[8px] font-label text-label-md whitespace-nowrap ${
                    bucketFilter === tab.key
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--muted)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={docTypeFilter}
                onChange={(e) => setDocTypeFilter(e.target.value)}
                aria-label="Filter by document type"
                className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] font-body text-body-sm text-[var(--foreground)] pl-3 pr-8 focus:border-[var(--accent)] focus:ring-[var(--accent)]"
              >
                <option value="all">All Documents</option>
                <option value="PUC Certificate">PUC Certificate</option>
                <option value="Insurance">Insurance</option>
                <option value="Fitness Certificate">Fitness Certificate</option>
                <option value="Goods Carriage Permit">
                  Goods Carriage Permit
                </option>
                <option value="Road Tax">Road Tax</option>
              </select>

              <div className="relative w-full sm:w-64">
                <span
                  className="material-symbols-outlined text-[18px] text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search vehicle, doc, client..."
                  aria-label="Search reminder queue"
                  className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-[var(--muted)] border border-[var(--border)] font-body text-body-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:bg-[var(--surface)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[var(--accent-subtle)] text-[var(--accent)] font-label text-label-sm tabular-nums">
                {selectedIds.length} Selected
              </span>
              <button
                type="button"
                onClick={() => selectAllFiltered(true)}
                className="px-3 py-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--muted)] font-label text-label-sm text-[var(--foreground)] whitespace-nowrap"
              >
                Select All Filtered
              </button>
              <button
                type="button"
                onClick={() => selectAllFiltered(false)}
                className="px-3 py-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--muted)] font-label text-label-sm text-[var(--muted-foreground)] whitespace-nowrap"
              >
                Unselect All
              </button>
            </div>
            <p className="font-body text-body-sm text-[var(--muted-foreground)]">
              Select single or multiple recipients to send personalized alerts
            </p>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                <th className="py-3 pl-5 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={(e) => selectAllFiltered(e.target.checked)}
                    aria-label="Select all visible customers"
                    className="rounded border-[var(--border-strong)] text-[var(--accent)] focus:ring-[var(--accent)]"
                  />
                </th>
                <th className="py-3 px-4 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Vehicle Number &amp; Name
                </th>
                <th className="py-3 px-4 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Vehicle Document
                </th>
                <th className="py-3 px-4 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Recipient / Owner
                </th>
                <th className="py-3 px-4 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Expiry Date
                </th>
                <th className="py-3 px-4 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Status
                </th>
                <th className="py-3 px-5 font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)] text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-soft)]">
              {filteredQueue.map((item) => {
                const badge = getDocumentStatusBadge(item.daysLeft);
                const checked = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-[var(--muted)] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRow(item.id)}
                        aria-label={`Select ${item.clientName}`}
                        className="rounded border-[var(--border-strong)] text-[var(--accent)] focus:ring-[var(--accent)]"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/vehicles/${item.vehicleReg.replace(/[^a-zA-Z0-9]/g, "")}`}
                        className="font-mono text-mono-md font-semibold text-[var(--accent)] hover:underline"
                      >
                        {item.vehicleReg}
                      </Link>
                      <p className="font-body text-body-sm text-[var(--foreground)] whitespace-nowrap">
                        {item.vehicleModel}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/documents/${item.docId}`}
                        className="font-label text-label-md text-[var(--foreground)] hover:text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        {item.docType}
                      </Link>
                      <p className="font-mono text-mono-md text-[var(--muted-foreground)]">
                        {item.docNo}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/clients/${item.clientId}`}
                        className="font-label text-label-md text-[var(--foreground)] hover:text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        {item.clientName}
                      </Link>
                      <p className="font-body text-body-sm text-[var(--muted-foreground)] tabular-nums whitespace-nowrap">
                        {item.clientPhone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-sm text-[var(--foreground)] tabular-nums whitespace-nowrap">
                      {item.expiryDate}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusDot
                        tone={
                          item.daysLeft < 0 || item.daysLeft === 0
                            ? "late"
                            : item.daysLeft <= 15
                            ? "pending"
                            : "ok"
                        }
                      >
                        {badge.label}
                      </StatusDot>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openConfirmModal([item.id])}
                          className={`min-h-[36px] px-3 py-1.5 rounded-[8px] font-label text-label-md whitespace-nowrap ${
                            item.status === "sent"
                              ? "bg-[var(--success-subtle)] text-[var(--success)] border border-[var(--success-border)]"
                              : "border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--muted)] text-[var(--foreground)]"
                          }`}
                        >
                          {item.status === "sent" ? "Sent ✓" : "Send Alert"}
                        </button>
                        <Link
                          href={`/documents/${item.docId}`}
                          className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] font-label text-label-md whitespace-nowrap"
                        >
                          Renew
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
          <p className="font-body text-body-sm text-[var(--muted-foreground)] tabular-nums">
            Showing {filteredQueue.length} priority reminders
          </p>
          <p className="font-body text-body-sm text-[var(--muted-foreground)]">
            Sorted by urgency — expired &amp; tomorrow first
          </p>
        </div>
      </section>

      {/* Send Alert Confirmation Modal — displays only the final message prompt + channel selection + final send confirmation */}
      {confirmTargetIds && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSending) {
              setConfirmTargetIds(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-alert-title"
            className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-border-elevated)] overflow-hidden my-auto"
          >
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <h3
                  id="confirm-alert-title"
                  className="font-headline text-title-md text-[var(--foreground)]"
                >
                  Confirm &amp; Send Alert
                </h3>
                <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                  {confirmRecipients.length === 1
                    ? `Recipient: ${confirmRecipients[0].clientName} (${confirmRecipients[0].vehicleReg})`
                    : `${confirmRecipients.length} recipients selected`}
                </p>
              </div>
              <button
                type="button"
                disabled={isSending}
                onClick={() => setConfirmTargetIds(null)}
                aria-label="Close confirmation dialog"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[8px] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {/* Final Message Prompt Preview */}
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Final Message Prompt
                </span>
                <div className="p-3.5 rounded-[10px] bg-[var(--muted)] border border-[var(--border)] font-body text-body-md text-[var(--foreground)] leading-relaxed">
                  {confirmRecipients.length === 1
                    ? interpolateTemplate(promptText, confirmRecipients[0])
                    : promptText}
                </div>
                {confirmRecipients.length > 1 && confirmRecipients[0] && (
                  <p className="font-body text-body-sm text-[var(--muted-foreground)]">
                    Example for {confirmRecipients[0].clientName}: &ldquo;
                    {interpolateTemplate(promptText, confirmRecipients[0])}
                    &rdquo;
                  </p>
                )}
              </div>

              {/* Channel Selection (SMS, WhatsApp, Email) */}
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-[var(--muted-foreground)]">
                  Delivery Channel
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { key: "sms", label: "SMS", icon: "sms" },
                      { key: "whatsapp", label: "WhatsApp", icon: "chat" },
                      { key: "email", label: "Email", icon: "mail" },
                    ] as const
                  ).map((ch) => (
                    <button
                      key={ch.key}
                      type="button"
                      disabled={isSending}
                      onClick={() => setModalChannel(ch.key)}
                      className={`min-h-[44px] px-3 py-2 rounded-[8px] border font-label text-label-md flex items-center justify-center gap-2 transition-colors ${
                        modalChannel === ch.key
                          ? "bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--accent)] font-semibold"
                          : "bg-[var(--surface)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {ch.icon}
                      </span>
                      <span>{ch.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--muted)] flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSending}
                onClick={() => setConfirmTargetIds(null)}
                className="min-h-[44px] px-4 py-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--muted-2)] font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={handleConfirmSend}
                className="min-h-[44px] px-4 py-2 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 font-label text-label-lg inline-flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
                <span>
                  {isSending
                    ? "Sending..."
                    : `Confirm & Send (${confirmRecipients.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
