// @ts-check
/**
 * Keeping each real shop on the app's own server, so its records outlive the
 * browser: clearing site data, a new phone, or a second phone in the shop.
 *
 * There are no accounts (the app has no login wall). A shop is reached with
 * its shop key, made on the device when the shop is set up and shown to the
 * owner in Settings: `<shop id>.<secret>`. The server keeps only a hash of
 * the secret, set by the first save, and every later read or save must bring
 * the same secret. The demonstration shop is never stored.
 *
 * Storage is one JSON file per shop in SHOP_DATA_DIR (in Docker, a volume),
 * written to a temporary file and renamed, so a crash never leaves half a file.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync, accessSync, constants } from 'node:fs';
import { join, resolve } from 'node:path';

export const MAX_SHOP_BYTES = 8 * 1024 * 1024;
const ID = /^[A-Za-z0-9_-]{6,64}$/;
const SECRET = /^[A-Za-z0-9_-]{32,128}$/;

export class ShopError extends Error {
  /** @param {string} reason @param {number} status */
  constructor(reason, status) {
    super(reason);
    this.reason = reason;
    this.status = status;
  }
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {{ enabled: boolean, dir: string, why?: string }}
 */
export function shopStorageSettings(env) {
  if ((env.SHOP_STORAGE ?? '').trim().toLowerCase() === 'off') return { enabled: false, dir: '', why: 'SHOP_STORAGE=off' };
  const dir = resolve((env.SHOP_DATA_DIR ?? '').trim() || './data/shops');
  try {
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
    return { enabled: true, dir };
  } catch (error) {
    return { enabled: false, dir, why: `cannot write to ${dir}: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** @param {string} key */
export function parseShopKey(key) {
  const text = String(key ?? '').trim();
  const dot = text.lastIndexOf('.');
  const id = text.slice(0, dot);
  const secret = text.slice(dot + 1);
  if (dot < 1 || !ID.test(id) || !SECRET.test(secret)) throw new ShopError('bad_key', 400);
  return { id, secret };
}

const hashOf = (/** @type {string} */ secret) => createHash('sha256').update(secret).digest('hex');
const same = (/** @type {string} */ a, /** @type {string} */ b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * @param {{ dir: string, now?: () => number }} deps
 */
export function createShopStore({ dir, now = () => Date.now() }) {
  const fileOf = (/** @type {string} */ id) => join(dir, `${id}.json`);

  /** @param {string} id */
  function readFile(id) {
    try {
      return JSON.parse(readFileSync(fileOf(id), 'utf8'));
    } catch {
      return null;
    }
  }

  /** @param {string} key */
  function load(key) {
    const { id, secret } = parseShopKey(key);
    const stored = readFile(id);
    if (!stored) throw new ShopError('not_found', 404);
    if (!same(stored.keyHash, hashOf(secret))) throw new ShopError('wrong_key', 403);
    return { db: stored.db, savedAt: stored.savedAt };
  }

  /**
   * @param {string} key
   * @param {any} db
   */
  function save(key, db) {
    const { id, secret } = parseShopKey(key);
    if (!db || typeof db !== 'object' || !db.shop || !Array.isArray(db.users) || !Array.isArray(db.jobs)) throw new ShopError('bad_request', 400);
    // Sample data is never kept as anyone's shop.
    if (db.shop.demo) throw new ShopError('demo', 400);
    if (db.shop.id !== id) throw new ShopError('bad_request', 400);
    const stored = readFile(id);
    const keyHash = hashOf(secret);
    if (stored && !same(stored.keyHash, keyHash)) throw new ShopError('wrong_key', 403);
    const savedAt = now();
    const body = JSON.stringify({ keyHash, createdAt: stored?.createdAt ?? savedAt, savedAt, db });
    if (Buffer.byteLength(body) > MAX_SHOP_BYTES + 4096) throw new ShopError('too_large', 413);
    const tmp = `${fileOf(id)}.${process.pid}.tmp`;
    writeFileSync(tmp, body, { mode: 0o600 });
    renameSync(tmp, fileOf(id));
    return { savedAt };
  }

  /** @param {string} id */
  const exists = (id) => {
    try {
      return statSync(fileOf(id)).isFile();
    } catch {
      return false;
    }
  };

  return { load, save, exists };
}
