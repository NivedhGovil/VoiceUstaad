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
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync, accessSync, constants } from 'node:fs';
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

  /**
   * A shop's file, or null when there is none. Any other trouble (no
   * permission, too many open files, a half-read file) is an error, never
   * "no shop": otherwise the next save would claim the shop with a new key.
   * @param {string} id
   */
  function readFile(id) {
    let text;
    try {
      text = readFileSync(fileOf(id), 'utf8');
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return null;
      throw new ShopError('unavailable', 503);
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new ShopError('unavailable', 503);
    }
  }

  /**
   * Each shop's key hash and first-save time, kept after the first read, so a
   * save does not read and parse the whole stored file only to check the key.
   * Both never change once a shop exists.
   * @type {Map<string, { keyHash: string, createdAt: number }>}
   */
  const heads = new Map();
  /** @param {string} id */
  function headOf(id) {
    const known = heads.get(id);
    if (known) return known;
    const stored = readFile(id);
    if (!stored) return null;
    const head = { keyHash: stored.keyHash, createdAt: stored.createdAt };
    if (heads.size > 5000) heads.clear();
    heads.set(id, head);
    return head;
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
   * Delete a shop for good, for the holder of its key. A shop that is not here is already gone.
   * @param {string} key
   */
  function remove(key) {
    const { id, secret } = parseShopKey(key);
    const stored = headOf(id);
    if (!stored) return { removed: false };
    if (!same(stored.keyHash, hashOf(secret))) throw new ShopError('wrong_key', 403);
    try {
      unlinkSync(fileOf(id));
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code !== 'ENOENT') throw new ShopError('unavailable', 503);
    }
    heads.delete(id);
    return { removed: true };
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
    const stored = headOf(id);
    const keyHash = hashOf(secret);
    if (stored && !same(stored.keyHash, keyHash)) throw new ShopError('wrong_key', 403);
    const savedAt = now();
    const body = JSON.stringify({ keyHash, createdAt: stored?.createdAt ?? savedAt, savedAt, db });
    if (Buffer.byteLength(body) > MAX_SHOP_BYTES + 4096) throw new ShopError('too_large', 413);
    // A temp name no other save can share, even from another container on the same folder.
    const tmp = `${fileOf(id)}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    writeFileSync(tmp, body, { mode: 0o600 });
    renameSync(tmp, fileOf(id));
    if (!stored) heads.set(id, { keyHash, createdAt: savedAt });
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

  return { load, save, remove, exists };
}
