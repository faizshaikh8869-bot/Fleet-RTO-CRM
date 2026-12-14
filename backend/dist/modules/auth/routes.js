import { hash, verify } from 'argon2';
import { Router } from 'express';
import { z } from 'zod';
import { query, getClient } from '../../db/pool.js';
const router = Router();
const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(['owner', 'staff']).default('staff'),
    tenantName: z.string().min(1).max(100),
});
const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});
function errorResponse(code, message, status = 400) {
    return { error: { code, message } };
}
router.get('/csrf-token', (_req, res) => {
    const session = _req.session;
    if (!session.csrfToken) {
        session.csrfToken = crypto.randomUUID();
    }
    res.json({ csrfToken: session.csrfToken });
});
router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const { email, password, role, tenantName } = parsed.data;
    const client = await getClient();
    try {
        const existing = await query(`SELECT id FROM users WHERE email = $1`, [email.toLowerCase()]);
        if (existing.rows.length > 0) {
            return res.status(409).json(errorResponse('DUPLICATE', 'Email already registered'));
        }
        await client.query('BEGIN');
        try {
            const tenantResult = await client.query(`INSERT INTO tenants (name, email, status) VALUES ($1, $2, 'active') RETURNING id`, [tenantName, email.toLowerCase()]);
            const tenantId = tenantResult.rows[0].id;
            const passwordHash = await hash(password);
            await client.query(`INSERT INTO users (tenant_id, name, email, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5, true) RETURNING id, tenant_id, role, email`, [tenantId, email.split('@')[0], email.toLowerCase(), passwordHash, role]);
            await client.query('COMMIT');
            res.status(201).json({ data: { tenantId, email } });
        }
        catch (err) {
            await client.query('ROLLBACK');
            throw err;
        }
    }
    catch (err) {
        console.error('Register error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Registration failed'));
    }
    finally {
        client.release();
    }
});
router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const { email, password } = parsed.data;
    try {
        const result = await query(`SELECT u.id, u.tenant_id, u.name, u.email, u.password_hash, u.role, u.is_active
       FROM users u WHERE u.email = $1`, [email.toLowerCase()]);
        const user = result.rows[0];
        if (!user) {
            return res.status(401).json(errorResponse('INVALID_CREDENTIALS', 'Invalid email or password'));
        }
        if (!user.is_active) {
            return res.status(403).json(errorResponse('ACCOUNT_DISABLED', 'Account is deactivated'));
        }
        const valid = await verifyPassword(user.password_hash, password);
        if (!valid) {
            return res.status(401).json(errorResponse('INVALID_CREDENTIALS', 'Invalid email or password'));
        }
        req.session.user = {
            id: user.id,
            tenant_id: user.tenant_id,
            role: user.role,
            email: user.email,
        };
        res.json({ data: { id: user.id, tenant_id: user.tenant_id, role: user.role, email: user.email } });
    }
    catch (err) {
        console.error('Login error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Login failed'));
    }
});
router.post('/logout', (req, res) => {
    const user = req.session?.user;
    if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
    }
    req.session.destroy?.((err) => {
        if (err) {
            return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Logout failed' } });
        }
        res.clearCookie('rto_sid');
        res.json({ data: { loggedOut: true } });
    });
});
router.get('/me', (req, res) => {
    const user = req.session?.user;
    if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
    }
    res.json({ data: { id: user.id, tenant_id: user.tenant_id, role: user.role, email: user.email } });
});
async function verifyPassword(storedHash, supplied) {
    try {
        return await verify(storedHash, supplied);
    }
    catch {
        return false;
    }
}
export default router;
//# sourceMappingURL=routes.js.map