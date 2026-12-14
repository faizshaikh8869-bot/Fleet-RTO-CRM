import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { query, closePool } from '../src/db/pool.js';
import { assertAllowedTestDb } from './db-guard.js';

assertAllowedTestDb();

const args = process.argv.slice(2);
if (!args.includes('--yes')) {
  throw new Error(
    'Refusing to run without --yes. Re-run as: tsx scripts/reset-test-db.ts --yes'
  );
}

async function reset() {
  await query('BEGIN');
  try {
    // 1. Drop and recreate public schema
    await query(`DROP SCHEMA public CASCADE`);
    await query(`CREATE SCHEMA public`);

    // 2. Restore Supabase standard grants on public
    await query(`GRANT USAGE ON SCHEMA public TO postgres`);
    await query(`GRANT USAGE ON SCHEMA public TO anon`);
    await query(`GRANT USAGE ON SCHEMA public TO authenticated`);
    await query(`GRANT USAGE ON SCHEMA public TO service_role`);
    await query(`GRANT ALL PRIVILEGES ON SCHEMA public TO postgres`);
    await query(`GRANT ALL PRIVILEGES ON SCHEMA public TO service_role`);

    await query('COMMIT');
    console.log('✓ Test database reset complete');
  } catch (error) {
    await query('ROLLBACK');
    throw error;
  } finally {
    await closePool();
  }
}

reset().catch((err) => {
  console.error('Reset failed:', err);
  process.exit(1);
});
