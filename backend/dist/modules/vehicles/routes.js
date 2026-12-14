import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
import { getClient } from '../../db/pool.js';
const router = Router();
function normalizeRegNo(regNo) {
    return regNo.replace(/[^A-Z0-9]/g, '').toUpperCase();
}
const vehicleSchema = z.object({
    registration_no: z.string().min(1).max(50),
    make: z.string().max(100).optional().nullable(),
    model: z.string().max(100).optional().nullable(),
    vehicle_type: z.string().max(100).optional().nullable(),
    is_commercial: z.boolean().default(true),
    owners: z.array(z.object({
        clientId: z.string().uuid(),
        isPrimary: z.boolean().default(false),
    })).min(1, 'At least one owner is required'),
});
const updateVehicleSchema = z.object({
    make: z.string().max(100).optional().nullable(),
    model: z.string().max(100).optional().nullable(),
    vehicle_type: z.string().max(100).optional().nullable(),
    is_commercial: z.boolean().optional(),
    is_active: z.boolean().optional(),
});
const replaceOwnersSchema = z.object({
    owners: z.array(z.object({
        clientId: z.string().uuid(),
        isPrimary: z.boolean().default(false),
    })).min(1, 'At least one owner is required'),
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
// GET /vehicles - list vehicles (paginated, searchable, with owners)
router.get('/', async (req, res) => {
    try {
        const { page, limit, q } = parsePagination(req);
        const offset = (page - 1) * limit;
        const tenantId = req.tenantId;
        let sql = `
      SELECT t.id, t.registration_no, t.registration_norm, t.make, t.model, t.vehicle_type,
             t.is_commercial, t.is_active, t.created_at,
             c.id AS client_id, c.name AS owner_name, c.phone AS owner_phone, vo.is_primary
      FROM trucks t
      LEFT JOIN vehicle_owners vo ON vo.tenant_id = t.tenant_id AND vo.truck_id = t.id
      LEFT JOIN clients c ON c.tenant_id = t.tenant_id AND c.id = vo.client_id
      WHERE t.tenant_id = $1
    `;
        const params = [tenantId];
        let paramIndex = 2;
        if (q) {
            sql += ` AND (t.registration_no ILIKE $${paramIndex} OR t.make ILIKE $${paramIndex} OR t.model ILIKE $${paramIndex} OR c.name ILIKE $${paramIndex})`;
            params.push(`%${q}%`);
            paramIndex++;
        }
        sql += ` ORDER BY t.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        const countSql = `SELECT COUNT(DISTINCT t.id)::int AS total FROM trucks t WHERE t.tenant_id = $1`;
        const countParams = [tenantId];
        let countIndex = 2;
        if (q) {
            countSql += ` AND (t.registration_no ILIKE $${countIndex} OR t.make ILIKE $${countIndex} OR t.model ILIKE $${countIndex})`;
            countParams.push(`%${q}%`);
        }
        const [rowsResult, countResult] = await Promise.all([
            req.db(sql, params),
            req.db(countSql, countParams),
        ]);
        // Group rows by vehicle, aggregating owners
        const vehicleMap = new Map();
        for (const row of rowsResult.rows) {
            const vid = row.id;
            if (!vehicleMap.has(vid)) {
                vehicleMap.set(vid, {
                    id: row.id,
                    registration_no: row.registration_no,
                    registration_norm: row.registration_norm,
                    make: row.make,
                    model: row.model,
                    vehicle_type: row.vehicle_type,
                    is_commercial: row.is_commercial,
                    is_active: row.is_active,
                    created_at: row.created_at,
                    owners: [],
                });
            }
            const v = vehicleMap.get(vid);
            if (row.client_id) {
                v.owners.push({
                    clientId: row.client_id,
                    name: row.owner_name,
                    phone: row.owner_phone,
                    isPrimary: row.is_primary,
                });
            }
        }
        res.json({
            data: Array.from(vehicleMap.values()),
            meta: { page, limit, total: countResult.rows[0].total },
        });
    }
    catch (err) {
        console.error('List vehicles error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to list vehicles', 500));
    }
});
// POST /vehicles - create vehicle with owners (transaction)
router.post('/', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = vehicleSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const { registration_no, make, model, vehicle_type, is_commercial, owners } = parsed.data;
    const tenantId = req.tenantId;
    const registrationNorm = normalizeRegNo(registration_no);
    // Exactly one primary owner
    const primaryCount = owners.filter(o => o.isPrimary).length;
    if (primaryCount !== 1) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Exactly one primary owner is required'));
    }
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Check registration uniqueness (normalized)
        const existing = await client.query(`SELECT id FROM trucks WHERE tenant_id = $1 AND registration_norm = $2`, [tenantId, registrationNorm]);
        if (existing.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json(errorResponse('DUPLICATE', 'Vehicle with this registration number already exists'));
        }
        // Verify all clients belong to this tenant
        for (const owner of owners) {
            const clientCheck = await client.query(`SELECT id FROM clients WHERE tenant_id = $1 AND id = $2 AND is_active = true`, [tenantId, owner.clientId]);
            if (clientCheck.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(400).json(errorResponse('VALIDATION_ERROR', `Client ${owner.clientId} not found or not active in this agency`));
            }
        }
        // Insert vehicle
        const vehicleResult = await client.query(`INSERT INTO trucks (tenant_id, registration_no, registration_norm, make, model, vehicle_type, is_commercial, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true)
       RETURNING id, registration_no, registration_norm, make, model, vehicle_type, is_commercial, is_active, created_at`, [tenantId, registration_no, registrationNorm, make || null, model || null, vehicle_type || null, is_commercial]);
        const vehicleId = vehicleResult.rows[0].id;
        // Insert owners
        for (const owner of owners) {
            await client.query(`INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary)
         VALUES ($1, $2, $3, $4)`, [tenantId, vehicleId, owner.clientId, owner.isPrimary]);
        }
        await client.query('COMMIT');
        // Fetch owners for response
        const ownersResult = await client.query(`SELECT vo.client_id, c.name, c.phone, vo.is_primary
       FROM vehicle_owners vo
       JOIN clients c ON c.tenant_id = vo.tenant_id AND c.id = vo.client_id
       WHERE vo.tenant_id = $1 AND vo.truck_id = $2`, [tenantId, vehicleId]);
        res.status(201).json({
            data: {
                ...vehicleResult.rows[0],
                owners: ownersResult.rows.map(o => ({
                    clientId: o.client_id,
                    name: o.name,
                    phone: o.phone,
                    isPrimary: o.is_primary,
                })),
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Create vehicle error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to create vehicle', 500));
    }
    finally {
        client.release();
    }
});
// GET /vehicles/:regNo - view vehicle with owners and documents
router.get('/:regNo', async (req, res) => {
    const registrationNorm = normalizeRegNo(req.params.regNo);
    const tenantId = req.tenantId;
    try {
        const vehicleResult = await req.db(`SELECT id, registration_no, registration_norm, make, model, vehicle_type,
              is_commercial, is_active, created_at
       FROM trucks WHERE tenant_id = $1 AND registration_norm = $2`, [tenantId, registrationNorm]);
        if (vehicleResult.rows.length === 0) {
            return res.status(404).json(errorResponse('NOT_FOUND', 'Vehicle not found in this agency', 404));
        }
        const vehicle = vehicleResult.rows[0];
        const ownersResult = await req.db(`SELECT vo.client_id, c.name, c.phone, vo.is_primary
       FROM vehicle_owners vo
       JOIN clients c ON c.tenant_id = vo.tenant_id AND c.id = vo.client_id
       WHERE vo.tenant_id = $1 AND vo.truck_id = $2
       ORDER BY vo.is_primary DESC, c.name`, [tenantId, vehicle.id]);
        const docsResult = await req.db(`SELECT d.id, d.document_type_id, dt.code AS type_code, dt.name AS type_name,
              d.document_no, d.issue_date, d.expiry_date, d.status, d.renewed_from_id, d.file_url, d.notes, d.created_at
       FROM truck_documents d
       JOIN document_types dt ON dt.id = d.document_type_id
       WHERE d.tenant_id = $1 AND d.truck_id = $2
       ORDER BY d.created_at DESC`, [tenantId, vehicle.id]);
        res.json({
            data: {
                ...vehicle,
                owners: ownersResult.rows.map(o => ({
                    clientId: o.client_id,
                    name: o.name,
                    phone: o.phone,
                    isPrimary: o.is_primary,
                })),
                documents: docsResult.rows,
            },
        });
    }
    catch (err) {
        console.error('Get vehicle error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to get vehicle', 500));
    }
});
// PATCH /vehicles/:regNo - update vehicle
router.patch('/:regNo', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = updateVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const registrationNorm = normalizeRegNo(req.params.regNo);
    const tenantId = req.tenantId;
    const { make, model, vehicle_type, is_commercial, is_active } = parsed.data;
    const updates = [];
    const values = [];
    let paramIndex = 1;
    if (make !== undefined) {
        updates.push(`make = $${paramIndex++}`);
        values.push(make);
    }
    if (model !== undefined) {
        updates.push(`model = $${paramIndex++}`);
        values.push(model);
    }
    if (vehicle_type !== undefined) {
        updates.push(`vehicle_type = $${paramIndex++}`);
        values.push(vehicle_type);
    }
    if (is_commercial !== undefined) {
        updates.push(`is_commercial = $${paramIndex++}`);
        values.push(is_commercial);
    }
    if (is_active !== undefined) {
        updates.push(`is_active = $${paramIndex++}`);
        values.push(is_active);
    }
    if (updates.length === 0) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'No fields to update'));
    }
    values.push(tenantId, registrationNorm);
    try {
        const result = await req.db(`UPDATE trucks SET ${updates.join(', ')} WHERE tenant_id = $${paramIndex++} AND registration_norm = $${paramIndex}
       RETURNING id, registration_no, registration_norm, make, model, vehicle_type, is_commercial, is_active, created_at`, values);
        if (result.rows.length === 0) {
            return res.status(404).json(errorResponse('NOT_FOUND', 'Vehicle not found in this agency', 404));
        }
        res.json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Update vehicle error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to update vehicle', 500));
    }
});
// DELETE /vehicles/:regNo - deactivate vehicle (soft delete)
router.delete('/:regNo', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const registrationNorm = normalizeRegNo(req.params.regNo);
    const tenantId = req.tenantId;
    try {
        const result = await req.db(`UPDATE trucks SET is_active = false WHERE tenant_id = $1 AND registration_norm = $2
       RETURNING id, registration_no, is_active`, [tenantId, registrationNorm]);
        if (result.rows.length === 0) {
            return res.status(404).json(errorResponse('NOT_FOUND', 'Vehicle not found in this agency', 404));
        }
        res.json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Deactivate vehicle error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to deactivate vehicle', 500));
    }
});
// PUT /vehicles/:regNo/owners - replace owners; exactly one primary
router.put('/:regNo/owners', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = replaceOwnersSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid input'));
    }
    const { owners } = parsed.data;
    const registrationNorm = normalizeRegNo(req.params.regNo);
    const tenantId = req.tenantId;
    const primaryCount = owners.filter(o => o.isPrimary).length;
    if (primaryCount !== 1) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Exactly one primary owner is required'));
    }
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Get vehicle ID
        const vehicleResult = await client.query(`SELECT id FROM trucks WHERE tenant_id = $1 AND registration_norm = $2`, [tenantId, registrationNorm]);
        if (vehicleResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json(errorResponse('NOT_FOUND', 'Vehicle not found in this agency', 404));
        }
        const vehicleId = vehicleResult.rows[0].id;
        // Verify all clients belong to this tenant and are active
        for (const owner of owners) {
            const clientCheck = await client.query(`SELECT id FROM clients WHERE tenant_id = $1 AND id = $2 AND is_active = true`, [tenantId, owner.clientId]);
            if (clientCheck.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(400).json(errorResponse('VALIDATION_ERROR', `Client ${owner.clientId} not found or not active in this agency`));
            }
        }
        // Replace owners
        await client.query(`DELETE FROM vehicle_owners WHERE tenant_id = $1 AND truck_id = $2`, [tenantId, vehicleId]);
        for (const owner of owners) {
            await client.query(`INSERT INTO vehicle_owners (tenant_id, truck_id, client_id, is_primary)
         VALUES ($1, $2, $3, $4)`, [tenantId, vehicleId, owner.clientId, owner.isPrimary]);
        }
        await client.query('COMMIT');
        const ownersResult = await client.query(`SELECT vo.client_id, c.name, c.phone, vo.is_primary
       FROM vehicle_owners vo
       JOIN clients c ON c.tenant_id = vo.tenant_id AND c.id = vo.client_id
       WHERE vo.tenant_id = $1 AND vo.truck_id = $2
       ORDER BY vo.is_primary DESC, c.name`, [tenantId, vehicleId]);
        res.json({
            data: {
                owners: ownersResult.rows.map(o => ({
                    clientId: o.client_id,
                    name: o.name,
                    phone: o.phone,
                    isPrimary: o.is_primary,
                })),
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Replace owners error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to replace owners', 500));
    }
    finally {
        client.release();
    }
});
export default router;
//# sourceMappingURL=routes.js.map