import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { query, closePool } from '../src/db/pool.js';

async function checkDatabase() {
  try {
    const result = await query(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`);
    console.log('Tables in database:');
    result.rows.forEach(r => console.log(`  - ${r.table_name}`));

    const types = await query(`SELECT typname FROM pg_type WHERE typtype = 'e' ORDER BY typname`);
    console.log('Enum types:');
    types.rows.forEach(r => console.log(`  - ${r.typname}`));
  } finally {
    await closePool();
  }
}

checkDatabase().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});