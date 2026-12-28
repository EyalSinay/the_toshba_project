import { defineConfig, devices } from '@playwright/test';
import { TEST_AUTH_SECRET } from './tests/support/session';
import { testDatabaseUrl } from './tests/support/test-database';

// Not the development port, so a running `npm run dev` is never tested by mistake.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

/** Runs against `npm run build` and the database in TEST_DATABASE_URL. */
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 4,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx next start --port ${PORT}`,
    url: `${BASE_URL}/login`,
    env: {
      DATABASE_URL: testDatabaseUrl(),
      AUTH_SECRET: TEST_AUTH_SECRET,
      AUTH_URL: BASE_URL,
      AUTH_TRUST_HOST: 'true',
    },
  },
});
