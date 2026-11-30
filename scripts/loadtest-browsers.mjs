#!/usr/bin/env node
/**
 * 50 people using the app in real browsers at the same time.
 *
 *   npm run build && node scripts/loadtest-browsers.mjs [users]
 *
 * Starts the server, opens `users` separate browser sessions (default 50) in
 * one headless Chromium, and runs them all at once through the core flow:
 * landing page, demo shop, log in as a technician, ask a question and get the
 * shop's answer, ask an error-code question and get its meaning and options,
 * open Home and Records, and change the language in the middle of the job.
 * Reports how many finished, how long each step took, and any page errors.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const USERS = Number(process.argv[2] ?? 50);
const PORT = 8000 + Math.floor(Math.random() * 900);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dataDir = mkdtempSync(join(tmpdir(), 'vu-load-'));
const server = spawn(process.execPath, ['server/serve.mjs'], { cwd: ROOT, env: { PATH: process.env.PATH, PORT: String(PORT), SHOP_DATA_DIR: dataDir }, stdio: 'ignore' });
const BASE = `http://127.0.0.1:${PORT}/`;

for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(`${BASE}healthz`)).ok) break;
  } catch {}
  await new Promise((ok) => setTimeout(ok, 100));
}

const browser = await chromium.launch();
const steps = {};
const errors = [];
const time = async (name, fn) => {
  const t = performance.now();
  await fn();
  (steps[name] ??= []).push(performance.now() - t);
};

async function person(n) {
  const context = await browser.newContext({ viewport: { width: 412, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`user ${n}: ${e.message}`));
  page.setDefaultTimeout(120_000);
  try {
    await time('open landing', () => page.goto(BASE));
    await time('enter demo + log in', async () => {
      await page.getByTestId('welcome-demo').click();
      await page.getByTestId('login-role-technician').click();
      await page.getByTestId('login-name').selectOption('u_rohan');
      await page.getByTestId('login-start').click();
      await page.getByTestId('screen-technician').waitFor();
    });
    const replies = page.getByTestId('reply-text');
    await time('ask + shop answer', async () => {
      await page.getByTestId('composer-input').fill('LG microwave garam nahi ho raha');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="reply-text"]')].some((e) => e.textContent?.includes('HV diode')));
    });
    await time('error code + meaning', async () => {
      await page.getByTestId('composer-input').fill('IFB washing machine ACH error');
      await page.keyboard.press('Enter');
      await page.getByTestId('guide-meaning').last().waitFor();
    });
    await time('Home + Records', async () => {
      await page.getByTestId('nav-home').click();
      await page.getByTestId('screen-home').waitFor();
      await page.getByTestId('nav-records').click();
      await page.getByTestId('screen-records').waitFor();
      await page.getByTestId('nav-technician').click();
    });
    await time('change language mid-job', async () => {
      await page.getByTestId('menu-button').click();
      await page.getByTestId('menu-lang').click();
      await page.getByTestId('lang-en').click();
      if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
      await page.waitForFunction(() => /error code ACH means/.test([...document.querySelectorAll('[data-testid="reply-text"]')].at(-1)?.textContent ?? ''));
    });
    void replies;
    return true;
  } catch (error) {
    errors.push(`user ${n}: ${String(error).split('\n')[0]}`);
    return false;
  } finally {
    await context.close();
  }
}

const t0 = Date.now();
const done = await Promise.all(Array.from({ length: USERS }, (_, n) => person(n)));
const ok = done.filter(Boolean).length;
console.log(`\n${USERS} people in real browsers at once: ${ok} finished the whole flow, ${USERS - ok} did not, in ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
console.log('step                      median   p95    worst  (ms)');
for (const [name, list] of Object.entries(steps)) {
  const s = list.sort((a, b) => a - b);
  const p = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
  console.log(`${name.padEnd(25)} ${p(0.5).toFixed(0).padStart(6)} ${p(0.95).toFixed(0).padStart(6)} ${s.at(-1).toFixed(0).padStart(7)}`);
}
if (errors.length) console.log(`\nerrors (${errors.length}):\n  ${errors.slice(0, 15).join('\n  ')}`);
await browser.close();
server.kill('SIGTERM');
rmSync(dataDir, { recursive: true, force: true });
console.log(ok === USERS && !errors.length ? '\nRESULT: passed' : '\nRESULT: FAILED');
process.exit(ok === USERS && !errors.length ? 0 : 1);
