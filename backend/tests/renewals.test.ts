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

describe('Phase 4: Renewals', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let clientAId: string;
  let vehicleRegNo: string;
  let documentId: string;
  let renewalId: string;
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

    const typesRes = await agentA.get(`${BASE}/document-types`);
    insuranceTypeId = typesRes.body.data.find((dt: any) => dt.code === 'insurance').id;

    const csrfToken = await getCsrfToken(agentA);
    const cRes = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Client', phone: '+919000000001', consent_given: true });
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

    const dRes = await agentA
      .post(`${BASE}/vehicles/${vehicleRegNo}/documents`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_type_id: insuranceTypeId,
        document_no: 'INS-2024-001',
        issue_date: '2024-01-01',
        expiry_date: '2025-12-31',
      });
    expect(dRes.status).toBe(201);
    documentId = dRes.body.data.id;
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

  it('POST /documents/:id/renewals starts a renewal', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/documents/${documentId}/renewals`)
      .set('X-CSRF-Token', csrfToken)
      .send({ notes: 'Annual renewal' });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.status).toBe('in_progress');
    expect(res.body.data.truck_document_id).toBe(documentId);
    renewalId = res.body.data.id;
  });

  it('POST /documents/:id/renewals rejects already-renewing document', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/documents/${documentId}/renewals`)
      .set('X-CSRF-Token', csrfToken)
      .send({ notes: 'Duplicate' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('GET /renewals lists in-progress renewals', async () => {
    const res = await agentA.get(`${BASE}/renewals?status=in_progress`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.find((r: any) => r.id === renewalId)).toBeDefined();
  });

  it('POST /renewals/:id/complete completes renewal (transactional)', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/renewals/${renewalId}/complete`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_no: 'INS-2025-001',
        issue_date: '2026-01-01',
        expiry_date: '2026-12-31',
      });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('completed');
    expect(res.body.data.new_document.id).toBeDefined();
    expect(res.body.data.old_document.status).toBe('renewed');

    // Verify old document is marked renewed
    const oldDoc = await query(
      `SELECT status FROM truck_documents WHERE id = $1`,
      [documentId]
    );
    expect(oldDoc.rows[0].status).toBe('renewed');

    // Verify new document exists
    const newDoc = await query(
      `SELECT id, status, renewed_from_id FROM truck_documents WHERE id = $1`,
      [res.body.data.new_document.id]
    );
    expect(newDoc.rows[0].status).toBe('active');
    expect(newDoc.rows[0].renewed_from_id).toBe(documentId);
  });

  it('GET /renewals?status=completed lists completed renewals', async () => {
    const res = await agentA.get(`${BASE}/renewals?status=completed`);
    expect(res.status).toBe(200);
    expect(res.body.data.find((r: any) => r.id === renewalId)).toBeDefined();
  });

  it('POST /renewals/:id/complete rejects non-in-progress renewal', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/renewals/${renewalId}/complete`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_no: 'INS-2026-001',
        issue_date: '2026-01-01',
        expiry_date: '2026-12-31',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /renewals/:id/cancel cancels a renewal', async () => {
    // Complete the existing in-progress renewal first
    const csrfToken = await getCsrfToken(agentA);
    await agentA
      .post(`${BASE}/renewals/${renewalId}/complete`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_no: 'INS-2025-002',
        issue_date: '2026-01-01',
        expiry_date: '2026-12-31',
      });

    // Create a new active document for the cancel test
    const newDocRes = await agentA
      .post(`${BASE}/vehicles/${vehicleRegNo}/documents`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_type_id: insuranceTypeId,
        document_no: 'INS-2026-001',
        issue_date: '2026-01-01',
        expiry_date: '2027-12-31',
      });
    expect(newDocRes.status).toBe(201);
    const cancelDocId = newDocRes.body.data.id;

    // Start a new renewal on the new document
    const startRes = await agentA
      .post(`${BASE}/documents/${cancelDocId}/renewals`)
      .set('X-CSRF-Token', csrfToken)
      .send({ notes: 'To cancel' });
    expect(startRes.status).toBe(201);
    const cancelId = startRes.body.data.id;

    const cancelRes = await agentA
      .post(`${BASE}/renewals/${cancelId}/cancel`)
      .set('X-CSRF-Token', csrfToken)
      .send({});
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');
  });

  it('Agency B cannot access Agency A renewals (cross-tenant)', async () => {
    const csrfTokenB = await getCsrfToken(agentB);
    const res = await agentB
      .post(`${BASE}/renewals/${renewalId}/complete`)
      .set('X-CSRF-Token', csrfTokenB)
      .send({
        document_no: 'HACKED',
        issue_date: '2026-01-01',
        expiry_date: '2026-12-31',
      });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
