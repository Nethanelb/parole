import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: '.',
  testMatch: 'apps/*/e2e/**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/parole/`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'android', use: { ...devices['Pixel 7'] } }],
  webServer: {
    // `--mode test` keeps the demo game (src/games/registry.ts); the deployed build has no demo.
    command: 'pnpm --filter child build --mode test && pnpm --filter child preview',
    url: `http://localhost:${PORT}/parole/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
