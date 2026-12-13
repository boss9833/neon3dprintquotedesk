import { defineConfig, devices } from '@playwright/test';
import { TEST_AUTH_ENV } from './tests/e2e/auth-env';

const PORT = 4173;

// All projects run in Chromium (with each device's viewport, touch and user agent), so the
// service worker, Web Share and IndexedDB behave the same everywhere the team uses the app
// (Android Chrome and installed PWAs). See DECISIONS.md.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    acceptDownloads: true,
  },
  projects: [
    { name: 'iphone-13', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'], browserName: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `node tests/serve-with-vercel-headers.mjs --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    // Sign-in is on, with throwaway test credentials, exactly as it runs on Vercel.
    env: { ...TEST_AUTH_ENV },
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
