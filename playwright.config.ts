import { defineConfig, devices } from '@playwright/test';

// Tests the Cloudflare build by default. Set BASE_URL to test another one, such as the Docker version.
const baseURL = process.env['BASE_URL'] ?? 'http://localhost:4173';
/** Set this to test with a Chromium that Playwright did not download itself. */
const executablePath = process.env['CHROMIUM_PATH'];

export default defineConfig({
  testDir: 'tests/browser',
  workers: 1, // the tests share one book
  forbidOnly: process.env['CI'] !== undefined,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', launchOptions: executablePath ? { executablePath } : {} },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  ...(!process.env['BASE_URL'] && {
    webServer: { command: 'npm run preview', url: baseURL, reuseExistingServer: process.env['CI'] === undefined },
  }),
});
