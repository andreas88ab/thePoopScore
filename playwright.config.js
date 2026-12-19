import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: { ...devices['Pixel 7'], baseURL: 'http://127.0.0.1:8123' },
  webServer: {
    command: 'npm run start:e2e',
    url: 'http://127.0.0.1:8123',
    env: { CI: '1', WRANGLER_SEND_METRICS: 'false' },
  },
});
