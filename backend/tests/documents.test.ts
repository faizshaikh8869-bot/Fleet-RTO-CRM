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

describe('Phase 4: Documents', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let clientAId: string;
  let vehicleRegNo: string;
  let vehicleId: string;
  let documentId: string;
  let insuranceTypeId: string;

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

    // Get insurance document type (global)
    const typesRes = await agentA.get(`${BASE}/document-types`);
    const insurance = typesRes.body.data.find((dt: any) => dt.code === 'insurance');
    insuranceTypeId = insurance.id;

    // Create client and vehicle in Agency A
    const csrfToken = await getCsrfToken(agentA);
    const cRes = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Test Client', phone: '+919000000001', consent_given: true });
    clientAId = cRes.body.data.id;

    const vRes = await agentA
      .post(`${BASE}/vehicles`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        registration_no: 'MH-14-GH-9012',
        make: 'Tata',
        model: 'Ace',
        owners: [{ clientId: clientAId, isPrimary: true }],
      });
    expect(vRes.status).toBe(201);
    vehicleRegNo = vRes.body.data.registration_no;
    vehicleId = vRes.body.data.id;
  });

  afterAll(async () => {
    await query(`DELETE FROM reminders WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM renewals WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM truck_documents WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM vehicle_owners WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM trucks WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM clients WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM users WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('POST /vehicles/:regNo/documents adds a document', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles/${vehicleRegNo}/documents`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_type_id: insuranceTypeId,
        document_no: 'INS-2024-001',
        issue_date: '2024-01-01',
        expiry_date: '2026-12-31',
        notes: 'Annual insurance',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.document_type_id).toBe(insuranceTypeId);
    expect(res.body.data.status).toBe('active');
    documentId = res.body.data.id;
  });

  it('POST /vehicles/:regNo/documents rejects invalid document type', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/vehicles/${vehicleRegNo}/documents`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_type_id: '00000000-0000-0000-0000-000000000000',
        document_no: 'BAD',
        issue_date: '2024-01-01',
        expiry_date: '2026-12-31',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /vehicles/:regNo/documents lists documents', async () => {
    const res = await agentA.get(`${BASE}/vehicles/${vehicleRegNo}/documents`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
  });

  it('GET /vehicles/:regNo/documents/:typeCode returns current + history', async () => {
    const res = await agentA.get(`${BASE}/vehicles/${vehicleRegNo}/documents/insurance`);
    expect(res.status).toBe(200);
    expect(res.body.data.current).toBeDefined();
    expect(res.body.data.current.id).toBe(documentId);
    expect(res.body.data.history).toHaveLength(1);
    expect(res.body.data.type_code).toBe('insurance');
  });

  it('GET /vehicles/:regNo/documents/:typeCode returns 404 for unknown type', async () => {
    const res = await agentA.get(`${BASE}/vehicles/${vehicleRegNo}/documents/nonexistent`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /documents/:id updates document details', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .patch(`${BASE}/documents/${documentId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ document_no: 'INS-2024-002', notes: 'Updated notes' });
    expect(res.status).toBe(200);
    expect(res.body.data.document_no).toBe('INS-2024-002');
    expect(res.body.data.notes).toBe('Updated notes');
  });

  it('Agency B cannot access Agency A documents (cross-tenant)', async () => {
    // Agency B tries to get Agency A's document
    const csrfTokenB = await getCsrfToken(agentB);
    const patchRes = await agentB
      .patch(`${BASE}/documents/${documentId}`)
      .set('X-CSRF-Token', csrfTokenB)
      .send({ document_no: 'Hacked' });
    expect(patchRes.status).toBe(404);
    expect(patchRes.body.error.code).toBe('NOT_FOUND');

    // Agency B tries to list Agency A's vehicle documents
    const listRes = await agentB.get(`${BASE}/vehicles/${vehicleRegNo}/documents`);
    expect(listRes.status).toBe(404);
  });

  it('GET /vehicles/:regNo/documents requires authentication', async () => {
    const freshAgent = request.agent(app);
    const res = await freshAgent.get(`${BASE}/vehicles/${vehicleRegNo}/documents`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
