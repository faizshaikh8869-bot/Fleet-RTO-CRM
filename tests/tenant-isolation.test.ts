
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { query, closePool, pool } from '../backend/src/db/pool.js';
import {
  createTestTenant,
  createTestUser,
  createTestClient,
  createTestTruck,
  queryAsTenant,
  cleanupTestData,
} from './setup.js';

describe('Phase 1: Tenant Isolation (RLS)', () => {
  let tenantA: string;
  let tenantB: string;
  let userA: string;
  let userB: string;
  let clientA: string;
  let clientB: string;
  let truckA: string;
  let truckB: string;

  beforeAll(async () => {
    // Clean any leftover data from previous failed runs
    await cleanupTestData();

    // Create two separate tenants
    tenantA = await createTestTenant('Agency A', 'agency-a@test.com');
    tenantB = await createTestTenant('Agency B', 'agency-b@test.com');

    // Create users for each tenant
    userA = await createTestUser(tenantA, 'user-a@test.com', 'owner');
    userB = await createTestUser(tenantB, 'user-b@test.com', 'owner');

    // Create clients for each tenant
    clientA = await createTestClient(tenantA, 'Client A', '+919876543210');
    clientB = await createTestClient(tenantB, 'Client B', '+919876543211');

    // Create trucks for each tenant
    truckA = await createTestTruck(tenantA, 'MH-12-AB-1234', clientA);
    truckB = await createTestTruck(tenantB, 'MH-12-CD-5678', clientB);
  });

  afterAll(async () => {
    await cleanupTestData();
    await closePool();
  });

  beforeEach(async () => {
    // Clean tenant-specific data between tests (owner connection, no RLS)
    await query(`DELETE FROM reminders`);
    await query(`DELETE FROM reminder_batches`);
    await query(`DELETE FROM renewals`);
    await query(`DELETE FROM vehicle_owners`);
    await query(`DELETE FROM truck_documents`);
    await query(`DELETE FROM trucks WHERE id IN ($1, $2)`, [truckA, truckB]);
    await query(`DELETE FROM clients WHERE id IN ($1, $2)`, [clientA, clientB]);
    await query(`DELETE FROM document_types WHERE tenant_id IS NOT NULL`);
    
    // Recreate clients and trucks
    clientA = await createTestClient(tenantA, 'Client A', '+919876543210');
    clientB = await createTestClient(tenantB, 'Client B', '+919876543211');
    truckA = await createTestTruck(tenantA, 'MH-12-AB-1234', clientA);
    truckB = await createTestTruck(tenantB, 'MH-12-CD-5678', clientB);
  });

  describe('Users table isolation', () => {
    it('should only see users from same tenant when querying as tenant A', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM users`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
    });

    it('should only see users from same tenant when querying as tenant B', async () => {
      const result = await queryAsTenant(tenantB, `SELECT * FROM users`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantB);
    });

    it('should not allow cross-tenant user access via direct ID', async () => {
      // Try to access tenant B's user while set as tenant A
      const result = await queryAsTenant(tenantA, `SELECT * FROM users WHERE id = $1`, [userB]);
      expect(result.rows.length).toBe(0);
    });
  });

  describe('Clients table isolation', () => {
    it('should only see clients from same tenant', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM clients`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
      expect(result.rows[0].name).toBe('Client A');
    });

    it('should not see other tenant clients', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM clients WHERE id = $1`, [clientB]);
      expect(result.rows.length).toBe(0);
    });
  });

  describe('Trucks table isolation', () => {
    it('should only see trucks from same tenant', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM trucks`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
      expect(result.rows[0].registration_no).toBe('MH-12-AB-1234');
    });

    it('should not see other tenant trucks', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM trucks WHERE id = $1`, [truckB]);
      expect(result.rows.length).toBe(0);
    });

    it('should enforce unique registration_norm per tenant', async () => {
      // Same normalized registration in different tenants should work
      const truckB2 = await queryAsTenant(tenantB, `INSERT INTO trucks (tenant_id, registration_no, registration_norm) VALUES ($1, $2, $3) RETURNING id`,
        [tenantB, 'MH-12-AB-1234', 'MH12AB1234']);
      await queryAsTenant(tenantB, `INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary) VALUES ($1, $2, $3, $4)`,
        [tenantB, truckB2.rows[0].id, clientB, false]);

      // Same norm in same tenant should fail (truckA already has MH12AB1234)
      await expect(
        queryAsTenant(tenantA, `INSERT INTO trucks (tenant_id, registration_no, registration_norm) VALUES ($1, $2, $3)`,
          [tenantA, 'MH 12 AB 1234', 'MH12AB1234'])
      ).rejects.toThrow();

      // Each tenant sees their own trucks with the norm
      const trucksA = await queryAsTenant(tenantA, `SELECT * FROM trucks WHERE registration_norm = $1`, ['MH12AB1234']);
      const trucksB = await queryAsTenant(tenantB, `SELECT * FROM trucks WHERE registration_norm = $1`, ['MH12AB1234']);

      expect(trucksA.rows.length).toBe(1);
      expect(trucksB.rows.length).toBe(1);
    });
  });

  describe('Vehicle Owners table isolation', () => {
    it('should only see vehicle_owners from same tenant', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM vehicle_owners`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
      expect(result.rows[0].truck_id).toBe(truckA);
      expect(result.rows[0].client_id).toBe(clientA);
    });

    it('should not see other tenant vehicle_owners', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM vehicle_owners WHERE truck_id = $1`, [truckB]);
      expect(result.rows.length).toBe(0);
    });

    it('should enforce primary owner constraint per tenant', async () => {
      // Create another client in tenant A
      const clientA2 = await createTestClient(tenantA, 'Client A2', '+919876543212');
      
      // Add as secondary owner
      await queryAsTenant(tenantA, `INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary) VALUES ($1, $2, $3, $4)`,
        [tenantA, truckA, clientA2, false]);
      
      const result = await queryAsTenant(tenantA, `SELECT * FROM vehicle_owners WHERE truck_id = $1`, [truckA]);
      expect(result.rows.length).toBe(2);
      
      // Try to add another primary - should fail
      await expect(
        queryAsTenant(tenantA, `INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary) VALUES ($1, $2, $3, $4)`,
          [tenantA, truckA, clientA, true])
      ).rejects.toThrow();
    });
  });

  describe('Truck Documents isolation', () => {
    let docTypeId: string;

    beforeAll(async () => {
      // Get a global document type
      const result = await query(`SELECT id FROM document_types WHERE code = 'fitness'`);
      docTypeId = result.rows[0].id;
    });

    it('should only see documents from same tenant', async () => {
      // Create documents for both tenants
      await queryAsTenant(tenantA, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01')`,
        [tenantA, truckA, docTypeId]);
      await queryAsTenant(tenantB, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01')`,
        [tenantB, truckB, docTypeId]);

      const resultA = await queryAsTenant(tenantA, `SELECT * FROM truck_documents`);
      expect(resultA.rows.length).toBe(1);
      expect(resultA.rows[0].tenant_id).toBe(tenantA);
    });

    it('should not see other tenant documents', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM truck_documents WHERE truck_id = $1`, [truckB]);
      expect(result.rows.length).toBe(0);
    });

    it('should enforce document_type tenant check via trigger', async () => {
      // Create a custom document type for tenant B
      const customType = await queryAsTenant(tenantB, `INSERT INTO document_types (tenant_id, code, name) VALUES ($1, $2, $3) RETURNING id`,
        [tenantB, 'custom_type', 'Custom Type']);
      const customTypeId = customType.rows[0].id;

      // Try to use tenant B's custom type for tenant A's document - should fail
      await expect(
        queryAsTenant(tenantA, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01')`,
          [tenantA, truckA, customTypeId])
      ).rejects.toThrow('invalid document type');
    });
  });

  describe('Reminders table isolation', () => {
    let docTypeId: string;
    let docA: string;
    let docB: string;

    beforeAll(async () => {
      const result = await query(`SELECT id FROM document_types WHERE code = 'fitness'`);
      docTypeId = result.rows[0].id;
    });

    beforeEach(async () => {
      const docAResult = await queryAsTenant(tenantA, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01') RETURNING id`,
        [tenantA, truckA, docTypeId]);
      docA = docAResult.rows[0].id;

      const docBResult = await queryAsTenant(tenantB, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01') RETURNING id`,
        [tenantB, truckB, docTypeId]);
      docB = docBResult.rows[0].id;
    });

    it('should only see reminders from same tenant', async () => {
      await queryAsTenant(tenantA, `INSERT INTO reminders (tenant_id, truck_document_id, client_id, days_before, scheduled_for) VALUES ($1, $2, $3, $4, $5)`,
        [tenantA, docA, clientA, 7, '2024-12-01T00:00:00Z']);
      await queryAsTenant(tenantB, `INSERT INTO reminders (tenant_id, truck_document_id, client_id, days_before, scheduled_for) VALUES ($1, $2, $3, $4, $5)`,
        [tenantB, docB, clientB, 7, '2024-12-01T00:00:00Z']);

      const result = await queryAsTenant(tenantA, `SELECT * FROM reminders`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
    });

    it('should not see other tenant reminders', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM reminders WHERE truck_document_id = $1`, [docB]);
      expect(result.rows.length).toBe(0);
    });
  });

  describe('Renewals table isolation', () => {
    let docTypeId: string;
    let docA: string;
    let docB: string;

    beforeAll(async () => {
      const result = await query(`SELECT id FROM document_types WHERE code = 'fitness'`);
      docTypeId = result.rows[0].id;
    });

    beforeEach(async () => {
      const docAResult = await queryAsTenant(tenantA, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01') RETURNING id`,
        [tenantA, truckA, docTypeId]);
      docA = docAResult.rows[0].id;

      const docBResult = await queryAsTenant(tenantB, `INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, issue_date, expiry_date) VALUES ($1, $2, $3, '2024-01-01', '2025-01-01') RETURNING id`,
        [tenantB, truckB, docTypeId]);
      docB = docBResult.rows[0].id;
    });

    it('should only see renewals from same tenant', async () => {
      await queryAsTenant(tenantA, `INSERT INTO renewals (tenant_id, truck_document_id) VALUES ($1, $2)`,
        [tenantA, docA]);
      await queryAsTenant(tenantB, `INSERT INTO renewals (tenant_id, truck_document_id) VALUES ($1, $2)`,
        [tenantB, docB]);

      const result = await queryAsTenant(tenantA, `SELECT * FROM renewals`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
    });

    it('should not see other tenant renewals', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM renewals WHERE truck_document_id = $1`, [docB]);
      expect(result.rows.length).toBe(0);
    });
  });

  describe('Reminder Batches isolation', () => {
    it('should only see batches from same tenant', async () => {
      await queryAsTenant(tenantA, `INSERT INTO reminder_batches (tenant_id, created_by, idempotency_key) VALUES ($1, $2, $3)`,
        [tenantA, userA, 'key-a-1']);
      await queryAsTenant(tenantB, `INSERT INTO reminder_batches (tenant_id, created_by, idempotency_key) VALUES ($1, $2, $3)`,
        [tenantB, userB, 'key-b-1']);

      const result = await queryAsTenant(tenantA, `SELECT * FROM reminder_batches`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].tenant_id).toBe(tenantA);
    });
  });

  describe('Document Types access', () => {
    it('should see global document types from any tenant', async () => {
      const resultA = await queryAsTenant(tenantA, `SELECT * FROM document_types WHERE tenant_id IS NULL`);
      const resultB = await queryAsTenant(tenantB, `SELECT * FROM document_types WHERE tenant_id IS NULL`);
      
      expect(resultA.rows.length).toBe(5); // insurance, puc, fitness, permit, road_tax
      expect(resultB.rows.length).toBe(5);
    });

    it('should only see own custom document types', async () => {
      // Create custom type for tenant A
      await queryAsTenant(tenantA, `INSERT INTO document_types (tenant_id, code, name) VALUES ($1, $2, $3)`,
        [tenantA, 'custom_a', 'Custom A']);
      
      // Create custom type for tenant B
      await queryAsTenant(tenantB, `INSERT INTO document_types (tenant_id, code, name) VALUES ($1, $2, $3)`,
        [tenantB, 'custom_b', 'Custom B']);

      const resultA = await queryAsTenant(tenantA, `SELECT * FROM document_types WHERE tenant_id IS NOT NULL`);
      expect(resultA.rows.length).toBe(1);
      expect(resultA.rows[0].code).toBe('custom_a');

      const resultB = await queryAsTenant(tenantB, `SELECT * FROM document_types WHERE tenant_id IS NOT NULL`);
      expect(resultB.rows.length).toBe(1);
      expect(resultB.rows[0].code).toBe('custom_b');
    });
  });

  describe('Tenants table isolation', () => {
    it('should only see own tenant record', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM tenants`);
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].id).toBe(tenantA);
      expect(result.rows[0].name).toBe('Agency A');
    });

    it('should not see other tenant', async () => {
      const result = await queryAsTenant(tenantA, `SELECT * FROM tenants WHERE id = $1`, [tenantB]);
      expect(result.rows.length).toBe(0);
    });
  });

  describe('Role safety', () => {
    it('does not leak app_api role to subsequent plain queries', async () => {
      await queryAsTenant(tenantA, `SELECT 1`);
      const result = await query(`SELECT current_user`);
      expect(result.rows[0].current_user).not.toBe('app_api');
    });

    it('returns 0 rows as app_api with no tenant set', async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SET LOCAL ROLE app_api`);
        // No set_config('app.tenant_id') — tenant is unset
        const result = await client.query(`SELECT * FROM clients`);
        expect(result.rows.length).toBe(0);
        await client.query('COMMIT');
      } finally {
        client.release();
      }
    });
  });
});