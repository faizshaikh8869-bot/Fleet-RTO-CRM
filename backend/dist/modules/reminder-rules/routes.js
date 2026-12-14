import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth.js';
import { csrfMiddleware } from '../../middleware/csrf.js';
const router = Router();
const reminderRuleSchema = z.object({
    days_before: z.number().int().min(1).max(365),
    is_active: z.boolean().default(true),
});
const updateReminderRulesSchema = z.object({
    rules: z.array(z.object({
        days_before: z.number().int().min(1).max(365),
        is_active: z.boolean().default(true),
    })),
});
function errorResponse(code, message, status = 400) {
    return { error: { code, message } };
}
// GET /reminder-rules - list reminder rules for current tenant
router.get('/reminder-rules', async (req, res) => {
    try {
        const tenantId = req.tenantId;
        const result = await req.db(`SELECT id, days_before, is_active
       FROM reminder_rules
       WHERE tenant_id = $1
       ORDER BY days_before ASC`, [tenantId]);
        res.json({ data: result.rows });
    }
    catch (err) {
        console.error('List reminder rules error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list reminder rules' } });
    }
});
// PUT /reminder-rules - replace reminder rules (owner only)
router.put('/reminder-rules', requireRole('owner'), csrfMiddleware, async (req, res) => {
    const parsed = updateReminderRulesSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } });
    }
    const { rules } = parsed.data;
    const tenantId = req.tenantId;
    // Validate no duplicate days_before
    const daysSet = new Set();
    for (const rule of rules) {
        if (daysSet.has(rule.days_before)) {
            return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Duplicate days_before value' } });
        }
        daysSet.add(rule.days_before);
    }
    const client = await (await import('../../db/pool.js')).getClient();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
        // Delete existing rules
        await client.query(`DELETE FROM reminder_rules WHERE tenant_id = $1`, [tenantId]);
        // Insert new rules
        for (const rule of rules) {
            await client.query(`INSERT INTO reminder_rules (tenant_id, days_before, is_active)
         VALUES ($1, $2, $3)`, [tenantId, rule.days_before, rule.is_active]);
        }
        await client.query('COMMIT');
        // Return the new rules
        const result = await req.db(`SELECT id, days_before, is_active
       FROM reminder_rules
       WHERE tenant_id = $1
       ORDER BY days_before ASC`, [tenantId]);
        res.json({ data: result.rows });
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Update reminder rules error:', err);
        res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to update reminder rules' } });
    }
    finally {
        client.release();
    }
});
export default router;
//# sourceMappingURL=routes.js.map