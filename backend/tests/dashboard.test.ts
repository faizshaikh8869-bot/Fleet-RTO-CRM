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

function addDays(date: Date, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

async function getCsrfToken(agent: ReturnType<typeof request.agent>) {
  const res = await agent.get(`${BASE}/auth/csrf-token`);
  return res.body.csrfToken;
}

describe('Phase 4: Dashboard and Alerts', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let clientAId: string;
  let vehicleRegNo: string;
  let insuranceTypeId: string;
  let docIds: string[] = [];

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

    // Create documents across all expiry buckets
    const today = new Date();
    const docs = [
      { daysOffset: -2, label: 'expired' },
      { daysOffset: 0, label: 'today' },
      { daysOffset: 3, label: 'bucket_1_7' },
      { daysOffset: 10, label: 'bucket_8_15' },
      { daysOffset: 20, label: 'bucket_16_30' },
      { daysOffset: 45, label: 'future' },
    ];

    for (const doc of docs) {
      const dRes = await agentA
        .post(`${BASE}/vehicles/${vehicleRegNo}/documents`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          document_type_id: insuranceTypeId,
          document_no: `DOC-${doc.label}`,
          issue_date: addDays(today, -30),
          expiry_date: addDays(today, doc.daysOffset),
          notes: `${doc.label} document`,
        });
      expect(dRes.status).toBe(201);
      docIds.push(dRes.body.data.id);
    }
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

  it('GET /dashboard/summary returns all counts', async () => {
    const res = await agentA.get(`${BASE}/dashboard/summary`);
    expect(res.status).toBe(200);
    expect(res.body.data.total_clients).toBe(1);
    expect(res.body.data.total_vehicles).toBe(1);
    expect(res.body.data.total_active_documents).toBeGreaterThanOrEqual(5);
    expect(res.body.data.expiry.expired_and_today).toBeGreaterThanOrEqual(2);
    expect(res.body.data.expiry['1_to_7']).toBeGreaterThanOrEqual(1);
    expect(res.body.data.expiry['8_to_15']).toBeGreaterThanOrEqual(1);
    expect(res.body.data.expiry['16_to_30']).toBeGreaterThanOrEqual(1);
  });

  it('GET /alerts?bucket=expired returns expired documents', async () => {
    const res = await agentA.get(`${BASE}/alerts?bucket=expired`);
    expect(res.status).toBe(200);
    expect(res.body.data.expired).toBeDefined();
    expect(res.body.data.expired.length).toBeGreaterThanOrEqual(1);
    // All returned docs should have days_left <= 0
    for (const item of res.body.data.expired) {
      expect(item.daysLeft).toBeLessThanOrEqual(0);
    }
  });

  it('GET /alerts?bucket=7 returns 1-7 day documents', async () => {
    const res = await agentA.get(`${BASE}/alerts?bucket=7`);
    expect(res.status).toBe(200);
    expect(res.body.data['7']).toBeDefined();
    for (const item of res.body.data['7']) {
      expect(item.daysLeft).toBeGreaterThanOrEqual(1);
      expect(item.daysLeft).toBeLessThanOrEqual(7);
    }
  });

  it('GET /alerts?bucket=15 returns 8-15 day documents', async () => {
    const res = await agentA.get(`${BASE}/alerts?bucket=15`);
    expect(res.status).toBe(200);
    expect(res.body.data['15']).toBeDefined();
    for (const item of res.body.data['15']) {
      expect(item.daysLeft).toBeGreaterThanOrEqual(8);
      expect(item.daysLeft).toBeLessThanOrEqual(15);
    }
  });

  it('GET /alerts?bucket=30 returns 16-30 day documents', async () => {
    const res = await agentA.get(`${BASE}/alerts?bucket=30`);
    expect(res.status).toBe(200);
    expect(res.body.data['30']).toBeDefined();
    for (const item of res.body.data['30']) {
      expect(item.daysLeft).toBeGreaterThanOrEqual(16);
      expect(item.daysLeft).toBeLessThanOrEqual(30);
    }
  });

  it('GET /alerts with multiple buckets combines results', async () => {
    const res = await agentA.get(`${BASE}/alerts?bucket=expired,7,15`);
    expect(res.status).toBe(200);
    expect(res.body.data.expired).toBeDefined();
    expect(res.body.data['7']).toBeDefined();
    expect(res.body.data['15']).toBeDefined();
    expect(res.body.data['30']).toBeUndefined();
  });

  it('GET /alerts rejects invalid bucket', async () => {
    const res = await agentA.get(`${BASE}/alerts?bucket=invalid`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /documents/:id/alert-preview returns owners and message', async () => {
    const res = await agentA.get(`${BASE}/documents/${docIds[0]}/alert-preview`);
    expect(res.status).toBe(200);
    expect(res.body.data.document.id).toBe(docIds[0]);
    expect(res.body.data.owners).toHaveLength(1);
    expect(res.body.data.owners[0].clientId).toBe(clientAId);
    expect(res.body.data.owners[0].can_send).toBe(true);
    expect(res.body.data.prefilled_message).toBeDefined();
    expect(res.body.data.prefilled_message).toContain('Insurance');
  });

  it('POST /documents/:id/alerts sends email alert', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/documents/${docIds[0]}/alerts`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        clientId: clientAId,
        channel: 'email',
        message: 'Please renew your insurance soon',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('sent');
    expect(res.body.data.channel).toBe('email');
  });

  it('POST /documents/:id/alerts rejects free text for non-email channel', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/documents/${docIds[1]}/alerts`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        clientId: clientAId,
        channel: 'sms',
        message: 'Custom SMS text',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /documents/:id/alerts rejects client without consent', async () => {
    // Create client without consent
    const csrfToken = await getCsrfToken(agentA);
    const cRes = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'No Consent', phone: '+919000000002', consent_given: false });
    const noConsentId = cRes.body.data.id;

    const res = await agentA
      .post(`${BASE}/documents/${docIds[2]}/alerts`)
      .set('X-CSRF-Token', csrfToken)
      .send({ clientId: noConsentId, channel: 'email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('Agency B cannot see Agency A alerts (cross-tenant)', async () => {
    const res = await agentB.get(`${BASE}/alerts?bucket=expired`);
    expect(res.status).toBe(200);
    expect(res.body.data.expired).toHaveLength(0);
  });
});
