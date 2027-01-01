import { defineConfig, devices } from '@playwright/test';

const WEB_URL = process.env.WEB_URL ?? 'http://localhost:8081';
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'flows',
  forbidOnly: isCI,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    // Locally, use the Edge that comes with Windows instead of downloading a browser.
    channel: isCI ? undefined : 'msedge',
  },
  // CI serves the exported web build; locally a running `pnpm app` is reused.
  webServer: {
    command: 'pnpm --filter @cinezone/mobile exec expo serve --port 8081',
    url: WEB_URL,
    reuseExistingServer: !isCI,
  },
});
