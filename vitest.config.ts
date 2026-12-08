import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    environment: 'node',
    globalSetup: './tests/global-setup.ts',
    // No TEST_DATABASE_URL: the tests run on the built-in in-memory Postgres.
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? '', NODE_ENV: 'test' },
    fileParallelism: false,
    testTimeout: 20000,
  },
});
