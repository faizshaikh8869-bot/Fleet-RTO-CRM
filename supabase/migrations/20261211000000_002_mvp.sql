-- =============================================================================
-- Phase 1 Migration: MVP Schema Updates
-- =============================================================================
-- This migration adds the tables and changes needed for the MVP
-- Run after the initial schema (20261209090004_initial_schema.sql)

BEGIN;

-- Create roles required by the MVP (no superuser, no BYPASSRLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_api') THEN
    CREATE ROLE app_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_auth') THEN
    CREATE ROLE app_auth NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_worker') THEN
    CREATE ROLE app_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;

-- 1. Add email channel type
ALTER TYPE channel_type ADD VALUE IF NOT EXISTS 'email';

-- 2. Create renewal_status enum
CREATE TYPE renewal_status AS ENUM ('in_progress','completed','cancelled');

-- 3. Add unique constraint on users (tenant_id, id) for composite FK targets
ALTER TABLE users ADD CONSTRAINT uq_users_tenant_id UNIQUE (tenant_id, id);

-- 4. Add columns to clients
ALTER TABLE clients ADD COLUMN company_name TEXT;
ALTER TABLE clients ADD COLUMN email TEXT;
ALTER TABLE clients ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;

-- 5. Add columns to trucks
ALTER TABLE trucks ADD COLUMN vehicle_type TEXT;
ALTER TABLE trucks ADD COLUMN is_commercial BOOLEAN NOT NULL DEFAULT true;

-- 6. Create vehicle_owners table (many-to-many with primary owner)
CREATE TABLE vehicle_owners (
  tenant_id UUID NOT NULL,
  truck_id UUID NOT NULL,
  client_id UUID NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (truck_id, client_id),
  FOREIGN KEY (tenant_id, truck_id) REFERENCES trucks(tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES clients(tenant_id, id)
);
CREATE UNIQUE INDEX uq_primary_owner ON vehicle_owners (truck_id) WHERE is_primary;
CREATE INDEX idx_owner_client ON vehicle_owners (tenant_id, client_id);

-- 7. Migrate existing truck.client_id to vehicle_owners
INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary)
SELECT tenant_id, id, client_id, true FROM trucks;

-- 8. Remove client_id from trucks
ALTER TABLE trucks DROP COLUMN client_id;

-- 9. Create renewals table
CREATE TABLE renewals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  truck_document_id UUID NOT NULL,
  new_document_id UUID,
  assigned_to UUID,
  status renewal_status NOT NULL DEFAULT 'in_progress',
  notes TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  FOREIGN KEY (tenant_id, truck_document_id) REFERENCES truck_documents(tenant_id, id),
  FOREIGN KEY (tenant_id, new_document_id) REFERENCES truck_documents(tenant_id, id),
  FOREIGN KEY (tenant_id, assigned_to) REFERENCES users(tenant_id, id)
);
CREATE UNIQUE INDEX uq_open_renewal ON renewals (truck_document_id)
  WHERE status = 'in_progress';

-- 10. Create reminder_batches table
CREATE TABLE reminder_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  created_by UUID NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, idempotency_key),
  FOREIGN KEY (tenant_id, created_by) REFERENCES users(tenant_id, id)
);

-- 11. Update reminders table
ALTER TABLE reminders
  DROP CONSTRAINT uq_reminders_truck_document_id_days_before,
  ALTER COLUMN days_before DROP NOT NULL,
  ADD COLUMN batch_id UUID,
  ADD COLUMN requested_channel channel_type,
  ADD COLUMN message TEXT,
  ADD COLUMN locked_at TIMESTAMPTZ,
  ADD FOREIGN KEY (tenant_id, batch_id) REFERENCES reminder_batches(tenant_id, id);

CREATE UNIQUE INDEX uq_auto_reminder
  ON reminders (truck_document_id, client_id, days_before)
  WHERE days_before IS NOT NULL;

-- 12. Create trigger function to check document_type tenant
CREATE FUNCTION check_doc_type_tenant() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM document_types WHERE id = NEW.document_type_id
      AND (tenant_id IS NULL OR tenant_id = NEW.tenant_id)) THEN
    RAISE EXCEPTION 'invalid document type';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_doc_type BEFORE INSERT OR UPDATE ON truck_documents
  FOR EACH ROW EXECUTE FUNCTION check_doc_type_tenant();

-- 13. Enable Row Level Security on all tenant-scoped tables
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','clients','trucks','vehicle_owners',
    'truck_documents','renewals','reminder_rules','reminders','reminder_batches']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_only ON %I USING
      (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid)', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO app_api', t);
  END LOOP;
END $$;

-- 14. Enable RLS on tenants table
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY own_tenant ON tenants
  USING (id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 15. Enable RLS on document_types (global + own)
ALTER TABLE document_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_types FORCE ROW LEVEL SECURITY;
CREATE POLICY read_types ON document_types FOR SELECT USING (tenant_id IS NULL
  OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY own_types ON document_types
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON tenants, document_types TO app_api;

-- 16. Auth role policies
CREATE POLICY auth_users ON users FOR SELECT TO app_auth USING (true);
CREATE POLICY auth_tenants ON tenants FOR SELECT TO app_auth USING (true);
GRANT SELECT ON users, tenants TO app_auth;

-- 17. Worker role policies
CREATE POLICY worker_tenants ON tenants FOR SELECT TO app_worker USING (true);
CREATE POLICY worker_reminders ON reminders FOR SELECT TO app_worker USING (true);
GRANT SELECT ON tenants, clients, trucks, vehicle_owners, truck_documents,
  document_types, reminder_rules TO app_worker;
GRANT SELECT, INSERT, UPDATE ON reminders TO app_worker;

COMMIT;