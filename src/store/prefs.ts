import { useSyncExternalStore } from 'react';
import type { Lang } from '../domain/types';

/** Per-device preferences that are not shop data. */
export interface Prefs {
  /** Someone has chosen who they are on this device. Until then the login portal is shown. */
  loggedIn: boolean;
  screen: 'home' | 'owner' | 'technician' | 'ustaad' | 'records' | 'setup';
  /** Spoken replies off. */
  muted: boolean;
  /** The short sounds when the microphone starts and stops listening. On unless turned off. */
  micSounds?: boolean;
  /** The first-time "how to use" card on Home was closed. */
  howToDone?: boolean;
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
  /** How big everything is drawn on this device. */
  textSize?: TextSize;
  /** The letters the app is written in on this device. */
  font?: FontChoice;
  /** How fast replies are spoken: 0.90 to 1.30. Unset: 1.19, quicker than the voice's own pace. */
  speechRate?: number;
}

/** Spoken replies, quicker than the voice's own pace (1.08, then 10% faster at the owner's request). */
export const DEFAULT_SPEECH_RATE = 1.19;
/** The steps offered, every 0.05. */
export const SPEECH_RATES = [0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.25, 1.3] as const;

export type TextSize = 'small' | 'normal' | 'large' | 'xl';
export type FontChoice = 'anek' | 'mukta' | 'system';
/** Each size as a scale of the whole interface. "Normal" is a little smaller than the first design. */
export const TEXT_SCALE: Record<TextSize, number> = { small: 0.86, normal: 0.93, large: 1.04, xl: 1.15 };

const KEY = 'voice-ustaad:prefs:v1';
const DEFAULTS: Prefs = { loggedIn: false, screen: 'technician', muted: false, micSounds: true, samplesOpen: false, noiseFilter: false, textSize: 'small' };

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

/** Be told whenever a preference changes. */
export function subscribePrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, getPrefs);
}

/** The language to use for this person on this device. */
export const langFor = (personLang: Lang | undefined, chosen: Lang | undefined = getPrefs().lang): Lang => chosen ?? personLang ?? 'hinglish';
