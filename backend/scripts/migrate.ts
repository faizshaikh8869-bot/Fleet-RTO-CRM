import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import fs from 'fs';
import { query, closePool } from '../src/db/pool.js';
import { assertAllowedTestDb } from './db-guard.js';

async function runMigrations() {
  assertAllowedTestDb();
  const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  // Create migration tracking table if not exists
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Get already applied migrations
  const applied = await query(`SELECT version FROM schema_migrations`);
  const appliedVersions = new Set(applied.rows.map(r => r.version));

  const pending = files.filter(f => !appliedVersions.has(f));

  console.log(`Found ${files.length} migration files, ${pending.length} pending`);

  for (const file of pending) {
    console.log(`Running migration: ${file}`);
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    
    try {
      await query(sql);
      await query(`INSERT INTO schema_migrations (version) VALUES ($1)`, [file]);
      console.log(`  ✓ Completed`);
    } catch (error) {
      console.error(`  ✗ Failed:`, error);
      throw error;
    }
  }

  if (pending.length === 0) {
    console.log('No pending migrations');
  }

  console.log('All migrations completed successfully');
  await closePool();
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});