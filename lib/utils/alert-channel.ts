import type { AlertChannel, DocumentAlert } from "@/lib/types";

export const ALERT_CHANNELS: readonly AlertChannel[] = [
  "sms",
  "whatsapp",
  "email",
] as const;

export const ALERT_CHANNEL_LABELS: Record<AlertChannel, string> = {
  sms: "SMS",
  whatsapp: "WhatsApp",
  email: "Email",
};

/** Why a channel cannot be used for this alert, or null when it can. */
export function getChannelDisableReason(
  alert: DocumentAlert,
  channel: AlertChannel
): string | null {
  if (channel === "email") {
    return alert.email?.trim() ? null : "No email address on file";
  }
  return alert.mobile?.trim() ? null : "No mobile number on file";
}

export function getChannelDestination(
  alert: DocumentAlert,
  channel: AlertChannel
): string | undefined {
  return channel === "email" ? alert.email : alert.mobile;
}
