import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The multi-shop store against a real (in-memory) localStorage: each test
 * loads the store module afresh, as a new page load does.
 */

class MemoryStorage {
  data = new Map<string, string>();
  getItem = (key: string): string | null => this.data.get(key) ?? null;
  setItem = (key: string, value: string): void => void this.data.set(key, value);
  removeItem = (key: string): void => void this.data.delete(key);
}

let storage: MemoryStorage;

async function load() {
  vi.resetModules();
  (globalThis as unknown as { window: unknown }).window = { localStorage: storage, addEventListener: () => undefined };
  const db = await import('./db');
  const seed = await import('./seed');
  const shops = await import('./newShop');
  return { ...db, ...seed, ...shops };
}

const profile = (name: string, trade: string) => ({
  name,
  ownerName: 'Amit Patel',
  city: 'Surat',
  trade,
  lang: 'hinglish' as const,
  currency: 'INR' as const,
});

beforeEach(() => {
  storage = new MemoryStorage();
});

describe('shops on one device', () => {
  it('a fresh device has no shop open, so the welcome page shows', async () => {
    const s = await load();
    expect(s.getActive()).toBeNull();
    expect(s.listShops()).toEqual([]);
  });

  it('a new shop starts with its own people and no knowledge, jobs, prices or words', async () => {
    const s = await load();
    const db = s.newShop(profile('Shakti Electronics', 'electronics'), { name: 'Imranbhai', lang: 'hinglish' }, [
      { name: 'Nish', lang: 'hinglish' },
      { name: 'Arjun', lang: 'en' },
      { name: '  ', lang: 'en' },
    ], 1_000);
    expect(db.users.map((u) => [u.name, u.role])).toEqual([
      ['Amit Patel', 'owner'],
      ['Imranbhai', 'ustaad'],
      ['Nish', 'technician'],
      ['Arjun', 'technician'],
    ]);
    expect(db.jobs).toEqual([]);
    expect(db.fixes).toEqual([]);
    expect(db.questions).toEqual([]);
    expect(db.words).toEqual([]);
    expect(db.prices).toEqual({});
    expect(db.shop.demo).toBeFalsy();
    // Every machine of an electronics shop goes to its one Ustaad.
    const ustaad = db.users.find((u) => u.role === 'ustaad')!.id;
    expect(Object.values(db.shop.ustaadByMachine ?? {})).not.toHaveLength(0);
    expect(new Set(Object.values(db.shop.ustaadByMachine ?? {}))).toEqual(new Set([ustaad]));
    expect(Object.keys(db.shop.ustaadByMachine ?? {})).toContain('tv');
    expect(Object.keys(db.shop.ustaadByMachine ?? {})).not.toContain('microwave');
  });

  it('a shop is saved in its own slot and opens again after a reload', async () => {
    let s = await load();
    const db = s.newShop(profile('Shakti Electronics', 'electronics'), { name: 'Imranbhai', lang: 'hinglish' }, [{ name: 'Nish', lang: 'hinglish' }], 1_000);
    s.addShop(db);
    s.update((d) => ({ ...d, shop: { ...d.shop, name: 'Shakti Electronics & Mobile' } }));

    s = await load();
    expect(s.getActive()?.shop.name).toBe('Shakti Electronics & Mobile');
    expect(s.listShops().map((e) => e.name)).toEqual(['Shakti Electronics & Mobile']);
    expect(storage.data.has(`voice-ustaad:shop:${db.shop.id}`)).toBe(true);
  });

  it('two shops never see each other\'s people or records', async () => {
    const s = await load();
    const a = s.newShop(profile('Shakti Electronics', 'electronics'), { name: 'Imranbhai', lang: 'hinglish' }, [{ name: 'Nish', lang: 'hinglish' }], 1_000);
    s.addShop(a);
    s.update((d) => ({ ...d, prices: { tv_backlight: 1800 } }));
    const b = s.newShop(profile('Kaveri Auto Works', 'automobile'), { name: 'Gowda sir', lang: 'en' }, [{ name: 'Ravi', lang: 'en' }], 2_000);
    s.addShop(b);
    expect(s.getActive()?.users.map((u) => u.name)).toEqual(['Amit Patel', 'Gowda sir', 'Ravi']);
    expect(s.getActive()?.prices).toEqual({});

    s.openShop(a.shop.id as string);
    expect(s.getActive()?.users.map((u) => u.name)).toEqual(['Amit Patel', 'Imranbhai', 'Nish']);
    expect(s.getActive()?.prices).toEqual({ tv_backlight: 1800 });
  });

  it('resetting the demo replaces only the demo slot', async () => {
    const s = await load();
    const real = s.newShop(profile('Shakti Electronics', 'electronics'), { name: 'Imranbhai', lang: 'hinglish' }, [{ name: 'Nish', lang: 'hinglish' }], 1_000);
    s.addShop(real);
    const before = storage.getItem(`voice-ustaad:shop:${real.shop.id}`);

    s.openDemo();
    const demo = s.getActive()!;
    expect(demo.shop.demo).toBe(true);
    expect(demo.shop.name).toBe(s.DEMO_SHOP_NAME);
    const seeded = demo.jobs.length;
    s.update((d) => ({ ...d, jobs: [] }));
    expect(s.getActive()!.jobs).toHaveLength(0);

    s.resetDemo();
    expect(s.getActive()!.jobs).toHaveLength(seeded);
    expect(storage.getItem(`voice-ustaad:shop:${real.shop.id}`)).toBe(before);
    expect(s.listShops().map((e) => e.name).sort()).toEqual([s.DEMO_SHOP_NAME, 'Shakti Electronics'].sort());
  });

  it('removing a shop deletes its slot and nothing else', async () => {
    const s = await load();
    const a = s.newShop(profile('A', 'plumbing'), { name: 'U', lang: 'en' }, [{ name: 'T', lang: 'en' }], 1_000);
    const b = s.newShop(profile('B', 'electrical'), { name: 'V', lang: 'en' }, [{ name: 'W', lang: 'en' }], 2_000);
    s.addShop(a);
    s.addShop(b);
    s.removeShop(b.shop.id as string);
    expect(s.getActive()).toBeNull();
    expect(storage.data.has(`voice-ustaad:shop:${b.shop.id}`)).toBe(false);
    expect(s.listShops().map((e) => e.name)).toEqual(['A']);
  });

  it('data from the first builds becomes the demo shop, and the device opens on the welcome page', async () => {
    let s = await load();
    const legacy = s.createSeed(5_000);
    legacy.jobs = legacy.jobs.slice(0, 3);
    storage.setItem('voice-ustaad:db:v1', JSON.stringify(legacy));

    s = await load();
    expect(s.getActive()).toBeNull();
    expect(storage.getItem('voice-ustaad:db:v1')).toBeNull();
    expect(s.listShops()).toEqual([expect.objectContaining({ id: 'demo', demo: true })]);
    s.openDemo();
    expect(s.getActive()!.shop.demo).toBe(true);
    // The records saved by the earlier build are kept, not replaced by a fresh seed.
    expect(s.getActive()!.jobs).toHaveLength(3);
  });
});
