import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
const router = Router();
const clientSchema = z.object({
    name: z.string().min(1).max(200),
    phone: z.string().regex(/^\+[1-9][0-9]{1,14}$/, 'Phone must be E.164, e.g. +919876543210'),
    consent_given: z.boolean().default(false),
    company_name: z.string().max(200).optional().nullable(),
    email: z.string().email().max(200).optional().nullable(),
    opted_out_at: z.string().datetime().optional().nullable(),
});
const updateClientSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    phone: z.string().regex(/^\+[1-9][0-9]{1,14}$/).optional(),
    consent_given: z.boolean().optional(),
    company_name: z.string().max(200).optional().nullable(),
    email: z.string().email().max(200).optional().nullable(),
    is_active: z.boolean().optional(),
    opted_out_at: z.string().datetime().optional().nullable(),
});
function errorResponse(code, message, status = 400) {
    return { error: { code, message } };
}
function parsePagination(req) {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const q = req.query.q || '';
    return { page, limit, q };
}
// GET /clients - list clients (paginated, searchable)
router.get('/', async (req, res) => {
    try {
        const { page, limit, q } = parsePagination(req);
        const offset = (page - 1) * limit;
        const tenantId = req.tenantId;
        let sql = `
      SELECT id, name, phone, consent_given, opted_out_at, company_name, email, is_active, created_at
      FROM clients
      WHERE tenant_id = $1
    `;
        const params = [tenantId];
        let paramIndex = 2;
        if (q) {
            sql += ` AND (name ILIKE $${paramIndex} OR phone ILIKE $${paramIndex} OR company_name ILIKE $${paramIndex} OR email ILIKE $${paramIndex})`;
            params.push(`%${q}%`);
            paramIndex++;
        }
        sql += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        const countSql = `
      SELECT COUNT(*)::int AS total FROM clients WHERE tenant_id = $1
    `;
        const countParams = [tenantId];
        let countIndex = 2;
        if (q) {
            countSql += ` AND (name ILIKE $${countIndex} OR phone ILIKE $${countIndex} OR company_name ILIKE $${countIndex} OR email ILIKE $${countIndex})`;
            countParams.push(`%${q}%`);
        }
        const [dataResult, countResult] = await Promise.all([
            req.db(sql, params),
            req.db(countSql, countParams),
        ]);
        res.json({
            data: dataResult.rows,
            meta: { page, limit, total: countResult.rows[0].total },
        });
    }
    catch (err) {
        console.error('List clients error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to list clients', 500));
    }
});
// POST /clients - create a client
router.post('/', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = clientSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const { name, phone, consent_given, company_name, email, opted_out_at } = parsed.data;
    const tenantId = req.tenantId;
    try {
        const existing = await req.db(`SELECT id FROM clients WHERE tenant_id = $1 AND phone = $2`, [tenantId, phone]);
        if (existing.rows.length > 0) {
            return res.status(409).json(errorResponse('DUPLICATE', 'Client with this phone already exists'));
        }
        const result = await req.db(`INSERT INTO clients (tenant_id, name, phone, consent_given, company_name, email, opted_out_at, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true)
       RETURNING id, name, phone, consent_given, opted_out_at, company_name, email, is_active, created_at`, [tenantId, name, phone, consent_given, company_name || null, email || null, opted_out_at || null]);
        res.status(201).json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Create client error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to create client', 500));
    }
});
// GET /clients/:id - view client with vehicles
router.get('/:id', async (req, res) => {
    const clientId = req.params.id;
    const tenantId = req.tenantId;
    try {
        const clientResult = await req.db(`SELECT id, name, phone, consent_given, opted_out_at, company_name, email, is_active, created_at
       FROM clients WHERE tenant_id = $1 AND id = $2`, [tenantId, clientId]);
        if (clientResult.rows.length === 0) {
            return res.status(404).json(errorResponse('NOT_FOUND', 'Client not found in this agency', 404));
        }
        const vehiclesResult = await req.db(`SELECT t.id, t.registration_no, t.registration_norm, t.make, t.model, t.vehicle_type,
              t.is_commercial, t.is_active, t.created_at
       FROM trucks t
       JOIN vehicle_owners vo ON vo.tenant_id = t.tenant_id AND vo.truck_id = t.id
       WHERE t.tenant_id = $1 AND vo.client_id = $2
       ORDER BY t.created_at DESC`, [tenantId, clientId]);
        res.json({
            data: {
                ...clientResult.rows[0],
                vehicles: vehiclesResult.rows,
            },
        });
    }
    catch (err) {
        console.error('Get client error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to get client', 500));
    }
});
// PATCH /clients/:id - update client (deactivate, edit)
router.patch('/:id', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = updateClientSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const clientId = req.params.id;
    const tenantId = req.tenantId;
    const { name, phone, consent_given, company_name, email, is_active, opted_out_at } = parsed.data;
    const updates = [];
    const values = [];
    let paramIndex = 1;
    if (name !== undefined) {
        updates.push(`name = $${paramIndex++}`);
        values.push(name);
    }
    if (phone !== undefined) {
        updates.push(`phone = $${paramIndex++}`);
        values.push(phone);
    }
    if (consent_given !== undefined) {
        updates.push(`consent_given = $${paramIndex++}`);
        values.push(consent_given);
    }
    if (company_name !== undefined) {
        updates.push(`company_name = $${paramIndex++}`);
        values.push(company_name);
    }
    if (email !== undefined) {
        updates.push(`email = $${paramIndex++}`);
        values.push(email);
    }
    if (is_active !== undefined) {
        updates.push(`is_active = $${paramIndex++}`);
        values.push(is_active);
    }
    if (opted_out_at !== undefined) {
        updates.push(`opted_out_at = $${paramIndex++}`);
        values.push(opted_out_at);
    }
    if (updates.length === 0) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'No fields to update'));
    }
    values.push(tenantId, clientId);
    try {
        const result = await req.db(`UPDATE clients SET ${updates.join(', ')} WHERE tenant_id = $${paramIndex++} AND id = $${paramIndex}
       RETURNING id, name, phone, consent_given, opted_out_at, company_name, email, is_active, created_at`, values);
        if (result.rows.length === 0) {
            return res.status(404).json(errorResponse('NOT_FOUND', 'Client not found in this agency', 404));
        }
        res.json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Update client error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to update client', 500));
    }
});
// DELETE /clients/:id - deactivate client (soft delete)
router.delete('/:id', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const clientId = req.params.id;
    const tenantId = req.tenantId;
    try {
        const result = await req.db(`UPDATE clients SET is_active = false WHERE tenant_id = $1 AND id = $2
       RETURNING id, name, is_active`, [tenantId, clientId]);
        if (result.rows.length === 0) {
            return res.status(404).json(errorResponse('NOT_FOUND', 'Client not found in this agency', 404));
        }
        res.json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Deactivate client error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to deactivate client', 500));
    }
});
export default router;
//# sourceMappingURL=routes.js.map