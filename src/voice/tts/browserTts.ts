import type { Lang } from '../../domain/types';

/**
 * Spoken replies through the browser's built-in voices (speechSynthesis).
 * No API key. Which voices exist depends on the device: Android and Chrome
 * normally have a Hindi voice; some desktops only have English.
 */

export interface SpeakText {
  /** Devanagari, for a Hindi voice. */
  hi: string;
  /** Latin script, for an English voice. */
  en: string;
}

export interface TtsStatus {
  supported: boolean;
  hindiVoice?: string;
  englishVoice?: string;
}

const synth = (): SpeechSynthesis | undefined =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;

function pick(prefer: string[], family: string): SpeechSynthesisVoice | undefined {
  const voices = synth()?.getVoices() ?? [];
  const norm = (lang: string) => lang.replace('_', '-').toLowerCase();
  for (const want of prefer) {
    const hit = voices.find((v) => norm(v.lang) === want.toLowerCase());
    if (hit) return hit;
  }
  return voices.find((v) => norm(v.lang).startsWith(`${family}-`) || norm(v.lang) === family);
}

const hindiVoice = () => pick(['hi-IN'], 'hi');
const englishVoice = () => pick(['en-IN', 'en-GB', 'en-US'], 'en');

export function ttsStatus(): TtsStatus {
  if (!synth()) return { supported: false };
  return { supported: true, hindiVoice: hindiVoice()?.name, englishVoice: englishVoice()?.name };
}

/** Voices load late in Chrome; call back when the list changes. */
export function onVoicesChanged(listener: () => void): () => void {
  const s = synth();
  if (!s || typeof s.addEventListener !== 'function') return () => {};
  s.addEventListener('voiceschanged', listener);
  return () => s.removeEventListener('voiceschanged', listener);
}

export interface SpeakResult {
  /** A Hindi reply was read by an English voice because the device has no Hindi voice. */
  fallback: boolean;
}

let generation = 0;

/**
 * Speak a reply. Sentences are queued one by one because desktop Chrome cuts
 * a single long utterance after about fifteen seconds.
 */
export function speak(text: SpeakText, lang: Lang, callbacks: { onStart?(): void; onEnd?(): void } = {}): SpeakResult {
  const s = synth();
  if (!s) {
    callbacks.onEnd?.();
    return { fallback: false };
  }
  s.cancel();
  const mine = ++generation;

  let voice: SpeechSynthesisVoice | undefined;
  let content: string;
  let voiceLang: string;
  let fallback = false;
  if (lang === 'en') {
    voice = englishVoice();
    content = text.en;
    voiceLang = voice?.lang ?? 'en-IN';
  } else {
    const hi = hindiVoice();
    const voicesKnown = (s.getVoices() ?? []).length > 0;
    if (hi || !voicesKnown) {
      // No list yet (it loads late): ask for Hindi and let the browser choose.
      voice = hi;
      content = text.hi || text.en;
      voiceLang = hi?.lang ?? 'hi-IN';
    } else {
      voice = englishVoice();
      content = text.en || text.hi;
      voiceLang = voice?.lang ?? 'en-IN';
      fallback = true;
    }
  }

  const sentences = content.split(/(?<=[.?!।])\s+/u).map((part) => part.trim()).filter(Boolean);
  if (!sentences.length) {
    callbacks.onEnd?.();
    return { fallback };
  }
  let started = false;
  sentences.forEach((sentence, index) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    if (voice) utterance.voice = voice;
    utterance.lang = voiceLang;
    utterance.rate = 1;
    utterance.onstart = () => {
      if (!started && mine === generation) {
        started = true;
        callbacks.onStart?.();
      }
    };
    const done = () => {
      if (index === sentences.length - 1 && mine === generation) callbacks.onEnd?.();
    };
    utterance.onend = done;
    utterance.onerror = done;
    s.speak(utterance);
  });
  return { fallback };
}

/** Stop speaking at once, for example the moment the person starts to talk. */
export function stopSpeaking(): void {
  generation++;
  synth()?.cancel();
}
