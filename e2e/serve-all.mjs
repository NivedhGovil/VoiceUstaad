/**
 * Starts what the browser tests drive (see playwright.config.ts):
 *
 *   :4173  the app as it ships, with no key
 *   :4174  the same app with internet answers switched on, pointed at
 *   :4175  a stand-in for the Anthropic API (fake-anthropic.mjs)
 *   :4177  the same app with Sarvam speech to text switched on, pointed at
 *   :4176  a stand-in for Sarvam's API (fake-sarvam.mjs)
 *   :4179  the same app with WhatsApp sending switched on, pointed at
 *   :4178  a stand-in for the WhatsApp Cloud API (fake-whatsapp.mjs);
 *          it also collects "Share your experience" stories, in a fresh folder
 *   :4183  the keyless web search with the search sites out of reach (:4182, nothing there)
 *   :4181  the same app with the keyless web search, pointed at
 *   :4180  a stand-in for the open web (fake-web.mjs)
 *
 * The app with no key starts last, because that is the address Playwright
 * waits for.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const children = [];

function start(script, env) {
  // Only what is listed here reaches a child, so nothing else on this machine can switch a feature on.
  const child = spawn(process.execPath, [here(script)], { env: { PATH: process.env.PATH ?? '', ...env }, stdio: 'inherit' });
  child.on('exit', (code) => {
    if (code) process.exit(code);
  });
  children.push(child);
}

async function ready(url) {
  for (let tries = 0; tries < 100; tries++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${url} did not start`);
}

start('./fake-anthropic.mjs', { PORT: '4175' });
await ready('http://127.0.0.1:4175/__seen');
start('../server/serve.mjs', {
  PORT: '4174',
  INTERNET_ANSWERS_API_KEY: 'e2e-test-key-not-real',
  INTERNET_ANSWERS_BASE_URL: 'http://127.0.0.1:4175',
});
await ready('http://localhost:4174/healthz');
start('./fake-sarvam.mjs', { PORT: '4176' });
await ready('http://127.0.0.1:4176/__seen');
start('../server/serve.mjs', {
  PORT: '4177',
  WEB_SEARCH: 'off',
  SARVAM_API_KEY: 'e2e-test-key-not-real',
  SARVAM_BASE_URL: 'http://127.0.0.1:4176',
});
await ready('http://localhost:4177/healthz');
start('./fake-whatsapp.mjs', { PORT: '4178' });
await ready('http://127.0.0.1:4178/__seen');
start('../server/serve.mjs', {
  PORT: '4179',
  WEB_SEARCH: 'off',
  WHATSAPP_TOKEN: 'e2e-test-token-not-real',
  WHATSAPP_PHONE_NUMBER_ID: '1234567890',
  WHATSAPP_BASE_URL: 'http://127.0.0.1:4178',
  // Delivery reports: the tests call the webhook signed with this stand-in secret.
  WHATSAPP_VERIFY_TOKEN: 'e2e-verify-token-not-real',
  WHATSAPP_APP_SECRET: 'e2e-app-secret-not-real',
  SHOP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vu-e2e-shops-')),
  STORIES_REVIEW_KEY: 'e2e-review-key-not-real',
});
await ready('http://localhost:4179/healthz');
// Internet answers with no key and no API: a stand-in for the web, and an app that searches it.
start('./fake-web.mjs', { PORT: '4180' });
await ready('http://127.0.0.1:4180/__seen');
start('../server/serve.mjs', { PORT: '4181', WEB_SEARCH_BASE_URL: 'http://127.0.0.1:4180' });
await ready('http://localhost:4181/healthz');
// The keyless web search with the search sites out of reach (nothing listens on :4182).
start('../server/serve.mjs', { PORT: '4183', WEB_SEARCH_BASE_URL: 'http://127.0.0.1:4182' });
await ready('http://localhost:4183/healthz');
// The app as it ships with no key, with the keyless web search off so the flows below stay fixed
// (the keyless search has its own tests above and in server/websearch.test.ts).
start('../server/serve.mjs', { PORT: '4173', WEB_SEARCH: 'off' });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const child of children) child.kill();
    process.exit(0);
  });
}
