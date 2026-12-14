import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
const router = Router();
const documentTypeSchema = z.object({
    code: z.string().min(1).max(50).regex(/^[a-z_]+$/, 'Code must be lowercase letters and underscores only'),
    name: z.string().min(1).max(200),
    default_validity_months: z.number().int().min(1).max(360).optional().nullable(),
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
// GET /document-types - list global + custom types for current tenant
router.get('/', async (req, res) => {
    try {
        const { page, limit, q } = parsePagination(req);
        const offset = (page - 1) * limit;
        const tenantId = req.tenantId;
        let sql = `
      SELECT id, tenant_id, code, name, default_validity_months, created_at
      FROM document_types
      WHERE tenant_id IS NULL OR tenant_id = $1
    `;
        const params = [tenantId];
        let paramIndex = 2;
        if (q) {
            sql += ` AND (code ILIKE $${paramIndex} OR name ILIKE $${paramIndex})`;
            params.push(`%${q}%`);
            paramIndex++;
        }
        sql += ` ORDER BY tenant_id IS NULL DESC, code ASC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        const countSql = `SELECT COUNT(*)::int AS total FROM document_types WHERE tenant_id IS NULL OR tenant_id = $1`;
        const countParams = [tenantId];
        let countIndex = 2;
        if (q) {
            countSql += ` AND (code ILIKE $${countIndex} OR name ILIKE $${countIndex})`;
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
        console.error('List document types error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list document types' } });
    }
});
// POST /document-types - add a custom document type (owner only)
router.post('/', requireRole('owner'), csrfMiddleware, async (req, res) => {
    const parsed = documentTypeSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { code, name, default_validity_months } = parsed.data;
    const tenantId = req.tenantId;
    try {
        const existing = await req.db(`SELECT id FROM document_types WHERE tenant_id = $1 AND code = $2`, [tenantId, code]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: { code: 'DUPLICATE', message: 'Document type code already exists in this agency' } });
        }
        const result = await req.db(`INSERT INTO document_types (tenant_id, code, name, default_validity_months)
       VALUES ($1, $2, $3, $4)
       RETURNING id, tenant_id, code, name, default_validity_months, created_at`, [tenantId, code, name, default_validity_months || null]);
        res.status(201).json({ data: result.rows[0] });
    }
    catch (err) {
        console.error('Create document type error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create document type' } });
    }
});
export default router;
//# sourceMappingURL=routes.js.map