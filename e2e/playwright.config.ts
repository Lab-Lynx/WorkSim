import { defineConfig, devices } from '@playwright/test';

const WEB_PORT = Number(new URL(process.env.CLIENT_URL || 'http://localhost:5173').port);
const API_PORT = Number(new URL(process.env.VITE_API_URL || 'http://localhost:3000/api/v1').port);

/**
 * Playwright E2E configuration for WorkSim product-phase browser journeys (Doc 17 §17.1, §17.10).
 */
export default defineConfig({
  testDir: './journeys',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: process.env.CLIENT_URL || 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      // The real backend. Only the calls to other companies are fake.
      command: 'node --import ../e2e/helpers/fake-outside.mjs dist/server.js',
      cwd: '../backend',
      port: API_PORT,
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        PORT: String(API_PORT),
        // In `test` the backend skips GitHub and uses its own fake repository.
        NODE_ENV: 'development',
        EMAIL_PROVIDER: 'console',
        PAYMENT_VERIFIER: 'verify_et',
        VERIFY_ET_API_KEY: 'fake-key',
        PASS_PRICE_ETB: '450',
        PAYMENT_CBE_ACCOUNT_NUMBER: '1000123456789',
        PAYMENT_CBE_ACCOUNT_NAME: 'WorkSim',
        PAYMENT_TELEBIRR_NUMBER: '0911223344',
        PAYMENT_TELEBIRR_NAME: 'WorkSim',
        // All journeys come from one address, so the normal limits would stop them.
        DEFAULT_RATE_LIMIT_MAX: '10000',
        AUTH_RATE_LIMIT_MAX: '10000',
        REGISTRATION_RATE_LIMIT_MAX: '10000',
      },
    },
    {
      command: `npm --prefix ../frontend run preview -- --port ${WEB_PORT} --strictPort`,
      port: WEB_PORT,
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
