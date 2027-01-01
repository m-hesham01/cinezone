import { defineConfig, devices } from '@playwright/test';

const DEV_URL = 'http://localhost:8081';
const WEB_URL = process.env.WEB_URL;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'flows',
  forbidOnly: isCI,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: WEB_URL ?? DEV_URL,
    trace: 'retain-on-failure',
    // Locally, use the Edge that comes with Windows instead of downloading a browser.
    channel: isCI ? undefined : 'msedge',
  },
  // WEB_URL tests a running web build. Without it, the tests use `pnpm app`, and start it if needed.
  webServer: WEB_URL
    ? undefined
    : {
        command: 'pnpm --filter @cinezone/mobile run web',
        url: DEV_URL,
        reuseExistingServer: true,
      },
});
