import { useSyncExternalStore } from 'react';
import type { DB } from '../domain/types';
import { followUstaads } from '../kb/kb';
import { tradeOf } from '../lexicon';
import { createSeed, DB_VERSION, DEMO_SHOP_ID, emptyConversation, IDS } from './seed';

/**
 * Shops live in the browser's localStorage, as the brief asks: no server, no
 * account, no API key. Open two tabs and they stay in step.
 *
 * Every shop has its own storage slot, and an index says which shops this
 * device holds and which one is open. Nothing is shared between slots: one
 * shop's people, jobs, fixes and words never appear in another's. The
 * demonstration shop is one more slot, marked as a demo, and can be reset
 * without touching any real shop.
 */
const INDEX_KEY = 'voice-ustaad:shops:v2';
const shopKey = (id: string): string => `voice-ustaad:shop:${id}`;
/** Where the first builds kept their one (demo-seeded) shop. */
const LEGACY_KEY = 'voice-ustaad:db:v1';

export interface ShopEntry {
  id: string;
  name: string;
  demo?: boolean;
  createdAt: number;
  /** Remembered so the welcome page can offer "carry on": where, when, and who was last in. */
  city?: string;
  lastOpenedAt?: number;
  lastUserId?: string;
  lastUserName?: string;
}

interface ShopIndex {
  shops: ShopEntry[];
  /** The shop that is open on this device; null shows the welcome page. */
  activeId: string | null;
}

let index: ShopIndex | null = null;
/** The open shop, and the slot it came from. */
let state: DB | null = null;
let stateId: string | null = null;
let persistent = true;
const listeners = new Set<() => void>();

function isDB(value: unknown): value is DB {
  const db = value as DB | null;
  return (
    !!db &&
    typeof db === 'object' &&
    db.version === DB_VERSION &&
    Array.isArray(db.jobs) &&
    Array.isArray(db.fixes) &&
    Array.isArray(db.users) &&
    db.users.length > 0 &&
    !!db.convos &&
    !!db.seq
  );
}

/** Two tips an earlier build seeded in the Ustaad's name. The brief gives him one; these are never spoken. */
const RETIRED_SEED_TIPS = ['Fuse dobara ude toh door switch dekho.', 'Gas bharne se pehle leak dhoondho.'];

/** The six people the first build seeded. Ids, names and roles: all three must still match. */
const FIRST_DEMO_PEOPLE: ReadonlyArray<readonly [string, string, string]> = [
  [IDS.rohan, 'Rohan', 'technician'],
  [IDS.imran, 'Imran', 'technician'],
  [IDS.jignesh, 'Jignesh', 'technician'],
  [IDS.sunil, 'Sunil', 'technician'],
  [IDS.ramesh, 'Rameshbhai', 'ustaad'],
  [IDS.owner, 'Hasmukhbhai', 'owner'],
];

/** Is this still the demo shop exactly as the first build seeded it, with nobody added, renamed or moved? */
function isFirstDemoShop(db: DB): boolean {
  return (
    db.users.length === FIRST_DEMO_PEOPLE.length &&
    FIRST_DEMO_PEOPLE.every(([id, name, role]) => {
      const person = db.users.find((u) => u.id === id);
      return !!person && person.name === name && person.role === role && (!person.ustaadId || person.ustaadId === IDS.ramesh);
    })
  );
}

/**
 * Bring data saved by an earlier build in line with the current rules.
 * Exported for its tests; the app calls it when it reads what the browser saved.
 */
export function upgrade(db: DB): DB {
  for (const record of db.fixes) {
    const tip = record.tip?.text;
    if (tip && typeof tip === 'object' && RETIRED_SEED_TIPS.includes(tip.hinglish)) delete record.tip;
    // A fix sent back after repeat visits was approved, and now stays approved while it is re-checked.
    if (record.status === 'pending' && record.recheck?.reason === 'repeat_visits') record.status = 'approved';
  }

  // The Ustaad now varies by product. Until now each person had one Ustaad for everything.
  if (!db.shop.ustaadByMachine) {
    const machines = tradeOf(db.shop).machines;
    // Only the demo shop nobody has touched gets the demo's second Ustaad, for fridges.
    // A shop that has made the people its own keeps exactly the people it has: nobody is invented.
    const demo = isFirstDemoShop(db);
    if (demo) {
      db.users.push({ id: IDS.mukesh, name: 'Mukeshbhai', role: 'ustaad', lang: 'hinglish' });
      db.convos[IDS.mukesh] = emptyConversation();
    }
    const ustaads = db.users.filter((u) => u.role === 'ustaad' && u.active !== false);
    const first = ustaads[0];
    if (first) {
      db.shop.ustaadByMachine = Object.fromEntries(machines.map((m) => [m.id, demo && m.id === 'fridge' ? IDS.mukesh : first.id]));
      if (!demo) {
        // Everyone keeps the Ustaad they had: where that is not the shop's Ustaad for a
        // machine, it becomes their own choice for it, so nothing moves to another queue.
        for (const person of db.users) {
          const own = person.ustaadId;
          if (person.role === 'ustaad' || !own || own === first.id || !ustaads.some((u) => u.id === own)) continue;
          person.ustaadByMachine = Object.fromEntries(machines.map((m) => [m.id, own]));
        }
      }
      followUstaads(db);
    }
  }

  // The Setup page belongs to the owner. An early build let anyone change their role, so a
  // shop may have none: the account that was created as the owner takes the role back,
  // unless that would leave the shop without an Ustaad or a technician.
  if (!db.users.some((u) => u.role === 'owner' && u.active !== false)) {
    const was = db.users.find((u) => u.id === IDS.owner && u.active !== false);
    const othersLikeHim = was ? db.users.filter((u) => u.role === was.role && u.active !== false && u.id !== was.id).length : 0;
    if (was && othersLikeHim > 0) {
      was.role = 'owner';
      const ustaads = db.users.filter((u) => u.role === 'ustaad' && u.active !== false);
      if (db.shop.ustaadByMachine && ustaads.length) {
        for (const [machine, id] of Object.entries(db.shop.ustaadByMachine)) {
          if (!ustaads.some((u) => u.id === id)) db.shop.ustaadByMachine[machine] = ustaads[0].id;
        }
        followUstaads(db);
      }
    }
  }
  return db;
}

function parseDB(raw: string | null): DB | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isDB(parsed) ? upgrade(parsed) : null;
  } catch {
    return null;
  }
}

function load(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    persistent = true;
  } catch {
    // Private mode or a full disk: keep working in memory and say so in the UI.
    persistent = false;
  }
}

function drop(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* nothing to do */
  }
}

/** The demonstration shop: always marked as a demo, with its own name. */
function asDemo(db: DB): DB {
  db.shop = { ...db.shop, id: DEMO_SHOP_ID, demo: true };
  return db;
}

function readIndex(): ShopIndex {
  try {
    const raw = load(INDEX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ShopIndex;
      if (parsed && Array.isArray(parsed.shops)) return { shops: parsed.shops, activeId: parsed.activeId ?? null };
    }
  } catch {
    /* start afresh below */
  }
  // A device used with an earlier build holds one shop, seeded with the demo
  // records. It is kept, as the demonstration shop: it never becomes a real
  // shop's identity, and the device opens on the welcome page.
  const fresh: ShopIndex = { shops: [], activeId: null };
  const legacy = parseDB(load(LEGACY_KEY));
  if (legacy) {
    const demo = asDemo(legacy);
    save(shopKey(DEMO_SHOP_ID), demo);
    fresh.shops.push({ id: DEMO_SHOP_ID, name: demo.shop.name, demo: true, createdAt: demo.seededAt });
    drop(LEGACY_KEY);
  }
  save(INDEX_KEY, fresh);
  return fresh;
}

function getIndex(): ShopIndex {
  if (!index) index = readIndex();
  return index;
}

function writeIndex(next: ShopIndex): void {
  index = next;
  save(INDEX_KEY, next);
}

function emit(): void {
  for (const listener of listeners) listener();
}

function entryOf(db: DB): ShopEntry {
  return { id: db.shop.id as string, name: db.shop.name, demo: !!db.shop.demo, createdAt: db.shop.createdAt ?? db.seededAt, city: db.shop.city || undefined, lastOpenedAt: Date.now() };
}

/**
 * The demo is open in this tab only, and never saved as "the open shop": a
 * reload, or the app opened in another tab, starts again on the landing page,
 * because the demo has no one's profile to return to. A real shop opens where
 * it was left. (An index saved by an earlier build with the demo open is read
 * as no shop open.)
 */
let demoHere = false;
const activeIdNow = (): string | null => {
  if (demoHere) return DEMO_SHOP_ID;
  const { activeId } = getIndex();
  return activeId === DEMO_SHOP_ID ? null : activeId;
};

/** The open shop, or null when none is open (the welcome page shows). */
export function getActive(): DB | null {
  const activeId = activeIdNow();
  if (!activeId) return null;
  if (state && stateId === activeId) return state;
  let db = parseDB(load(shopKey(activeId)));
  if (!db && activeId === DEMO_SHOP_ID) {
    db = asDemo(createSeed(Date.now()));
    save(shopKey(DEMO_SHOP_ID), db);
  }
  if (!db) {
    // The slot is gone (cleared by the browser): forget it rather than invent a shop.
    writeIndex({ shops: getIndex().shops.filter((s) => s.id !== activeId), activeId: null });
    return null;
  }
  db.shop.id = activeId;
  state = db;
  stateId = activeId;
  return db;
}

/** The open shop. Everything that changes records runs inside an open shop. */
export function getDB(): DB {
  const db = getActive();
  if (!db) throw new Error('No shop is open.');
  return db;
}

/** Apply a pure change to the open shop. Returning the same object means "nothing changed". */
export function update(change: (db: DB) => DB): void {
  const current = getDB();
  const next = change(current);
  if (next === current) return;
  state = next;
  save(shopKey(stateId as string), next);
  // Keep the index's name and city in step with the shop's own.
  const entry = getIndex().shops.find((s) => s.id === stateId);
  const city = next.shop.city || undefined;
  if (entry && (entry.name !== next.shop.name || entry.city !== city)) {
    writeIndex({ ...getIndex(), shops: getIndex().shops.map((s) => (s.id === stateId ? { ...s, name: next.shop.name, city } : s)) });
  }
  emit();
}

/** The shops this device holds. */
export const listShops = (): ShopEntry[] => getIndex().shops;
export const activeShopId = (): string | null => activeIdNow();

/** Store a new shop in its own slot and open it. */
export function addShop(db: DB): void {
  const id = db.shop.id as string;
  save(shopKey(id), db);
  writeIndex({ shops: [...getIndex().shops.filter((s) => s.id !== id), entryOf(db)], activeId: id });
  state = db;
  stateId = id;
  emit();
}

/** Open another shop on this device. */
export function openShop(id: string): void {
  if (!getIndex().shops.some((s) => s.id === id)) return;
  if (id === DEMO_SHOP_ID) {
    // Opened in this tab only: see activeIdNow.
    demoHere = true;
    state = null;
    stateId = null;
    emit();
    return;
  }
  demoHere = false;
  writeIndex({ shops: getIndex().shops.map((s) => (s.id === id ? { ...s, lastOpenedAt: Date.now() } : s)), activeId: id });
  state = null;
  stateId = null;
  emit();
}

/** Remember who logged in last on this device, for the welcome page and the login portal. */
export function noteLogin(userId: string, name: string): void {
  const id = stateId ?? activeIdNow();
  if (!id) return;
  writeIndex({ ...getIndex(), shops: getIndex().shops.map((s) => (s.id === id ? { ...s, lastUserId: userId, lastUserName: name, lastOpenedAt: Date.now() } : s)) });
  emit();
}

/** The open shop's entry on this device. */
export const activeEntry = (): ShopEntry | undefined => getIndex().shops.find((s) => s.id === activeIdNow());

/** Close the open shop: the welcome page shows, and every shop stays as it was. */
export function closeShop(): void {
  demoHere = false;
  writeIndex({ ...getIndex(), activeId: null });
  state = null;
  stateId = null;
  emit();
}

/** Open the demonstration shop, creating it with its sample records the first time. */
export function openDemo(): void {
  if (!getIndex().shops.some((s) => s.id === DEMO_SHOP_ID)) {
    const demo = asDemo(createSeed(Date.now()));
    save(shopKey(DEMO_SHOP_ID), demo);
    writeIndex({ ...getIndex(), shops: [...getIndex().shops, entryOf(demo)] });
  }
  openShop(DEMO_SHOP_ID);
}

/**
 * Restore the demonstration shop's sample records: the 40 verified jobs, the
 * pending Samsung fix and the open LG microwave job. Only the demo slot is
 * replaced; real shops on this device are not touched.
 */
export function resetDemo(): void {
  const demo = asDemo(createSeed(Date.now()));
  save(shopKey(DEMO_SHOP_ID), demo);
  writeIndex({ ...getIndex(), shops: [...getIndex().shops.filter((s) => s.id !== DEMO_SHOP_ID), entryOf(demo)] });
  if (stateId === DEMO_SHOP_ID) state = demo;
  emit();
}

/** Remove a shop and all its records from this device. */
export function removeShop(id: string): void {
  drop(shopKey(id));
  const shops = getIndex().shops.filter((s) => s.id !== id);
  const activeId = getIndex().activeId === id ? null : getIndex().activeId;
  if (id === DEMO_SHOP_ID) demoHere = false;
  writeIndex({ shops, activeId });
  if (stateId === id) {
    state = null;
    stateId = null;
  }
  emit();
}

/** False when the browser refused to store data (it will not survive a refresh). */
export const isPersistent = (): boolean => persistent;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === INDEX_KEY) {
      index = null;
      state = null;
      stateId = null;
      emit();
      return;
    }
    if (stateId && event.key === shopKey(stateId)) {
      const fresh = parseDB(event.newValue);
      if (fresh) {
        fresh.shop.id = stateId;
        state = fresh;
        emit();
      }
    }
  });
}

/** The open shop, for the interface. Null until one is set up or chosen. */
export function useActiveDB(): DB | null {
  return useSyncExternalStore(subscribe, getActive, getActive);
}

/** The open shop, for screens that only show inside one. */
export function useDB(): DB {
  const db = useActiveDB();
  if (!db) throw new Error('No shop is open.');
  return db;
}

export function useShops(): ShopEntry[] {
  return useSyncExternalStore(subscribe, listShops, listShops);
}
