import { useSyncExternalStore } from 'react';
import type { Lang } from '../domain/types';

/** Per-device preferences that are not shop data. */
export interface Prefs {
  /** Someone has chosen who they are on this device. Until then the login portal is shown. */
  loggedIn: boolean;
  screen: 'technician' | 'ustaad' | 'records' | 'setup';
  /** Spoken replies off. */
  muted: boolean;
  /** The sample row above the text box is open. */
  samplesOpen: boolean;
  /**
   * The browser's noise suppression on the microphone. Off by default: it is
   * tuned for calls and can remove parts of speech. A very loud shop may
   * prefer it on. Echo cancellation and gain control are always on.
   */
  noiseFilter: boolean;
  /**
   * The language this device uses, everywhere: every screen, every person,
   * every reply, bill and demo line. Chosen on the landing page, in the header
   * or in a person's profile, and kept across visits. Unset means each
   * person's own language, as before anyone chose one.
   */
  lang?: Lang;
}

const KEY = 'voice-ustaad:prefs:v1';
const DEFAULTS: Prefs = { loggedIn: false, screen: 'technician', muted: false, samplesOpen: false, noiseFilter: false };

let prefs: Prefs | null = null;
const listeners = new Set<() => void>();

function load(): Prefs {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    /* fall through to defaults */
  }
  return { ...DEFAULTS };
}

export function getPrefs(): Prefs {
  if (!prefs) prefs = load();
  return prefs;
}

export function setPrefs(patch: Partial<Prefs>): void {
  prefs = { ...getPrefs(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* in-memory only */
  }
  for (const listener of listeners) listener();
}

export function resetPrefs(): void {
  setPrefs({ ...DEFAULTS });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, getPrefs);
}

/** The language to use for this person on this device. */
export const langFor = (personLang: Lang | undefined, chosen: Lang | undefined = getPrefs().lang): Lang => chosen ?? personLang ?? 'hinglish';
