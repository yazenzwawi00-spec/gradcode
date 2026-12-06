import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    environment: 'node',
    globalSetup: './tests/global-setup.ts',
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://grad:grad@localhost:5432/gradcode_test', NODE_ENV: 'test' },
    fileParallelism: false,
    testTimeout: 20000,
  },
});
