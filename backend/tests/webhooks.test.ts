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

describe('Phase 5: Webhooks', () => {
  let agentA: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let clientAId: string;
  let vehicleRegNo: string;
  let documentId: string;
  let insuranceTypeId: string;

  beforeAll(async () => {
    agentA = request.agent(app);

    const resA = await agentA
      .post(`${BASE}/auth/register`)
      .send({ email: emailFor('owner-a'), password: 'SecurePass123', role: 'owner', tenantName: 'Agency A' });
    expect(resA.status).toBe(201);
    tenantAId = resA.body.data.tenantId;
    await agentA.post(`${BASE}/auth/login`).send({ email: emailFor('owner-a'), password: 'SecurePass123' });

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
  });

  afterAll(async () => {
    await query(`DELETE FROM reminders WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM reminder_batches WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM truck_documents WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM vehicle_owners WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM trucks WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM clients WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM users WHERE tenant_id = $1`, [tenantAId]);
    await query(`DELETE FROM tenants WHERE id = $1`, [tenantAId]);
  });

  it('POST /webhooks/messaging/mock returns 404 for unknown message id', async () => {
    const res = await request(app)
      .post(`${BASE}/webhooks/messaging/mock`)
      .send({
        provider_message_id: 'unknown_msg_12345',
        status: 'delivered',
      });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('POST /webhooks/messaging/invalid returns 400 for unsupported provider', async () => {
    const res = await request(app)
      .post(`${BASE}/webhooks/messaging/invalid_provider`)
      .send({
        provider_message_id: 'some_msg',
        status: 'delivered',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PROVIDER');
  });

  it('POST /webhooks/messaging/mock invalid payload returns 400', async () => {
    const res = await request(app)
      .post(`${BASE}/webhooks/messaging/mock`)
      .send({
        provider_message_id: 'test',
        status: 'invalid_status',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /webhooks/messaging/mock delivered updates reminder status', async () => {
    // First create a scheduled reminder via bulk send
    const csrfToken = await getCsrfToken(agentA);
    const bulkRes = await agentA
      .post(`${BASE}/reminders/bulk`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', `webhook-test-${suffix}`)
      .send({
        channel: 'whatsapp',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(bulkRes.status).toBe(202);
    const batchId = bulkRes.body.data.batchId;

    // Get the reminder id from the batch
    const batchDetail = await agentA.get(`${BASE}/reminders/batches/${batchId}`);
    const reminder = batchDetail.body.data.reminders[0];
    const providerMessageId = `mock_whatsapp_${Date.now()}`;

    // Update the reminder to have this provider_message_id
    await query(
      `UPDATE reminders SET provider_message_id = $1 WHERE id = $2`,
      [providerMessageId, reminder.id]
    );

    // Send webhook for delivered
    const res = await request(app)
      .post(`${BASE}/webhooks/messaging/mock`)
      .send({
        provider_message_id: providerMessageId,
        status: 'delivered',
      });
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(reminder.id);
    expect(res.body.data.status).toBe('delivered');

    // Verify in DB
    const dbRes = await query(`SELECT status FROM reminders WHERE id = $1`, [reminder.id]);
    expect(dbRes.rows[0].status).toBe('delivered');
  });

  it('POST /webhooks/messaging/mock failed updates reminder status', async () => {
    // Create another reminder
    const csrfToken = await getCsrfToken(agentA);
    const bulkRes = await agentA
      .post(`${BASE}/reminders/bulk`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', `webhook-fail-${suffix}`)
      .send({
        channel: 'sms',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(bulkRes.status).toBe(202);

    const batchDetail = await agentA.get(`${BASE}/reminders/batches/${bulkRes.body.data.batchId}`);
    const reminder = batchDetail.body.data.reminders[0];
    const providerMessageId = `mock_sms_${Date.now()}`;

    await query(
      `UPDATE reminders SET provider_message_id = $1 WHERE id = $2`,
      [providerMessageId, reminder.id]
    );

    const res = await request(app)
      .post(`${BASE}/webhooks/messaging/mock`)
      .send({
        provider_message_id: providerMessageId,
        status: 'failed',
        error: 'Network error',
      });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('failed');

    const dbRes = await query(`SELECT status, error FROM reminders WHERE id = $1`, [reminder.id]);
    expect(dbRes.rows[0].status).toBe('failed');
    expect(dbRes.rows[0].error).toBe('Network error');
  });

  it('POST /webhooks/messaging/mock is idempotent for already-terminal status', async () => {
    // Create a reminder that's already delivered
    const csrfToken = await getCsrfToken(agentA);
    const bulkRes = await agentA
      .post(`${BASE}/reminders/bulk`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', `webhook-idem-${suffix}`)
      .send({
        channel: 'email',
        recipients: [
          { documentId: documentId, clientId: clientAId },
        ],
      });
    expect(bulkRes.status).toBe(202);

    const batchDetail = await agentA.get(`${BASE}/reminders/batches/${bulkRes.body.data.batchId}`);
    const reminder = batchDetail.body.data.reminders[0];
    const providerMessageId = `mock_email_${Date.now()}`;

    await query(
      `UPDATE reminders SET provider_message_id = $1, status = 'delivered', delivered_at = now() WHERE id = $2`,
      [providerMessageId, reminder.id]
    );

    // Send webhook again - should be idempotent
    const res = await request(app)
      .post(`${BASE}/webhooks/messaging/mock`)
      .send({
        provider_message_id: providerMessageId,
        status: 'delivered',
      });
    expect(res.status).toBe(200);
    expect(res.body.data.already_processed).toBe(true);
  });
});
