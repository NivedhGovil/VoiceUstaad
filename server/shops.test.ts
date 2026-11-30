import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createShopStore, parseShopKey, ShopError, shopStorageSettings } from './shops.mjs';

const SECRET = 'a'.repeat(43);
const KEY = `s_abc123.${SECRET}`;
const shop = (id = 's_abc123', extra: Record<string, unknown> = {}) => ({ shop: { id, name: 'Shakti TV', ...extra }, users: [{ id: 'u_01', name: 'Imranbhai' }], jobs: [] });

describe('real shops kept on the server', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vu-shops-'));
  const store = createShopStore({ dir, now: () => 1000 });

  it('is on by default, off with SHOP_STORAGE=off, and off when the folder cannot be written', () => {
    expect(shopStorageSettings({ SHOP_DATA_DIR: dir }).enabled).toBe(true);
    expect(shopStorageSettings({ SHOP_DATA_DIR: dir, SHOP_STORAGE: 'off' }).enabled).toBe(false);
    // A folder under a file can never be made.
    const file = join(dir, 'not-a-folder');
    writeFileSync(file, '');
    expect(shopStorageSettings({ SHOP_DATA_DIR: join(file, 'shops') }).enabled).toBe(false);
  });

  it('reads a shop key, and refuses anything else', () => {
    expect(parseShopKey(KEY)).toEqual({ id: 's_abc123', secret: SECRET });
    expect(() => parseShopKey('s_abc123')).toThrow(ShopError);
    expect(() => parseShopKey(`../x.${SECRET}`)).toThrow(ShopError);
    expect(() => parseShopKey('s_abc123.short')).toThrow(ShopError);
  });

  it('keeps a shop for its key, and gives it back only for that key', () => {
    store.save(KEY, shop());
    expect(store.load(KEY)).toEqual({ db: shop(), savedAt: 1000 });
    expect(() => store.load(`s_abc123.${'b'.repeat(43)}`)).toThrow(expect.objectContaining({ reason: 'wrong_key' }));
    expect(() => store.save(`s_abc123.${'b'.repeat(43)}`, shop())).toThrow(expect.objectContaining({ reason: 'wrong_key' }));
    expect(() => store.load(`s_other1.${SECRET}`)).toThrow(expect.objectContaining({ reason: 'not_found' }));
    // Only a hash of the secret is on disk.
    const file = readFileSync(join(dir, 's_abc123.json'), 'utf8');
    expect(file).not.toContain(SECRET);
    expect(readdirSync(dir).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });

  it("never keeps the demo shop, or a shop under another shop's id", () => {
    expect(() => store.save(`s_demo01.${SECRET}`, shop('s_demo01', { demo: true }))).toThrow(expect.objectContaining({ reason: 'demo' }));
    expect(() => store.save(KEY, shop('s_someone'))).toThrow(expect.objectContaining({ reason: 'bad_request' }));
  });

  it('a shop file it cannot read is an error, never "no shop" (so no one can claim it with a new key)', () => {
    const own = mkdtempSync(join(tmpdir(), 'vu-shops-bad-'));
    const st = createShopStore({ dir: own, now: () => 5 });
    writeFileSync(join(own, 's_bad001.json'), '{"keyHash": "half-writ');
    const key = `s_bad001.${'b'.repeat(43)}`;
    expect(() => st.load(key)).toThrow(expect.objectContaining({ reason: 'unavailable' }));
    expect(() => st.save(key, shop('s_bad001'))).toThrow(expect.objectContaining({ reason: 'unavailable' }));
    // Its temp files are never left behind, and each save writes under its own name.
    st.save(`s_new001.${'c'.repeat(43)}`, shop('s_new001'));
    expect(readdirSync(own).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('deleting a shop for good', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vu-shops-del-'));
  const store = createShopStore({ dir, now: () => 2000 });
  const KEY2 = `s_del456.${'b'.repeat(43)}`;

  it('only with its own key; then it is gone, and a new save starts a new shop', () => {
    store.save(KEY2, shop('s_del456'));
    expect(() => store.remove(`s_del456.${'c'.repeat(43)}`)).toThrow(ShopError);
    expect(store.exists('s_del456')).toBe(true);
    expect(store.remove(KEY2)).toEqual({ removed: true });
    expect(store.exists('s_del456')).toBe(false);
    expect(() => store.load(KEY2)).toThrow(ShopError);
    // Already gone: nothing to do.
    expect(store.remove(KEY2)).toEqual({ removed: false });
    expect(readdirSync(dir).filter((f) => f.startsWith('s_del456'))).toHaveLength(0);
  });
});
