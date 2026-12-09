-- =============================================================================
-- Initial Schema Migration (without Prisma)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- ENUMS
-- -----------------------------------------------------------------------------
CREATE TYPE tenant_status AS ENUM ('trial', 'active', 'suspended');
CREATE TYPE user_role AS ENUM ('owner', 'staff');
CREATE TYPE doc_status AS ENUM ('active', 'renewed');
CREATE TYPE channel_type AS ENUM ('whatsapp', 'sms');
CREATE TYPE reminder_status AS ENUM (
  'scheduled',
  'sent',
  'delivered',
  'read',
  'failed',
  'skipped',
  'cancelled'
);

-- -----------------------------------------------------------------------------
-- TENANTS & USERS (agents only; truck owners never log in)
-- -----------------------------------------------------------------------------
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  status tenant_status NOT NULL DEFAULT 'trial',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE, -- store lower-cased in app code (it is the login id)
  password_hash TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'staff',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_tenant_id ON users (tenant_id);

-- -----------------------------------------------------------------------------
-- CLIENTS (truck owners) & TRUCKS
-- -----------------------------------------------------------------------------
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL, -- E.164, e.g. +919876543210
  consent_given BOOLEAN NOT NULL DEFAULT false,
  opted_out_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_clients_phone_e164 CHECK (phone ~ '^\+[1-9][0-9]{1,14}$'),
  CONSTRAINT uq_clients_tenant_id_id UNIQUE (tenant_id, id) -- target for same-tenant composite FKs
);

CREATE INDEX idx_clients_tenant_id_name ON clients (tenant_id, name);

-- Child tables below use COMPOSITE foreign keys (tenant_id + id), so a row can
-- never point at a parent that belongs to a different tenant.
CREATE TABLE trucks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  client_id UUID NOT NULL,
  registration_no TEXT NOT NULL,
  registration_norm TEXT NOT NULL, -- set in app code: upper-case, letters+digits only
  make TEXT,
  model TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_trucks_client
    FOREIGN KEY (tenant_id, client_id) REFERENCES clients(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT uq_trucks_tenant_id_id UNIQUE (tenant_id, id),
  CONSTRAINT uq_trucks_tenant_id_registration_norm UNIQUE (tenant_id, registration_norm)
);

CREATE INDEX idx_trucks_tenant_id_client_id ON trucks (tenant_id, client_id);

-- -----------------------------------------------------------------------------
-- DOCUMENT TYPES & DOCUMENTS
-- -----------------------------------------------------------------------------
-- tenant_id NULL = global default type; set = custom type made by one agent
CREATE TABLE document_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  default_validity_months SMALLINT, -- only pre-fills the form
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique (code) for globals and unique (tenant_id, code) for customs
CREATE UNIQUE INDEX uq_document_types_global_code
  ON document_types (code)
  WHERE tenant_id IS NULL;

CREATE UNIQUE INDEX uq_document_types_tenant_code
  ON document_types (tenant_id, code)
  WHERE tenant_id IS NOT NULL;

CREATE TABLE truck_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  truck_id UUID NOT NULL,
  document_type_id UUID NOT NULL REFERENCES document_types(id) ON DELETE RESTRICT,
  document_no TEXT,
  issue_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  status doc_status NOT NULL DEFAULT 'active',
  renewed_from_id UUID,
  file_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_truck_documents_truck
    FOREIGN KEY (tenant_id, truck_id) REFERENCES trucks(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_truck_documents_renewed_from
    FOREIGN KEY (tenant_id, renewed_from_id) REFERENCES truck_documents(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT uq_truck_documents_tenant_id_id UNIQUE (tenant_id, id)
);

-- Dashboard query: partial index for active documents only
CREATE INDEX idx_truck_documents_tenant_expiry_active
  ON truck_documents (tenant_id, expiry_date)
  WHERE status = 'active';

CREATE INDEX idx_truck_documents_tenant_id_truck_id
  ON truck_documents (tenant_id, truck_id);

-- -----------------------------------------------------------------------------
-- ALERTS
-- -----------------------------------------------------------------------------
CREATE TABLE reminder_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  days_before SMALLINT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,

  CONSTRAINT uq_reminder_rules_tenant_id_days_before UNIQUE (tenant_id, days_before)
);

-- WhatsApp first; if it fails the sender retries on SMS and sets fallback_used.
CREATE TABLE reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  truck_document_id UUID NOT NULL,
  client_id UUID NOT NULL,
  days_before SMALLINT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL,
  status reminder_status NOT NULL DEFAULT 'scheduled',
  channel channel_type, -- channel actually used
  fallback_used BOOLEAN NOT NULL DEFAULT false,
  provider_message_id TEXT, -- match delivery webhooks to this row
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_reminders_truck_document
    FOREIGN KEY (tenant_id, truck_document_id) REFERENCES truck_documents(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_reminders_client
    FOREIGN KEY (tenant_id, client_id) REFERENCES clients(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT uq_reminders_truck_document_id_days_before UNIQUE (truck_document_id, days_before)
);

CREATE INDEX idx_reminders_tenant_status_scheduled
  ON reminders (tenant_id, status, scheduled_for DESC);

CREATE INDEX idx_reminders_provider_message_id
  ON reminders (provider_message_id);
