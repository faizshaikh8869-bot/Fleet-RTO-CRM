import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
import { getClient } from '../../db/pool.js';
const router = Router();
function normalizeRegNo(regNo) {
    return regNo.replace(/[^A-Z0-9]/g, '').toUpperCase();
}
const documentSchema = z.object({
    document_type_id: z.string().uuid(),
    document_no: z.string().max(100).optional().nullable(),
    issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Issue date must be YYYY-MM-DD'),
    expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expiry date must be YYYY-MM-DD'),
    notes: z.string().max(1000).optional().nullable(),
    file_url: z.string().max(500).optional().nullable(),
});
const updateDocumentSchema = z.object({
    document_no: z.string().max(100).optional().nullable(),
    issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: z.string().max(1000).optional().nullable(),
    file_url: z.string().max(500).optional().nullable(),
    status: z.enum(['active', 'renewed']).optional(),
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
// GET /vehicles/:regNo/documents - list documents for a vehicle
router.get('/vehicles/:regNo/documents', async (req, res) => {
    try {
        const { page, limit, q } = parsePagination(req);
        const offset = (page - 1) * limit;
        const registrationNorm = normalizeRegNo(req.params.regNo);
        const tenantId = req.tenantId;
        // Verify vehicle exists in this tenant
        const vehicleResult = await req.db(`SELECT id FROM trucks WHERE tenant_id = $1 AND registration_norm = $2`, [tenantId, registrationNorm]);
        if (vehicleResult.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Vehicle not found in this agency' } });
        }
        const vehicleId = vehicleResult.rows[0].id;
        let sql = `
      SELECT d.id, d.document_type_id, dt.code AS type_code, dt.name AS type_name,
             d.document_no, d.issue_date, d.expiry_date, d.status, d.renewed_from_id,
             d.file_url, d.notes, d.created_at
      FROM truck_documents d
      JOIN document_types dt ON dt.id = d.document_type_id
      WHERE d.tenant_id = $1 AND d.truck_id = $2
    `;
        const params = [tenantId, vehicleId];
        let paramIndex = 3;
        if (q) {
            sql += ` AND (dt.code ILIKE $${paramIndex} OR dt.name ILIKE $${paramIndex} OR d.document_no ILIKE $${paramIndex})`;
            params.push(`%${q}%`);
            paramIndex++;
        }
        sql += ` ORDER BY d.expiry_date DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        let countSql = `SELECT COUNT(*)::int AS total FROM truck_documents WHERE tenant_id = $1 AND truck_id = $2`;
        const countParams = [tenantId, vehicleId];
        let countIndex = 3;
        if (q) {
            countSql += ` AND (dt.code ILIKE $${countIndex} OR dt.name ILIKE $${countIndex} OR d.document_no ILIKE $${countIndex})`;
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
        console.error('List documents error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list documents' } });
    }
});
// POST /vehicles/:regNo/documents - add a document to a vehicle
router.post('/vehicles/:regNo/documents', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = documentSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { document_type_id, document_no, issue_date, expiry_date, notes, file_url } = parsed.data;
    const registrationNorm = normalizeRegNo(req.params.regNo);
    const tenantId = req.tenantId;
    const pgClient = await getClient();
    try {
        await pgClient.query('BEGIN');
        await pgClient.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Verify vehicle exists in this tenant
        const vehicleResult = await pgClient.query(`SELECT id FROM trucks WHERE tenant_id = $1 AND registration_norm = $2`, [tenantId, registrationNorm]);
        if (vehicleResult.rows.length === 0) {
            await pgClient.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Vehicle not found in this agency' } });
        }
        const vehicleId = vehicleResult.rows[0].id;
        // Verify document type is valid for this tenant (global or own)
        const typeResult = await pgClient.query(`SELECT id FROM document_types WHERE id = $1 AND (tenant_id IS NULL OR tenant_id = $2)`, [document_type_id, tenantId]);
        if (typeResult.rows.length === 0) {
            await pgClient.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid document type for this agency' } });
        }
        const result = await pgClient.query(`INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, document_no, issue_date, expiry_date, status, notes, file_url)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $8)
       RETURNING id, document_type_id, document_no, issue_date, expiry_date, status, renewed_from_id, file_url, notes, created_at`, [tenantId, vehicleId, document_type_id, document_no || null, issue_date, expiry_date, notes || null, file_url || null]);
        await pgClient.query('COMMIT');
        res.status(201).json({ data: result.rows[0] });
    }
    catch (err) {
        await pgClient.query('ROLLBACK');
        console.error('Create document error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create document' } });
    }
    finally {
        pgClient.release();
    }
});
// GET /vehicles/:regNo/documents/:typeCode - current document and history
router.get('/vehicles/:regNo/documents/:typeCode', async (req, res) => {
    try {
        const registrationNorm = normalizeRegNo(req.params.regNo);
        const typeCode = req.params.typeCode;
        const tenantId = req.tenantId;
        const vehicleResult = await req.db(`SELECT id FROM trucks WHERE tenant_id = $1 AND registration_norm = $2`, [tenantId, registrationNorm]);
        if (vehicleResult.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Vehicle not found in this agency' } });
        }
        const vehicleId = vehicleResult.rows[0].id;
        // Verify document type exists and is accessible
        const typeResult = await req.db(`SELECT id FROM document_types WHERE code = $1 AND (tenant_id IS NULL OR tenant_id = $2)`, [typeCode, tenantId]);
        if (typeResult.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document type not found in this agency' } });
        }
        const documentTypeId = typeResult.rows[0].id;
        // Get all documents of this type for this vehicle (history), newest first
        const docsResult = await req.db(`SELECT d.id, d.document_type_id, dt.code AS type_code, dt.name AS type_name,
              d.document_no, d.issue_date, d.expiry_date, d.status, d.renewed_from_id,
              d.file_url, d.notes, d.created_at
       FROM truck_documents d
       JOIN document_types dt ON dt.id = d.document_type_id
       WHERE d.tenant_id = $1 AND d.truck_id = $2 AND d.document_type_id = $3
       ORDER BY d.created_at DESC`, [tenantId, vehicleId, documentTypeId]);
        if (docsResult.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No documents of this type for this vehicle' } });
        }
        res.json({
            data: {
                vehicle_id: vehicleId,
                registration_norm: registrationNorm,
                type_code: typeCode,
                current: docsResult.rows[0],
                history: docsResult.rows,
            },
        });
    }
    catch (err) {
        console.error('Get document history error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to get document history' } });
    }
});
// PATCH /documents/:id - correct details
router.patch('/documents/:id', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = updateDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const documentId = req.params.id;
    const tenantId = req.tenantId;
    const { document_no, issue_date, expiry_date, notes, file_url, status } = parsed.data;
    const updates = [];
    const values = [];
    let paramIndex = 1;
    if (document_no !== undefined) {
        updates.push(`document_no = $${paramIndex++}`);
        values.push(document_no);
    }
    if (issue_date !== undefined) {
        updates.push(`issue_date = $${paramIndex++}`);
        values.push(issue_date);
    }
    if (expiry_date !== undefined) {
        updates.push(`expiry_date = $${paramIndex++}`);
        values.push(expiry_date);
    }
    if (notes !== undefined) {
        updates.push(`notes = $${paramIndex++}`);
        values.push(notes);
    }
    if (file_url !== undefined) {
        updates.push(`file_url = $${paramIndex++}`);
        values.push(file_url);
    }
    if (status !== undefined) {
        updates.push(`status = $${paramIndex++}`);
        values.push(status);
    }
    if (updates.length === 0) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'No fields to update' } });
    }
    values.push(tenantId, documentId);
    try {
        const result = await req.db(`UPDATE truck_documents SET ${updates.join(', ')} WHERE tenant_id = $${paramIndex++} AND id = $${paramIndex}
       RETURNING id, document_type_id, document_no, issue_date, expiry_date, status, renewed_from_id, file_url, notes, created_at`, values);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found in this agency' } });
        }
        res.json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Update document error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to update document' } });
    }
});
export default router;
//# sourceMappingURL=routes.js.map