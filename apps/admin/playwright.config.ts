import { defineConfig, devices } from '@playwright/test';

const PORT = 3001;
const remote = process.env.E2E_BASE_URL;
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: remote ?? `http://localhost:${String(PORT)}`,
    trace: 'retain-on-failure',
    // For a protected Vercel preview (Deployment Protection bypass).
    ...(bypass ? { extraHTTPHeaders: { 'x-vercel-protection-bypass': bypass } } : {}),
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  ...(remote
    ? {}
    : {
        webServer: {
          command: 'pnpm build && pnpm start',
          url: `http://localhost:${String(PORT)}/api/health`,
          reuseExistingServer: !process.env.CI,
          timeout: 300_000,
        },
      }),
});
