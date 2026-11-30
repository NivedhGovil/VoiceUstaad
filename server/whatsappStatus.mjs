// @ts-check
/**
 * What happened to a WhatsApp message after WhatsApp accepted it.
 *
 * WhatsApp reports each message's progress (sent, delivered, read, failed) by
 * calling the business's webhook. This module checks that a call really came
 * from Meta (the X-Hub-Signature-256 header, an HMAC-SHA256 of the raw body
 * with the app secret), reads the statuses out of it, and keeps the latest
 * status of each message id, so the page can show it on the job.
 *
 * Only message ids, statuses, times and WhatsApp's error codes are kept: no
 * phone number and no message text. With server storage on, they are written
 * to one small JSON file so a restart does not lose them.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Later statuses never go back to earlier ones (a late "sent" after "read"). */
const RANK = { sent: 1, delivered: 2, read: 3, failed: 4 };
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_IDS = 20_000;
/** WhatsApp message ids: "wamid." and base64-ish characters. */
export const MESSAGE_ID = /^[A-Za-z0-9._=:+/-]{8,200}$/;

/**
 * @typedef {{ status: 'sent' | 'delivered' | 'read' | 'failed', at: number, error?: { code: number, title: string } }} MessageStatus
 */

/**
 * Settings from the environment. The webhook is on only with both values.
 * @param {Record<string, string | undefined>} env
 */
export function webhookSettings(env) {
  const verifyToken = (env.WHATSAPP_VERIFY_TOKEN ?? '').trim();
  const appSecret = (env.WHATSAPP_APP_SECRET ?? '').trim();
  return { enabled: verifyToken.length >= 8 && appSecret.length >= 8, verifyToken, appSecret };
}

/**
 * Meta's subscription check: GET ?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…
 * @param {URLSearchParams} query
 * @param {string} verifyToken
 * @returns {string | null} The challenge to echo, or null to refuse.
 */
export function verifySubscription(query, verifyToken) {
  if (!verifyToken || query.get('hub.mode') !== 'subscribe') return null;
  const given = Buffer.from(query.get('hub.verify_token') ?? '');
  const want = Buffer.from(verifyToken);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  const challenge = query.get('hub.challenge') ?? '';
  return /^[\w-]{1,200}$/.test(challenge) ? challenge : null;
}

/**
 * The X-Hub-Signature-256 header is "sha256=" and the hex HMAC of the raw body.
 * @param {Buffer} raw
 * @param {string | undefined} header
 * @param {string} appSecret
 */
export function signatureValid(raw, header, appSecret) {
  if (!appSecret || typeof header !== 'string' || !header.startsWith('sha256=')) return false;
  const given = Buffer.from(header.slice(7), 'hex');
  const want = createHmac('sha256', appSecret).update(raw).digest();
  return given.length === want.length && timingSafeEqual(given, want);
}

/**
 * Every message status in a webhook body.
 * @param {any} body
 * @returns {Array<{ id: string } & MessageStatus>}
 */
export function statusesIn(body) {
  /** @type {Array<{ id: string } & MessageStatus>} */
  const out = [];
  for (const entry of Array.isArray(body?.entry) ? body.entry : []) {
    for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
      for (const s of Array.isArray(change?.value?.statuses) ? change.value.statuses : []) {
        const id = String(s?.id ?? '');
        const status = String(s?.status ?? '');
        if (!MESSAGE_ID.test(id) || !(status in RANK)) continue;
        const seconds = Number(s?.timestamp);
        const at = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : Date.now();
        const e = Array.isArray(s?.errors) ? s.errors[0] : undefined;
        const error = e ? { code: Number(e.code) || 0, title: String(e.title ?? e.message ?? '').slice(0, 200) } : undefined;
        out.push({ id, status: /** @type {MessageStatus['status']} */ (status), at, ...(error ? { error } : {}) });
      }
    }
  }
  return out;
}

/**
 * The latest status of each message id, kept in memory and, when a file is
 * given, on disk.
 * @param {{ file?: string, now?: () => number }} [options]
 */
export function createStatusStore({ file, now = Date.now } = {}) {
  /** @type {Map<string, MessageStatus>} */
  const map = new Map();
  if (file) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      for (const [id, s] of Object.entries(saved ?? {})) if (MESSAGE_ID.test(id) && s && typeof s === 'object' && /** @type {any} */ (s).status in RANK) map.set(id, /** @type {MessageStatus} */ (s));
    } catch {
      /* no file yet */
    }
  }
  let timer = /** @type {NodeJS.Timeout | null} */ (null);
  const save = () => {
    if (!file || timer) return;
    timer = setTimeout(() => {
      timer = null;
      try {
        mkdirSync(dirname(file), { recursive: true });
        const tmp = `${file}.tmp`;
        writeFileSync(tmp, JSON.stringify(Object.fromEntries(map)));
        renameSync(tmp, file);
      } catch (error) {
        console.warn(`WhatsApp statuses could not be saved: ${error instanceof Error ? error.message : String(error)}`);
      }
    }, 500);
    timer.unref?.();
  };
  const prune = () => {
    const cutoff = now() - KEEP_MS;
    for (const [id, s] of map) if (s.at < cutoff) map.delete(id);
    while (map.size > MAX_IDS) map.delete(/** @type {string} */ (map.keys().next().value));
  };
  return {
    /** @param {{ id: string } & MessageStatus} s */
    record(s) {
      const before = map.get(s.id);
      if (before && RANK[before.status] > RANK[s.status]) return;
      map.delete(s.id);
      map.set(s.id, { status: s.status, at: s.at, ...(s.error ? { error: s.error } : {}) });
      prune();
      save();
    },
    /** @param {string[]} ids */
    get(ids) {
      /** @type {Record<string, MessageStatus>} */
      const out = {};
      for (const id of ids) {
        const s = map.get(id);
        if (s) out[id] = s;
      }
      return out;
    },
    size: () => map.size,
  };
}
