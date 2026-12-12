import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index.js';
import { query } from '../src/db/pool.js';

const BASE = '/api/v1';
const suffix = Date.now().toString(36);

function emailFor(base: string) {
  return `${base}+${suffix}@example.com`;
}

describe('Phase 2: Users and Tenant Isolation', () => {
  let agentA: ReturnType<typeof request.agent>;
  let agentB: ReturnType<typeof request.agent>;
  let tenantAId: string;
  let tenantBId: string;
  let staffUserId: string;
  let ownerAUserId: string;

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

    // Login as Agency A owner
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

    // Login as Agency B owner
    await agentB.post(`${BASE}/auth/login`).send({
      email: emailFor('owner-b'),
      password: 'SecurePass123',
    });
  });

  afterAll(async () => {
    await query(`DELETE FROM users WHERE tenant_id IN ($1, $2)`, [tenantAId, tenantBId]);
    await query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [tenantAId, tenantBId]);
  });

  it('GET /users as owner lists users in own tenant', async () => {
    const res = await agentA.get(`${BASE}/users`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1); // just the owner
    expect(res.body.data[0].email).toBe(emailFor('owner-a').toLowerCase());
    expect(res.body.data[0].role).toBe('owner');
    ownerAUserId = res.body.data[0].id;
  });

  it('POST /users creates staff user (owner only)', async () => {
    const csrfRes = await agentA.get(`${BASE}/auth/csrf-token`);
    const csrfToken = csrfRes.body.csrfToken;

    const res = await agentA
      .post(`${BASE}/users`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: emailFor('staff-a'),
        password: 'StaffPass123',
        role: 'staff',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('staff');
    expect(res.body.data.email).toBe(emailFor('staff-a').toLowerCase());
    staffUserId = res.body.data.id;
  });

  it('GET /users lists all users in tenant after adding staff', async () => {
    const res = await agentA.get(`${BASE}/users`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    const emails = res.body.data.map(u => u.email).sort();
    expect(emails).toEqual([emailFor('owner-a'), emailFor('staff-a')].map(e => e.toLowerCase()).sort());
  });

  it('PATCH /users/:id updates role (owner only)', async () => {
    const csrfRes = await agentA.get(`${BASE}/auth/csrf-token`);
    const csrfToken = csrfRes.body.csrfToken;

    const res = await agentA
      .patch(`${BASE}/users/${staffUserId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ role: 'owner' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('owner');
  });

  it('Staff user cannot create another user (403)', async () => {
    // Create a dedicated staff user who stays 'staff'
    const csrfRes1 = await agentA.get(`${BASE}/auth/csrf-token`);
    const csrfToken1 = csrfRes1.body.csrfToken;
    await agentA
      .post(`${BASE}/users`)
      .set('X-CSRF-Token', csrfToken1)
      .send({
        email: emailFor('staff-c'),
        password: 'StaffPass123',
        role: 'staff',
      });

    // Login as that staff user
    await agentA.post(`${BASE}/auth/logout`);
    await agentA.post(`${BASE}/auth/login`).send({
      email: emailFor('staff-c'),
      password: 'StaffPass123',
    });

    const csrfRes = await agentA.get(`${BASE}/auth/csrf-token`);
    const csrfToken = csrfRes.body.csrfToken;

    const res = await agentA
      .post(`${BASE}/users`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: emailFor('staff-d'),
        password: 'StaffPass123',
        role: 'staff',
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    // Re-login as owner for subsequent tests
    await agentA.post(`${BASE}/auth/logout`);
    await agentA.post(`${BASE}/auth/login`).send({
      email: emailFor('owner-a'),
      password: 'SecurePass123',
    });
  });

  it('PATCH /users/:id deactivates user', async () => {
    const csrfRes = await agentA.get(`${BASE}/auth/csrf-token`);
    const csrfToken = csrfRes.body.csrfToken;

    const res = await agentA
      .patch(`${BASE}/users/${staffUserId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ is_active: false });
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(false);
  });

  it('Agency B cannot see Agency A users (tenant isolation)', async () => {
    const res = await agentB.get(`${BASE}/users`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1); // only Agency B's owner
    expect(res.body.data[0].email).toBe(emailFor('owner-b').toLowerCase());
    const emails = res.body.data.map(u => u.email);
    expect(emails).not.toContain(emailFor('owner-a').toLowerCase());
    expect(emails).not.toContain(emailFor('staff-a').toLowerCase());
  });

  it('Agency B cannot access Agency A user by ID (404)', async () => {
    const csrfRes = await agentB.get(`${BASE}/auth/csrf-token`);
    const csrfToken = csrfRes.body.csrfToken;

    const res = await agentB
      .patch(`${BASE}/users/${staffUserId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ is_active: false });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('POST /auth/login rejects wrong password', async () => {
    const res = await agentA
      .post(`${BASE}/auth/login`)
      .send({ email: emailFor('owner-a'), password: 'WrongPass' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Deactivated user cookie stops working', async () => {
    // Create a staff user and log in as them with a fresh agent
    const csrfRes1 = await agentA.get(`${BASE}/auth/csrf-token`);
    await agentA
      .post(`${BASE}/users`)
      .set('X-CSRF-Token', csrfRes1.body.csrfToken)
      .send({
        email: emailFor('staff-e'),
        password: 'StaffPass123',
        role: 'staff',
      });

    const staffAgent = request.agent(app);
    await staffAgent.post(`${BASE}/auth/login`).send({
      email: emailFor('staff-e'),
      password: 'StaffPass123',
    });

    // Staff can access /users while active
    let res = await staffAgent.get(`${BASE}/users`);
    expect(res.status).toBe(200);

    // Owner deactivates the staff user
    const csrfRes2 = await agentA.get(`${BASE}/auth/csrf-token`);
    const staffUserResult = await agentA.get(`${BASE}/users`);
    const staffE = staffUserResult.body.data.find(
      (u: any) => u.email === emailFor('staff-e').toLowerCase()
    );
    await agentA
      .patch(`${BASE}/users/${staffE.id}`)
      .set('X-CSRF-Token', csrfRes2.body.csrfToken)
      .send({ is_active: false });

    // Staff's old cookie should now be rejected
    res = await staffAgent.get(`${BASE}/users`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('Last owner cannot be demoted', async () => {
    const csrfRes = await agentA.get(`${BASE}/auth/csrf-token`);
    const res = await agentA
      .patch(`${BASE}/users/${ownerAUserId}`)
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({ role: 'staff' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('LAST_OWNER');
  });

  it('Last owner cannot be deactivated', async () => {
    const csrfRes = await agentA.get(`${BASE}/auth/csrf-token`);
    const res = await agentA
      .patch(`${BASE}/users/${ownerAUserId}`)
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({ is_active: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('LAST_OWNER');
  });
});
