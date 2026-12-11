"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { sendAlert } from "@/lib/services/crm-service";
import type { AlertChannel, DocumentAlert } from "@/lib/types";
import {
  buildAlertMessagePreview,
  formatAlertDate,
  getAlertExpiryStatus,
} from "@/lib/utils/alert-date";
import {
  ALERT_CHANNELS,
  ALERT_CHANNEL_LABELS,
  getChannelDisableReason,
} from "@/lib/utils/alert-channel";
import { NumberPlate } from "./NumberPlate";

type ChannelStatus = "idle" | "sending" | "sent" | "failed";

interface ChannelState {
  status: ChannelStatus;
  error?: string;
}

type ChannelStates = Record<AlertChannel, ChannelState>;

const EMPTY_CHANNEL_STATES: ChannelStates = {
  sms: { status: "idle" },
  whatsapp: { status: "idle" },
  email: { status: "idle" },
};

interface SendAlertDialogProps {
  alert: DocumentAlert;
  onClose: () => void;
  onSent: (alertId: string, channel: AlertChannel, sentAt: string) => void;
}

const CHANNEL_ICONS: Record<AlertChannel, { svg: React.ReactNode }> = {
  sms: {
    svg: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M4 4h16v13H8l-4 4zM8 10h.01M12 10h.01M16 10h.01" />
      </svg>
    ),
  },
  whatsapp: {
    svg: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M4 4h16v13H8l-4 4zM8 9h8M8 13h5" />
      </svg>
    ),
  },
  email: {
    svg: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 5h18v14H3zM3 7l9 6 9-6" />
      </svg>
    ),
  },
};

export function SendAlertDialog({
  alert,
  onClose,
  onSent,
}: SendAlertDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Set<AlertChannel>>(new Set());
  const [channelStates, setChannelStates] =
    useState<ChannelStates>(EMPTY_CHANNEL_STATES);
  const [message, setMessage] = useState<string>("");

  const titleId = useId();
  const descriptionId = useId();
  const statusId = useId();

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const preview = buildAlertMessagePreview({
      clientName: alert.clientName,
      documentName: alert.documentName,
      vehicleNumber: alert.vehicleNumber,
      expiryDate: alert.expiryDate,
    });
    setMessage(preview);
  }, [alert]);

  // Trap focus, close on Esc and restore focus to the triggering card button.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    panel.focus({ preventScroll: true });

    function getFocusable(): HTMLElement[] {
      return Array.from(
        panel!.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        panel!.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      const onPanel = active === panel;

      if (event.shiftKey) {
        if (onPanel || active === first || !panel!.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (onPanel || active === last || !panel!.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (!panel!.contains(event.target as Node)) {
        panel!.focus({ preventScroll: true });
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, []);

  const expiry = getAlertExpiryStatus(alert.expiryDate);
  const bucketKey = expiry.diffDays <= 0 ? "expired" : expiry.diffDays <= 7 ? "7day" : expiry.diffDays <= 15 ? "15day" : "30day";
  const bucketColors = {
    expired: { color: "#C01F2F", tint: "#FDECEE" },
    "7day": { color: "#B54708", tint: "#FFF1E6" },
    "15day": { color: "#855D00", tint: "#FFF7D6" },
    "30day": { color: "#2456E6", tint: "#EAF0FF" },
  }[bucketKey];

  const missingMobile = Boolean(getChannelDisableReason(alert, "sms"));
  const missingEmail = Boolean(getChannelDisableReason(alert, "email"));
  const failedChannels = ALERT_CHANNELS.filter(
    (channel) => channelStates[channel].status === "failed"
  );

  async function handleChannelSend(channel: AlertChannel) {
    if (getChannelDisableReason(alert, channel)) return;
    if (inFlightRef.current.has(channel)) return;

    const current = channelStates[channel];
    if (current.status === "sending" || current.status === "sent") return;

    if (!message.trim()) {
      return;
    }

    inFlightRef.current.add(channel);
    setChannelStates((previous) => ({
      ...previous,
      [channel]: { status: "sending" },
    }));

    try {
      await sendAlert(alert.id, channel, message);

      const sentAt = new Date().toISOString();
      if (mountedRef.current) {
        setChannelStates((previous) => ({
          ...previous,
          [channel]: { status: "sent" },
        }));
      }

      onSent(alert.id, channel, sentAt);
    } catch (error) {
      if (!mountedRef.current) return;

      setChannelStates((previous) => ({
        ...previous,
        [channel]: {
          status: "failed",
          error:
            error instanceof Error
              ? error.message
              : "The alert could not be sent. Please try again.",
        },
      }));
    } finally {
      inFlightRef.current.delete(channel);
    }
  }

  function handleResetMessage() {
    const preview = buildAlertMessagePreview({
      clientName: alert.clientName,
      documentName: alert.documentName,
      vehicleNumber: alert.vehicleNumber,
      expiryDate: alert.expiryDate,
    });
    setMessage(preview);
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--scrim)] p-3 sm:p-4"
      style={{ animation: "overlay-in var(--motion-fast) var(--motion-ease) both" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="relative my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-[680px] overflow-y-auto rounded-[16px] border-0 bg-white text-[var(--ink)] shadow-[var(--shadow-border-elevated)] outline-none sm:max-h-[calc(100dvh-2rem)]"
        style={{ animation: "content-in var(--motion-med) var(--motion-ease) both" }}
      >
        <p id={descriptionId} className="sr-only">
          {alert.clientName}. {alert.documentName} for vehicle{" "}
          {alert.vehicleNumber}, expiry {formatAlertDate(alert.expiryDate)}.{" "}
          {expiry.label}.
        </p>

        <header className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-5">
          <div className="flex min-w-0 items-start gap-4 flex-1">
            <div className="flex-1 min-w-0">
              <h3 id={titleId} className="font-headline text-[20px] font-[800] leading-[1.25] tracking-[-0.02em] text-[var(--ink)]">
                {alert.documentName}
              </h3>
              <p className="sub mt-1 font-body text-[16px] text-[var(--muted)]">
                {alert.clientName}
              </p>
            </div>
            <div className="exp flex flex-col items-end shrink-0">
              <b id="doc" className="font-headline text-[16px] font-[700] text-[var(--ink)]">
                {formatAlertDate(alert.expiryDate)}
              </b>
              <span id="state" className="font-body text-[13px] font-[700]" style={{ color: bucketColors.color }}>
                {expiry.diffDays < 0
                  ? `Expired ${Math.abs(expiry.diffDays)} day${Math.abs(expiry.diffDays) === 1 ? "" : "s"} ago`
                  : expiry.diffDays === 0
                  ? "Expires today"
                  : `Expires in ${expiry.diffDays} day${expiry.diffDays === 1 ? "" : "s"}`}
              </span>
            </div>
          </div>
          <form method="dialog">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close send alert dialog"
              className="x -mr-2 -mt-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] text-[var(--muted)] text-[20px] transition-colors duration-state-change ease-state-change hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              ✕
            </button>
          </form>
        </header>

        <div className="body grid grid-cols-2 gap-4 p-6" id="fields">
          <DetailBox label="Vehicle number">
            <NumberPlate
              vehicleNumber={alert.vehicleNumber}
              isCommercial={alert.isCommercial}
              className="font-[700] text-[18px] font-mono border-[1.5px] border-[#98A2B3] rounded-[7px] px-[11px] py-[5px] inline-block"
            />
          </DetailBox>

          <DetailBox label="Vehicle type">{alert.vehicleType}</DetailBox>

          <DetailBox label="Policy / document number">
            {alert.documentNumber ? (
              <span className="font-mono text-mono-md">{alert.documentNumber}</span>
            ) : (
              <MissingValue>Not on file</MissingValue>
            )}
          </DetailBox>

          <DetailBox label="Mobile">
            {alert.mobile ?? <MissingValue>Not on file</MissingValue>}
          </DetailBox>

          <DetailBox label="Email" className="col-span-2">
            {alert.email ? (
              <span className="break-all">{alert.email}</span>
            ) : (
              <MissingValue>Not on file</MissingValue>
            )}
          </DetailBox>

          <div className="box wide col-span-2">
            <small className="block text-[12px] font-[600] uppercase tracking-[0.05em] text-[var(--muted)] mb-3">
              Alert message (editable)
            </small>
            <textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-label="Alert message"
              className="w-full min-h-[104px] resize-y font-body text-[16px] leading-[1.5] text-[var(--ink)] bg-white border border-[#98A2B3] rounded-[8px] p-3 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              style={{ fontFamily: "inherit" }}
            />
            <button
              type="button"
              onClick={handleResetMessage}
              className="reset mt-3 text-[var(--primary)] font-label text-[13px] font-[500] min-h-[44px] px-0"
            >
              Reset message
            </button>
          </div>
        </div>

        <footer className="flex flex-wrap items-center gap-3 border-t border-[var(--line)] px-6 py-5">
          {ALERT_CHANNELS.map((channel) => {
            const state = channelStates[channel];
            const disabledReason = getChannelDisableReason(alert, channel);
            const isUnavailable = Boolean(disabledReason);
            const isSending = state.status === "sending";
            const isSent = state.status === "sent";
            const isFailed = state.status === "failed";
            const isDisabled = isUnavailable || isSending || isSent;

            return (
              <button
                key={channel}
                type="button"
                onClick={() => handleChannelSend(channel)}
                disabled={isDisabled}
                aria-disabled={isDisabled}
                aria-busy={isSending}
                className="flex-1 min-h-[56px] flex items-center justify-center gap-3 rounded-[9px] border transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                style={{
                  backgroundColor: isUnavailable ? "white" : isSending ? "#E6F0FE" : isSent ? "#F0FDF4" : isFailed ? "#FFF1F0" : "white",
                  color: isUnavailable ? "var(--muted-foreground)" : isSending ? "#0A72EF" : isSent ? "#15803D" : isFailed ? "#FF5B4F" : "var(--ink)",
                  borderColor: isUnavailable ? "#D0D5DD" : isSending ? "#0A72EF" : isSent ? "#BBF7D0" : isFailed ? "#FFD6D2" : "#D0D5DD",
                  fontSize: "15px",
                  fontWeight: 700,
                  fontFamily: "var(--font-sans)",
                } as React.CSSProperties}
              >
                {CHANNEL_ICONS[channel].svg}
                <span>{ALERT_CHANNEL_LABELS[channel]}</span>
              </button>
            );
          })}

          <p id={statusId} role="status" className="w-full font-body text-[12px] text-[var(--muted-foreground)]">
            {missingMobile && missingEmail
              ? "Add the missing contact details to enable every option."
              : missingMobile
              ? "Add mobile number to enable SMS and WhatsApp."
              : missingEmail
              ? "Add email address to enable Email."
              : ""}
          </p>

          {failedChannels.map((channel) => {
            const state = channelStates[channel];
            return (
              <div
                key={channel}
                role="alert"
                className="w-full flex items-start gap-2 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-subtle)] px-3 py-2.5 text-[var(--danger)]"
              >
                <Icon name="alert-circle" className="mt-px h-[17px] w-[17px] shrink-0" />
                <p className="font-body text-body-sm">
                  <span className="font-semibold">
                    {ALERT_CHANNEL_LABELS[channel]} failed.
                  </span>{" "}
                  {state.error ?? "Please try again."}
                </p>
              </div>
            );
          })}
        </footer>
      </div>
    </div>,
    document.body
  );
}

function DetailBox({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`box min-w-0 ${className}`} style={{ backgroundColor: "#FAFAFA", border: "1px solid var(--line)", borderRadius: "10px", padding: "16px 18px" } as React.CSSProperties}>
      <small className="block text-[12px] font-[600] uppercase tracking-[0.05em] text-[var(--muted)] mb-2">
        {label}
      </small>
      <div className="font-body text-[16px] font-[600] text-[var(--ink)]">{children}</div>
    </div>
  );
}

function MissingValue({ children }: { children: ReactNode }) {
  return <span className="italic text-[var(--muted-foreground)]">{children}</span>;
}