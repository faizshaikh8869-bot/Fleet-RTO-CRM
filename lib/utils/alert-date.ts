// =============================================================================
// Date & Expiry Status Utilities — calculated by calendar day in Asia/Kolkata
// =============================================================================

const KOLKATA_TZ = "Asia/Kolkata";

function getKolkataDateParts(date: Date): { year: number; month: number; day: number } {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: KOLKATA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = formatted.split("-").map(Number);
  return { year: y, month: m, day: d };
}

function parseIsoDateParts(isoDate: string): { year: number; month: number; day: number } {
  const dateOnly = isoDate.slice(0, 10);
  const [y, m, d] = dateOnly.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function getKolkataDayDiff(isoDate: string, now: Date = new Date()): number {
  const today = getKolkataDateParts(now);
  const target = parseIsoDateParts(isoDate);

  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day);

  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

export function formatAlertDate(isoDate: string): string {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utcDate);
}

/** Formats an ISO timestamp as a calendar date in Asia/Kolkata. */
export function formatAlertTimestampDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return formatAlertDate(isoTimestamp);

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export interface ExpiryStatusInfo {
  diffDays: number;
  isExpired: boolean;
  label: string;
  tone: "danger" | "warning" | "neutral";
  bucket: "expired" | "1day" | "7day" | "10day" | "30day";
}

export function getAlertExpiryStatus(
  isoDate: string,
  now: Date = new Date()
): ExpiryStatusInfo {
  const diffDays = getKolkataDayDiff(isoDate, now);

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      diffDays,
      isExpired: true,
      label: `Expired ${abs} ${abs === 1 ? "day" : "days"} ago`,
      tone: "danger",
      bucket: "expired",
    };
  }

  if (diffDays === 0) {
    return {
      diffDays,
      isExpired: false,
      label: "Expires today",
      tone: "danger",
      bucket: "1day",
    };
  }

  if (diffDays <= 30) {
    const bucket =
      diffDays <= 1
        ? "1day"
        : diffDays <= 7
        ? "7day"
        : diffDays <= 10
        ? "10day"
        : "30day";
    return {
      diffDays,
      isExpired: false,
      label: `Expires in ${diffDays} ${diffDays === 1 ? "day" : "days"}`,
      tone: "warning",
      bucket,
    };
  }

  return {
    diffDays,
    isExpired: false,
    label: `Expires in ${diffDays} days`,
    tone: "neutral",
    bucket: "30day",
  };
}

export function buildAlertMessagePreview(params: {
  clientName: string;
  documentName: string;
  vehicleNumber: string;
  expiryDate: string;
  now?: Date;
}): string {
  const { isExpired } = getAlertExpiryStatus(params.expiryDate, params.now);
  const formattedDate = formatAlertDate(params.expiryDate);
  const verb = isExpired ? "expired on" : "expires on";
  return `Dear ${params.clientName}, the ${params.documentName} for vehicle ${params.vehicleNumber} ${verb} ${formattedDate}. Please contact us to renew it.`;
}
