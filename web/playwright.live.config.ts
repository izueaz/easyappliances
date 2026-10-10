/**
 * Read-mostly smoke test against the LIVE site. No seeding, no dev server.
 *   $env:LIVE_URL="https://easyappliances-c437c.web.app"; $env:PW_CUSTOMER="..."; $env:PW_STAFF="..."; $env:PW_TECH="..."
 *   npx playwright test --config playwright.live.config.ts
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-live',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [['list']],
  use: { baseURL: process.env.LIVE_URL ?? 'https://easyappliances-c437c.web.app', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
