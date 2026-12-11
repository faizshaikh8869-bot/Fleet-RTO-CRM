// =============================================================================
// Alert dispatch — SERVER ONLY
// =============================================================================
// In production this module is the boundary between the UI and the messaging
// providers. SMS to Indian numbers needs a DLT-registered template, and
// business-initiated WhatsApp messages need a pre-approved template. Keep the
// template IDs, copy and provider credentials in server-side configuration /
// environment variables — never in client components.
//
// The send path is still mocked here: it validates the channel, renders the
// configured template and simulates a gateway failure that can be retried.

import { MOCK_DOCUMENT_ALERTS } from "@/lib/mock-data";
import type { AlertChannel, DocumentAlert } from "@/lib/types";
import {
  formatAlertDate,
  getAlertExpiryStatus,
} from "@/lib/utils/alert-date";
import { getChannelDisableReason } from "@/lib/utils/alert-channel";

const DEFAULT_ALERT_TEMPLATE =
  "Dear {clientName}, the {documentName} for vehicle {vehicleNumber} {expiryVerb} {expiryDate}. Please contact us to renew it.";

/**
 * Channel copy is configurable server-side. In production, read these from
 * your database/secret manager; the SMS/WhatsApp provider template IDs are
 * resolved by the provider adapter, not sent from the browser.
 */
export const ALERT_MESSAGE_TEMPLATES: Record<AlertChannel, string> = {
  sms: process.env.SMS_ALERT_TEMPLATE ?? DEFAULT_ALERT_TEMPLATE,
  whatsapp: process.env.WHATSAPP_ALERT_TEMPLATE ?? DEFAULT_ALERT_TEMPLATE,
  email: process.env.EMAIL_ALERT_TEMPLATE ?? DEFAULT_ALERT_TEMPLATE,
};

export function renderAlertMessage(
  alert: DocumentAlert,
  channel: AlertChannel
): string {
  const expiry = getAlertExpiryStatus(alert.expiryDate);
  const template = ALERT_MESSAGE_TEMPLATES[channel] ?? DEFAULT_ALERT_TEMPLATE;

  return template
    .replaceAll("{clientName}", alert.clientName)
    .replaceAll("{documentName}", alert.documentName)
    .replaceAll("{documentNumber}", alert.documentNumber ?? "")
    .replaceAll("{vehicleNumber}", alert.vehicleNumber)
    .replaceAll("{expiryVerb}", expiry.isExpired ? "expired on" : "expires on")
    .replaceAll("{expiryDate}", formatAlertDate(alert.expiryDate));
}

export class AlertDispatchError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "AlertDispatchError";
    this.status = status;
  }
}

// Demo only: the first SMS attempt for alert-4 fails, so the failed + retry UI
// can be exercised. Retrying the same channel succeeds.
const failedOnceForDemo = new Set<string>();

export interface AlertDispatchResult {
  message: string;
  sentAt: string;
}

export async function dispatchAlert(
  alertId: string,
  channel: AlertChannel,
  customMessage?: string
): Promise<AlertDispatchResult> {
  const alert = MOCK_DOCUMENT_ALERTS.find((item) => item.id === alertId);

  if (!alert) {
    throw new AlertDispatchError("This document alert no longer exists.", 404);
  }

  const disabledReason = getChannelDisableReason(alert, channel);
  if (disabledReason) {
    throw new AlertDispatchError(disabledReason, 422);
  }

  // Simulated provider latency.
  await new Promise((resolve) => setTimeout(resolve, 850));

  const demoKey = `${alertId}:${channel}`;
  if (alertId === "alert-4" && channel === "sms" && !failedOnceForDemo.has(demoKey)) {
    failedOnceForDemo.add(demoKey);
    throw new AlertDispatchError(
      "DLT gateway timeout: the carrier rejected this SMS. Check the template registration and retry.",
      502
    );
  }

  return {
    message: customMessage ?? renderAlertMessage(alert, channel),
    sentAt: new Date().toISOString(),
  };
}
