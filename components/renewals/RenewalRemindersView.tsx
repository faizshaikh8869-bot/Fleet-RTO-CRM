"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { REMINDER_PROMPT_TEMPLATES } from "@/lib/mock-data";
import { sendBulkReminders } from "@/lib/services/crm-service";
import type { ReminderQueueItem } from "@/lib/types";
import { getDocumentStatusBadge } from "@/lib/utils/status";

interface RenewalRemindersViewProps {
  initialQueue: ReminderQueueItem[];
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
  const [channel, setChannel] = useState("WhatsApp + SMS");
  const [promptKey, setPromptKey] = useState("urgent");
  const [promptText, setPromptText] = useState(
    REMINDER_PROMPT_TEMPLATES.urgent
  );
  const [sentTodayCount, setSentTodayCount] = useState(14);
  const [bannerText, setBannerText] = useState<string | null>(null);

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
        item.docType.toLowerCase().includes(q);
      return matchBucket && matchDoc && matchSearch;
    });
  }, [queue, bucketFilter, docTypeFilter, search]);

  const allFilteredSelected =
    filteredQueue.length > 0 &&
    filteredQueue.every((item) => selectedIds.includes(item.id));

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
    setPromptText(REMINDER_PROMPT_TEMPLATES[nextKey] ?? "");
  }

  async function handleBulkSend() {
    if (selectedIds.length === 0) return;
    await sendBulkReminders({
      ids: selectedIds,
      channel,
      messageTemplate: promptText,
    });
    setQueue((prev) =>
      prev.map((item) =>
        selectedIds.includes(item.id) ? { ...item, status: "sent" } : item
      )
    );
    setSentTodayCount((c) => c + selectedIds.length);
    setBannerText(
      `Automated ${channel} renewal reminders queued for ${selectedIds.length} selected customers.`
    );
  }

  function handleSendSingle(id: string) {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: "sent" } : item))
    );
    setSentTodayCount((c) => c + 1);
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
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Automated WhatsApp &amp; SMS Reminders
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Filter clients by document type, expiry window, or name, choose a
            message prompt, and send bulk WhatsApp or SMS alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleBulkSend}
            disabled={selectedIds.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-state-change ease-state-change whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">
              Send Bulk ({selectedIds.length} Selected)
            </span>
          </button>
        </div>
      </section>

      {bannerText && (
        <div
          className="p-4 rounded-lg bg-success-container text-on-success-container border border-success/30 flex items-center justify-between gap-3"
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
            className="p-1 rounded hover:bg-light-surface-container-lowest/40"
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
          iconBoxClassName="bg-light-error-container text-light-on-error-container"
          value="18"
          valueClassName="text-light-error"
          subtitle="Immediate renewal required"
        />
        <KpiCard
          label="Expiring Tomorrow"
          icon="alarm"
          iconBoxClassName="bg-light-error-container text-light-on-error-container"
          value="4"
          subtitle="Due within 24 hours"
        />
        <KpiCard
          label="Due Within 7 Days"
          icon="schedule"
          iconBoxClassName="bg-warning-container text-on-warning-container"
          value="9"
          valueClassName="text-warning"
          subtitle="Priority client follow-up"
        />
        <KpiCard
          label="Alerts Sent Today"
          icon="mark_chat_read"
          iconBoxClassName="bg-success-container text-on-success-container"
          value={String(sentTodayCount)}
          subtitle="WhatsApp & SMS delivered"
        />
      </section>

      {/* Automated WhatsApp & SMS Prompt Composer */}
      <section
        aria-label="Message Channel and Prompt Selector"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant/60 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-success-container text-on-success-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chat
              </span>
            </span>
            <div>
              <h3 className="font-headline text-title-md text-light-on-surface">
                Message Channel &amp; Prompt Template
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Select WhatsApp or SMS delivery and pick an automated prompt for
                the selected customers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="channel-select"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Channel:
            </label>
            <select
              id="channel-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="rounded border border-light-outline-variant/70 bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-light-primary"
            >
              <option value="WhatsApp + SMS">WhatsApp + SMS</option>
              <option value="WhatsApp Only">WhatsApp Only</option>
              <option value="SMS Only">SMS Only</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 flex flex-col gap-2">
            <label
              htmlFor="prompt-select"
              className="font-label text-label-md text-light-on-surface"
            >
              Select Prompt Template
            </label>
            <select
              id="prompt-select"
              value={promptKey}
              onChange={(e) => handlePromptChange(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            >
              <option value="urgent">
                Urgent 1-Day Expiry Alert (WhatsApp + SMS)
              </option>
              <option value="polite">Polite 7-Day Renewal Reminder</option>
              <option value="overdue">
                Overdue / Expired Compliance Notice
              </option>
              <option value="custom">Custom Message Prompt</option>
            </select>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Dynamic tags:{" "}
              <span className="font-mono text-mono-md">{`{client_name}`}</span>,{" "}
              <span className="font-mono text-mono-md">{`{vehicle_no}`}</span>,{" "}
              <span className="font-mono text-mono-md">{`{document}`}</span>,{" "}
              <span className="font-mono text-mono-md">{`{expiry}`}</span>
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="prompt-text"
                className="font-label text-label-md text-light-on-surface"
              >
                Message Preview / Prompt Text
              </label>
              <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
                {channel}
              </span>
            </div>
            <textarea
              id="prompt-text"
              rows={2}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-low/50 p-3 font-body text-body-sm text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-light-primary"
            />
          </div>
        </div>
      </section>

      {/* Reminder Queue Table */}
      <section
        aria-label="Priority Renewal Queue"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg flex flex-col"
      >
        <div className="p-4 sm:px-5 border-b border-light-outline-variant/60 flex flex-col gap-3">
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
                  className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
                    bucketFilter === tab.key
                      ? "bg-light-primary text-light-on-primary"
                      : "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low"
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
                className="rounded border border-light-outline-variant/70 bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-light-primary"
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
                  className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search client, truck, or doc..."
                  aria-label="Search reminder queue"
                  className="w-full pl-9 pr-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-light-outline-variant/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm tabular-nums">
                {selectedIds.length} Selected
              </span>
              <button
                type="button"
                onClick={() => selectAllFiltered(true)}
                className="px-3 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-on-surface whitespace-nowrap"
              >
                Select All Filtered
              </button>
              <button
                type="button"
                onClick={() => selectAllFiltered(false)}
                className="px-3 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant whitespace-nowrap"
              >
                Unselect All
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Check or uncheck customers before bulk sending
            </p>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 bg-light-surface-container-low/50">
                <th className="py-3 pl-5 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={(e) => selectAllFiltered(e.target.checked)}
                    aria-label="Select all visible customers"
                    className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                  />
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Document
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Vehicle
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Client / Owner
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Expiry Date
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Urgency
                </th>
                <th className="py-3 px-5 font-label text-label-md text-light-on-surface-variant text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/50">
              {filteredQueue.map((item) => {
                const badge = getDocumentStatusBadge(item.daysLeft);
                const checked = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-light-surface-container-low/40"
                  >
                    <td className="py-3.5 pl-5 pr-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRow(item.id)}
                        aria-label={`Select ${item.clientName}`}
                        className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/documents/${item.docId}`}
                        className="font-label text-label-md text-light-on-surface hover:text-light-primary hover:underline whitespace-nowrap"
                      >
                        {item.docType}
                      </Link>
                      <p className="font-mono text-mono-md text-light-on-surface-variant">
                        {item.docNo}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/vehicles/${item.vehicleReg.replace(/[^a-zA-Z0-9]/g, "")}`}
                        className="font-mono text-mono-md text-light-primary hover:underline"
                      >
                        {item.vehicleReg}
                      </Link>
                      <p className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {item.vehicleModel}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/clients/${item.clientId}`}
                        className="font-label text-label-md text-light-on-surface hover:text-light-primary hover:underline whitespace-nowrap"
                      >
                        {item.clientName}
                      </Link>
                      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {item.clientPhone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-sm text-light-on-surface tabular-nums whitespace-nowrap">
                      {item.expiryDate}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${badge.className}`}
                      >
                        {item.urgencyLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSendSingle(item.id)}
                          disabled={item.status === "sent"}
                          className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
                            item.status === "sent"
                              ? "bg-success-container text-on-success-container cursor-default"
                              : "border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface"
                          }`}
                        >
                          {item.status === "sent" ? "Sent ✓" : "Send Alert"}
                        </button>
                        <Link
                          href={`/documents/${item.docId}`}
                          className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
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

        <div className="px-5 py-3.5 border-t border-light-outline-variant/60 flex items-center justify-between gap-4">
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Showing {filteredQueue.length} priority reminders
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Sorted by urgency — expired &amp; tomorrow first
          </p>
        </div>
      </section>
    </AppShell>
  );
}
