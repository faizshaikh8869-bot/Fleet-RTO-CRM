import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { vi } from 'vitest';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

import { query, closePool, pool } from '../src/db/pool.js';

// Global test timeout
vi.setConfig({ testTimeout: 30000 });

export { query };

// Grant membership so postgres can SET ROLE to app_api (idempotent, runs once per setup load)
await query(`GRANT app_api TO postgres`);

// Helper to run SQL as a specific tenant (uses a transaction so set_config carries over)
// SET LOCAL ROLE ensures the role resets at COMMIT/ROLLBACK so it never leaks
// to the next pooled connection used by plain query().
export async function queryAsTenant(tenantId: string, text: string, params?: any[]) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL ROLE app_api`);
    await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
    const result = await client.query(text, params);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Safety check: refuse to run unless DATABASE_URL points to the allowed test project.
const ALLOWED_REF = process.env.TEST_DB_PROJECT_REF;
if (!ALLOWED_REF) {
  throw new Error('TEST_DB_PROJECT_REF is not set in .env. Refusing to run tests.');
}
let dbUrl: URL;
try {
  dbUrl = new URL(process.env.DATABASE_URL || '');
} catch {
  throw new Error('DATABASE_URL is not a valid URL. Refusing to run tests.');
}
if (!['postgres:', 'postgresql:'].includes(dbUrl.protocol)) {
  throw new Error(`Refusing to run tests: unexpected DATABASE_URL protocol ${dbUrl.protocol}.`);
}
if (!dbUrl.hostname.includes(ALLOWED_REF) && !dbUrl.username.includes(ALLOWED_REF)) {
  throw new Error(
    `Refusing to run tests: DATABASE_URL does not point to allowed project ${ALLOWED_REF}. ` +
      `Host: ${dbUrl.hostname}; username: ${dbUrl.username}`
  );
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
    `INSERT INTO trucks (tenant_id, registration_no, registration_norm) VALUES ($1, $2, $3) RETURNING id`,
    [tenantId, registrationNo, registrationNorm]
  );
  const truckId = result.rows[0].id;
  await query(
    `INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary) VALUES ($1, $2, $3, $4)`,
    [tenantId, truckId, clientId, true]
  );
  return truckId;
}

// Helper to clean up test data
export async function cleanupTestData() {
  await query(`DELETE FROM reminders`);
  await query(`DELETE FROM reminder_batches`);
  await query(`DELETE FROM renewals`);
  await query(`DELETE FROM vehicle_owners`);
  await query(`DELETE FROM truck_documents`);
  await query(`DELETE FROM trucks`);
  await query(`DELETE FROM clients`);
  await query(`DELETE FROM users`);
  await query(`DELETE FROM document_types WHERE tenant_id IS NOT NULL`);
  await query(`DELETE FROM tenants`);
}