export declare function processDueReminders(): Promise<{
    processed: number;
    sent: number;
    failed: number;
    stuck: number;
}>;
export declare function startWorker(intervalMs?: number): Promise<void>;
export declare function stopWorker(): Promise<void>;
export { processDueReminders as processReminders };
//# sourceMappingURL=reminder-worker.d.ts.map