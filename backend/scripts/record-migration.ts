import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { query, closePool } from '../src/db/pool.js';

async function recordMigration() {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    
    await query(`
      INSERT INTO schema_migrations (version) VALUES ($1)
      ON CONFLICT (version) DO NOTHING
    `, ['20261211000000_002_mvp.sql']);
    
    console.log('Recorded MVP migration as applied');
  } finally {
    await closePool();
  }
}

recordMigration().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});