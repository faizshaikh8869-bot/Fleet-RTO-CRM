import {
  CURRENT_TENANT,
  CURRENT_USER,
  DASHBOARD_LEDGER,
  DASHBOARD_SERVICES,
  DASHBOARD_VISITS,
  DASHBOARD_WORKING_DAYS,
  MOCK_CLIENTS,
  MOCK_DOCUMENT_ALERTS,
  MOCK_REMINDER_QUEUE,
  MOCK_RENEWAL_CARDS,
  MOCK_VEHICLES,
} from "../mock-data";
import type {
  AlertChannel,
  Client,
  ClientDocument,
  DocumentAlert,
  ReminderQueueItem,
  RenewalKanbanCard,
  Vehicle,
} from "../types";

// =============================================================================
// CRM Service Layer
// Swap these functions with Supabase queries / Next.js Route Handlers when
// wiring the backend. UI components only depend on these typed contracts.
// =============================================================================

export async function getSessionContext() {
  return {
    tenant: CURRENT_TENANT,
    user: CURRENT_USER,
  };
}

export async function getDashboardData() {
  return {
    services: DASHBOARD_SERVICES,
    workingDays: DASHBOARD_WORKING_DAYS,
    visits: DASHBOARD_VISITS,
    ledger: DASHBOARD_LEDGER,
  };
}

export async function getClients(): Promise<Client[]> {
  // TODO: Fetch from /api/clients or Supabase `clients` + `trucks`
  return MOCK_CLIENTS;
}

export async function getClientById(id: string): Promise<Client | undefined> {
  return MOCK_CLIENTS.find(
    (c) => c.id.toLowerCase() === id.toLowerCase() || c.code.toLowerCase() === id.toLowerCase()
  );
}

export async function createClient(payload: Record<string, unknown>) {
  // TODO: POST /api/clients
  return { ok: true, id: `CL-${Math.floor(1005 + Math.random() * 900)}`, payload };
}

export async function getVehicles(): Promise<Vehicle[]> {
  return MOCK_VEHICLES;
}

export async function getVehicleByReg(reg: string): Promise<Vehicle | undefined> {
  const norm = reg.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return MOCK_VEHICLES.find((v) => v.registrationNorm === norm || v.id === reg);
}

export async function getDocumentById(docId: string): Promise<{
  doc: ClientDocument;
  vehicle: Vehicle;
  client: Client;
} | null> {
  for (const client of MOCK_CLIENTS) {
    for (const vehicle of client.vehicles) {
      const doc = vehicle.docs.find((d) => d.id === docId || d.docNo === docId);
      if (doc) {
        return { doc, vehicle, client };
      }
    }
  }
  return null;
}

export async function getAllDocumentsFlat() {
  const list: { doc: ClientDocument; vehicle: Vehicle; client: Client }[] = [];
  for (const client of MOCK_CLIENTS) {
    for (const vehicle of client.vehicles) {
      for (const doc of vehicle.docs) {
        list.push({ doc, vehicle, client });
      }
    }
  }
  return list;
}

export async function getRenewalBoardCards(): Promise<RenewalKanbanCard[]> {
  return MOCK_RENEWAL_CARDS;
}

export async function getDocumentAlerts(): Promise<DocumentAlert[]> {
  return MOCK_DOCUMENT_ALERTS;
}

/**
 * Sends one document alert through the server-side dispatch boundary.
 * Provider credentials and DLT / WhatsApp template IDs stay on the server.
 */
export async function sendAlert(
  alertId: string,
  channel: AlertChannel,
  customMessage?: string
): Promise<void> {
  let response: Response;

  try {
    response = await fetch("/api/alerts/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alertId, channel, message: customMessage }),
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Network error: the alert could not reach the server. Check your connection and retry."
    );
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      payload?.error ?? "The alert could not be sent. Please try again."
    );
  }
}

export async function getReminderQueue(): Promise<ReminderQueueItem[]> {
  return MOCK_REMINDER_QUEUE;
}

export async function sendBulkReminders(payload: {
  ids: string[];
  channel: string;
  messageTemplate: string;
}) {
  // TODO: POST /api/reminders/bulk
  return { ok: true, count: payload.ids.length };
}

export async function renewDocument(payload: {
  docId: string;
  stage: string;
  newIssueDate: string;
  newExpiryDate: string;
  newDocNo: string;
  fee: string;
  paymentStatus: string;
}) {
  // TODO: POST /api/documents/[id]/renew
  return { ok: true, ...payload };
}
