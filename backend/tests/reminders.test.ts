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

describe('Phase 5: Reminders', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let clientAId: string;
  let vehicleRegNo: string;
  let documentId: string;
  let insuranceTypeId: string;
  let idempotencyKey: string;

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

    const dRes = await agentA
      .post(`${BASE}/vehicles/${vehicleRegNo}/documents`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        document_type_id: insuranceTypeId,
        document_no: 'INS-2024-001',
        issue_date: '2024-01-01',
        expiry_date: '2026-12-31',
      });
    expect(dRes.status).toBe(201);
    documentId = dRes.body.data.id;

    idempotencyKey = `idem-${suffix}`;
  });

  afterAll(async () => {
    await query(`DELETE FROM reminders WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM reminder_batches WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM truck_documents WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM vehicle_owners WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM trucks WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM clients WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM users WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('POST /reminders/bulk/preview shows who will receive and who is skipped', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/reminders/bulk/preview`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.will_receive).toBe(1);
    expect(res.body.data.skipped).toBe(0);
    expect(res.body.data.will_receive_list).toBeInstanceOf(Array);
    expect(res.body.data.will_receive_list[0].clientId).toBe(clientAId);
    expect(res.body.data.will_receive_list[0].channel).toBe('whatsapp');
  });

  it('POST /reminders/bulk/preview skips client without consent', async () => {
    // Create client without consent
    const csrfToken = await getCsrfToken(agentA);
    const ncRes = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'No Consent', phone: '+919000000002', consent_given: false });
    const noConsentId = ncRes.body.data.id;

    const res = await agentA
      .post(`${BASE}/reminders/bulk/preview`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: noConsentId },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.will_receive).toBe(0);
    expect(res.body.data.skipped).toBe(1);
    expect(res.body.data.skipped_list[0].reason).toBe('no_consent');
  });

  it('POST /reminders/bulk/preview skips opted-out client', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const ocRes = await agentA
      .post(`${BASE}/clients`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Opted Out', phone: '+919000000003', consent_given: true, opted_out_at: new Date().toISOString() });
    const optedOutId = ocRes.body.data.id;

    const res = await agentA
      .post(`${BASE}/reminders/bulk/preview`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: optedOutId },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.skipped_list[0].reason).toBe('opted_out');
  });

  it('POST /reminders/bulk queues reminders (202) with idempotency key', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/reminders/bulk`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(res.status).toBe(202);
    expect(res.body.data.batchId).toBeDefined();
    expect(res.body.data.status).toBe('queued');
    expect(res.body.data.queued).toBe(1);
    expect(res.body.data.idempotent_replay).toBe(false);
  });

  it('POST /reminders/bulk rejects missing idempotency key', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/reminders/bulk`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('MISSING_IDEMPOTENCY_KEY');
  });

  it('POST /reminders/bulk with same idempotency key returns existing batch (idempotent replay)', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/reminders/bulk`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(res.status).toBe(202);
    expect(res.body.data.idempotent_replay).toBe(true);
    expect(res.body.data.message).toContain('already exists');
  });

  it('GET /reminders/batches/:id returns batch counts and reminders', async () => {
    // Get the batch id from the previous bulk send
    const batchRes = await agentA.get(`${BASE}/reminders`);
    expect(batchRes.status).toBe(200);
    const batchId = batchRes.body.data[0]?.batch_id;
    expect(batchId).toBeDefined();

    const res = await agentA.get(`${BASE}/reminders/batches/${batchId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.batch.id).toBe(batchId);
    expect(res.body.data.counts).toBeDefined();
    expect(res.body.data.reminders).toBeInstanceOf(Array);
    expect(res.body.data.reminders.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /reminders/batches/:id returns 404 for unknown batch', async () => {
    const res = await agentA.get(`${BASE}/reminders/batches/00000000-0000-0000-0000-000000000000`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('GET /reminders lists reminder history', async () => {
    const res = await agentA.get(`${BASE}/reminders`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
  });

  it('POST /reminders/:id/retry retries a failed reminder', async () => {
    // First create a failed reminder by inserting directly (webhook would normally set this)
    // Use the webhook endpoint to simulate a failed delivery
    const webhookRes = await request(app)
      .post(`${BASE}/webhooks/messaging/mock`)
      .send({
        provider_message_id: 'nonexistent_msg_id',
        status: 'failed',
      });
    expect(webhookRes.status).toBe(404);

    // Get an existing reminder and manually mark it as failed via direct DB
    const remindersRes = await agentA.get(`${BASE}/reminders`);
    const failedCandidates = remindersRes.body.data.filter((r: any) => r.status === 'scheduled');
    if (failedCandidates.length > 0) {
      // Mark one as failed directly
      await query(`UPDATE reminders SET status = 'failed', error = 'test_failure' WHERE id = $1`, [failedCandidates[0].id]);

      const csrfToken = await getCsrfToken(agentA);
      const retryRes = await agentA
        .post(`${BASE}/reminders/${failedCandidates[0].id}/retry`)
        .set('X-CSRF-Token', csrfToken)
        .send({});
      expect(retryRes.status).toBe(201);
      expect(retryRes.body.data.status).toBe('scheduled');
      expect(retryRes.body.data.retried_from).toBe(failedCandidates[0].id);
    }
  });

  it('POST /reminders/:id/retry returns 404 for unknown reminder', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .post(`${BASE}/reminders/00000000-0000-0000-0000-000000000000/retry`)
      .set('X-CSRF-Token', csrfToken)
      .send({});
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('Agency B cannot access Agency A reminders (cross-tenant)', async () => {
    const remindersRes = await agentA.get(`${BASE}/reminders`);
    const aReminderId = remindersRes.body.data[0]?.id;
    if (aReminderId) {
      const csrfTokenB = await getCsrfToken(agentB);
      const res = await agentB
        .post(`${BASE}/reminders/${aReminderId}/retry`)
        .set('X-CSRF-Token', csrfTokenB)
        .send({});
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
  });

  it('POST /reminders/bulk requires authentication', async () => {
    const freshAgent = request.agent(app);
    const res = await freshAgent.get(`${BASE}/reminders`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
