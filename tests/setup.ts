import { vi } from 'vitest';
import { query, closePool } from '../backend/src/db/pool.js';

// Global test timeout
vi.setConfig({ testTimeout: 30000 });

// Clean up after all tests
afterAll(async () => {
  await closePool();
});

// Helper to run SQL as a specific tenant
export async function queryAsTenant(tenantId: string, text: string, params?: any[]) {
  await query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
  return query(text, params);
}

// Helper to create test tenants
export async function createTestTenant(name: string, email: string) {
  const result = await query(
    `INSERT INTO tenants (name, email) VALUES ($1, $2) RETURNING id`,
    [name, email]
  );
  return result.rows[0].id;
}

// Helper to create test user
export async function createTestUser(tenantId: string, email: string, role: 'owner' | 'staff' = 'staff') {
  const result = await query(
    `INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES ($1, $2, $3, '$argon2id$v=19$m=19456,t=2,p=1$test', $4) RETURNING id`,
    [tenantId, 'Test User', email, role]
  );
  return result.rows[0].id;
}

// Helper to create test client
export async function createTestClient(tenantId: string, name: string, phone: string) {
  const result = await query(
    `INSERT INTO clients (tenant_id, name, phone, consent_given) VALUES ($1, $2, $3, true) RETURNING id`,
    [tenantId, name, phone]
  );
  return result.rows[0].id;
}

// Helper to create test truck
export async function createTestTruck(tenantId: string, registrationNo: string, clientId: string) {
  const registrationNorm = registrationNo.replace(/[^A-Z0-9]/g, '').toUpperCase();
  const result = await query(
    `INSERT INTO trucks (tenant_id, registration_no, registration_norm, client_id) VALUES ($1, $2, $3, $4) RETURNING id`,
    [tenantId, registrationNo, registrationNorm, clientId]
  );
  return result.rows[0].id;
}

// Helper to clean up test data
export async function cleanupTestData() {
  // Delete in reverse dependency order
  await query(`DELETE FROM reminders`);
  await query(`DELETE FROM reminder_batches`);
  await query(`DELETE FROM renewals`);
  await query(`DELETE FROM vehicle_owners`);
  await query(`DELETE FROM truck_documents`);
  await query(`DELETE FROM trucks`);
  await query(`DELETE FROM clients`);
  await query(`DELETE FROM users`);
  await query(`DELETE FROM tenants`);
  await query(`DELETE FROM document_types WHERE tenant_id IS NOT NULL`);
}