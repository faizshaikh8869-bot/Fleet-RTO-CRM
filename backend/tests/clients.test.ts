import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index.js';
import { query } from '../src/db/pool.js';

const BASE = '/api/v1';
const suffix = Date.now().toString(36);

function emailFor(base: string) {
  return `${base}+${suffix}@example.com`;
}

async function getCsrfToken(agent: ReturnType<typeof request.agent>) {
  const res = await agent.get(`${BASE}/auth/csrf-token`);
  return res.body.csrfToken;
}

describe('Phase 3: Clients', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let clientAId: string;

  beforeAll(async () => {
    agentA = request.agent(app);
    agentB = request.agent(app);

    // Register Agency A
    const resA = await agentA
      .post(`${BASE}/auth/register`)
      .send({
        email: emailFor('owner-a'),
        password: 'SecurePass123',
        role: 'owner',
        tenantName: 'Agency A',
      });
    expect(resA.status).toBe(201);
    tenantAId = resA.body.data.tenantId;

    await agentA.post(`${BASE}/auth/login`).send({
      email: emailFor('owner-a'),
      password: 'SecurePass123',
    });

    // Register Agency B
    const resB = await agentB
      .post(`${BASE}/auth/register`)
      .send({
        email: emailFor('owner-b'),
        password: 'SecurePass123',
        role: 'owner',
        tenantName: 'Agency B',
      });
    expect(resB.status).toBe(201);
    tenantBId = resB.body.data.tenantId;

    await agentB.post(`${BASE}/auth/login`).send({
      email: emailFor('owner-b'),
      password: 'SecurePass123',
    });
  });

  afterAll(async () => {
    await query(`DELETE FROM users WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM clients WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('POST /clients creates a client', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Rajeshwar Transport',
        phone: '+919876543210',
        consent_given: true,
        company_name: 'Rajeshwar Transport Pvt Ltd',
        email: 'raj@example.com',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.name).toBe('Rajeshwar Transport');
    expect(res.body.data.phone).toBe('+919876543210');
    expect(res.body.data.consent_given).toBe(true);
    clientAId = res.body.data.id;
  });

  it('POST /clients rejects duplicate phone', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Duplicate Client',
        phone: '+919876543210',
        consent_given: false,
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('POST /clients rejects invalid phone', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Bad Phone Client',
        phone: 'not-a-phone',
        consent_given: false,
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /clients lists clients with pagination', async () => {
    const res = await agentA.get(`${BASE}/clients`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(20);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
  });

  it('GET /clients/:id returns client with vehicles', async () => {
    const res = await agentA.get(`${BASE}/clients/${clientAId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(clientAId);
    expect(res.body.data.vehicles).toEqual([]);
  });

  it('GET /clients/:id returns 404 for unknown client', async () => {
    const res = await agentA.get(`${BASE}/clients/00000000-0000-0000-0000-000000000000`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /clients/:id updates client', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .patch(`${BASE}/clients/${clientAId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ company_name: 'Updated Transport Pvt Ltd', consent_given: false });
    expect(res.status).toBe(200);
    expect(res.body.data.company_name).toBe('Updated Transport Pvt Ltd');
    expect(res.body.data.consent_given).toBe(false);
  });

  it('DELETE /clients/:id deactivates client', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .delete(`${BASE}/clients/${clientAId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(false);
  });

  it('Agency B cannot access Agency A clients (cross-tenant)', async () => {
    // Create a client in Agency A first
    const csrfToken = await getCsrfToken(agentA);
    const createRes = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Agency A Client',
        phone: '+919999999999',
        consent_given: true,
      });
    expect(createRes.status).toBe(201);
    const aClientId = createRes.body.data.id;

    // Agency B tries to list - should not see Agency A's client
    const listRes = await agentB.get(`${BASE}/clients`);
    expect(listRes.status).toBe(200);
    const bClientIds = listRes.body.data.map((c: any) => c.id);
    expect(bClientIds).not.toContain(aClientId);

    // Agency B tries to get Agency A's client by ID - 404
    const getRes = await agentB.get(`${BASE}/clients/${aClientId}`);
    expect(getRes.status).toBe(404);
    expect(getRes.body.error.code).toBe('NOT_FOUND');

    // Agency B tries to patch Agency A's client - 404 (need CSRF token to reach route)
    const csrfTokenB = await getCsrfToken(agentB);
    const patchRes = await agentB
      .patch(`${BASE}/clients/${aClientId}`)
      .set('X-CSRF-Token', csrfTokenB)
      .send({ name: 'Hacked' });
    expect(patchRes.status).toBe(404);
    expect(patchRes.body.error.code).toBe('NOT_FOUND');
  });

  it('GET /clients without authentication gives 401', async () => {
    const freshAgent = request.agent(app);
    const res = await freshAgent.get(`${BASE}/clients`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
