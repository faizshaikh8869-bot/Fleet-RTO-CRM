import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
import { getClient } from '../../db/pool.js';
const router = Router();
const startRenewalSchema = z.object({
    notes: z.string().max(1000).optional().nullable(),
});
const completeRenewalSchema = z.object({
    document_no: z.string().max(100).optional().nullable(),
    issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Issue date must be YYYY-MM-DD'),
    expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expiry date must be YYYY-MM-DD'),
    new_document_type_id: z.string().uuid().optional(),
    notes: z.string().max(1000).optional().nullable(),
});
const cancelRenewalSchema = z.object({
    notes: z.string().max(1000).optional().nullable(),
});
function errorResponse(code, message, status = 400) {
    return { error: { code, message } };
}
function parsePagination(req) {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const status = req.query.status || '';
    const q = req.query.q || '';
    return { page, limit, status, q };
}
// POST /documents/:id/renewals - start a renewal
router.post('/documents/:id/renewals', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = startRenewalSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const documentId = req.params.id;
    const tenantId = req.tenantId;
    const { notes } = parsed.data;
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Verify document exists and is active in this tenant
        const docResult = await client.query(`SELECT d.id, d.truck_id, d.document_type_id, d.expiry_date, d.status
       FROM truck_documents d
       WHERE d.tenant_id = $1 AND d.id = $2`, [tenantId, documentId]);
        if (docResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found in this agency' } });
        }
        const doc = docResult.rows[0];
        if (doc.status !== 'active') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Only active documents can be renewed' } });
        }
        // Check for existing open renewal
        const existingRenewal = await client.query(`SELECT id FROM renewals WHERE tenant_id = $1 AND truck_document_id = $2 AND status = 'in_progress'`, [tenantId, documentId]);
        if (existingRenewal.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: { code: 'CONFLICT', message: 'An in-progress renewal already exists for this document' } });
        }
        const result = await client.query(`INSERT INTO renewals (tenant_id, truck_document_id, status, notes, started_at)
       VALUES ($1, $2, 'in_progress', $3, now())
       RETURNING id, tenant_id, truck_document_id, status, notes, started_at, completed_at`, [tenantId, documentId, notes || null]);
        await client.query('COMMIT');
        res.status(201).json({ data: result.rows[0] });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Start renewal error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to start renewal' } });
    }
    finally {
        client.release();
    }
});
// GET /renewals - list renewals (paginated, filterable by status)
router.get('/renewals', async (req, res) => {
    try {
        const { page, limit, status, q } = parsePagination(req);
        const offset = (page - 1) * limit;
        const tenantId = req.tenantId;
        let sql = `
      SELECT r.id, r.tenant_id, r.truck_document_id, r.new_document_id, r.assigned_to,
             r.status, r.notes, r.started_at, r.completed_at,
             d.document_no, d.expiry_date, dt.code AS type_code, dt.name AS type_name,
             t.registration_no
      FROM renewals r
      JOIN truck_documents d ON d.tenant_id = r.tenant_id AND d.id = r.truck_document_id
      JOIN document_types dt ON dt.id = d.document_type_id
      JOIN trucks t ON t.tenant_id = d.tenant_id AND t.id = d.truck_id
      WHERE r.tenant_id = $1
    `;
        const params = [tenantId];
        let paramIndex = 2;
        if (status) {
            sql += ` AND r.status = $${paramIndex++}`;
            params.push(status);
        }
        if (q) {
            sql += ` AND (t.registration_no ILIKE $${paramIndex} OR dt.code ILIKE $${paramIndex} OR dt.name ILIKE $${paramIndex})`;
            params.push(`%${q}%`);
            paramIndex++;
        }
        sql += ` ORDER BY r.started_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        let countSql = `SELECT COUNT(*)::int AS total FROM renewals WHERE tenant_id = $1`;
        const countParams = [tenantId];
        let countIndex = 2;
        if (status) {
            countSql += ` AND status = $${countIndex++}`;
            countParams.push(status);
        }
        if (q) {
            countSql += ` AND (t.registration_no ILIKE $${countIndex} OR (SELECT dt2.code FROM document_types dt2 WHERE dt2.id = (SELECT document_type_id FROM truck_documents WHERE id = renewals.truck_document_id)) ILIKE $${countIndex})`;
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
        console.error('List renewals error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list renewals' } });
    }
});
// POST /renewals/:id/complete - complete a renewal (transactional)
router.post('/renewals/:id/complete', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = completeRenewalSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const renewalId = req.params.id;
    const tenantId = req.tenantId;
    const { document_no, issue_date, expiry_date, new_document_type_id, notes } = parsed.data;
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Verify renewal exists and is in_progress
        const renewalResult = await client.query(`SELECT r.id, r.truck_document_id, r.status
       FROM renewals r
       WHERE r.tenant_id = $1 AND r.id = $2`, [tenantId, renewalId]);
        if (renewalResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Renewal not found in this agency' } });
        }
        const renewal = renewalResult.rows[0];
        if (renewal.status !== 'in_progress') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Only in-progress renewals can be completed' } });
        }
        // Get the old document details
        const oldDocResult = await client.query(`SELECT d.id, d.truck_id, d.document_type_id, d.document_no, d.expiry_date
       FROM truck_documents d
       WHERE d.tenant_id = $1 AND d.id = $2`, [tenantId, renewal.truck_document_id]);
        if (oldDocResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Original document not found' } });
        }
        const oldDoc = oldDocResult.rows[0];
        // Determine new document type (default to old type)
        const newDocTypeId = new_document_type_id || oldDoc.document_type_id;
        // Verify new document type is valid
        const typeResult = await client.query(`SELECT id FROM document_types WHERE id = $1 AND (tenant_id IS NULL OR tenant_id = $2)`, [newDocTypeId, tenantId]);
        if (typeResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid document type for this agency' } });
        }
        // Create the new document
        const newDocResult = await client.query(`INSERT INTO truck_documents (tenant_id, truck_id, document_type_id, document_no, issue_date, expiry_date, status, renewed_from_id, notes)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $8)
       RETURNING id, document_type_id, document_no, issue_date, expiry_date, status, renewed_from_id, notes, created_at`, [tenantId, oldDoc.truck_id, newDocTypeId, document_no || null, issue_date, expiry_date, oldDoc.id, notes || null]);
        const newDocumentId = newDocResult.rows[0].id;
        // Mark old document as renewed
        await client.query(`UPDATE truck_documents SET status = 'renewed' WHERE tenant_id = $1 AND id = $2`, [tenantId, oldDoc.id]);
        // Close the renewal
        await client.query(`UPDATE renewals SET status = 'completed', completed_at = now(), new_document_id = $1 WHERE tenant_id = $2 AND id = $3`, [newDocumentId, tenantId, renewalId]);
        // Cancel scheduled reminders for the old document
        await client.query(`UPDATE reminders SET status = 'cancelled' WHERE tenant_id = $1 AND truck_document_id = $2 AND status IN ('scheduled', 'sent')`, [tenantId, oldDoc.id]);
        await client.query('COMMIT');
        res.json({
            data: {
                renewal_id: renewalId,
                status: 'completed',
                old_document: { id: oldDoc.id, status: 'renewed' },
                new_document: newDocResult.rows[0],
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Complete renewal error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to complete renewal' } });
    }
    finally {
        client.release();
    }
});
// POST /renewals/:id/cancel - cancel a renewal
router.post('/renewals/:id/cancel', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = cancelRenewalSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const renewalId = req.params.id;
    const tenantId = req.tenantId;
    const { notes } = parsed.data;
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        const renewalResult = await client.query(`SELECT r.id, r.status, r.truck_document_id
       FROM renewals r
       WHERE r.tenant_id = $1 AND r.id = $2`, [tenantId, renewalId]);
        if (renewalResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Renewal not found in this agency' } });
        }
        const renewal = renewalResult.rows[0];
        if (renewal.status !== 'in_progress') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Only in-progress renewals can be cancelled' } });
        }
        await client.query(`UPDATE renewals SET status = 'cancelled', completed_at = now() WHERE tenant_id = $1 AND id = $2`, [tenantId, renewalId]);
        await client.query('COMMIT');
        res.json({ data: { id: renewalId, status: 'cancelled' } });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Cancel renewal error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to cancel renewal' } });
    }
    finally {
        client.release();
    }
});
export default router;
//# sourceMappingURL=routes.js.map