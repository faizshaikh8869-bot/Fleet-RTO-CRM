import { getClient } from '../db/pool.js';
const POLL_INTERVAL_MS = 30000; // 30 seconds
const STUCK_THRESHOLD_MINUTES = 60; // Flag reminders locked for over 60 min
// Mock message provider - WhatsApp first, then SMS fallback
async function sendMockMessage(channel, phone, message) {
    const messageId = `mock_${channel}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    // Simulate: WhatsApp succeeds 90% of the time, SMS 95%
    const successRate = channel === 'whatsapp' ? 0.9 : 0.95;
    const success = Math.random() < successRate;
    return { success, providerMessageId: messageId };
}
function buildMessage(typeName, documentNo, vehicleNumber, expiryDate, daysLeft) {
    return `Reminder: Your ${typeName} (${documentNo || 'N/A'}) for vehicle ${vehicleNumber} expires on ${expiryDate} (${daysLeft} days left). Please renew to avoid penalties.`;
}
export async function processDueReminders() {
    const client = await getClient();
    let processed = 0;
    let sent = 0;
    let failed = 0;
    let stuck = 0;
    try {
        await client.query('BEGIN');
        // Flag stuck reminders (locked for too long, still scheduled)
        await client.query(`UPDATE reminders
       SET status = 'failed', error = 'stuck_locked'
       WHERE status = 'scheduled'
         AND locked_at IS NOT NULL
         AND locked_at < now() - interval '$1 minutes'`, [STUCK_THRESHOLD_MINUTES]);
        // Claim due reminders with FOR UPDATE SKIP LOCKED
        const claimResult = await client.query(`SELECT r.id, r.tenant_id, r.truck_document_id, r.client_id, r.channel, r.batch_id,
              c.phone AS client_phone, c.consent_given, c.opted_out_at,
              d.status AS doc_status, dt.code AS type_code, dt.name AS type_name,
              d.document_no, d.expiry_date,
              tr.registration_no AS vehicle_number
       FROM reminders r
       JOIN clients c ON c.tenant_id = r.tenant_id AND c.id = r.client_id
       JOIN truck_documents d ON d.tenant_id = r.tenant_id AND d.id = r.truck_document_id
       JOIN document_types dt ON dt.id = d.document_type_id
       JOIN trucks tr ON tr.tenant_id = d.tenant_id AND tr.id = d.truck_id
       WHERE r.status = 'scheduled'
         AND r.scheduled_for <= now()
         AND d.status = 'active'
         AND c.consent_given = true
         AND c.opted_out_at IS NULL
       ORDER BY r.scheduled_for ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 100`, []);
        await client.query('COMMIT');
        if (claimResult.rows.length === 0) {
            return { processed: 0, sent: 0, failed: 0, stuck: 0 };
        }
        processed = claimResult.rows.length;
        // Process each claimed reminder
        for (const row of claimResult.rows) {
            const claimClient = await getClient();
            try {
                await claimClient.query('BEGIN');
                await claimClient.query(`SELECT set_config('app.tenant_id', $1, true)`, [row.tenant_id]);
                // Re-verify consent and document status just before sending (double-check)
                const verifyResult = await claimClient.query(`SELECT c.consent_given, c.opted_out_at, d.status
           FROM clients c
           JOIN truck_documents d ON d.tenant_id = c.tenant_id AND d.id = $1
           WHERE c.tenant_id = $2 AND c.id = $3`, [row.truck_document_id, row.tenant_id, row.client_id]);
                let shouldSend = true;
                let sendChannel = row.channel;
                let sendMessage = null;
                if (verifyResult.rows.length === 0 || !verifyResult.rows[0].consent_given || verifyResult.rows[0].opted_out_at) {
                    shouldSend = false;
                }
                else if (verifyResult.rows[0].doc_status !== 'active') {
                    shouldSend = false;
                }
                if (shouldSend) {
                    const daysLeft = Math.ceil((new Date(row.expiry_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                    sendMessage = buildMessage(row.type_name, row.document_no, row.vehicle_number, row.expiry_date, daysLeft);
                    // Try WhatsApp first, then SMS fallback
                    let sendResult;
                    if (sendChannel === 'whatsapp') {
                        sendResult = await sendMockMessage('whatsapp', row.client_phone, sendMessage);
                        if (!sendResult.success) {
                            // Fallback to SMS
                            const smsResult = await sendMockMessage('sms', row.client_phone, sendMessage);
                            if (smsResult.success) {
                                sendChannel = 'sms';
                                sendResult = smsResult;
                            }
                            else {
                                sendResult = { success: false, providerMessageId: null };
                            }
                        }
                    }
                    else {
                        sendResult = await sendMockMessage(sendChannel, row.client_phone, sendMessage);
                    }
                    if (sendResult.success) {
                        await claimClient.query(`UPDATE reminders
               SET status = 'sent', channel = $1, provider_message_id = $2, sent_at = now(),
                   message = $3, locked_at = now()
               WHERE id = $4`, [sendChannel, sendResult.providerMessageId, sendMessage, row.id]);
                        sent++;
                    }
                    else {
                        await claimClient.query(`UPDATE reminders
               SET status = 'failed', error = 'provider_error', locked_at = now()
               WHERE id = $1`, [row.id]);
                        failed++;
                    }
                }
                else {
                    // Consent or doc status changed - skip
                    await claimClient.query(`UPDATE reminders
             SET status = 'skipped', error = 'consent_or_doc_invalid', locked_at = now()
             WHERE id = $1`, [row.id]);
                    failed++; // Count as not-sent
                }
                await claimClient.query('COMMIT');
            }
            catch (err) {
                await claimClient.query('ROLLBACK');
                console.error(`Error processing reminder ${row.id}:`, err);
                failed++;
            }
            finally {
                claimClient.release();
            }
        }
        return { processed, sent, failed, stuck };
    }
    catch (err) {
        console.error('Worker batch error:', err);
        return { processed, sent, failed, stuck };
    }
    finally {
        client.release();
    }
}
let workerInterval = null;
let isRunning = false;
export async function startWorker(intervalMs = POLL_INTERVAL_MS) {
    if (workerInterval) {
        clearInterval(workerInterval);
    }
    async function tick() {
        if (isRunning)
            return;
        isRunning = true;
        try {
            const result = await processDueReminders();
            if (result.processed > 0) {
                console.log(`Worker: processed ${result.processed}, sent ${result.sent}, failed ${result.failed}, stuck ${result.stuck}`);
            }
        }
        catch (err) {
            console.error('Worker tick error:', err);
        }
        finally {
            isRunning = false;
        }
    }
    // Run immediately once
    await tick();
    workerInterval = setInterval(tick, intervalMs);
    console.log(`Reminder worker started with ${intervalMs}ms interval`);
}
export async function stopWorker() {
    if (workerInterval) {
        clearInterval(workerInterval);
        workerInterval = null;
    }
}
export { processDueReminders as processReminders };
//# sourceMappingURL=reminder-worker.js.map