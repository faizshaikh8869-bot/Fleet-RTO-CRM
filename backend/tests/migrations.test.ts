import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { query, closePool } from '../src/db/pool.js';

describe('Phase 1: Migrations and Schema', () => {
  beforeAll(async () => {
    // Wait for database to be ready
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    await closePool();
  });

  it('should have all required tables', async () => {
    const tables = [
      'tenants',
      'users',
      'clients',
      'trucks',
      'vehicle_owners',
      'document_types',
      'truck_documents',
      'reminder_rules',
      'reminders',
      'reminder_batches',
      'renewals',
    ];

    for (const table of tables) {
      const result = await query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = $1)`,
        [table]
      );
      expect(result.rows[0].exists).toBe(true);
    }
  });

  it('should have channel_type enum with email', async () => {
    const result = await query(
      `SELECT enumlabel FROM pg_enum WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'channel_type')`
    );
    const labels = result.rows.map(r => r.enumlabel);
    expect(labels).toContain('email');
    expect(labels).toContain('sms');
    expect(labels).toContain('whatsapp');
  });

  it('should have renewal_status enum', async () => {
    const result = await query(
      `SELECT enumlabel FROM pg_enum WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'renewal_status')`
    );
    const labels = result.rows.map(r => r.enumlabel);
    expect(labels).toContain('in_progress');
    expect(labels).toContain('completed');
    expect(labels).toContain('cancelled');
  });

  it('should have vehicle_owners table with correct constraints', async () => {
    const result = await query(
      `SELECT constraint_name, constraint_type FROM information_schema.table_constraints WHERE table_name = 'vehicle_owners'`
    );
    const constraints = result.rows.map(r => r.constraint_name);
    expect(constraints).toContain('vehicle_owners_pkey');
  });

  it('should have unique index for primary owner', async () => {
    const result = await query(
      `SELECT indexname FROM pg_indexes WHERE indexname = 'uq_primary_owner'`
    );
    expect(result.rows.length).toBe(1);
  });

  it('should have unique index for auto reminder', async () => {
    const result = await query(
      `SELECT indexname FROM pg_indexes WHERE indexname = 'uq_auto_reminder'`
    );
    expect(result.rows.length).toBe(1);
  });

  it('should have unique index for open renewal', async () => {
    const result = await query(
      `SELECT indexname FROM pg_indexes WHERE indexname = 'uq_open_renewal'`
    );
    expect(result.rows.length).toBe(1);
  });

  it('should have trigger for document_type tenant check', async () => {
    const result = await query(
      `SELECT trigger_name FROM information_schema.triggers WHERE trigger_name = 'trg_doc_type'`
    );
    expect(result.rows.length).toBeGreaterThan(0);
  });

  it('should have RLS enabled on all tenant tables', async () => {
    const tables = [
      'users',
      'clients',
      'trucks',
      'vehicle_owners',
      'truck_documents',
      'renewals',
      'reminder_rules',
      'reminders',
      'reminder_batches',
      'tenants',
      'document_types',
    ];

    for (const table of tables) {
      const result = await query(
        `SELECT c.relrowsecurity, c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relname = $1 AND n.nspname = 'public'`,
        [table]
      );
      expect(result.rows[0].relrowsecurity).toBe(true);
      expect(result.rows[0].relforcerowsecurity).toBe(true);
    }
  });

  it('should have tenant_only policy on all tenant tables', async () => {
    const tables = [
      'users',
      'clients',
      'trucks',
      'vehicle_owners',
      'truck_documents',
      'renewals',
      'reminder_rules',
      'reminders',
      'reminder_batches',
    ];

    for (const table of tables) {
      const result = await query(
        `SELECT policyname FROM pg_policies WHERE tablename = $1 AND policyname = 'tenant_only'`,
        [table]
      );
      expect(result.rows.length).toBeGreaterThan(0);
    }
  });

  it('should have own_tenant policy on tenants', async () => {
    const result = await query(
      `SELECT policyname FROM pg_policies WHERE tablename = 'tenants' AND policyname = 'own_tenant'`
    );
    expect(result.rows.length).toBe(1);
  });

  it('should have read_types and own_types policies on document_types', async () => {
    const result = await query(
      `SELECT policyname FROM pg_policies WHERE tablename = 'document_types' AND policyname IN ('read_types', 'own_types')`
    );
    expect(result.rows.length).toBe(2);
  });

  it('should have global document types seeded', async () => {
    const result = await query(
      `SELECT code FROM document_types WHERE tenant_id IS NULL ORDER BY code`
    );
    const codes = result.rows.map(r => r.code).sort();
    expect(codes).toEqual(['fitness', 'insurance', 'permit', 'puc', 'road_tax']);
  });

  it('should have clients table with new columns', async () => {
    const result = await query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'clients' AND column_name IN ('company_name', 'email', 'is_active')`
    );
    const columns = result.rows.map(r => r.column_name).sort();
    expect(columns).toEqual(['company_name', 'email', 'is_active']);
  });

  it('should have trucks table with new columns', async () => {
    const result = await query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'trucks' AND column_name IN ('vehicle_type', 'is_commercial')`
    );
    const columns = result.rows.map(r => r.column_name).sort();
    expect(columns).toEqual(['is_commercial', 'vehicle_type']);
  });

  it('should NOT have client_id column in trucks', async () => {
    const result = await query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'trucks' AND column_name = 'client_id'`
    );
    expect(result.rows.length).toBe(0);
  });

  it('should have reminders table with new columns', async () => {
    const result = await query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'reminders' AND column_name IN ('batch_id', 'requested_channel', 'message', 'locked_at')`
    );
    const columns = result.rows.map(r => r.column_name).sort();
    expect(columns).toEqual(['batch_id', 'locked_at', 'message', 'requested_channel']);
  });

  it('should have roles created', async () => {
    const result = await query(
      `SELECT rolname FROM pg_roles WHERE rolname IN ('app_api', 'app_auth', 'app_worker')`
    );
    const roles = result.rows.map(r => r.rolname).sort();
    expect(roles).toEqual(['app_api', 'app_auth', 'app_worker']);
  });

  it('should have grants to app_api on tenant tables', async () => {
    const tables = [
      'users',
      'clients',
      'trucks',
      'vehicle_owners',
      'truck_documents',
      'renewals',
      'reminder_rules',
      'reminders',
      'reminder_batches',
    ];

    for (const table of tables) {
      const result = await query(
        `SELECT grantee, privilege_type FROM information_schema.table_privileges WHERE table_name = $1 AND grantee = 'app_api'`,
        [table]
      );
      const privileges = result.rows.map(r => r.privilege_type).sort();
      expect(privileges).toContain('SELECT');
      expect(privileges).toContain('INSERT');
      expect(privileges).toContain('UPDATE');
      expect(privileges).toContain('DELETE');
    }
  });

  it('should grant USAGE on schema public to app roles', async () => {
    const roles = ['app_api', 'app_auth', 'app_worker'];
    for (const role of roles) {
      const result = await query(
        `SELECT has_schema_privilege($1, 'public', 'USAGE') AS has_usage`,
        [role]
      );
      expect(result.rows[0].has_usage).toBe(true);
    }
  });

  it('should have force RLS on all tenant tables', async () => {
    const tables = [
      'users',
      'clients',
      'trucks',
      'vehicle_owners',
      'truck_documents',
      'renewals',
      'reminder_rules',
      'reminders',
      'reminder_batches',
      'tenants',
      'document_types',
    ];

    for (const table of tables) {
      const result = await query(
        `SELECT c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relname = $1 AND n.nspname = 'public'`,
        [table]
      );
      expect(result.rows[0].relforcerowsecurity).toBe(true);
    }
  });
});