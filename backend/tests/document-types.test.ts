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

describe('Phase 4: Document Types', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;

  beforeAll(async () => {
    agentA = request.agent(app);
    agentB = request.agent(app);

    const resA = await agentA
      .post(`${BASE}/auth/register`)
      .send({ email: emailFor('owner-a'), password: 'SecurePass123', role: 'owner', tenantName: 'Agency A' });
    expect(resA.status).toBe(201);
    tenantAId = resA.body.data.tenantId;
    await agentA.post(`${BASE}/auth/login`).send({ email: emailFor('owner-a'), password: 'SecurePass123' });

    const resB = await agentB
      .post(`${BASE}/auth/register`)
      .send({ email: emailFor('owner-b'), password: 'SecurePass123', role: 'owner', tenantName: 'Agency B' });
    expect(resB.status).toBe(201);
    tenantBId = resB.body.data.tenantId;
    await agentB.post(`${BASE}/auth/login`).send({ email: emailFor('owner-b'), password: 'SecurePass123' });
  });

  afterAll(async () => {
    await query(`DELETE FROM users WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM document_types WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('GET /document-types lists global types', async () => {
    const res = await agentA.get(`${BASE}/document-types`);
    expect(res.status).toBe(200);
    const globals = res.body.data.filter((dt: any) => dt.tenant_id === null);
    expect(globals.length).toBeGreaterThanOrEqual(5);
    const codes = globals.map((dt: any) => dt.code).sort();
    expect(codes).toEqual(['fitness', 'insurance', 'permit', 'puc', 'road_tax']);
  });

  it('POST /document-types creates a custom type (owner)', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/document-types`)
      .set('X-CSRF-Token', csrfToken)
      .send({ code: 'custom_hazard', name: 'Hazard Certificate', default_validity_months: 12 });
    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe('custom_hazard');
    expect(res.body.data.name).toBe('Hazard Certificate');
    expect(res.body.data.default_validity_months).toBe(12);
    expect(res.body.data.tenant_id).toBe(tenantAId);
  });

  it('POST /document-types rejects duplicate code', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/document-types`)
      .set('X-CSRF-Token', csrfToken)
      .send({ code: 'custom_hazard', name: 'Duplicate', default_validity_months: 6 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('POST /document-types rejects invalid code format', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/document-types`)
      .set('X-CSRF-Token', csrfToken)
      .send({ code: 'Invalid Code!', name: 'Bad' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /document-types with pagination', async () => {
    const res = await agentA.get(`${BASE}/document-types?page=1&limit=5`);
    expect(res.status).toBe(200);
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(5);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(6);
  });

  it('Agency B cannot see Agency A custom document types (cross-tenant)', async () => {
    const resB = await agentB.get(`${BASE}/document-types`);
    expect(resB.status).toBe(200);
    const bCustom = resB.body.data.filter((dt: any) => dt.tenant_id === tenantBId);
    expect(bCustom.length).toBe(0);

    const bGlobals = resB.body.data.filter((dt: any) => dt.tenant_id === null);
    expect(bGlobals.length).toBeGreaterThanOrEqual(5);
  });

  it('POST /document-types requires owner role (staff gets 403)', async () => {
    // Register and login as staff
    const staffRes = await agentA
      .post(`${BASE}/users`)
      .set('X-CSRF-Token', await getCsrfToken(agentA))
      .send({ email: emailFor('staff-dt'), password: 'StaffPass123', role: 'staff' });
    expect(staffRes.status).toBe(201);

    await agentA.post(`${BASE}/auth/logout`);
    await agentA.post(`${BASE}/auth/login`).send({ email: emailFor('staff-dt'), password: 'StaffPass123' });

    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/document-types`)
      .set('X-CSRF-Token', csrfToken)
      .send({ code: 'staff_type', name: 'Staff Type' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    // Re-login as owner
    await agentA.post(`${BASE}/auth/logout`);
    await agentA.post(`${BASE}/auth/login`).send({ email: emailFor('owner-a'), password: 'SecurePass123' });
  });
});
