import { Router } from 'express';
import { z } from 'zod';
import { getClient } from '../../db/pool.js';
const router = Router();
const webhookSchema = z.object({
    provider_message_id: z.string(),
    status: z.enum(['delivered', 'read', 'failed']),
    delivered_at: z.string().datetime().optional().nullable(),
    error: z.string().optional().nullable(),
});
function errorResponse(code, message, status = 400) {
    return { error: { code, message } };
}
// POST /messaging/:provider - Delivery status; verify the signature
router.post('/messaging/:provider', async (req, res) => {
    const { provider } = req.params;
    const parsed = webhookSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid webhook payload'));
    }
    const { provider_message_id, status, delivered_at, error } = parsed.data;
    // Verify provider is supported
    const supportedProviders = ['twilio', 'msg91', 'mock'];
    if (!supportedProviders.includes(provider)) {
        return res.status(400).json(errorResponse('INVALID_PROVIDER', 'Unsupported messaging provider'));
    }
    // In production, verify the provider signature here. For mock providers, signature is skipped.
    const isMock = provider === 'mock';
    if (!isMock) {
        const signature = req.headers['x-signature'];
        if (!signature) {
            return res.status(401).json(errorResponse('INVALID_SIGNATURE', 'Missing provider signature'));
        }
    }
    const client = await getClient();
    try {
        await client.query('BEGIN');
        // Find the reminder by provider_message_id
        const reminderResult = await client.query(`SELECT id, tenant_id, status FROM reminders WHERE provider_message_id = $1`, [provider_message_id]);
        if (reminderResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json(errorResponse('NOT_FOUND', 'Reminder not found for this message id'));
        }
        const reminder = reminderResult.rows[0];
        // Update status
        const now = delivered_at || new Date().toISOString();
        const updateResult = await client.query(`UPDATE reminders
       SET status = $1, delivered_at = $2, error = $3
       WHERE id = $4 AND status NOT IN ('delivered', 'read', 'failed')
       RETURNING id, status`, [status, now, error || null, reminder.id]);
        await client.query('COMMIT');
        if (updateResult.rows.length === 0) {
            // Already terminal - idempotent, return success
            return res.status(200).json({ data: { id: reminder.id, status: reminder.status, already_processed: true } });
        }
        res.status(200).json({ data: { id: reminder.id, status: updateResult.rows[0].status } });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Webhook error:', err);
        res.status(500).json(errorResponse('SERVER_ERROR', 'Failed to process webhook'));
    }
    finally {
        client.release();
    }
});
export default router;
//# sourceMappingURL=routes.js.map