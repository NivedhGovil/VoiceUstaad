#!/usr/bin/env node
/**
 * Load test: many people using one Voice Ustaad server at the same time.
 *
 *   npm run build && node scripts/loadtest.mjs [users] [seconds]
 *
 * Starts the real server (server/serve.mjs) on a spare port with a fresh,
 * temporary shop folder and no API keys, then runs `users` virtual people at
 * once (default 50) for `seconds` (default 60). Each comes from its own local
 * address (127.0.0.x), as real phones would, so the server's per-address
 * limits apply per person and not to the whole test.
 *
 * Each person, in a loop: opens the app (the page, its script and style,
 * config.js), checks /healthz, saves their shop (about 150 KB of records)
 * and reads it back, and reads the shared stories list. Ten of them share
 * one shop and save it at the same moment, as a shop's phones would.
 *
 * At the end it reports requests, errors, response times (median, 95th, 99th
 * percentile, worst), the server's memory, whether the server is still up,
 * and whether every saved shop file is whole and readable. Exits non-zero
 * if anything failed.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const USERS = Number(process.argv[2] ?? 50);
const SECONDS = Number(process.argv[3] ?? 60);
const PORT = 8000 + Math.floor(Math.random() * 900);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dataDir = mkdtempSync(join(tmpdir(), 'vu-load-'));

const server = spawn(process.execPath, ['server/serve.mjs'], {
  cwd: ROOT,
  env: { PATH: process.env.PATH, PORT: String(PORT), HOST: '0.0.0.0', SHOP_DATA_DIR: dataDir, STORIES_REVIEW_KEY: 'load-test-review-key-0123456789' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));
let serverExit = null;
server.on('exit', (code, signal) => (serverExit = { code, signal }));

const agents = new Map();
const agentFor = (ip) => {
  if (!agents.has(ip)) agents.set(ip, new http.Agent({ keepAlive: true, maxSockets: 6, localAddress: ip }));
  return agents.get(ip);
};

/** One request; resolves with { status, ms, bytes } and never rejects. */
function request(ip, method, path, { headers = {}, body } = {}) {
  const started = performance.now();
  return new Promise((resolve) => {
    const req = http.request(
      { host: '127.0.0.1', port: PORT, method, path, agent: agentFor(ip), headers: { 'sec-fetch-site': 'same-origin', ...headers }, timeout: 20_000 },
      (res) => {
        let bytes = 0;
        const chunks = [];
        res.on('data', (c) => ((bytes += c.length), chunks.push(c)));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, ms: performance.now() - started, bytes, text: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (error) => resolve({ status: 0, ms: performance.now() - started, bytes: 0, text: '', error: error.message }));
    if (body) req.write(body);
    req.end();
  });
}

const waitForServer = async () => {
  for (let i = 0; i < 100; i++) {
    const r = await request('127.0.0.1', 'GET', '/healthz');
    if (r.status === 200) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error(`server did not start:\n${serverLog}`);
};

/** A shop's records, about 150 KB, like a busy shop after some months. */
function shopRecords(id, n) {
  const jobs = Array.from({ length: 400 }, (_, i) => ({
    id: `J-${n}-${i}`,
    status: 'done',
    technicianId: 'u1',
    machine: 'microwave',
    brand: 'lg',
    symptoms: ['not_heating'],
    fix: 'replace:hv_diode',
    amount: 350,
    customer: { name: `Customer ${i}`, area: 'Alkapuri' },
    statement: 'LG microwave garam nahi ho raha, light chalu hai, plate ghoom rahi hai',
    openedAt: Date.now() - i * 3600_000,
    doneAt: Date.now() - i * 3600_000 + 1800_000,
  }));
  return { shop: { id, name: `Load test shop ${n}` }, users: [{ id: 'u1', name: 'Tech', role: 'technician' }], jobs, convos: {}, fixes: [], questions: [] };
}

const stats = { byKind: {}, errors: [], statusCounts: {} };
const record = (kind, r, ok) => {
  const k = (stats.byKind[kind] ??= { times: [], fails: 0 });
  k.times.push(r.ms);
  stats.statusCounts[r.status] = (stats.statusCounts[r.status] ?? 0) + 1;
  if (!ok) {
    k.fails++;
    if (stats.errors.length < 20) stats.errors.push(`${kind}: ${r.status} ${r.error ?? r.text.slice(0, 120)}`);
  }
};

async function person(n, until, shared) {
  const ip = `127.0.0.${10 + n}`;
  const own = { id: `load${String(n).padStart(4, '0')}`, secret: randomBytes(24).toString('base64url') };
  const shop = n < 10 ? shared : own;
  const key = `${shop.id}.${shop.secret}`;
  const body = JSON.stringify({ db: shopRecords(shop.id, n) });
  let assets = null;
  while (Date.now() < until) {
    const page = await request(ip, 'GET', '/');
    record('page', page, page.status === 200);
    assets ??= [...page.text.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => `/${m[1]}`);
    for (const asset of assets) {
      const r = await request(ip, 'GET', asset);
      record('asset', r, r.status === 200);
    }
    const cfg = await request(ip, 'GET', '/config.js');
    record('config', cfg, cfg.status === 200);
    const health = await request(ip, 'GET', '/healthz');
    record('health', health, health.status === 200);
    const save = await request(ip, 'PUT', '/api/shop', { headers: { 'content-type': 'application/json', 'x-shop-key': key }, body });
    record('shop-save', save, save.status === 200);
    const load = await request(ip, 'GET', '/api/shop', { headers: { 'x-shop-key': key } });
    let whole = load.status === 200;
    if (whole) {
      try {
        whole = Array.isArray(JSON.parse(load.text).db?.jobs);
      } catch {
        whole = false;
      }
    }
    record('shop-load', load, whole);
    const stories = await request(ip, 'GET', '/api/stories');
    record('stories', stories, stories.status === 200);
  }
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
const rssOf = (pid) => {
  try {
    return Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) / 1024;
  } catch {
    return 0;
  }
};

let failed = false;
try {
  await waitForServer();
  const shared = { id: 'loadshared', secret: randomBytes(24).toString('base64url') };
  const rssBefore = rssOf(server.pid);
  let rssPeak = rssBefore;
  const sampler = setInterval(() => (rssPeak = Math.max(rssPeak, rssOf(server.pid))), 500);
  const until = Date.now() + SECONDS * 1000;
  const t0 = Date.now();
  await Promise.all(Array.from({ length: USERS }, (_, n) => person(n, until, shared)));
  const wall = (Date.now() - t0) / 1000;
  clearInterval(sampler);
  const after = await request('127.0.0.1', 'GET', '/healthz');

  let total = 0;
  let fails = 0;
  console.log(`\n${USERS} people at once for ${SECONDS} s against one server\n`);
  console.log('kind        requests  failed   median    p95     p99    worst  (ms)');
  for (const [kind, k] of Object.entries(stats.byKind)) {
    const s = [...k.times].sort((a, b) => a - b);
    total += s.length;
    fails += k.fails;
    console.log(
      `${kind.padEnd(11)} ${String(s.length).padStart(8)} ${String(k.fails).padStart(7)} ${pct(s, 50).toFixed(0).padStart(8)} ${pct(s, 95).toFixed(0).padStart(6)} ${pct(s, 99).toFixed(0).padStart(7)} ${s.at(-1).toFixed(0).padStart(8)}`,
    );
  }
  console.log(`\nall         ${total} requests, ${fails} failed, ${(total / wall).toFixed(0)} requests/s`);
  console.log(`statuses    ${JSON.stringify(stats.statusCounts)}`);
  console.log(`server      ${serverExit ? `EXITED ${JSON.stringify(serverExit)}` : after.status === 200 ? 'still up' : `not answering (${after.status})`}; memory ${rssBefore.toFixed(0)} MB before, ${rssPeak.toFixed(0)} MB peak`);

  // Every saved shop file must be whole JSON with its records.
  const files = readdirSync(dataDir).filter((f) => f.endsWith('.json'));
  const broken = files.filter((f) => {
    try {
      return !Array.isArray(JSON.parse(readFileSync(join(dataDir, f), 'utf8')).db?.jobs);
    } catch {
      return true;
    }
  });
  const leftovers = readdirSync(dataDir).filter((f) => f.endsWith('.tmp'));
  console.log(`shop files  ${files.length} saved, ${broken.length} broken, ${leftovers.length} half-written left over`);
  if (stats.errors.length) console.log(`\nfirst errors:\n  ${stats.errors.join('\n  ')}`);
  failed = fails > 0 || !!serverExit || after.status !== 200 || broken.length > 0 || leftovers.length > 0;
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  server.kill('SIGTERM');
  for (const agent of agents.values()) agent.destroy();
  rmSync(dataDir, { recursive: true, force: true });
}
console.log(failed ? '\nRESULT: FAILED' : '\nRESULT: passed');
process.exit(failed ? 1 : 0);
