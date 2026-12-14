// =============================================================================
// Domain Types — aligned with Supabase SQL schema & UI requirements
// =============================================================================

export type TenantStatus = "trial" | "active" | "suspended";
export type UserRole = "owner" | "staff";
export type DocStatus = "active" | "renewed";
export type ChannelType = "whatsapp" | "sms";
export type ReminderStatus =
  | "scheduled"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped"
  | "cancelled";

export type CustomerType = "Individual" | "Business";
export type UrgencyBucket = "expired" | "1day" | "7day" | "10day" | "30day";
export type WorkflowStage =
  | "Not started"
  | "On Progress"
  | "On Review"
  | "Completed";

export interface TenantInfo {
  id: string;
  name: string;
  zone: string;
  rtoCode: string;
  timezone: string;
  status: TenantStatus;
}

export interface AgentUser {
  id: string;
  tenantId: string;
  name: string;
  initials: string;
  email: string;
  role: UserRole;
  title: string;
}

export interface ClientDocument {
  id: string;
  documentTypeId?: string;
  type: string;
  docNo: string;
  issueDate: string;
  expiryDate: string;
  daysLeft: number;
  status: DocStatus;
  authority: string;
  validityPeriod: string;
  notes?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: string;
  verifiedBy?: string;
}

export interface Vehicle {
  id: string;
  clientId: string;
  clientName: string;
  clientType: CustomerType;
  clientPhone: string;
  clientAddress: string;
  registrationNo: string;
  registrationNorm: string;
  makeModel: string;
  shortModel: string;
  year: number;
  vehicleClass: string;
  chassisNo: string;
  engineNo: string;
  gvw: string;
  registeringRto: string;
  fuelEmission: string;
  isActive: boolean;
  docs: ClientDocument[];
  activityLog?: {
    id: string;
    title: string;
    subtitle: string;
    tone: "error" | "success" | "primary";
  }[];
}

export interface Client {
  id: string;
  code: string; // client code
  name: string;
  type: CustomerType;
  city: string;
  phone: string;
  email?: string;
  address: string;
  notes?: string;
  consentGiven: boolean;
  onboardedAt: string;
  isActive: boolean;
  vehicles: Vehicle[];
}

export type AlertChannel = "sms" | "whatsapp" | "email";

export interface DocumentAlert {
  id: string;
  documentName: string; // Insurance, PUC, Fitness, Permit, Road tax
  documentNumber?: string;
  clientName: string; // person or company
  vehicleNumber: string;
  vehicleType: string;
  isCommercial: boolean; // yellow plate if true, white if false
  expiryDate: string; // ISO date
  daysLeft?: number; // from backend; never recompute in browser
  mobile?: string;
  email?: string;
  lastAlert?: { channel: AlertChannel; sentAt: string };
  workflowStage?: WorkflowStage;
  workflowSubtitle?: string;
}

export interface RenewalKanbanCard {
  id: string;
  bucket: UrgencyBucket;
  docCategory: string;
  icon: string;
  priority: "Critical" | "High" | "Medium" | "Normal";
  vehicleReg: string;
  title: string;
  clientName: string;
  vehicleModel: string;
  agentInitials: string;
  agentBgClass: string;
  expiryDate: string;
  issueDate: string;
  docNo: string;
  remainingText: string;
  attachmentsCount: number;
  commentsCount: number;
  workflowStage: WorkflowStage;
  workflowSubtitle?: string;
}

export interface ReminderQueueItem {
  id: string;
  docId: string;
  docType: string;
  docNo: string;
  vehicleReg: string;
  vehicleModel: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  expiryDate: string;
  daysLeft: number;
  bucket: UrgencyBucket;
  urgencyLabel: string;
  status: ReminderStatus;
}

export interface DashboardServiceMetric {
  id: string;
  name: string;
  doneCount: number;
  totalCount: number;
  profitFormatted: string;
  progressPercent: number;
  barColorClass: string;
}

export interface DashboardLedgerItem {
  id: string;
  workDone: string;
  vehicleReg: string;
  clientName: string;
  filingDate: string;
  govtFee: string;
  billed: string;
  profit: string;
  paymentStatus: "Paid" | "Due";
  paymentLabel: string;
  docId: string;
}

export interface RtoWorkingDay {
  day: string;
  date: string;
  visitsCount?: number;
  isToday?: boolean;
  isClosed?: boolean;
}

export interface ScheduledVisit {
  id: string;
  clientName: string;
  vehicleReg: string;
  description: string;
  timeLabel: string;
  isToday: boolean;
}
