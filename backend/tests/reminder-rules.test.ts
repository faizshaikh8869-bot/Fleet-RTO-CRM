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

describe('Phase 5: Reminder Rules', () => {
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
    await query(`DELETE FROM reminder_rules WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('GET /reminder-rules returns empty for new tenant', async () => {
    const res = await agentA.get(`${BASE}/reminder-rules`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('PUT /reminder-rules sets rules (owner)', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .put(`${BASE}/reminder-rules`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        rules: [
          { days_before: 7, is_active: true },
          { days_before: 15, is_active: true },
          { days_before: 30, is_active: false },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data.find((r: any) => r.days_before === 7).is_active).toBe(true);
    expect(res.body.data.find((r: any) => r.days_before === 15).is_active).toBe(true);
    expect(res.body.data.find((r: any) => r.days_before === 30).is_active).toBe(false);
  });

  it('PUT /reminder-rules rejects duplicate days_before', async () => {
    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .put(`${BASE}/reminder-rules`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        rules: [
          { days_before: 7, is_active: true },
          { days_before: 7, is_active: true },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /reminder-rules returns the set rules', async () => {
    const res = await agentA.get(`${BASE}/reminder-rules`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(3);
    const days = res.body.data.map((r: any) => r.days_before).sort((a: number, b: number) => a - b);
    expect(days).toEqual([7, 15, 30]);
  });

  it('PUT /reminder-rules requires owner role (staff gets 403)', async () => {
    // Register and login as staff
    const staffRes = await agentA
      .post(`${BASE}/users`)
      .set('X-CSRF-Token', await getCsrfToken(agentA))
      .send({ email: emailFor('staff-rr'), password: 'StaffPass123', role: 'staff' });
    expect(staffRes.status).toBe(201);

    await agentA.post(`${BASE}/auth/logout`);
    await agentA.post(`${BASE}/auth/login`).send({ email: emailFor('staff-rr'), password: 'StaffPass123' });

    const csrfToken = await getCsrfToken(agentA);
    const res = await agentA
      .put(`${BASE}/reminder-rules`)
      .set('X-CSRF-Token', csrfToken)
      .send({ rules: [{ days_before: 3, is_active: true }] });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    // Re-login as owner
    await agentA.post(`${BASE}/auth/logout`);
    await agentA.post(`${BASE}/auth/login`).send({ email: emailFor('owner-a'), password: 'SecurePass123' });
  });

  it('Agency B cannot see Agency A reminder rules (cross-tenant)', async () => {
    const resB = await agentB.get(`${BASE}/reminder-rules`);
    expect(resB.status).toBe(200);
    expect(resB.body.data).toEqual([]);
  });

  it('PUT /reminder-rules requires authentication', async () => {
    const freshAgent = request.agent(app);
    const res = await freshAgent.put(`${BASE}/reminder-rules`).send({ rules: [] });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
