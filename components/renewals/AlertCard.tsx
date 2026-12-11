"use client";

import { Icon } from "@/components/ui/Icon";
import type { DocumentAlert } from "@/lib/types";
import { formatAlertDate, formatAlertTimestampDate, getAlertExpiryStatus } from "@/lib/utils/alert-date";
import { ALERT_CHANNEL_LABELS } from "@/lib/utils/alert-channel";
import { NumberPlate } from "@/components/alerts/NumberPlate";

interface AlertCardProps {
  alert: DocumentAlert;
  onSendAlert: (alert: DocumentAlert, triggerEl: HTMLButtonElement) => void;
}

const BUCKET_COLORS: Record<string, { color: string; tint: string }> = {
  expired: { color: "#C01F2F", tint: "#FDECEE" },
  "1day": { color: "#C01F2F", tint: "#FDECEE" },
  "7day": { color: "#B54708", tint: "#FFF1E6" },
  "15day": { color: "#855D00", tint: "#FFF7D6" },
  "30day": { color: "#2456E6", tint: "#EAF0FF" },
};

function getBucket(diffDays: number): string {
  if (diffDays < 0) return "expired";
  if (diffDays === 0) return "1day";
  if (diffDays <= 7) return "7day";
  if (diffDays <= 15) return "15day";
  return "30day";
}

function getDaysLabel(diffDays: number): { label: string; short: string } {
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return { label: `${abs} day${abs === 1 ? "" : "s"} overdue`, short: abs === 1 ? "1" : String(abs) };
  }
  if (diffDays === 0) {
    return { label: "Expires today", short: "!" };
  }
  if (diffDays === 1) {
    return { label: "1 day left", short: "1" };
  }
  return { label: `${diffDays} days left`, short: String(diffDays) };
}

export function AlertCard({ alert, onSendAlert }: AlertCardProps) {
  const status = getAlertExpiryStatus(alert.expiryDate);
  const bucket = getBucket(status.diffDays);
  const colors = BUCKET_COLORS[bucket];
  const daysInfo = getDaysLabel(status.diffDays);

  const isLastAlertRecent = alert.lastAlert
    ? (new Date().getTime() - new Date(alert.lastAlert.sentAt).getTime()) / 86400000 <= 30
    : false;

  return (
    <article
      className="alert-card-interactive flex flex-col"
      style={{
        "--c": colors.color,
        "--tint": colors.tint,
      } as React.CSSProperties}
    >
      <div className="top flex items-start justify-between gap-3 p-4 pt-4 pb-3">
        <div className="min-w-0">
          <h3 className="font-headline text-[20px] font-[800] leading-[1.25] tracking-[-0.02em] text-[var(--foreground)]">
            {alert.documentName}
          </h3>
        </div>

        <div
          className="days flex-none min-w-[72px] text-center flex-shrink-0"
          style={{
            backgroundColor: colors.tint,
            color: colors.color,
          } as React.CSSProperties}
        >
          <b style={{ display: "block", fontSize: "24px", fontWeight: "800", lineHeight: "1.1" }}>
            {daysInfo.short}
          </b>
          <span style={{ fontSize: "11px", fontWeight: "700", lineHeight: "1.2" }}>
            {daysInfo.label}
          </span>
        </div>
      </div>

      <div className="px-4 pb-3 space-y-2">
        <NumberPlate
          vehicleNumber={alert.vehicleNumber}
          isCommercial={alert.isCommercial}
          className="block font-[700] text-[18px] font-mono border-[1.5px] border-[#98A2B3] rounded-[7px] px-[11px] py-[5px] inline-block"
        />
        <p className="client font-body text-[15px] font-[600] text-[var(--foreground)]">
          {alert.clientName}
        </p>
        <p className="date font-body text-[13px] text-[var(--muted-foreground)]">
          {status.diffDays < 0 ? "Expired on " : "Expires on "}{formatAlertDate(alert.expiryDate)}
        </p>
      </div>

      <footer className="foot flex flex-wrap items-center gap-3 border-t border-[var(--border-soft)] p-4 pt-3">
        <div className="last flex-1 min-w-[100px] font-body text-[12px] text-[var(--muted-foreground)]">
          {isLastAlertRecent && alert.lastAlert ? (
            <>
              Last alert:{" "}
              <span className="font-medium text-[var(--foreground)]">
                {ALERT_CHANNEL_LABELS[alert.lastAlert.channel]}
              </span>{" "}
              · {formatAlertTimestampDate(alert.lastAlert.sentAt)}
            </>
          ) : (
            ""
          )}
        </div>

        <button
          type="button"
          onClick={(e) => onSendAlert(alert, e.currentTarget)}
          aria-haspopup="dialog"
          aria-label={`Send alert for ${alert.documentName} (${alert.clientName})`}
          className="ml-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] bg-[var(--primary)] px-4 font-label text-[13px] font-[700] text-white transition-colors duration-state-change ease-state-change hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--foreground)] focus-visible:ring-offset-2"
        >
          <Icon name="send" className="h-[17px] w-[17px]" />
          <span>Send alert</span>
        </button>
      </footer>
    </article>
  );
}