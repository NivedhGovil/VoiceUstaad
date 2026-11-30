import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests drive the real, built app in a browser.
 *
 *   npm run e2e                       builds the app and serves it on :4173
 *   E2E_BASE_URL=http://localhost:8080 npm run e2e
 *                                     tests a running copy, e.g. `docker compose up`
 *
 * `npm run e2e` also starts a second copy on :4174 with internet answers
 * switched on, pointed at a stand-in for the Anthropic API on :4175, so that
 * one test (web-chain.spec.ts) can run that whole chain without a paid key.
 * See e2e/serve-all.mjs. Against a running copy that test is skipped unless
 * E2E_KEYED_URL and E2E_FAKE_API_URL say where such a pair is.
 */
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 6_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: {
    baseURL: external ?? 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    locale: 'en-IN',
    // The landing page opens in English for a first visit. Most tests here follow the Hinglish
    // demo, so they start with Hinglish chosen; the English first visit has a test of its own.
    storageState: 'e2e/start-hinglish.json',
    trace: 'off',
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : undefined,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: external
    ? undefined
    : {
        command: 'npm run build && node e2e/serve-all.mjs',
        url: 'http://localhost:4173/healthz',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
