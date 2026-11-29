import { useSyncExternalStore } from 'react';
import type { DB } from '../domain/types';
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

/** Bring data saved by an earlier build in line with the current rules. */
function upgrade(db: DB): DB {
  for (const record of db.fixes) {
    const tip = record.tip?.text;
    if (tip && typeof tip === 'object' && RETIRED_SEED_TIPS.includes(tip.hinglish)) delete record.tip;
    // A fix sent back after repeat visits was approved, and now stays approved while it is re-checked.
    if (record.status === 'pending' && record.recheck?.reason === 'repeat_visits') record.status = 'approved';
  }
  // The Ustaad now varies by product. A shop saved before that gets the demo's
  // second Ustaad for fridges, and every other machine stays with the first.
  if (!db.shop.ustaadByMachine) {
    const first = db.users.find((u) => u.role === 'ustaad');
    if (first) {
      if (db.users.filter((u) => u.role === 'ustaad').length === 1 && !db.users.some((u) => u.id === IDS.mukesh)) {
        db.users.push({ id: IDS.mukesh, name: 'Mukeshbhai', role: 'ustaad', lang: 'hinglish' });
        db.convos[IDS.mukesh] = emptyConversation();
      }
      const fridge = db.users.find((u) => u.id === IDS.mukesh && u.role === 'ustaad') ?? first;
      db.shop.ustaadByMachine = Object.fromEntries(
        getTrade(db.shop.trade).machines.map((m) => [m.id, m.id === 'fridge' ? fridge.id : first.id]),
      );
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
