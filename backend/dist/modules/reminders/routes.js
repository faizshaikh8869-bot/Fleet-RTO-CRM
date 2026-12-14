import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
import { getClient } from '../../db/pool.js';
const router = Router();
const bulkPreviewSchema = z.object({
    channel: z.enum(['whatsapp', 'sms', 'email']),
    recipients: z.array(z.object({
        documentId: z.string().uuid(),
        clientId: z.string().uuid(),
    })).max(100, 'Maximum 100 recipients per bulk send'),
});
const bulkSendSchema = z.object({
    channel: z.enum(['whatsapp', 'sms', 'email']),
    recipients: z.array(z.object({
        documentId: z.string().uuid(),
        clientId: z.string().uuid(),
    })).max(100, 'Maximum 100 recipients per bulk send'),
});
const retrySchema = z.object({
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
// Mock message providers - returns a fake message id
async function sendMockMessage(channel, phone, email, message) {
    const messageId = `mock_${channel}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    // Simulate success for all mock sends
    return { success: true, providerMessageId: messageId };
}
// POST /reminders/bulk/preview - Show who will receive and who is skipped, with reasons
router.post('/reminders/bulk/preview', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = bulkPreviewSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { channel, recipients } = parsed.data;
    const tenantId = req.tenantId;
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        const willReceive = [];
        const skipped = [];
        for (const recipient of recipients) {
            // Verify document exists and is active
            const docResult = await client.query(`SELECT d.id, d.status, d.expiry_date, dt.name AS type_name, tr.registration_no
         FROM truck_documents d
         JOIN document_types dt ON dt.id = d.document_type_id
         JOIN trucks tr ON tr.tenant_id = d.tenant_id AND tr.id = d.truck_id
         WHERE d.tenant_id = $1 AND d.id = $2`, [tenantId, recipient.documentId]);
            if (docResult.rows.length === 0) {
                skipped.push({
                    documentId: recipient.documentId,
                    clientId: recipient.clientId,
                    reason: 'document_not_found',
                });
                continue;
            }
            const doc = docResult.rows[0];
            if (doc.status !== 'active') {
                skipped.push({
                    documentId: recipient.documentId,
                    clientId: recipient.clientId,
                    reason: 'document_not_active',
                });
                continue;
            }
            // Verify client exists and check consent/opt-out
            const clientResult = await client.query(`SELECT c.id, c.name, c.phone, c.consent_given, c.opted_out_at
         FROM clients c
         WHERE c.tenant_id = $1 AND c.id = $2`, [tenantId, recipient.clientId]);
            if (clientResult.rows.length === 0) {
                skipped.push({
                    documentId: recipient.documentId,
                    clientId: recipient.clientId,
                    reason: 'client_not_found',
                });
                continue;
            }
            const clientInfo = clientResult.rows[0];
            if (!clientInfo.consent_given) {
                skipped.push({
                    documentId: recipient.documentId,
                    clientId: recipient.clientId,
                    reason: 'no_consent',
                });
                continue;
            }
            if (clientInfo.opted_out_at) {
                skipped.push({
                    documentId: recipient.documentId,
                    clientId: recipient.clientId,
                    reason: 'opted_out',
                });
                continue;
            }
            // Check channel contact availability
            const contact = channel === 'email' ? clientInfo.phone || null : clientInfo.phone;
            if (!contact) {
                skipped.push({
                    documentId: recipient.documentId,
                    clientId: recipient.clientId,
                    reason: 'no_contact_for_channel',
                });
                continue;
            }
            willReceive.push({
                documentId: recipient.documentId,
                clientId: recipient.clientId,
                clientName: clientInfo.name,
                documentType: doc.type_name,
                vehicleNumber: doc.registration_no,
                channel,
                contact: channel === 'email' ? clientInfo.phone : clientInfo.phone,
            });
        }
        await client.query('COMMIT');
        res.json({
            data: {
                total: recipients.length,
                will_receive: willReceive.length,
                skipped: skipped.length,
                will_receive_list: willReceive,
                skipped_list: skipped,
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Bulk preview error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to preview bulk reminders' } });
    }
    finally {
        client.release();
    }
});
// POST /reminders/bulk - Queue up to 100; needs Idempotency-Key header; returns 202
router.post('/reminders/bulk', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
        return res.status(400).json({ error: { code: 'MISSING_IDEMPOTENCY_KEY', message: 'Idempotency-Key header is required' } });
    }
    const parsed = bulkSendSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { channel, recipients } = parsed.data;
    const tenantId = req.tenantId;
    const createdBy = req.user.id;
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Check idempotency - if this key was already used, return the existing batch
        const existingBatch = await client.query(`SELECT id, created_at FROM reminder_batches WHERE tenant_id = $1 AND idempotency_key = $2`, [tenantId, idempotencyKey]);
        if (existingBatch.rows.length > 0) {
            await client.query('COMMIT');
            return res.status(202).json({
                data: {
                    batchId: existingBatch.rows[0].id,
                    status: 'queued',
                    idempotent_replay: true,
                    message: 'Batch already exists for this idempotency key',
                },
            });
        }
        // Create the batch
        const batchResult = await client.query(`INSERT INTO reminder_batches (tenant_id, created_by, idempotency_key)
       VALUES ($1, $2, $3)
       RETURNING id, created_at`, [tenantId, createdBy, idempotencyKey]);
        const batchId = batchResult.rows[0].id;
        let queued = 0;
        let skipped = 0;
        for (const recipient of recipients) {
            // Verify document exists and is active
            const docResult = await client.query(`SELECT d.id, d.status
         FROM truck_documents d
         WHERE d.tenant_id = $1 AND d.id = $2`, [tenantId, recipient.documentId]);
            if (docResult.rows.length === 0 || docResult.rows[0].status !== 'active') {
                skipped++;
                continue;
            }
            // Verify client consent
            const clientResult = await client.query(`SELECT c.id, c.consent_given, c.opted_out_at
         FROM clients c
         WHERE c.tenant_id = $1 AND c.id = $2`, [tenantId, recipient.clientId]);
            if (clientResult.rows.length === 0 || !clientResult.rows[0].consent_given || clientResult.rows[0].opted_out_at) {
                skipped++;
                continue;
            }
            // Insert reminder row (scheduled)
            await client.query(`INSERT INTO reminders (tenant_id, truck_document_id, client_id, days_before, scheduled_for, status, channel, batch_id, created_at)
         VALUES ($1, $2, $3, NULL, now(), 'scheduled', $4, $5, now())`, [tenantId, recipient.documentId, recipient.clientId, channel, batchId]);
            queued++;
        }
        await client.query('COMMIT');
        res.status(202).json({
            data: {
                batchId,
                status: 'queued',
                queued,
                skipped,
                idempotent_replay: false,
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Bulk send error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to queue bulk reminders' } });
    }
    finally {
        client.release();
    }
});
// GET /reminders/batches/:id - Counts and each result
router.get('/reminders/batches/:id', async (req, res) => {
    try {
        const batchId = req.params.id;
        const tenantId = req.tenantId;
        const batchResult = await req.db(`SELECT id, tenant_id, created_by, idempotency_key, created_at
       FROM reminder_batches
       WHERE id = $1 AND tenant_id = $2`, [batchId, tenantId]);
        if (batchResult.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Batch not found' } });
        }
        const remindersResult = await req.db(`SELECT r.id, r.truck_document_id, r.client_id, r.status, r.channel, r.message,
              r.sent_at, r.delivered_at, r.error, r.provider_message_id, r.created_at,
              c.name AS client_name, c.phone AS client_phone,
              dt.code AS type_code, dt.name AS type_name,
              tr.registration_no AS vehicle_number
       FROM reminders r
       LEFT JOIN clients c ON c.tenant_id = r.tenant_id AND c.id = r.client_id
       LEFT JOIN truck_documents d ON d.tenant_id = r.tenant_id AND d.id = r.truck_document_id
       LEFT JOIN document_types dt ON dt.id = d.document_type_id
       LEFT JOIN trucks tr ON tr.tenant_id = d.tenant_id AND tr.id = d.truck_id
       WHERE r.tenant_id = $1 AND r.batch_id = $2
       ORDER BY r.created_at DESC`, [tenantId, batchId]);
        const counts = {};
        for (const r of remindersResult.rows) {
            counts[r.status] = (counts[r.status] || 0) + 1;
        }
        res.json({
            data: {
                batch: batchResult.rows[0],
                counts,
                reminders: remindersResult.rows,
            },
        });
    }
    catch (err) {
        console.error('Get batch error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to get batch' } });
    }
});
// GET /reminders - History
router.get('/reminders', async (req, res) => {
    try {
        const { page, limit, status, q } = parsePagination(req);
        const offset = (page - 1) * limit;
        const tenantId = req.tenantId;
        let sql = `
      SELECT r.id, r.batch_id, r.truck_document_id, r.client_id, r.status, r.channel,
             r.message, r.sent_at, r.delivered_at, r.error, r.provider_message_id, r.created_at,
             c.name AS client_name, c.phone AS client_phone,
             dt.code AS type_code, tr.registration_no AS vehicle_number
      FROM reminders r
      LEFT JOIN clients c ON c.tenant_id = r.tenant_id AND c.id = r.client_id
      LEFT JOIN truck_documents d ON d.tenant_id = r.tenant_id AND d.id = r.truck_document_id
      LEFT JOIN document_types dt ON dt.id = d.document_type_id
      LEFT JOIN trucks tr ON tr.tenant_id = d.tenant_id AND tr.id = d.truck_id
      WHERE r.tenant_id = $1
    `;
        const params = [tenantId];
        let paramIndex = 2;
        if (status) {
            sql += ` AND r.status = $${paramIndex++}`;
            params.push(status);
        }
        if (q) {
            sql += ` AND (c.name ILIKE $${paramIndex} OR dt.code ILIKE $${paramIndex} OR tr.registration_no ILIKE $${paramIndex})`;
            params.push(`%${q}%`);
            paramIndex++;
        }
        sql += ` ORDER BY r.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);
        let countSql = `SELECT COUNT(*)::int AS total FROM reminders WHERE tenant_id = $1`;
        const countParams = [tenantId];
        let countIndex = 2;
        if (status) {
            countSql += ` AND r.status = $${countIndex++}`;
            countParams.push(status);
        }
        if (q) {
            countSql += ` AND (c.name ILIKE $${countIndex} OR dt.code ILIKE $${countIndex} OR tr.registration_no ILIKE $${countIndex})`;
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
        console.error('List reminders error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list reminders' } });
    }
});
// POST /reminders/:id/retry - Retry a failed one as a new record
router.post('/reminders/:id/retry', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = retrySchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const reminderId = req.params.id;
    const tenantId = req.tenantId;
    const client = await getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Verify reminder exists, is in this tenant, and is failed
        const reminderResult = await client.query(`SELECT r.id, r.truck_document_id, r.client_id, r.channel, r.batch_id, r.status
       FROM reminders r
       WHERE r.tenant_id = $1 AND r.id = $2`, [tenantId, reminderId]);
        if (reminderResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reminder not found' } });
        }
        const reminder = reminderResult.rows[0];
        if (reminder.status !== 'failed') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Only failed reminders can be retried' } });
        }
        // Create a new reminder record as a retry
        const retryResult = await client.query(`INSERT INTO reminders (tenant_id, truck_document_id, client_id, days_before, scheduled_for, status, channel, batch_id, created_at)
       VALUES ($1, $2, $3, NULL, now(), 'scheduled', $4, $5, now())
       RETURNING id, status, channel, created_at`, [tenantId, reminder.truck_document_id, reminder.client_id, reminder.channel, reminder.batch_id]);
        await client.query('COMMIT');
        res.status(201).json({
            data: {
                id: retryResult.rows[0].id,
                status: retryResult.rows[0].status,
                channel: retryResult.rows[0].channel,
                retried_from: reminderId,
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Retry reminder error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to retry reminder' } });
    }
    finally {
        client.release();
    }
});
export default router;
//# sourceMappingURL=routes.js.map