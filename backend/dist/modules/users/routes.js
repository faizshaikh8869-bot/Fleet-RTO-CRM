import { hash } from 'argon2';
import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
const router = Router();
const createUserSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(['owner', 'staff']).default('staff'),
});
const updateUserSchema = z.object({
    role: z.enum(['owner', 'staff']).optional(),
    is_active: z.boolean().optional(),
});
function errorResponse(code, message, status = 400) {
    return res => res.status(status).json({ error: { code, message } });
}
// List users in current tenant
router.get('/', async (req, res) => {
    try {
        const result = await req.db(`SELECT id, name, email, role, is_active, created_at FROM users WHERE tenant_id = $1 ORDER BY created_at DESC`, [req.tenantId]);
        res.json({ data: result.rows, meta: { page: 1, total: result.rows.length } });
    }
    catch (err) {
        console.error('List users error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list users' } });
    }
});
// Create a staff user (owner only)
router.post('/', requireRole('owner'), csrfMiddleware, async (req, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { email, password, role } = parsed.data;
    try {
        const existing = await req.db(`SELECT id FROM users WHERE tenant_id = $1 AND email = $2`, [req.tenantId, email.toLowerCase()]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: { code: 'DUPLICATE', message: 'Email already exists in this agency' } });
        }
        const passwordHash = await hash(password);
        const result = await req.db(`INSERT INTO users (tenant_id, name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5, true) RETURNING id, name, email, role, is_active`, [req.tenantId, email.split('@')[0], email.toLowerCase(), passwordHash, role]);
        res.status(201).json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Create user error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create user' } });
    }
});
// Update user role or deactivate (owner only)
router.patch('/:id', requireRole('owner'), csrfMiddleware, async (req, res) => {
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { role, is_active } = parsed.data;
    const userId = req.params.id;
    // Prevent demoting or deactivating the last active owner in the tenant
    const ownerCountResult = await req.db(`SELECT COUNT(*)::int AS cnt FROM users WHERE tenant_id = $1 AND role = 'owner' AND is_active = true`, [req.tenantId]);
    const activeOwnerCount = ownerCountResult.rows[0].cnt;
    const targetUserResult = await req.db(`SELECT role, is_active FROM users WHERE tenant_id = $1 AND id = $2`, [req.tenantId, userId]);
    if (targetUserResult.rows.length > 0) {
        const targetUser = targetUserResult.rows[0];
        const isLastOwner = targetUser.role === 'owner' && activeOwnerCount <= 1;
        const willBeDemoted = role === 'staff';
        const willBeDeactivated = is_active === false;
        if (isLastOwner && (willBeDemoted || willBeDeactivated)) {
            return res.status(400).json({ error: { code: 'LAST_OWNER', message: 'Cannot demote or deactivate the last owner' } });
        }
    }
    const updates = [];
    const values = [];
    let paramIndex = 1;
    if (role !== undefined) {
        updates.push(`role = $${paramIndex++}`);
        values.push(role);
    }
    if (is_active !== undefined) {
        updates.push(`is_active = $${paramIndex++}`);
        values.push(is_active);
    }
    if (updates.length === 0) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'No fields to update' } });
    }
    values.push(req.tenantId, userId);
    try {
        const result = await req.db(`UPDATE users SET ${updates.join(', ')} WHERE tenant_id = $${paramIndex++} AND id = $${paramIndex}
       RETURNING id, name, email, role, is_active`, values);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found in this agency' } });
        }
        res.json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Update user error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to update user' } });
    }
});
export default router;
//# sourceMappingURL=routes.js.map