import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index.js';
import { query } from '../src/db/pool.js';

const BASE = '/api/v1';
const suffix = Date.now().toString(36);

function emailFor(base: string) {
  return `${base}+${suffix}@example.com`;
}

function normalizeRegNo(regNo: string): string {
  return regNo.replace(/[^A-Z0-9]/g, '').toUpperCase();
}

async function getCsrfToken(agent: ReturnType<typeof request.agent>) {
  const res = await agent.get(`${BASE}/auth/csrf-token`);
  return res.body.csrfToken;
}

describe('Phase 3: Vehicles and Owners', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let clientA1Id: string;
  let clientA2Id: string;
  let vehicleRegNo: string;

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

    // Create two clients in Agency A to use as vehicle owners
    const csrfTokenA = await getCsrfToken(agentA);
    const c1 = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfTokenA)
      .send({ name: 'Client One', phone: '+919000000001', consent_given: true });
    clientA1Id = c1.body.data.id;

    const c2 = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfTokenA)
      .send({ name: 'Client Two', phone: '+919000000002', consent_given: true });
    clientA2Id = c2.body.data.id;
  });

  afterAll(async () => {
    await query(`DELETE FROM users WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM vehicle_owners WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM trucks WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM clients WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('POST /vehicles creates vehicle with owners (exactly one primary)', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'MH-14-GH-9012',
        make: 'Tata',
        model: 'Ace',
        vehicle_type: 'commercial',
        is_commercial: true,
        owners: [
          { clientId: clientA1Id, isPrimary: true },
          { clientId: clientA2Id, isPrimary: false },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.registration_no).toBe('MH-14-GH-9012');
    expect(res.body.data.registration_norm).toBe('MH14GH9012');
    expect(res.body.data.owners).toHaveLength(2);
    expect(res.body.data.owners.filter((o: any) => o.isPrimary).length).toBe(1);
    vehicleRegNo = res.body.data.registration_no;
  });

  it('POST /vehicles rejects no primary owner', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'DL-01-AB-1234',
        make: 'Mahindra',
        model: 'Bolero',
        owners: [
          { clientId: clientA1Id, isPrimary: false },
          { clientId: clientA2Id, isPrimary: false },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /vehicles rejects multiple primary owners', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'DL-02-CD-5678',
        make: 'Ashok Leyland',
        model: 'Dost',
        owners: [
          { clientId: clientA1Id, isPrimary: true },
          { clientId: clientA2Id, isPrimary: true },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /vehicles rejects duplicate registration (ignoring spaces/hyphens)', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'MH 14 GH 9012',
        make: 'Tata',
        model: 'Ace',
        owners: [
          { clientId: clientA1Id, isPrimary: true },
        ],
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('POST /vehicles rejects client from another tenant', async () => {
    // Create a client in Agency B
    const csrfTokenB = await getCsrfToken(agentB);
    const cB = await agentB
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfTokenB)
      .send({ name: 'Agency B Client', phone: '+919000000003', consent_given: true });
    const clientBId = cB.body.data.id;

    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'DL-03-EF-9012',
        make: 'Eicher',
        model: 'Pro 2049',
        owners: [
          { clientId: clientBId, isPrimary: true },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /vehicles lists vehicles with owners', async () => {
    const res = await agentA.get(`${BASE}/vehicles`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    const v = res.body.data.find((x: any) => x.registration_norm === normalizeRegNo(vehicleRegNo));
    expect(v).toBeDefined();
    expect(v.owners).toHaveLength(2);
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
  });

  it('GET /vehicles/:regNo returns vehicle with owners and documents', async () => {
    const res = await agentA.get(`${BASE}/vehicles/${vehicleRegNo}`);
    expect(res.status).toBe(200);
    expect(res.body.data.registration_no).toBe(vehicleRegNo);
    expect(res.body.data.registration_norm).toBe(normalizeRegNo(vehicleRegNo));
    expect(res.body.data.owners).toHaveLength(2);
    expect(res.body.data.documents).toEqual([]);
  });

  it('GET /vehicles/:regNo with spaces/hyphens matches normalized registration', async () => {
    const res = await agentA.get(`${BASE}/vehicles/MH 14 GH 9012`);
    expect(res.status).toBe(200);
    expect(res.body.data.registration_norm).toBe(normalizeRegNo(vehicleRegNo));
  });

  it('GET /vehicles/:regNo returns 404 for unknown vehicle', async () => {
    const res = await agentA.get(`${BASE}/vehicles/NONEXISTENT`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /vehicles/:regNo updates vehicle', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .patch(`${BASE}/vehicles/${vehicleRegNo}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ model: 'Ace Gold', is_commercial: false });
    expect(res.status).toBe(200);
    expect(res.body.data.model).toBe('Ace Gold');
    expect(res.body.data.is_commercial).toBe(false);
  });

  it('PUT /vehicles/:regNo/owners replaces owners', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .put(`${BASE}/vehicles/${vehicleRegNo}/owners`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        owners: [
          { clientId: clientA2Id, isPrimary: true },
          { clientId: clientA1Id, isPrimary: false },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.owners).toHaveLength(2);
    const primary = res.body.data.owners.find((o: any) => o.isPrimary);
    expect(primary.clientId).toBe(clientA2Id);
  });

  it('PUT /vehicles/:regNo/owners rejects no primary', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .put(`${BASE}/vehicles/${vehicleRegNo}/owners`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        owners: [
          { clientId: clientA1Id, isPrimary: false },
          { clientId: clientA2Id, isPrimary: false },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('DELETE /vehicles/:regNo deactivates vehicle', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .delete(`${BASE}/vehicles/${vehicleRegNo}`)
      .set('X-CSRF-Token', csrfToken);
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(false);
  });

  it('Agency B cannot access Agency A vehicles (cross-tenant)', async () => {
    // Create a vehicle in Agency A
    const csrfToken = await getCsrfToken(agentA);
    const createRes = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'KA-01-M-1234',
        make: 'Toyota',
        model: 'Innova',
        owners: [
          { clientId: clientA1Id, isPrimary: true },
        ],
      });
    expect(createRes.status).toBe(201);
    const aRegNo = createRes.body.data.registration_no;

    // Agency B tries to list - should not see Agency A's vehicle
    const listRes = await agentB.get(`${BASE}/vehicles`);
    expect(listRes.status).toBe(200);
    const bRegNos = listRes.body.data.map((v: any) => v.registration_norm);
    expect(bRegNos).not.toContain(normalizeRegNo(aRegNo));

    // Agency B tries to get Agency A's vehicle - 404
    const getRes = await agentB.get(`${BASE}/vehicles/${aRegNo}`);
    expect(getRes.status).toBe(404);
    expect(getRes.body.error.code).toBe('NOT_FOUND');

    // Agency B tries to patch Agency A's vehicle - 404 (need CSRF token to reach route)
    const csrfTokenB = await getCsrfToken(agentB);
    const patchRes = await agentB
      .patch(`${BASE}/vehicles/${aRegNo}`)
      .set('X-CSRF-Token', csrfTokenB)
      .send({ model: 'Hacked' });
    expect(patchRes.status).toBe(404);
    expect(patchRes.body.error.code).toBe('NOT_FOUND');
  });

  it('POST /vehicles requires authentication (no cookie gives 401)', async () => {
    const freshAgent = request.agent(app);
    const res = await freshAgent.get(`${BASE}/vehicles`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
