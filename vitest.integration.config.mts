import { defineConfig } from 'vitest/config';

// The use-cases against a real PostgreSQL: transactions, locks and races.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: 'tests/integration/global-setup.ts',
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? '' },
    // Every file creates its own users and articles, so files can share a database.
    testTimeout: 20_000,
  },
});
