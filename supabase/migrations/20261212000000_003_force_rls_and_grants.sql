-- =============================================================================
-- Phase 1 Migration: Force RLS and Schema Grants
-- =============================================================================
-- Idempotent migration to ensure RLS is forced on all tenant tables
-- and app roles have USAGE on the public schema.
--
-- Manual DB changes made in Phases 1 and 2 (captured here):
--   1. GRANT USAGE ON SCHEMA public TO app_api, app_auth, app_worker
--      (fixed tenant-isolation tests: app_api could not access tables)
--   2. GRANT app_api TO postgres
--      (allows test helper to SET ROLE app_api)
--   3. ALTER TABLE <tenant_table> FORCE ROW LEVEL SECURITY
--      (already in migration 002, re-stated here for idempotency)
--
-- Do not edit earlier migrations.

BEGIN;

-- Grant USAGE on public schema to app roles (idempotent)
GRANT USAGE ON SCHEMA public TO app_api;
GRANT USAGE ON SCHEMA public TO app_auth;
GRANT USAGE ON SCHEMA public TO app_worker;

-- Allow postgres to SET ROLE to app_api (idempotent)
GRANT app_api TO postgres;

-- Ensure RLS is enabled and forced on all tenant-scoped tables
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','clients','trucks','vehicle_owners',
    'truck_documents','renewals','reminder_rules','reminders','reminder_batches']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- Ensure RLS is enabled and forced on tenants and document_types
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE document_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_types FORCE ROW LEVEL SECURITY;

-- Ensure tenant_only policy exists on all tenant tables (idempotent via drop/recreate)
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','clients','trucks','vehicle_owners',
    'truck_documents','renewals','reminder_rules','reminders','reminder_batches']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_only ON %I', t);
    EXECUTE format('CREATE POLICY tenant_only ON %I USING
      (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid)', t);
  END LOOP;
END $$;

-- Ensure own_tenant policy on tenants
DROP POLICY IF EXISTS own_tenant ON tenants;
CREATE POLICY own_tenant ON tenants
  USING (id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Ensure read_types and own_types policies on document_types
DROP POLICY IF EXISTS read_types ON document_types;
CREATE POLICY read_types ON document_types FOR SELECT USING (tenant_id IS NULL
  OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
DROP POLICY IF EXISTS own_types ON document_types;
CREATE POLICY own_types ON document_types
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Ensure auth role policies
DROP POLICY IF EXISTS auth_users ON users;
CREATE POLICY auth_users ON users FOR SELECT TO app_auth USING (true);
DROP POLICY IF EXISTS auth_tenants ON tenants;
CREATE POLICY auth_tenants ON tenants FOR SELECT TO app_auth USING (true);

-- Ensure worker role policies
DROP POLICY IF EXISTS worker_tenants ON tenants;
CREATE POLICY worker_tenants ON tenants FOR SELECT TO app_worker USING (true);
DROP POLICY IF EXISTS worker_reminders ON reminders;
CREATE POLICY worker_reminders ON reminders FOR SELECT TO app_worker USING (true);

-- Ensure grants to app_api on tenant tables
GRANT SELECT, INSERT, UPDATE, DELETE ON users, clients, trucks, vehicle_owners,
  truck_documents, renewals, reminder_rules, reminders, reminder_batches TO app_api;
GRANT SELECT, INSERT, UPDATE ON tenants, document_types TO app_api;

-- Ensure grants to app_auth
GRANT SELECT ON users, tenants TO app_auth;

-- Ensure grants to app_worker
GRANT SELECT ON tenants, clients, trucks, vehicle_owners, truck_documents,
  document_types, reminder_rules TO app_worker;
GRANT SELECT, INSERT, UPDATE ON reminders TO app_worker;

COMMIT;
