import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import fs from 'fs';
import { query, closePool } from '../src/db/pool.js';
import { assertAllowedTestDb } from './db-guard.js';

async function runSeeds() {
  assertAllowedTestDb();
  const seedsDir = path.resolve(__dirname, '../../supabase/seeds');
  const files = fs.readdirSync(seedsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  console.log(`Found ${files.length} seed files`);

  for (const file of files) {
    console.log(`Running seed: ${file}`);
    const sql = fs.readFileSync(path.join(seedsDir, file), 'utf-8');
    
    try {
      await query(sql);
      console.log(`  ✓ Completed`);
    } catch (error) {
      console.error(`  ✗ Failed:`, error);
      throw error;
    }
  }

  console.log('All seeds completed successfully');
  await closePool();
}

runSeeds().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});