import { DEFAULT_SPEECH_RATE, getPrefs } from '../../store/prefs';
import { isExtraLang, type Lang } from '../../domain/types';
import { LANG_INFO } from '../../i18n/locales/registry';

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
/**
 * An English voice reads "Ustaad" as "uh-stad". Spelt the way it is said in
 * India ("oos-taad"), it comes out close to the real word. Only what is
 * spoken changes; the screen keeps "Ustaad".
 */
export function forEnglishVoice(text: string): string {
  return text.replace(/\bUst(a{1,2})d(s?)\b/gi, (_m, _a, plural: string) => `Oostaad${plural}`);
}

export function speak(text: SpeakText, lang: Lang, callbacks: { onStart?(): void; onEnd?(): void } = {}, rate?: number): SpeakResult {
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
  if (isExtraLang(lang)) {
    // Gujarati, Marathi, Kannada: the reply is in its own script, so only a voice for that
    // language (or, for Marathi, a Hindi voice, which reads Devanagari) can say it.
    const code = LANG_INFO[lang].bcp47;
    const own = pick([code], lang === 'gu' ? 'gu' : lang === 'mr' ? 'mr' : 'kn');
    const voicesKnown = (s.getVoices() ?? []).length > 0;
    content = text.hi || text.en;
    if (own || !voicesKnown) {
      voice = own;
      voiceLang = own?.lang ?? code;
    } else if (lang === 'mr' && hindiVoice()) {
      voice = hindiVoice();
      voiceLang = voice?.lang ?? 'hi-IN';
      fallback = true;
    } else {
      // No voice on this device can read this script: say nothing rather than garble it.
      callbacks.onEnd?.();
      return { fallback: true };
    }
  } else if (lang === 'en') {
    voice = englishVoice();
    content = forEnglishVoice(text.en);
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
      content = forEnglishVoice(text.en || text.hi);
      voiceLang = voice?.lang ?? 'en-IN';
      fallback = true;
    }
  }

  const sentences = speakableSentences(content);
  if (!sentences.length) {
    callbacks.onEnd?.();
    return { fallback };
  }
  let started = false;
  sentences.forEach((sentence, index) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    if (voice) utterance.voice = voice;
    utterance.lang = voiceLang;
    utterance.rate = rate ?? getPrefs().speechRate ?? DEFAULT_SPEECH_RATE;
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

/** The most a reply says aloud. The whole reply is always on screen. */
export const MAX_SPOKEN_SENTENCES = 5;
const MAX_SPOKEN_CHARS = 420;

/**
 * Text fit to be read aloud: no web addresses, no code, braces or markup
 * symbols, and not too long. Replies put the safety warning first, so cutting
 * from the end never drops it.
 */
export function speakableSentences(text: string): string[] {
  const clean = text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/`{1,3}[^`]*`{1,3}/g, ' ')
    .replace(/[{}[\]<>|*_#~^\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const all = clean.split(/(?<=[.?!।])\s+/u).map((part) => part.trim()).filter((part) => /[\p{L}\p{N}]/u.test(part));
  const out: string[] = [];
  let length = 0;
  for (const sentence of all) {
    if (out.length >= MAX_SPOKEN_SENTENCES || (out.length && length + sentence.length > MAX_SPOKEN_CHARS)) break;
    out.push(sentence);
    length += sentence.length;
  }
  return out;
}

/** Stop speaking at once, for example the moment the person starts to talk. */
export function stopSpeaking(): void {
  generation++;
  synth()?.cancel();
}
