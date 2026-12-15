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

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function createVehicle(payload: {
  registrationNumber: string;
  vehicleType: string;
  clientId?: string;
}): Promise<Vehicle> {
  return {
    id: `v-${Date.now()}`,
    clientId: payload.clientId ?? "",
    clientName: "",
    clientType: "individual" as any,
    clientPhone: "",
    clientAddress: "",
    registrationNo: payload.registrationNumber,
    registrationNorm: payload.registrationNumber,
    makeModel: payload.vehicleType,
    shortModel: payload.vehicleType,
    year: new Date().getFullYear(),
    vehicleClass: payload.vehicleType,
    chassisNo: "",
    engineNo: "",
  } as Vehicle;
}

export async function login(email: string, password: string): Promise<void> {
  // Mock sign-in: resolves for any credentials; session context is mock-backed.
  if (!email || !password) {
    throw new ApiError("Email and password are required.", 400);
  }
  return;
}

export async function registerAgency(payload: {
  email: string;
  password: string;
  tenantName: string;
  role: "owner" | "staff";
}): Promise<void> {
  // Mock registration: resolves; session context is mock-backed.
  if (!payload.email || !payload.password || !payload.tenantName) {
    throw new ApiError("Email, password, and agency name are required.", 400);
  }
  return;
}
// Swap these functions with Supabase queries / Next.js Route Handlers when
// wiring the backend. UI components only depend on these typed contracts.
// =============================================================================

export interface SessionContext {
  tenant: typeof CURRENT_TENANT;
  user: typeof CURRENT_USER;
}

export interface DashboardData {
  services: typeof DASHBOARD_SERVICES;
  workingDays: typeof DASHBOARD_WORKING_DAYS;
  visits: typeof DASHBOARD_VISITS;
  ledger: typeof DASHBOARD_LEDGER;
}

export interface CreateClientPayload {
  [key: string]: unknown;
}

export interface CreateClientResult {
  ok: true;
  id: string;
  payload: CreateClientPayload;
}

export interface DocumentLocation {
  doc: ClientDocument;
  vehicle: Vehicle;
  client: Client;
}

export interface BulkReminderPayload {
  ids: string[];
  channel: string;
  messageTemplate: string;
}

export interface BulkReminderResult {
  ok: true;
  count: number;
}

export interface RenewDocumentPayload {
  docId: string;
  stage: string;
  newIssueDate: string;
  newExpiryDate: string;
  newDocNo: string;
  fee: string;
  paymentStatus: string;
}

export interface RenewDocumentResult extends RenewDocumentPayload {
  ok: true;
}

export async function getSessionContext(): Promise<SessionContext> {
  return {
    tenant: CURRENT_TENANT,
    user: CURRENT_USER,
  };
}

export async function getDashboardData(): Promise<DashboardData> {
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

export async function createClient(payload: CreateClientPayload): Promise<CreateClientResult> {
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

export async function getDocumentById(docId: string): Promise<DocumentLocation | null> {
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

export async function getAllDocumentsFlat(): Promise<DocumentLocation[]> {
  const list: DocumentLocation[] = [];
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

export async function sendBulkReminders(payload: BulkReminderPayload): Promise<BulkReminderResult> {
  // TODO: POST /api/reminders/bulk
  return { ok: true, count: payload.ids.length };
}

export async function renewDocument(payload: RenewDocumentPayload): Promise<RenewDocumentResult> {
  // TODO: POST /api/documents/[id]/renew
  return { ok: true, ...payload };
}