/**
 * End-to-end tests against the local Emulator Suite.
 *   1. repo root:  npm run emulators            (keep running)
 *   2. web/:       npm run e2e                  (resets + seeds the emulators, starts Vite, runs the flows)
 * Tests run in order with one worker because they share one database (book → assign → work → pay).
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  // No retries: the flows are serial and stateful (a retry would re-book against changed data).
  retries: 0,
  // On Windows the local Firestore emulator (HTTP/1.1) occasionally drops a request on a reused keep-alive
  // connection ("connection was aborted by the software in your host machine"); the Firebase SDK detects it and
  // resends after ~15–20 s. Steps therefore wait up to 30 s. Hosted Firestore (HTTP/2) is not affected.
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
