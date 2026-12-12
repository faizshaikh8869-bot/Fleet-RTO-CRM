import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index.js';
import { query } from '../src/db/pool.js';

const BASE = '/api/v1';
const suffix = Date.now().toString(36);

function emailFor(base: string) {
  return `${base}+${suffix}@example.com`;
}

describe('Phase 2: Auth', () => {
  let agent: ReturnType<typeof request.agent>;
  let tenantId: string;

  beforeAll(async () => {
    agent = request.agent(app);
  });

  afterAll(async () => {
    if (tenantId) {
      await query(`DELETE FROM users WHERE tenant_id = $1`, [tenantId]);
      await query(`DELETE FROM tenants WHERE id = $1`, [tenantId]);
    }
  });

  it('GET /csrf-token returns a token', async () => {
    const res = await agent.get(`${BASE}/auth/csrf-token`);
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).toBeDefined();
  });

  it('POST /auth/register creates agency and owner', async () => {
    const res = await agent
      .post(`${BASE}/auth/register`)
      .send({
        email: emailFor('owner-a'),
        password: 'SecurePass123',
        role: 'owner',
        tenantName: 'Agency A',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.tenantId).toBeDefined();
    tenantId = res.body.data.tenantId;
    expect(res.body.data.email).toBe(emailFor('owner-a').toLowerCase());
  });

  it('POST /auth/register rejects duplicate email', async () => {
    const res = await agent
      .post(`${BASE}/auth/register`)
      .send({
        email: emailFor('owner-a'),
        password: 'SecurePass123',
        role: 'owner',
        tenantName: 'Agency A',
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('POST /auth/login rejects wrong password', async () => {
    const res = await agent
      .post(`${BASE}/auth/login`)
      .send({ email: emailFor('owner-a'), password: 'WrongPass123' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('POST /auth/login rejects unknown email with same message', async () => {
    const res = await agent
      .post(`${BASE}/auth/login`)
      .send({ email: 'nonexistent-user@example.com', password: 'AnyPassword123' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('POST /auth/login succeeds with correct password', async () => {
    const res = await agent
      .post(`${BASE}/auth/login`)
      .send({ email: emailFor('owner-a'), password: 'SecurePass123' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('owner');
    expect(res.body.data.email).toBe(emailFor('owner-a').toLowerCase());
  });

  it('GET /auth/me returns current user', async () => {
    const res = await agent.get(`${BASE}/auth/me`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(emailFor('owner-a').toLowerCase());
    expect(res.body.data.tenant_id).toBe(tenantId);
  });

  it('POST /auth/logout ends session', async () => {
    const res = await agent.post(`${BASE}/auth/logout`);
    expect(res.status).toBe(200);
    expect(res.body.data.loggedOut).toBe(true);

    const res2 = await agent.get(`${BASE}/auth/me`);
    expect(res2.status).toBe(401);
  });

  it('GET /auth/me with no cookie returns 401', async () => {
    const freshAgent = request.agent(app);
    const res = await freshAgent.get(`${BASE}/auth/me`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
