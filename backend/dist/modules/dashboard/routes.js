import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
const router = Router();
const sendAlertSchema = z.object({
    clientId: z.string().uuid(),
    channel: z.enum(['whatsapp', 'sms', 'email']),
    message: z.string().max(2000).optional().nullable(),
});
function errorResponse(code, message, status = 400) {
    return { error: { code, message } };
}
function bucketForDaysLeft(daysLeft) {
    if (daysLeft <= 0)
        return 'expired';
    if (daysLeft <= 7)
        return '7';
    if (daysLeft <= 15)
        return '15';
    if (daysLeft <= 30)
        return '30';
    return 'future';
}
// GET /dashboard/summary - All dashboard counts
router.get('/dashboard/summary', async (req, res) => {
    try {
        const tenantId = req.tenantId;
        const [clientsResult, vehiclesResult, docsResult, renewalsResult, remindersResult] = await Promise.all([
            req.db(`SELECT COUNT(*)::int AS total FROM clients WHERE tenant_id = $1`, [tenantId]),
            req.db(`SELECT COUNT(*)::int AS total FROM trucks WHERE tenant_id = $1`, [tenantId]),
            req.db(`SELECT COUNT(*)::int AS total FROM truck_documents WHERE tenant_id = $1 AND status = 'active'`, [tenantId]),
            req.db(`SELECT COUNT(*)::int AS total FROM renewals WHERE tenant_id = $1 AND status = 'in_progress'`, [tenantId]),
            req.db(`SELECT COUNT(*)::int AS total FROM reminders WHERE tenant_id = $1 AND status = 'failed'`, [tenantId]),
        ]);
        // Expiry range counts using tenant timezone
        const expiryResult = await req.db(`SELECT
         SUM(CASE WHEN (d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date <= 0 THEN 1 ELSE 0 END) AS expired_today,
         SUM(CASE WHEN (d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date BETWEEN 1 AND 7 THEN 1 ELSE 0 END) AS bucket_1_7,
         SUM(CASE WHEN (d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date BETWEEN 8 AND 15 THEN 1 ELSE 0 END) AS bucket_8_15,
         SUM(CASE WHEN (d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date BETWEEN 16 AND 30 THEN 1 ELSE 0 END) AS bucket_16_30
       FROM truck_documents d
       JOIN tenants t ON t.id = d.tenant_id
       WHERE d.tenant_id = $1 AND d.status = 'active'`, [tenantId]);
        const expiry = expiryResult.rows[0];
        res.json({
            data: {
                total_clients: clientsResult.rows[0].total,
                total_vehicles: vehiclesResult.rows[0].total,
                total_active_documents: docsResult.rows[0].total,
                renewals_in_progress: renewalsResult.rows[0].total,
                failed_reminders: remindersResult.rows[0].total,
                expiry: {
                    expired_and_today: parseInt(expiry.expired_today, 10) || 0,
                    '1_to_7': parseInt(expiry.bucket_1_7, 10) || 0,
                    '8_to_15': parseInt(expiry.bucket_8_15, 10) || 0,
                    '16_to_30': parseInt(expiry.bucket_16_30, 10) || 0,
                },
            },
        });
    }
    catch (err) {
        console.error('Dashboard summary error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to get dashboard summary' } });
    }
});
// GET /alerts?bucket=expired,7,15,30 - Expiring documents grouped by range
router.get('/alerts', async (req, res) => {
    try {
        const tenantId = req.tenantId;
        const bucketParam = req.query.bucket || 'expired,7,15,30';
        const requestedBuckets = bucketParam.split(',').map(b => b.trim()).filter(Boolean);
        // Build bucket filter
        const bucketConditions = [];
        if (requestedBuckets.includes('expired')) {
            bucketConditions.push(`(d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date <= 0`);
        }
        if (requestedBuckets.includes('7')) {
            bucketConditions.push(`(d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date BETWEEN 1 AND 7`);
        }
        if (requestedBuckets.includes('15')) {
            bucketConditions.push(`(d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date BETWEEN 8 AND 15`);
        }
        if (requestedBuckets.includes('30')) {
            bucketConditions.push(`(d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date BETWEEN 16 AND 30`);
        }
        if (bucketConditions.length === 0) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid bucket parameter' } });
        }
        const sql = `
      SELECT
        d.id AS document_id,
        d.document_no,
        dt.code AS type_code,
        dt.name AS type_name,
        tr.registration_no AS vehicle_number,
        d.expiry_date,
        ((d.expiry_date AT TIME ZONE t.timezone)::date - (now() AT TIME ZONE t.timezone)::date) AS days_left,
        c.id AS client_id,
        c.name AS client_name,
        c.phone AS client_phone,
        c.consent_given,
        c.opted_out_at,
        vo.is_primary,
        r.id AS last_reminder_id,
        r.channel AS last_channel,
        r.sent_at AS last_sent_at,
        r.status AS last_reminder_status
      FROM truck_documents d
      JOIN tenants t ON t.id = d.tenant_id
      JOIN document_types dt ON dt.id = d.document_type_id
      JOIN trucks tr ON tr.tenant_id = d.tenant_id AND tr.id = d.truck_id
      LEFT JOIN vehicle_owners vo ON vo.tenant_id = tr.tenant_id AND vo.truck_id = tr.id AND vo.is_primary = true
      LEFT JOIN clients c ON c.tenant_id = tr.tenant_id AND c.id = vo.client_id
      LEFT JOIN LATERAL (
        SELECT id, channel, sent_at, status
        FROM reminders r2
        WHERE r2.tenant_id = d.tenant_id AND r2.truck_document_id = d.id
        ORDER BY r2.created_at DESC
        LIMIT 1
      ) r ON true
      WHERE d.tenant_id = $1 AND d.status = 'active'
        AND (${bucketConditions.join(' OR ')})
      ORDER BY days_left ASC, d.expiry_date ASC
    `;
        const result = await req.db(sql, [tenantId]);
        // Group by bucket
        const grouped = {};
        for (const bucket of requestedBuckets) {
            grouped[bucket] = [];
        }
        for (const row of result.rows) {
            const daysLeft = Number(row.days_left);
            const bucket = bucketForDaysLeft(daysLeft);
            if (grouped[bucket]) {
                grouped[bucket].push({
                    documentId: row.document_id,
                    documentName: row.type_name,
                    vehicleNumber: row.registration_no,
                    expiryDate: row.expiry_date,
                    daysLeft,
                    owners: row.client_id ? [{
                            clientId: row.client_id,
                            name: row.client_name,
                            phone: row.client_phone,
                            isPrimary: row.is_primary,
                            consent_given: row.consent_given,
                            opted_out_at: row.opted_out_at,
                        }] : [],
                    lastAlert: row.last_reminder_id ? {
                        channel: row.last_channel,
                        sentAt: row.last_sent_at,
                        status: row.last_reminder_status,
                    } : null,
                });
            }
        }
        res.json({
            data: grouped,
        });
    }
    catch (err) {
        console.error('Alerts error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to get alerts' } });
    }
});
// GET /documents/:id/alert-preview - Owners, contacts and prefilled message
router.get('/documents/:id/alert-preview', async (req, res) => {
    try {
        const documentId = req.params.id;
        const tenantId = req.tenantId;
        const docResult = await req.db(`SELECT d.id, d.document_type_id, dt.code AS type_code, dt.name AS type_name,
              d.document_no, d.expiry_date, d.status,
              tr.registration_no AS vehicle_number, tr.id AS truck_id
       FROM truck_documents d
       JOIN document_types dt ON dt.id = d.document_type_id
       JOIN trucks tr ON tr.tenant_id = d.tenant_id AND tr.id = d.truck_id
       WHERE d.tenant_id = $1 AND d.id = $2`, [tenantId, documentId]);
        if (docResult.rows.length === 0) {
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found in this agency' } });
        }
        const doc = docResult.rows[0];
        // Get primary owner
        const ownerResult = await req.db(`SELECT c.id AS client_id, c.name, c.phone, c.consent_given, c.opted_out_at, vo.is_primary
       FROM vehicle_owners vo
       JOIN clients c ON c.tenant_id = vo.tenant_id AND c.id = vo.client_id
       WHERE vo.tenant_id = $1 AND vo.truck_id = $2 AND vo.is_primary = true`, [tenantId, doc.truck_id]);
        const daysLeft = Number((new Date(doc.expiry_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
        // Prefilled message depends on channel
        const prefilledMessage = `Reminder: Your ${doc.type_name} (${doc.document_no || 'N/A'}) for vehicle ${doc.vehicle_number} expires on ${doc.expiry_date} (${daysLeft} days left). Please renew to avoid penalties.`;
        res.json({
            data: {
                document: {
                    id: doc.id,
                    type_code: doc.type_code,
                    type_name: doc.type_name,
                    document_no: doc.document_no,
                    expiry_date: doc.expiry_date,
                    vehicle_number: doc.vehicle_number,
                    days_left: daysLeft,
                },
                owners: ownerResult.rows.map(o => ({
                    clientId: o.client_id,
                    name: o.name,
                    phone: o.phone,
                    isPrimary: o.is_primary,
                    consent_given: o.consent_given,
                    opted_out_at: o.opted_out_at,
                    can_send: o.consent_given && !o.opted_out_at,
                })),
                prefilled_message: prefilledMessage,
            },
        });
    }
    catch (err) {
        console.error('Alert preview error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to get alert preview' } });
    }
});
// POST /documents/:id/alerts - Send one alert: clientId, channel, message (email only for free text)
router.post('/documents/:id/alerts', requireRole('owner', 'staff'), csrfMiddleware, async (req, res) => {
    const parsed = sendAlertSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const documentId = req.params.id;
    const tenantId = req.tenantId;
    const { clientId, channel, message } = parsed.data;
    const client = await (await import('../../db/pool.js')).getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Verify document exists and is active
        const docResult = await client.query(`SELECT d.id, d.expiry_date, d.status, dt.name AS type_name, dt.code AS type_code
       FROM truck_documents d
       JOIN document_types dt ON dt.id = d.document_type_id
       WHERE d.tenant_id = $1 AND d.id = $2`, [tenantId, documentId]);
        if (docResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found in this agency' } });
        }
        const doc = docResult.rows[0];
        // Verify client exists in this tenant
        const clientResult = await client.query(`SELECT c.id, c.name, c.phone, c.consent_given, c.opted_out_at
       FROM clients c
       WHERE c.tenant_id = $1 AND c.id = $2`, [tenantId, clientId]);
        if (clientResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Client not found in this agency' } });
        }
        const clientInfo = clientResult.rows[0];
        // Check consent and opt-out
        if (!clientInfo.consent_given) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Client has not given consent' } });
        }
        if (clientInfo.opted_out_at) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Client has opted out' } });
        }
        // Email is the only channel allowing free text; SMS/WhatsApp use templates
        let finalMessage = message;
        if (channel !== 'email' && message) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Free text message is only allowed for email channel' } });
        }
        // Create reminder record
        const reminderResult = await client.query(`INSERT INTO reminders (tenant_id, truck_document_id, client_id, days_before, scheduled_for, status, channel, message, created_at)
       VALUES ($1, $2, $3, 0, now(), 'sent', $4, $5, now())
       RETURNING id, status, channel, sent_at`, [tenantId, documentId, clientId, channel, finalMessage || null]);
        await client.query('COMMIT');
        res.status(201).json({
            data: {
                id: reminderResult.rows[0].id,
                status: reminderResult.rows[0].status,
                channel: reminderResult.rows[0].channel,
                sent_at: reminderResult.rows[0].sent_at,
                client: {
                    id: clientInfo.id,
                    name: clientInfo.name,
                    phone: clientInfo.phone,
                },
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Send alert error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to send alert' } });
    }
    finally {
        client.release();
    }
});
export default router;
//# sourceMappingURL=routes.js.map