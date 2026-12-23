import {defineConfig, devices} from '@playwright/test';

// Browser checks run against the production build: `npm run build && npm run e2e`.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', {open: 'never'}]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:3300/interview-prep-handbook/',
    trace: 'retain-on-failure',
  },
  projects: [{name: 'chromium', use: {...devices['Desktop Chrome']}}],
  webServer: {
    command: 'node e2e/serve.mjs',
    url: 'http://127.0.0.1:3300/interview-prep-handbook/',
    reuseExistingServer: !process.env.CI,
  },
});
