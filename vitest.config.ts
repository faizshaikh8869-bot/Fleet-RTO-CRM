import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = __dirname; // vitest.config.ts is at project root

// Load .env before any test file or pool.ts is imported, so DATABASE_URL
// is available when the pool is created at module load time.
dotenv.config({ path: path.resolve(projectRoot, '.env'), override: true });

export default defineConfig({
  root: projectRoot,
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 30000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(projectRoot, 'backend/src'),
    },
  },
});