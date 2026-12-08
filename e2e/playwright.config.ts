import { defineConfig, devices } from '@playwright/test';

/**
 * Runs against the built apps (`pnpm build`) and a local Supabase (`pnpm supabase start`).
 * Needs SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY in the environment.
 */
const API_PORT = 3101;
const WEB_PORT = 3100;

export default defineConfig({
  testDir: '.',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    ...devices['iPhone 15'],
    defaultBrowserType: 'webkit',
    locale: 'ko-KR',
    // Device time zone must not matter (SPEC §11-1); run tests from a non-KST zone.
    timezoneId: 'America/New_York',
  },
  projects: [{ name: 'webkit', use: { browserName: 'webkit' } }],
  webServer: [
    {
      command: 'node ../apps/api/dist/main.js',
      url: `http://localhost:${API_PORT}/health`,
      env: {
        PORT: String(API_PORT),
        SUPABASE_URL: process.env.SUPABASE_URL ?? '',
        SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? '',
      },
      reuseExistingServer: false,
    },
    {
      command: 'node ../apps/web/scripts/start-standalone.mjs',
      url: `http://localhost:${WEB_PORT}/settings`,
      env: {
        PORT: String(WEB_PORT),
        HOSTNAME: '127.0.0.1',
        API_URL: `http://127.0.0.1:${API_PORT}`,
      },
      reuseExistingServer: false,
    },
  ],
});
