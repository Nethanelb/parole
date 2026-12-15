import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: '.',
  testMatch: 'apps/*/e2e/**/*.spec.ts',
  fullyParallel: true,
  // Real audio since S18: each test first downloads ~825 clip files, and rounds wait for clips
  // (about 0.5–2 s each) to finish, so a whole session takes longer than the 30 s default.
  timeout: 90_000,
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
