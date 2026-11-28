/**
 * Voice Ustaad static server.
 *
 * Serves the built app from ./dist. No dependencies, no database, no API keys:
 * all shop data lives in the visitor's browser. The only server-side input is
 * a few optional, non-secret environment variables (see .env.example), handed
 * to the page as /config.js.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(process.env.STATIC_DIR ?? fileURLToPath(new URL('../dist', import.meta.url)));
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '0.0.0.0';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.map']);

/* ---------- optional settings from the environment ---------- */

const clean = (value, max = 120) => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text ? text.slice(0, max) : undefined;
};
const UPI_ID = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;

function readConfig() {
  const config = {};
  const shopName = clean(process.env.SHOP_NAME);
  if (shopName) config.shopName = shopName;
  const upiId = clean(process.env.SHOP_UPI_ID, 320);
  if (upiId && UPI_ID.test(upiId)) {
    config.upiId = upiId;
    const upiName = clean(process.env.SHOP_UPI_NAME);
    if (upiName) config.upiName = upiName;
  } else if (upiId) {
    console.warn('SHOP_UPI_ID does not look like a UPI ID (name@bank). Ignoring it; bills will show "UPI ID not set".');
  }
  return config;
}

const config = readConfig();
// JSON is valid JavaScript; "<" is escaped so the value can never close a script tag.
const CONFIG_JS = `window.__VU_CONFIG__ = ${JSON.stringify(config).replace(/</g, '\\u003c')};\n`;

/* ---------- load the built app into memory ---------- */

function walk(dir, base = '') {
  const found = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = `${base}/${name}`;
    if (statSync(full).isDirectory()) found.push(...walk(full, rel));
    else found.push({ rel, full });
  }
  return found;
}

const files = new Map();
try {
  for (const { rel, full } of walk(ROOT)) {
    const ext = extname(rel).toLowerCase();
    const body = readFileSync(full);
    files.set(rel, {
      body,
      gzip: COMPRESSIBLE.has(ext) && body.length > 512 ? gzipSync(body) : undefined,
      type: TYPES[ext] ?? 'application/octet-stream',
      etag: `"${createHash('sha1').update(body).digest('base64url')}"`,
      immutable: rel.startsWith('/assets/'),
    });
  }
} catch (error) {
  console.error(`Could not read the built app at ${ROOT}. Run "npm run build" first.`);
  console.error(String(error?.message ?? error));
  process.exit(1);
}
if (!files.has('/index.html')) {
  console.error(`No index.html in ${ROOT}. Run "npm run build" first.`);
  process.exit(1);
}

/* ---------- request handling ---------- */

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  // The microphone is used by this page only.
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
};

function send(res, status, headers, body, head) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(head ? undefined : body);
}

const server = createServer((req, res) => {
  const head = req.method === 'HEAD';
  if (req.method !== 'GET' && !head) {
    send(res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method not allowed\n', false);
    return;
  }

  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad request\n', head);
    return;
  }
  if (path.includes('\0') || path.split('/').includes('..')) {
    send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad request\n', head);
    return;
  }

  if (path === '/healthz') {
    send(res, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, 'ok\n', head);
    return;
  }
  if (path === '/config.js') {
    send(res, 200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }, CONFIG_JS, head);
    return;
  }

  if (path.endsWith('/')) path += 'index.html';
  let file = files.get(path);
  // Any other address without a file extension is the app itself.
  if (!file && !extname(path)) file = files.get('/index.html');
  if (!file) {
    send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found\n', head);
    return;
  }

  const headers = {
    'Content-Type': file.type,
    ETag: file.etag,
    'Cache-Control': file.immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    Vary: 'Accept-Encoding',
  };
  if (req.headers['if-none-match'] === file.etag) {
    send(res, 304, headers, undefined, true);
    return;
  }
  const gzipOk = file.gzip && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
  const body = gzipOk ? file.gzip : file.body;
  if (gzipOk) headers['Content-Encoding'] = 'gzip';
  headers['Content-Length'] = body.length;
  send(res, 200, headers, body, head);
});

server.listen(PORT, HOST, () => {
  console.log(`Voice Ustaad is running on http://localhost:${PORT}`);
  console.log('No API keys are needed. Shop data stays in each browser (localStorage).');
  console.log(
    config.upiId
      ? `Shop UPI ID from the environment: ${config.upiId}`
      : 'Shop UPI ID: not set. Bills show "UPI ID not set" until one is added in Shop settings or SHOP_UPI_ID.',
  );
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
