import { useSyncExternalStore } from 'react';
import type { DB } from '../domain/types';
import { runtimeConfig } from './config';
import { addShop, getActive, subscribe, upgrade } from './db';
import { setPrefs } from './prefs';

/**
 * Real shops kept on the app's server as well as in this browser, so they
 * survive cleared site data and can be opened on another phone.
 *
 * Each real shop gets a shop key when it is set up, `<shop id>.<secret>`,
 * kept on this device and shown to the owner in Settings. Every change to the
 * shop is saved to the server a moment later. The demo shop is never sent.
 * Without server storage (a static host, or SHOP_STORAGE=off) the shop stays
 * in this browser only, and Settings says so.
 */

const KEYS = 'voice-ustaad:shop-keys:v1';
const DELAY_MS = 1200;

export type SyncState = 'off' | 'saving' | 'saved' | 'offline' | 'error';

let state: SyncState = 'off';
let savedAt: number | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const setState = (next: SyncState, at: number | null = savedAt) => {
  state = next;
  savedAt = at;
  emit();
};

function readKeys(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(KEYS) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
function writeKeys(keys: Record<string, string>): void {
  try {
    window.localStorage.setItem(KEYS, JSON.stringify(keys));
  } catch {
    /* kept in memory for this visit only */
  }
}

export const storageOn = (): boolean => runtimeConfig().storage === true;

/**
 * Keys also held in memory: if the phone cannot store them (storage full, or
 * the stored list is unreadable), the shop keeps one key for this visit
 * instead of a new one on every save, which the server would refuse.
 */
const memoryKeys: Record<string, string> = {};

/** This shop's key on this device, made the first time it is asked for. */
export function shopKeyOf(shopId: string): string {
  const keys = { ...memoryKeys, ...readKeys() };
  if (keys[shopId]) return (memoryKeys[shopId] = keys[shopId]);
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const secret = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  keys[shopId] = `${shopId}.${secret}`;
  memoryKeys[shopId] = keys[shopId];
  writeKeys(keys);
  return keys[shopId];
}

let timer: number | null = null;
let lastSent = '';
/** One save at a time: a newer change waits for the save in flight, so an older copy never lands last. */
let inFlight: Promise<void> | null = null;
let again = false;
/** After a failed save, try again a little later, not only on the next change. */
let retry: number | null = null;
const RETRY_MS = 15_000;

async function pushOnce(db: DB): Promise<void> {
  if (!db.shop.id || db.shop.demo) return;
  const body = JSON.stringify({ db });
  if (body === lastSent) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return setState('offline');
  setState('saving');
  try {
    const response = await fetch('./api/shop', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Shop-Key': shopKeyOf(db.shop.id) },
      body,
    });
    const reply = (await response.json().catch(() => ({}))) as { status?: string; savedAt?: number };
    if (!response.ok || reply.status !== 'ok') return failed('error');
    lastSent = body;
    setState('saved', reply.savedAt ?? Date.now());
  } catch {
    failed('offline');
  }
}

function failed(state: SyncState): void {
  setState(state);
  if (retry !== null || typeof window === 'undefined') return;
  retry = window.setTimeout(() => {
    retry = null;
    const current = getActive();
    if (current && !current.shop.demo) void push(current);
  }, RETRY_MS);
}

function push(db: DB): Promise<void> {
  if (inFlight) {
    // Saved again once the current save is done, with whatever is newest then.
    again = true;
    return inFlight;
  }
  inFlight = pushOnce(db).finally(() => {
    inFlight = null;
    if (again) {
      again = false;
      const current = getActive();
      if (current && !current.shop.demo) void push(current);
    }
  });
  return inFlight;
}

/** Save the open shop to the server a moment after it changes. */
export function startShopSync(): () => void {
  if (!storageOn()) {
    setState('off');
    return () => {};
  }
  const schedule = () => {
    const db = getActive();
    if (!db || db.shop.demo) return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      const current = getActive();
      if (current && !current.shop.demo) void push(current);
    }, DELAY_MS);
  };
  schedule();
  const stop = subscribe(schedule);
  const online = () => schedule();
  window.addEventListener('online', online);
  return () => {
    stop();
    window.removeEventListener('online', online);
  };
}

export type OpenResult = 'ok' | 'bad_key' | 'not_found' | 'wrong_key' | 'off' | 'offline' | 'error';

/** Open a shop kept on the server, with its shop key: after clearing the browser, or on another phone. */
export async function openShopWithKey(key: string): Promise<OpenResult> {
  if (!storageOn()) return 'off';
  const text = key.trim();
  const dot = text.lastIndexOf('.');
  if (dot < 1) return 'bad_key';
  try {
    const response = await fetch('./api/shop', { headers: { 'X-Shop-Key': text } });
    const reply = (await response.json().catch(() => ({}))) as { status?: string; reason?: string; db?: DB };
    if (!response.ok || reply.status !== 'ok' || !reply.db) {
      const reason = reply.reason;
      return reason === 'bad_key' || reason === 'not_found' || reason === 'wrong_key' ? reason : 'error';
    }
    const keys = readKeys();
    keys[text.slice(0, dot)] = text;
    memoryKeys[text.slice(0, dot)] = text;
    writeKeys(keys);
    lastSent = JSON.stringify({ db: reply.db });
    addShop(upgrade(reply.db));
    // Whoever opens it says who they are first, as on any shop.
    setPrefs({ loggedIn: false, screen: 'technician' });
    return 'ok';
  } catch {
    return 'offline';
  }
}

export function useSyncState(): { state: SyncState; savedAt: number | null } {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => `${state}|${savedAt ?? ''}`,
  );
  const [s, at] = value.split('|');
  return { state: s as SyncState, savedAt: at ? Number(at) : null };
}

/**
 * Delete a shop's copy on the server, for good (the owner deleted the shop). Only with the key this
 * phone already holds; a shop never saved here has nothing there. The phone's key is dropped too.
 */
export async function deleteShopOnServer(shopId: string): Promise<'deleted' | 'none' | 'failed'> {
  const keys = { ...memoryKeys, ...readKeys() };
  const key = keys[shopId];
  const drop = () => {
    delete memoryKeys[shopId];
    const stored = readKeys();
    delete stored[shopId];
    writeKeys(stored);
  };
  if (!storageOn() || !key) {
    drop();
    return 'none';
  }
  try {
    const response = await fetch('./api/shop', { method: 'DELETE', headers: { 'X-Shop-Key': key } });
    if (!response.ok) return 'failed';
    drop();
    return 'deleted';
  } catch {
    return 'failed';
  }
}
