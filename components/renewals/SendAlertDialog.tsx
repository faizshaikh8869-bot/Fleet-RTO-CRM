"use client";

import { useEffect, useRef, useState } from "react";
import { sendAlert } from "@/lib/services/crm-service";
import type { AlertChannel, DocumentAlert } from "@/lib/types";
import {
  buildAlertMessagePreview,
  formatAlertDate,
  getAlertExpiryStatus,
} from "@/lib/utils/alert-date";
import { NumberPlate } from "@/components/alerts/NumberPlate";

interface SendAlertDialogProps {
  alert: DocumentAlert | null;
  triggerRef: HTMLElement | null;
  onClose: () => void;
  onAlertSent: (alertId: string, channel: AlertChannel, sentAt: string) => void;
}

type ChannelSendState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "sent"; sentAt: string }
  | { status: "failed"; error: string };

const CHANNELS: {
  key: AlertChannel;
  label: string;
  icon: string;
}[] = [
  { key: "sms", label: "SMS", icon: "sms" },
  { key: "whatsapp", label: "WhatsApp", icon: "chat" },
  { key: "email", label: "Email", icon: "mail" },
];

export function SendAlertDialog({
  alert,
  triggerRef,
  onClose,
  onAlertSent,
}: SendAlertDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [channelStates, setChannelStates] = useState<
    Record<AlertChannel, ChannelSendState>
  >({
    sms: { status: "idle" },
    whatsapp: { status: "idle" },
    email: { status: "idle" },
  });

  // Reset channel states when opening a different alert
  useEffect(() => {
    if (alert) {
      setChannelStates({
        sms: { status: "idle" },
        whatsapp: { status: "idle" },
        email: { status: "idle" },
      });
    }
  }, [alert?.id]);

  // Focus trap, Esc close, and return focus to trigger element
  useEffect(() => {
    if (!alert) return;

    const previouslyFocused = triggerRef ?? (document.activeElement as HTMLElement | null);
    requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [alert, triggerRef, onClose]);

  if (!alert) return null;

  const expiryStatus = getAlertExpiryStatus(alert.expiryDate);
  const messagePreview = buildAlertMessagePreview({
    clientName: alert.clientName,
    documentName: alert.documentName,
    vehicleNumber: alert.vehicleNumber,
    expiryDate: alert.expiryDate,
  });

  async function handleChannelSend(channel: AlertChannel) {
    if (!alert) return;
    setChannelStates((prev) => ({
      ...prev,
      [channel]: { status: "sending" },
    }));

    try {
      await sendAlert(alert.id, channel);
      const sentAt = new Date().toISOString();
      setChannelStates((prev) => ({
        ...prev,
        [channel]: { status: "sent", sentAt },
      }));
      onAlertSent(alert.id, channel, sentAt);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Delivery failed. Please try again.";
      setChannelStates((prev) => ({
        ...prev,
        [channel]: { status: "failed", error: msg },
      }));
    }
  }

  function getDisabledReason(channel: AlertChannel): string | null {
    if ((channel === "sms" || channel === "whatsapp") && !alert?.mobile) {
      return "No mobile number on file";
    }
    if (channel === "email" && !alert?.email) {
      return "No email address on file";
    }
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/70 p-3 sm:p-4 overflow-y-auto"
      style={{ animation: "overlay-in var(--motion-fast) var(--motion-ease) both" }}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="send-alert-dialog-title"
        className="w-full max-w-lg bg-[var(--surface)] dark:bg-[#171717] text-[var(--foreground)] dark:text-[#FAFAFA] border border-[var(--border)] dark:border-[#2E3035] rounded-[14px] shadow-[var(--shadow-border-elevated)] overflow-hidden my-auto"
        style={{ animation: "content-in var(--motion-med) var(--motion-ease) both" }}
      >
        {/* Header: Document Name + Owner/Company (left), Expiry Date (right) */}
        <div className="px-5 py-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="send-alert-dialog-title"
              className="font-headline text-[16px] font-semibold text-[var(--foreground)] dark:text-[#FAFAFA]"
            >
              {alert.documentName}
            </h3>
            <p className="font-body text-[13px] text-[var(--muted-foreground)] dark:text-[#A3A3A3] mt-0.5 truncate">
              {alert.clientName}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <p className="font-label text-[12.5px] font-semibold text-[var(--foreground)] dark:text-[#FAFAFA] tabular-nums">
                {formatAlertDate(alert.expiryDate)}
              </p>
              <p
                className={`font-label text-[11px] font-semibold ${
                  expiryStatus.tone === "danger"
                    ? "text-[var(--danger)] dark:text-[#FCA5A5]"
                    : expiryStatus.tone === "warning"
                    ? "text-[var(--warning)] dark:text-[#FCD34D]"
                    : "text-[var(--muted-foreground)] dark:text-[#A3A3A3]"
                }`}
              >
                {expiryStatus.label}
              </p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close send alert dialog"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[8px] text-[var(--muted-foreground)] dark:text-[#A3A3A3] hover:bg-[var(--muted)] dark:hover:bg-[#26272B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-[var(--border)] dark:border-[#2E3035]" />

        {/* Document Details */}
        <div className="p-5 flex flex-col gap-4">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <div className="p-3 rounded-[8px] bg-[var(--muted)] dark:bg-[#1F2024] border border-[var(--border-soft)] dark:border-[#2E3035]">
              <dt className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] dark:text-[#A3A3A3]">
                Vehicle Number
              </dt>
              <dd className="mt-1.5">
                <NumberPlate
                  vehicleNumber={alert.vehicleNumber}
                  isCommercial={alert.isCommercial}
                />
              </dd>
            </div>

            <div className="p-3 rounded-[8px] bg-[var(--muted)] dark:bg-[#1F2024] border border-[var(--border-soft)] dark:border-[#2E3035]">
              <dt className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] dark:text-[#A3A3A3]">
                Vehicle Type
              </dt>
              <dd className="mt-1 font-body text-[var(--foreground)] dark:text-[#FAFAFA]">
                {alert.vehicleType}
              </dd>
            </div>

            <div className="p-3 rounded-[8px] bg-[var(--muted)] dark:bg-[#1F2024] border border-[var(--border-soft)] dark:border-[#2E3035]">
              <dt className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] dark:text-[#A3A3A3]">
                Policy / Document No.
              </dt>
              <dd className="mt-1 font-mono text-[12.5px] text-[var(--foreground)] dark:text-[#FAFAFA] truncate">
                {alert.documentNumber ?? "Not recorded"}
              </dd>
            </div>

            <div className="p-3 rounded-[8px] bg-[var(--muted)] dark:bg-[#1F2024] border border-[var(--border-soft)] dark:border-[#2E3035]">
              <dt className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] dark:text-[#A3A3A3]">
                Mobile
              </dt>
              <dd className="mt-1 font-body tabular-nums text-[var(--foreground)] dark:text-[#FAFAFA]">
                {alert.mobile ?? (
                  <span className="text-[var(--muted-foreground)] dark:text-[#737373]">
                    Missing mobile
                  </span>
                )}
              </dd>
            </div>

            <div className="sm:col-span-2 p-3 rounded-[8px] bg-[var(--muted)] dark:bg-[#1F2024] border border-[var(--border-soft)] dark:border-[#2E3035]">
              <dt className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] dark:text-[#A3A3A3]">
                Email
              </dt>
              <dd className="mt-1 font-body text-[var(--foreground)] dark:text-[#FAFAFA] truncate">
                {alert.email ?? (
                  <span className="text-[var(--muted-foreground)] dark:text-[#737373]">
                    No email address on file
                  </span>
                )}
              </dd>
            </div>
          </dl>

          {/* Message Preview */}
          <div className="p-3 rounded-[8px] bg-[var(--muted)] dark:bg-[#1F2024] border border-[var(--border)] dark:border-[#2E3035] flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] dark:text-[#A3A3A3]">
              Alert Message Preview
            </span>
            <p className="font-body text-[13px] text-[var(--foreground)] dark:text-[#E5E5E5] leading-relaxed">
              &ldquo;{messagePreview}&rdquo;
            </p>
            <p className="font-body text-[11px] text-[var(--muted-foreground)] dark:text-[#737373]">
              DLT SMS &amp; WhatsApp Business templates are configurable on the
              backend.
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-[var(--border)] dark:border-[#2E3035]" />

        {/* Three Channel Buttons: SMS, WhatsApp, Email (stack on 360px, >=44px touch targets) */}
        <div className="p-5 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {CHANNELS.map(({ key, label, icon }) => {
              const state = channelStates[key];
              const disabledReason = getDisabledReason(key);
              const isSending = state.status === "sending";
              const isSent = state.status === "sent";
              const isFailed = state.status === "failed";
              const isDisabled = Boolean(disabledReason) || isSending;

              return (
                <div key={key} className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleChannelSend(key)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-[8px] border font-label text-[13px] font-medium flex items-center justify-center gap-2 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                      disabledReason
                        ? "bg-[var(--muted)] dark:bg-[#1F2024] border-[var(--border)] dark:border-[#2E3035] text-[var(--muted-foreground)] dark:text-[#737373] opacity-60 cursor-not-allowed"
                        : isSent
                        ? "bg-[var(--success-subtle)] dark:bg-[#143321] border-[var(--success-border)] dark:border-[#166534] text-[var(--success)] dark:text-[#86EFAC]"
                        : isFailed
                        ? "bg-[var(--danger-subtle)] dark:bg-[#3A1616] border-[var(--danger-border)] dark:border-[#7F1D1D] text-[var(--danger)] dark:text-[#FCA5A5] hover:opacity-90"
                        : isSending
                        ? "bg-[var(--muted-2)] dark:bg-[#26272B] border-[var(--border)] dark:border-[#3A3B40] text-[var(--muted-foreground)] cursor-wait"
                        : "bg-[var(--surface)] dark:bg-[#1F2024] border-[var(--border)] dark:border-[#3A3B40] text-[var(--foreground)] dark:text-[#FAFAFA] hover:bg-[var(--muted)] dark:hover:bg-[#26272B] hover:border-[var(--accent)]"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {isSending
                        ? "progress_activity"
                        : isSent
                        ? "check_circle"
                        : isFailed
                        ? "refresh"
                        : icon}
                    </span>
                    <span>
                      {isSending
                        ? "Sending..."
                        : isSent
                        ? `${label} Sent`
                        : isFailed
                        ? `Retry ${label}`
                        : label}
                    </span>
                  </button>

                  {disabledReason && (
                    <span className="font-body text-[11px] text-[var(--muted-foreground)] dark:text-[#737373] text-center">
                      {disabledReason}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Failed channel error banner */}
          {Object.entries(channelStates).map(([ch, st]) =>
            st.status === "failed" ? (
              <div
                key={`err-${ch}`}
                role="alert"
                className="p-3 rounded-[8px] bg-[var(--danger-subtle)] dark:bg-[#3A1616] border border-[var(--danger-border)] dark:border-[#7F1D1D] text-[var(--danger)] dark:text-[#FCA5A5] flex items-start gap-2 text-[12.5px]"
              >
                <span className="material-symbols-outlined text-[17px] shrink-0 mt-0.5" aria-hidden="true">
                  error
                </span>
                <span>
                  <strong className="uppercase">{ch}:</strong> {st.error}
                </span>
              </div>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
}
