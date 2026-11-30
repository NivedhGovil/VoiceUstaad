/**
 * Voice Ustaad server.
 *
 * Serves the built app from ./dist. There is no database: all shop data lives
 * in the visitor's browser. Settings come from a few optional environment
 * variables (see .env.example); the non-secret ones are handed to the page as
 * /config.js.
 *
 * One optional feature needs a key: internet answers for faults the shop has
 * no record of (server/assist.mjs). With INTERNET_ANSWERS_API_KEY set (an
 * Anthropic API key), the page may POST to /api/assist; without it that route
 * is off and the app behaves exactly as it does with no key at all. The key
 * never leaves this process. *
 * A second optional key, SARVAM_API_KEY, switches the Bolo button from the
 * browser's own speech recognition to Sarvam AI's Saaras v4 (server/transcribe.mjs):
 * the page records the audio and POSTs it to /api/transcribe.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createPhotoCheck, MAX_PHOTO_BYTES, MAX_PHOTOS, PhotoError, validatePhotos } from './photos.mjs';
import { createShopStore, MAX_SHOP_BYTES, ShopError, shopStorageSettings } from './shops.mjs';
import { createStoryStore, StoryError, storySettings, validateStory } from './stories.mjs';
import { createSender, messagingSettings, SendError, toSendError, validateSend } from './messaging.mjs';
import { createStatusStore, MESSAGE_ID, signatureValid, statusesIn, verifySubscription, webhookSettings } from './whatsappStatus.mjs';
import { AssistError, assistSettings, createAssist, createLimiter, toAssistError, validateRequest } from './assist.mjs';
import {
  createTranscriber, MAX_AUDIO_BYTES, toTranscribeError, TranscribeError, transcribeSettings, validateRequest as validateSpeech,
} from './transcribe.mjs';
import { createSpeaker, SpeakError, speakSettings, toSpeakError, validateSpeak } from './speak.mjs';
import { clearPlaceholderSecrets, keyNotSet } from './env.mjs';
import { createWebSearch, webSearchSettings } from './websearch.mjs';

// A key left empty or as its .env.example placeholder is no key: that feature is off and says "Key not set".
clearPlaceholderSecrets(process.env);

const ROOT = resolve(process.env.STATIC_DIR?.trim() || fileURLToPath(new URL('../dist', import.meta.url)));
const PORT = Number(process.env.PORT?.trim() || 8080);
const HOST = process.env.HOST?.trim() || '0.0.0.0';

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

/* ---------- optional: internet answers (needs a key, see assist.mjs) ---------- */

/** @type {((request: any) => Promise<any>) | null} */
let runPhotos = null;

const assist = assistSettings(process.env);
/** @type {((request: any, signal?: AbortSignal) => Promise<any>) | null} */
let runAssist = null;
let Anthropic = null;
if (assist.enabled) {
  try {
    // Loaded only when a key is set, so the server still starts with nothing installed.
    Anthropic = (await import('@anthropic-ai/sdk')).default;
    // The key and the address are given outright, so nothing else in the environment decides them.
    const client = new Anthropic({ apiKey: String(process.env.INTERNET_ANSWERS_API_KEY).trim(), baseURL: assist.baseURL, maxRetries: 1 });
    runAssist = createAssist({ client, settings: assist, log: (line) => console.log(line) });
    // The same key looks at photos when the Ustaad's answer did not fix the fault.
    runPhotos = createPhotoCheck({ client, model: assist.model });
  } catch (error) {
    console.warn('INTERNET_ANSWERS_API_KEY is set, but the Anthropic SDK could not be loaded (run "npm install"). Internet answers are off.');
    console.warn(String(error?.message ?? error));
  }
}
/**
 * Who a request is from, for the per-person limits. Behind an HTTPS tunnel or
 * a reverse proxy every request comes from the proxy's address, so everyone
 * would share one limit; with TRUST_PROXY=1 the address the proxy adds last to
 * X-Forwarded-For is used instead. Off by default, because without a proxy in
 * front anyone could write that header.
 */
const trustProxy = /^(1|true|yes)$/i.test(String(process.env.TRUST_PROXY ?? '').trim());
/** @param {import('node:http').IncomingMessage} req */
function clientOf(req) {
  if (trustProxy) {
    const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').map((part) => part.trim()).filter(Boolean).at(-1);
    if (forwarded) return forwarded.slice(0, 64);
  }
  return req.socket.remoteAddress ?? 'unknown';
}
// No key: the internet is still searched, with no API at all (a public search page and the
// result pages themselves; see websearch.mjs). WEB_SEARCH=off switches that off.
const webSearch = webSearchSettings(process.env);
let keylessSearch = false;
if (!runAssist && webSearch.enabled) {
  runAssist = createWebSearch({ settings: webSearch, log: (line) => console.log(line) });
  keylessSearch = true;
}
// The page only needs to know whether the feature is on. The key itself is never sent.
if (runAssist) config.assist = true;
if (runPhotos) config.photos = true;
const allowPhotos = createLimiter({ max: 30, windowMs: 10 * 60_000 });
/** At most this many internet lookups per address in ten minutes. */
const allowAssist = createLimiter({ max: 40, windowMs: 10 * 60_000 });
/** And at most this many in a day from everyone together, so the bill has a ceiling. */
const allowToday = createLimiter({ max: assist.dailyLimit, windowMs: 24 * 60 * 60_000 });
const MAX_BODY = 16 * 1024;

/* ---------- optional: Sarvam speech to text (needs a key, see transcribe.mjs) ---------- */

const speech = transcribeSettings(process.env);
const runTranscribe = speech.enabled
  ? createTranscriber({ apiKey: String(process.env.SARVAM_API_KEY).trim(), settings: speech, log: (line) => console.log(line) })
  : null;
// The page learns which engine to use, never the key.
if (runTranscribe) config.stt = { provider: 'sarvam', model: speech.model };
/** A person speaks a few times a minute at most; this is far above that and far below abuse. */
const allowSpeech = createLimiter({ max: 120, windowMs: 10 * 60_000 });
const allowSpeechToday = createLimiter({ max: speech.dailyLimit, windowMs: 24 * 60 * 60_000 });
/* ---------- optional: Sarvam voices for spoken replies (same key, see speak.mjs) ---------- */

const voice = speakSettings(process.env);
const runSpeak = voice.enabled ? createSpeaker({ apiKey: String(process.env.SARVAM_API_KEY).trim(), settings: voice }) : null;
// The page learns that natural voices are on, never the key.
if (runSpeak) config.tts = { provider: 'sarvam', model: voice.model };
/** A reply or two a minute per person is normal; this is far above it. */
const allowSpeak = createLimiter({ max: 300, windowMs: 10 * 60_000 });
const allowSpeakToday = createLimiter({ max: voice.dailyLimit, windowMs: 24 * 60 * 60_000 });

/* ---------- optional: sending records by WhatsApp (needs keys, see messaging.mjs) ---------- */

const messaging = messagingSettings(process.env);
const runSend = messaging.enabled
  ? createSender({ token: String(process.env.WHATSAPP_TOKEN).trim(), settings: messaging, log: (line) => console.log(line) })
  : null;
// The page learns that sending is possible, never the token or the number id.
if (runSend) config.messaging = 'whatsapp';
// Meta reports delivered / read / failed to the webhook; only this yes/no reaches the page.
if (runSend && webhookSettings(process.env).enabled) config.delivery = true;
const allowSend = createLimiter({ max: 30, windowMs: 10 * 60_000 });
const allowSendToday = createLimiter({ max: 500, windowMs: 24 * 60 * 60_000 });
if (process.env.WHATSAPP_TOKEN?.trim() && !messaging.enabled) {
  console.warn('WHATSAPP_TOKEN is set, but WHATSAPP_PHONE_NUMBER_ID is missing or not a number. Sending by WhatsApp is off.');
}

/* ---------- real shops kept on this server (see shops.mjs) ---------- */

const storage = shopStorageSettings(process.env);
const shopStore = storage.enabled ? createShopStore({ dir: storage.dir }) : null;

/* ---------- WhatsApp message statuses (delivered, read, failed), by Meta's webhook ---------- */
const webhook = webhookSettings(process.env);
// Kept beside the shops (a name no shop id can have), so a restart keeps them.
const messageStatuses = createStatusStore({ file: storage.enabled ? join(storage.dir, 'whatsapp.statuses.json') : undefined });
/** A send repeated with the same key (a retry, a double tap) gets the first answer and sends nothing again. */
const sendsByKey = new Map();
const SEND_KEY = /^[A-Za-z0-9_-]{4,80}$/;
// The page learns only that shops can be kept here.
if (shopStore) config.storage = true;
const allowShop = createLimiter({ max: 600, windowMs: 10 * 60_000 });

/* ---------- "Share your experience" stories (see stories.mjs) ---------- */

const stories = storySettings(process.env, shopStore ? storage.dir : null);
const storyStore = stories.enabled ? createStoryStore({ dir: storage.dir, reviewKey: stories.key }) : null;
if (storyStore) config.stories = true;
/** A few stories an hour from one address is plenty. */
const allowStory = createLimiter({ max: 5, windowMs: 60 * 60_000 });
const allowReview = createLimiter({ max: 60, windowMs: 10 * 60_000 });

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

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const sendJson = (res, status, body) => send(res, status, JSON_HEADERS, JSON.stringify(body), false);

/** Read a small JSON body. Anything larger or malformed is refused. */
function readJson(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      // Past the limit the rest is read and thrown away, so the caller still gets
      // an answer; a body far beyond it is simply cut off.
      if (size > MAX_BODY * 64) req.destroy();
      else if (size <= MAX_BODY) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > MAX_BODY) {
        reject(new AssistError('too_large', 413));
        return;
      }
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new AssistError('bad_request', 400));
      }
    });
    req.on('error', () => reject(new AssistError('bad_request', 400)));
  });
}

/**
 * Did this request come from the app's own page, and not from another site
 * open in the same browser?
 */
function fromThisPage(req) {
  // Browsers say where a request comes from, and a page cannot change this header.
  // It is right behind a proxy or a tunnel too, where the Host header may not be.
  const site = req.headers['sec-fetch-site'];
  if (site) return site === 'same-origin';
  // An older browser: compare where the page lives with where the request arrived.
  const origin = req.headers.origin;
  // No Origin at all: not a page in a browser, so there is no other site to guard against.
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return host === req.headers.host || host === req.headers['x-forwarded-host'];
  } catch {
    return false;
  }
}

/**
 * POST /api/assist: look on the web for a fault the shop has no record of.
 * Only this page may call it: the body must be JSON (which other sites
 * cannot send without permission) and the request must come from this origin.
 */
async function handleAssist(req, res) {
  if (!runAssist) return sendJson(res, 404, keyNotSet('INTERNET_ANSWERS_API_KEY'));
  if (!fromThisPage(req) || !/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) {
    return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
  }
  if (!allowAssist(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });

  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  try {
    const request = validateRequest(await readJson(req));
    // Counted only for a request that will really be sent, so junk cannot use up the day.
    if (!allowToday('all')) throw new AssistError('daily_limit', 429, 'The daily limit for internet answers (INTERNET_ANSWERS_DAILY_LIMIT) was reached.');
    const result = await runAssist(request, abort.signal);
    sendJson(res, 200, result);
  } catch (error) {
    const failure = toAssistError(error, Anthropic);
    // What was asked is not logged; only why it failed.
    if (failure.reason !== 'cancelled') console.warn(`Internet answer failed: ${failure.reason}${failure.message !== failure.reason ? ` (${failure.message})` : ''}`);
    // The search sites or the model not answering is an answer in itself ("it did not work, and
    // why"), not a fault of this request: it goes back as 200, so a phone's console stays clean.
    const outside = failure.status >= 500;
    if (!res.headersSent && !res.destroyed) sendJson(res, outside ? 200 : failure.status === 499 ? 400 : failure.status, { status: 'error', reason: failure.reason });
  }
}

/** Read the recording. A body over the limit is refused, not cut. */
function readAudio(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_AUDIO_BYTES * 4) req.destroy();
      else if (size <= MAX_AUDIO_BYTES) chunks.push(chunk);
    });
    req.on('end', () => (size > MAX_AUDIO_BYTES ? reject(new TranscribeError('too_large', 413)) : resolveBody(Buffer.concat(chunks))));
    req.on('error', () => reject(new TranscribeError('bad_request', 400)));
  });
}

/**
 * POST /api/transcribe: the recording as the body (Content-Type audio/...),
 * the options in X-Speech-* headers. An audio content type cannot be sent by
 * another site without the browser asking first, and this server never says yes.
 */
async function handleTranscribe(req, res) {
  if (!runTranscribe) return sendJson(res, 404, keyNotSet('SARVAM_API_KEY'));
  if (!fromThisPage(req) || !/^audio\//i.test(String(req.headers['content-type'] ?? ''))) {
    return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
  }
  if (!allowSpeech(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });
  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  try {
    const request = validateSpeech({
      audio: await readAudio(req),
      type: String(req.headers['content-type'] ?? ''),
      language: String(req.headers['x-speech-language'] ?? ''),
      mode: String(req.headers['x-speech-mode'] ?? ''),
      keyterms: req.headers['x-speech-keyterms'] ? String(req.headers['x-speech-keyterms']) : undefined,
    });
    if (!allowSpeechToday('all')) throw new TranscribeError('daily_limit', 429, 'The daily limit for Sarvam speech (SPEECH_DAILY_LIMIT) was reached.');
    sendJson(res, 200, await runTranscribe(request, abort.signal));
  } catch (error) {
    const failure = toTranscribeError(error);
    // What was said is never logged; only why it failed.
    if (failure.reason !== 'cancelled') console.warn(`Speech to text failed: ${failure.reason}${failure.message !== failure.reason ? ` (${failure.message})` : ''}`);
    if (!res.headersSent && !res.destroyed) sendJson(res, failure.status === 499 ? 400 : failure.status, { status: 'error', reason: failure.reason });
  }
}

/**
 * POST /api/speak: { text, lang } → the reply spoken by a Sarvam voice for
 * that language, as audio/mpeg. JSON only, from this page only. The page falls
 * back to the phone's own voice on any error.
 */
async function handleSpeak(req, res) {
  if (!runSpeak) return sendJson(res, 404, keyNotSet('SARVAM_API_KEY'));
  if (!fromThisPage(req) || !/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) {
    return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
  }
  if (!allowSpeak(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });
  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  try {
    let body;
    try {
      body = await readJson(req);
    } catch (error) {
      throw new SpeakError(error?.reason === 'too_large' ? 'too_large' : 'bad_request', error?.reason === 'too_large' ? 413 : 400);
    }
    const request = validateSpeak(body);
    // A line already made costs nothing; only new ones count towards the day.
    const result = await runSpeak(request, abort.signal, () => {
      if (!allowSpeakToday('all')) throw new SpeakError('daily_limit', 429, 'The daily limit for Sarvam voices (SPEAK_DAILY_LIMIT) was reached.');
    });
    send(res, 200, { 'Content-Type': result.type, 'Cache-Control': 'no-store' }, result.audio, false);
  } catch (error) {
    const failure = toSpeakError(error);
    // What was to be said is never logged; only why it failed.
    if (failure.reason !== 'cancelled') console.warn(`Voice failed: ${failure.reason}${failure.message !== failure.reason ? ` (${failure.message})` : ''}`);
    if (!res.headersSent && !res.destroyed) sendJson(res, failure.status === 499 ? 400 : failure.status, { status: 'error', reason: failure.reason });
  }
}

/**
 * POST /api/send: send a job record and its receipt by WhatsApp. JSON only,
 * from this page only. The reply says what WhatsApp accepted.
 */
async function handleSend(req, res) {
  if (!runSend) return sendJson(res, 404, { ...keyNotSet('WHATSAPP_TOKEN'), reason: 'not_set_up' });
  if (!fromThisPage(req) || !/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) {
    return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
  }
  if (!allowSend(clientOf(req)) || !allowSendToday('all')) return sendJson(res, 429, { status: 'error', reason: 'busy', sent: 0 });
  try {
    let body;
    try {
      body = await readJson(req);
    } catch {
      throw new SendError('error', 400, 'The request is not valid JSON or is too large.');
    }
    const key = typeof body?.key === 'string' && SEND_KEY.test(body.key) ? body.key : '';
    const before = key ? sendsByKey.get(key) : undefined;
    if (before) {
      const result = await before.promise;
      return sendJson(res, 200, { ...result, repeated: true });
    }
    const promise = runSend(validateSend(body));
    if (key) {
      sendsByKey.set(key, { at: Date.now(), promise });
      // A failed send may be tried again with the same key.
      promise.catch(() => sendsByKey.delete(key));
      for (const [k, v] of sendsByKey) if (Date.now() - v.at > 24 * 60 * 60_000 || sendsByKey.size > 5000) sendsByKey.delete(k);
    }
    const result = await promise;
    sendJson(res, 200, { ...result, webhook: webhook.enabled });
  } catch (error) {
    const failure = toSendError(error);
    // Who it was for and what it said are not logged; only why it failed.
    console.warn(`WhatsApp send failed: ${failure.reason} (${failure.message})`);
    const reason = ['key_rejected', 'window_closed', 'template_rejected', 'bad_recipient', 'busy', 'unreachable'].includes(failure.reason)
      ? failure.reason
      : failure.reason === 'timeout'
        ? 'unreachable'
        : 'error';
    if (!res.headersSent && !res.destroyed) sendJson(res, failure.status, { status: 'error', reason, sent: failure.sent.length });
  }
}

/**
 * GET /api/send/status?ids=a,b: what WhatsApp reported for these messages (sent, delivered,
 * read, failed). Only ids, statuses and times; never a number or a text.
 */
function handleSendStatus(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const ids = (url.searchParams.get('ids') ?? '').split(',').filter((id) => MESSAGE_ID.test(id)).slice(0, 50);
  sendJson(res, 200, { status: 'ok', webhook: webhook.enabled, statuses: messageStatuses.get(ids) });
}

/** The raw body of Meta's webhook call (the signature is over these exact bytes). */
function readRaw(req, limit) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) req.destroy();
      else chunks.push(chunk);
    });
    req.on('end', () => (size > limit ? reject(new Error('too_large')) : resolveBody(Buffer.concat(chunks))));
    req.on('error', reject);
  });
}

/** GET (Meta's subscription check) and POST (statuses) /api/whatsapp/webhook. */
async function handleWebhook(req, res) {
  if (!webhook.enabled) return sendJson(res, 404, keyNotSet('WHATSAPP_APP_SECRET'));
  if (req.method === 'GET') {
    const challenge = verifySubscription(new URL(req.url ?? '/', 'http://localhost').searchParams, webhook.verifyToken);
    if (challenge === null) return send(res, 403, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Forbidden\n', false);
    return send(res, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, challenge, false);
  }
  let raw;
  try {
    raw = await readRaw(req, 512 * 1024);
  } catch {
    return sendJson(res, 413, { status: 'error', reason: 'too_large' });
  }
  if (!signatureValid(raw, String(req.headers['x-hub-signature-256'] ?? ''), webhook.appSecret)) {
    console.warn('WhatsApp webhook: signature did not match WHATSAPP_APP_SECRET; ignored.');
    return sendJson(res, 401, { status: 'error', reason: 'bad_signature' });
  }
  let body;
  try {
    body = JSON.parse(raw.toString('utf8'));
  } catch {
    return sendJson(res, 400, { status: 'error', reason: 'bad_request' });
  }
  const statuses = statusesIn(body);
  for (const s of statuses) messageStatuses.record(s);
  if (statuses.length) console.log(`WhatsApp webhook: ${statuses.length} status update(s) (${[...new Set(statuses.map((s) => s.status))].join(', ')}).`);
  sendJson(res, 200, { status: 'ok' });
}

/** A shop's records, up to MAX_SHOP_BYTES. */
function readShopBody(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_SHOP_BYTES * 2) req.destroy();
      else if (size <= MAX_SHOP_BYTES) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > MAX_SHOP_BYTES) return reject(new ShopError('too_large', 413));
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new ShopError('bad_request', 400));
      }
    });
    req.on('error', () => reject(new ShopError('bad_request', 400)));
  });
}

/**
 * GET /api/shop: a shop's records, for the holder of its shop key (X-Shop-Key).
 * PUT /api/shop: save them. DELETE /api/shop: delete the shop for good. From this page only.
 */
async function handleShop(req, res) {
  if (!shopStore) return sendJson(res, 404, { status: 'error', reason: 'disabled' });
  if (!fromThisPage(req)) return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
  if (!allowShop(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });
  const key = String(req.headers['x-shop-key'] ?? '');
  try {
    if (req.method === 'GET') return sendJson(res, 200, { status: 'ok', ...shopStore.load(key) });
    // DELETE: the owner deleted the shop; its copy here goes too, for good.
    if (req.method === 'DELETE') return sendJson(res, 200, { status: 'ok', ...shopStore.remove(key) });
    if (!/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) throw new ShopError('forbidden', 403);
    const body = await readShopBody(req);
    sendJson(res, 200, { status: 'ok', ...shopStore.save(key, body?.db) });
  } catch (error) {
    const failure = error instanceof ShopError ? error : new ShopError('unavailable', 500);
    if (failure.status >= 500) console.warn(`Shop storage failed: ${error instanceof Error ? error.message : String(error)}`);
    if (!res.headersSent && !res.destroyed) sendJson(res, failure.status, { status: 'error', reason: failure.reason });
  }
}

/** Photos as JSON (data URLs), up to three of MAX_PHOTO_BYTES each. */
function readPhotoBody(req) {
  const limit = MAX_PHOTOS * MAX_PHOTO_BYTES * 1.4 + 16 * 1024;
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit * 2) req.destroy();
      else if (size <= limit) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > limit) return reject(new PhotoError('too_large', 413));
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new PhotoError('bad_request', 400));
      }
    });
    req.on('error', () => reject(new PhotoError('bad_request', 400)));
  });
}

/** POST /api/photos: what the technician's photos show. Off without the internet-answers key. */
async function handlePhotos(req, res) {
  if (!runPhotos) return sendJson(res, 404, keyNotSet('INTERNET_ANSWERS_API_KEY'));
  if (!fromThisPage(req) || !/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) {
    return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
  }
  if (!allowPhotos(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });
  try {
    const request = validatePhotos(await readPhotoBody(req));
    sendJson(res, 200, await runPhotos(request));
  } catch (error) {
    const reason = error instanceof PhotoError ? error.reason : 'unavailable';
    // The photos and what was said are never logged.
    console.warn(`Photo check failed: ${reason}`);
    if (!res.headersSent && !res.destroyed) sendJson(res, error instanceof PhotoError ? error.status : 502, { status: 'error', reason });
  }
}

/**
 * GET  /api/stories          the approved stories, for the landing page
 * POST /api/stories          a new story from the page, kept for review
 * GET  /api/stories/review   the stories waiting (X-Review-Key)
 * POST /api/stories/review   { id, decision: "approve" | "reject" } (X-Review-Key)
 */
async function handleStories(req, res, path) {
  if (!storyStore) return sendJson(res, 404, keyNotSet('STORIES_REVIEW_KEY'));
  try {
    if (path === '/api/stories/review') {
      if (!allowReview(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });
      if (!storyStore.canReview(req.headers['x-review-key'])) return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
      if (req.method === 'GET') return sendJson(res, 200, { status: 'ok', stories: storyStore.pending() });
      const body = await readJson(req);
      return sendJson(res, 200, { status: 'ok', ...storyStore.decide(body?.id, body?.decision) });
    }
    if (req.method === 'GET') return sendJson(res, 200, { status: 'ok', stories: storyStore.shown() });
    if (!fromThisPage(req) || !/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) {
      return sendJson(res, 403, { status: 'error', reason: 'forbidden' });
    }
    if (!allowStory(clientOf(req))) return sendJson(res, 429, { status: 'error', reason: 'busy' });
    storyStore.add(validateStory(await readJson(req)));
    // What was written is not logged.
    console.log('A story was sent for review.');
    return sendJson(res, 201, { status: 'ok' });
  } catch (error) {
    const failure = error instanceof StoryError || error instanceof AssistError ? error : new StoryError('unavailable', 500);
    if (failure.status >= 500) console.warn(`Stories failed: ${error instanceof Error ? error.message : String(error)}`);
    if (!res.headersSent && !res.destroyed) sendJson(res, failure.status, { status: 'error', reason: failure.reason });
  }
}

const server = createServer((req, res) => {
  const storyPath = (req.url ?? '').split('?')[0];
  if ((req.method === 'GET' || req.method === 'POST') && (storyPath === '/api/stories' || storyPath === '/api/stories/review')) {
    void handleStories(req, res, storyPath);
    return;
  }
  const head = req.method === 'HEAD';
  if (req.method === 'POST' && (req.url ?? '').split('?')[0] === '/api/assist') {
    void handleAssist(req, res);
    return;
  }
  if ((req.method === 'GET' || req.method === 'PUT' || req.method === 'DELETE') && (req.url ?? '').split('?')[0] === '/api/shop') {
    void handleShop(req, res);
    return;
  }
  if (req.method === 'POST' && (req.url ?? '').split('?')[0] === '/api/photos') {
    void handlePhotos(req, res);
    return;
  }
  if (req.method === 'GET' && (req.url ?? '').split('?')[0] === '/api/send/status') {
    handleSendStatus(req, res);
    return;
  }
  if ((req.method === 'GET' || req.method === 'POST') && (req.url ?? '').split('?')[0] === '/api/whatsapp/webhook') {
    void handleWebhook(req, res);
    return;
  }
  if (req.method === 'POST' && (req.url ?? '').split('?')[0] === '/api/send') {
    void handleSend(req, res);
    return;
  }
  if (req.method === 'POST' && (req.url ?? '').split('?')[0] === '/api/speak') {
    void handleSpeak(req, res);
    return;
  }
  if (req.method === 'POST' && (req.url ?? '').split('?')[0] === '/api/transcribe') {
    void handleTranscribe(req, res);
    return;
  }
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
  // Addresses under /api/ are never the app itself.
  if (path.startsWith('/api/')) {
    send(res, 404, JSON_HEADERS, JSON.stringify({ status: 'error', reason: 'not_found' }), head);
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
  console.log('No API keys are needed to run. Shop data stays in each browser (localStorage).');
  console.log(
    runTranscribe
      ? `Speech to text: Sarvam AI ${speech.model} (SARVAM_API_KEY is set), at most ${speech.dailyLimit} recordings a day. The browser's own recognition stays as the fallback.`
      : "Speech to text: Key not set (SARVAM_API_KEY), so the browser's own recognition is used (the fallback). Set SARVAM_API_KEY to use Sarvam AI Saaras v4 for Hindi, Gujarati, English and mixed speech.",
  );
  console.log(
    runSpeak
      ? `Spoken replies: Sarvam AI ${voice.model} voices, one per language (Hindi ${voice.voices.hi}, Hinglish ${voice.voices.hinglish}, English ${voice.voices.en}, Gujarati ${voice.voices.gu}, Marathi ${voice.voices.mr}, Kannada ${voice.voices.kn}), at most ${voice.dailyLimit} new clips a day. The phone's own voice stays as the fallback.`
      : "Spoken replies: Key not set (SARVAM_API_KEY), so the phone's own voices are used. With SARVAM_API_KEY set, replies are spoken by Sarvam's natural voice for each language.",
  );
  console.log(
    keylessSearch
      ? `Internet answers: ON, with no API key (a public web search and the result pages; WEB_SEARCH=off turns it off), at most ${assist.dailyLimit} lookups a day. Used only when the shop has no record. INTERNET_ANSWERS_API_KEY, if set, uses Claude instead.`
      : runAssist
      ? `Internet answers: ON (${assist.model}, up to ${assist.maxSearches} web searches per lookup, at most ${assist.dailyLimit} lookups a day). Used only when the shop has no record.`
      : 'Internet answers: off (WEB_SEARCH=off, and Key not set: INTERNET_ANSWERS_API_KEY). Remove WEB_SEARCH=off for a keyless web search, or set INTERNET_ANSWERS_API_KEY (your Anthropic API key) to let the app search the web when the shop has no record.',
  );
  if (!assist.enabled && process.env.ANTHROPIC_API_KEY?.trim()) {
    console.log('ANTHROPIC_API_KEY is set here but is not used by this app. To switch internet answers on, set INTERNET_ANSWERS_API_KEY.');
  }
  console.log(
    shopStore
      ? `Real shops are kept on this server in ${storage.dir} (SHOP_DATA_DIR), each reached only with its own shop key.`
      : `Real shops are kept only in each browser (${storage.why ?? 'server storage off'}).`,
  );
  console.log(
    storyStore
      ? 'Shared stories: ON. Stories sent from the landing page wait for review with STORIES_REVIEW_KEY; only approved ones are shown.'
      : `Shared stories: Key not set (STORIES_REVIEW_KEY), so this is off. ${shopStore ? 'Set STORIES_REVIEW_KEY (16+ characters)' : 'Needs server storage (SHOP_DATA_DIR) and STORIES_REVIEW_KEY'} to collect stories from the landing page.`,
  );
  console.log(
    runSend
      ? `Sending records: WhatsApp Cloud API, phone number id ${messaging.phoneNumberId}. Messages are sent only after a "yes".`
      : 'Sending records: Key not set (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID), so this is off. Set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID to send job records and receipts by WhatsApp.',
  );
  console.log(
    webhook.enabled
      ? 'WhatsApp delivery status: on (webhook at /api/whatsapp/webhook; delivered, read and failed are shown on each job).'
      : 'WhatsApp delivery status: Key not set (WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET), so only "accepted by WhatsApp" is shown, never "delivered".',
  );
  if (messaging.enabled) console.log(
    messaging.template
      ? `WhatsApp receipts to customers: template "${messaging.template}" (${messaging.templateLang}), so customers who never wrote to the shop's number are reached.`
      : 'WhatsApp receipts to customers: no template (WHATSAPP_RECEIPT_TEMPLATE), so only customers who wrote to the shop\'s number in the last 24 hours can be reached.',
  );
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
