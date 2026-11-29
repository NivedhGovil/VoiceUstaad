import { useSyncExternalStore } from 'react';
import type { DB } from '../domain/types';
import { followUstaads } from '../kb/kb';
import { getTrade } from '../lexicon';
import { createSeed, DB_VERSION, emptyConversation, IDS } from './seed';

/**
 * The whole shop lives in the browser's localStorage, as the brief asks: no
 * server, no account, no API key. Open two tabs and they stay in step.
 */
const KEY = 'voice-ustaad:db:v1';

let state: DB | null = null;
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
    const machines = getTrade(db.shop.trade).machines;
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

function read(): DB | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isDB(parsed) ? upgrade(parsed) : null;
  } catch {
    return null;
  }
}

function write(db: DB): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(db));
    persistent = true;
  } catch {
    // Private mode or a full disk: keep working in memory and say so in the UI.
    persistent = false;
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function getDB(): DB {
  if (!state) {
    state = read();
    if (!state) {
      state = createSeed(Date.now());
      write(state);
    }
  }
  return state;
}

/** Apply a pure change. Returning the same object means "nothing changed". */
export function update(change: (db: DB) => DB): void {
  const current = getDB();
  const next = change(current);
  if (next === current) return;
  state = next;
  write(next);
  emit();
}

/**
 * Restore the seeded demo: the 40 verified jobs, Rohan's pending Samsung fix
 * and Mrs Shah's open job. Everything saved in this browser is replaced.
 */
export function resetDemo(): void {
  state = createSeed(Date.now());
  write(state);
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
    if (event.key !== KEY) return;
    const fresh = read();
    if (fresh) {
      state = fresh;
      emit();
    }
  });
}

export function useDB(): DB {
  return useSyncExternalStore(subscribe, getDB, getDB);
}
