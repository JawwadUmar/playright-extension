import { defineConfig } from '@playwright/test';
import { browserExecutable } from './scripts/browser.mjs';

export default defineConfig({
  testDir: './tests/site',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174/playright-extension/',
    launchOptions: { executablePath: browserExecutable() },
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: 'node scripts/serve-site.mjs', url: 'http://127.0.0.1:4174/playright-extension/', reuseExistingServer: !process.env.CI },
});
