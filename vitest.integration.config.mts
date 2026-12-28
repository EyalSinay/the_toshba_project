import { defineConfig } from 'vitest/config';

// The use-cases against a real PostgreSQL: transactions, locks and races.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: 'tests/integration/global-setup.ts',
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? '' },
    // The files share a database, and the first admin depends on who is already in it.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
