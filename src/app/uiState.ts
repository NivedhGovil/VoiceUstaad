import { useSyncExternalStore } from 'react';

/** Which sheet is open, the toast on screen, and a small bus for cross-component requests. */

export type SheetState =
  | { type: 'menu' }
  /** Language for the whole app, and the text size and typeface. */
  | { type: 'lang' }
  | { type: 'display' }
  /** Going back to the main page while a recording is still running. */
  | { type: 'home' }
  | { type: 'users' }
  | { type: 'profile' }
  | { type: 'person'; userId?: string; role?: 'technician' | 'ustaad' }
  | { type: 'shop' }
  | { type: 'demo' }
  | { type: 'reset' }
  | { type: 'voice' }
  | { type: 'how' }
  | { type: 'bill'; jobId: string }
  | { type: 'hisaab'; jobId: string }
  | { type: 'skill'; jobId: string }
  | { type: 'diagnostic'; jobId: string }
  | { type: 'job'; jobId: string }
  | { type: 'evidence'; jobIds: string[]; title: string }
  | null;

interface UiState {
  sheet: SheetState;
  toast: { id: number; text: string } | null;
}

let state: UiState = { sheet: null, toast: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let toastTimer: number | undefined;
let toastSeq = 0;

export function openSheet(sheet: SheetState): void {
  if (sheet) seen.set(`sheet:${sheet.type}`, Date.now());
  state = { ...state, sheet };
  emit();
}

/** When each sheet or Records section was last opened, so the guided story can tick what was shown. */
const seen = new Map<string, number>();
export function noteSeen(key: string): void {
  seen.set(key, Date.now());
  // A fresh object, so whatever shows progress (the guided story) is drawn again.
  state = { ...state };
  emit();
}
export const seenSince = (key: string, since: number): boolean => (seen.get(key) ?? 0) >= since;
export function closeSheet(): void {
  if (!state.sheet) return;
  state = { ...state, sheet: null };
  emit();
}
export function showToast(text: string): void {
  state = { ...state, toast: { id: ++toastSeq, text } };
  emit();
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    state = { ...state, toast: null };
    emit();
  }, 2600);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const get = () => state;
export const useUi = (): UiState => useSyncExternalStore(subscribe, get, get);

/* --- requests to the composer from elsewhere on the page (demo guide, example cards) --- */

type BusEvent = { kind: 'sample'; line: string } | { kind: 'mic' } | { kind: 'draft'; line: string };
const busListeners = new Set<(event: BusEvent) => void>();
let queued: BusEvent | null = null;

/**
 * Ask the composer on screen to run a sample line. Delivery waits a moment so
 * that, after switching person or screen, the new screen's composer gets it.
 */
export function requestSample(line: string): void {
  queued = { kind: 'sample', line };
  window.setTimeout(() => {
    if (!queued || !busListeners.size) return;
    const event = queued;
    queued = null;
    busListeners.forEach((l) => l(event));
  }, 160);
}
/** Put words in the text box on screen, to finish and send (a machine tapped on Home). */
export function requestDraft(line: string): void {
  queued = { kind: 'draft', line };
  window.setTimeout(() => {
    if (!queued || !busListeners.size) return;
    const event = queued;
    queued = null;
    busListeners.forEach((l) => l(event));
  }, 160);
}
/** Start the microphone on screen; after a screen change it waits for the new screen's composer. */
export function requestMicSoon(): void {
  queued = { kind: 'mic' };
  window.setTimeout(() => {
    if (!queued || !busListeners.size) return;
    const event = queued;
    queued = null;
    busListeners.forEach((l) => l(event));
  }, 220);
}
export function requestMic(): void {
  busListeners.forEach((l) => l({ kind: 'mic' }));
}
export function onComposerRequest(listener: (event: BusEvent) => void): () => void {
  busListeners.add(listener);
  const timer = window.setTimeout(() => {
    if (!queued || !busListeners.has(listener)) return;
    const event = queued;
    queued = null;
    listener(event);
  }, 220);
  return () => {
    window.clearTimeout(timer);
    busListeners.delete(listener);
  };
}

/* --- which part of the Records Portal to open, when another screen sends someone there --- */

let recordsSection: string | null = null;
let recordsQuery: string | null = null;
/** Open Records at a section, optionally with a search already typed. */
export function requestRecords(section: string, query?: string): void {
  recordsSection = section;
  recordsQuery = query ?? null;
}
/** The section asked for, once. */
export function takeRecordsSection(): string | null {
  const section = recordsSection;
  recordsSection = null;
  return section;
}
/** The search asked for, once. */
export function takeRecordsQuery(): string | null {
  const query = recordsQuery;
  recordsQuery = null;
  return query;
}

/** A recording is running or being turned into words: leaving now would lose it. */
let voiceBusy = false;
export const setVoiceBusy = (busy: boolean): void => {
  voiceBusy = busy;
};
export const isVoiceBusy = (): boolean => voiceBusy;
