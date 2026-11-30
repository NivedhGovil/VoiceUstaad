import { DEFAULT_SPEECH_RATE, getPrefs } from '../../store/prefs';
import { isExtraLang, type Lang } from '../../domain/types';
import { LANG_INFO } from '../../i18n/locales/registry';
import { runtimeConfig } from '../../store/config';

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

/* ---------- natural voices from the app's server (Sarvam), when it has them ---------- */

/** The clip playing now, so a stop or a newer reply can cut it. */
let playing: HTMLAudioElement | null = null;
/** After a few failures in a row the server voice is left alone for this visit, so replies are not slowed. */
let serverFailures = 0;

const serverVoiceOn = (): boolean =>
  runtimeConfig().tts?.provider === 'sarvam' && serverFailures < 3 && typeof window !== 'undefined' && typeof Audio !== 'undefined' && typeof fetch === 'function';

/** The words in the reply's own script, as the server voice for that language wants them. */
function serverText(text: SpeakText, lang: Lang): string {
  const content = lang === 'en' ? text.en || text.hi : text.hi || text.en;
  return speakableSentences(content, SAID).join(' ');
}

function stopClip(): void {
  if (!playing) return;
  playing.pause();
  playing.src = '';
  playing = null;
}

/**
 * Ask the server for the reply in that language's natural voice and play it.
 * Resolves false if it could not, so the phone's own voice speaks instead.
 */
async function speakWithServer(text: string, lang: Lang, mine: number, callbacks: { onStart?(): void; onEnd?(): void }, rate: number): Promise<boolean> {
  try {
    const response = await fetch('./api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) });
    if (!response.ok) throw new Error(String(response.status));
    const blob = await response.blob();
    if (mine !== generation) return true;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = Math.min(1.5, Math.max(0.75, rate));
    let started = false;
    const finish = () => {
      URL.revokeObjectURL(url);
      if (playing === audio) playing = null;
      if (mine === generation) callbacks.onEnd?.();
    };
    audio.onplaying = () => {
      if (!started && mine === generation) {
        started = true;
        callbacks.onStart?.();
      }
    };
    audio.onended = finish;
    audio.onerror = finish;
    stopClip();
    playing = audio;
    await audio.play();
    serverFailures = 0;
    return true;
  } catch {
    serverFailures++;
    return mine !== generation;
  }
}

export function speak(text: SpeakText, lang: Lang, callbacks: { onStart?(): void; onEnd?(): void } = {}, rate?: number): SpeakResult {
  const s = synth();
  stopClip();
  const mine = ++generation;
  const pace = rate ?? getPrefs().speechRate ?? DEFAULT_SPEECH_RATE;
  if (serverVoiceOn()) {
    const words = serverText(text, lang);
    if (!words) {
      callbacks.onEnd?.();
      return { fallback: false };
    }
    s?.cancel();
    // The natural voice for the language; if it cannot be had, the phone's own voice says it.
    void speakWithServer(words, lang, mine, callbacks, pace).then((ok) => {
      if (!ok && mine === generation) speakWithBrowser(text, lang, callbacks, rate, mine);
    });
    return { fallback: false };
  }
  if (!s) {
    callbacks.onEnd?.();
    return { fallback: false };
  }
  return speakWithBrowser(text, lang, callbacks, rate, mine);
}

/** The phone's own voices (speechSynthesis), sentence by sentence. */
function speakWithBrowser(text: SpeakText, lang: Lang, callbacks: { onStart?(): void; onEnd?(): void }, rate: number | undefined, mine: number): SpeakResult {
  const s = synth();
  if (!s) {
    callbacks.onEnd?.();
    return { fallback: false };
  }
  s.cancel();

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

  const sentences = speakableSentences(content, SAID);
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

/**
 * The most a reply says aloud. Replies are written short (an answer is its checks, one per
 * line), so this is a guard against a runaway text, never a cut in a normal answer: every
 * check shown is also said.
 */
export const MAX_SPOKEN_SENTENCES = 10;
const MAX_SPOKEN_CHARS = 900;
/** With the opener and the close around it (voice/talk.ts), a spoken reply is at most this long. */
const SAID = { sentences: MAX_SPOKEN_SENTENCES + 2, chars: MAX_SPOKEN_CHARS + 120 };

/**
 * Text fit to be read aloud: no web addresses, no code, braces or markup
 * symbols, and not too long. Replies put the safety warning first, so cutting
 * from the end never drops it.
 */
export function speakableSentences(text: string, limits: { sentences: number; chars: number } = { sentences: MAX_SPOKEN_SENTENCES, chars: MAX_SPOKEN_CHARS }): string[] {
  const clean = text
    // A line (a check in a list) is said as a sentence of its own.
    .replace(/([^\s.?!।:])[ \t]*\n/gu, '$1.\n')
    .replace(/•/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/`{1,3}[^`]*`{1,3}/g, ' ')
    .replace(/[{}[\]<>|*_#~^\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const all = clean.split(/(?<=[.?!।])\s+/u).map((part) => part.trim()).filter((part) => /[\p{L}\p{N}]/u.test(part));
  const out: string[] = [];
  let length = 0;
  for (const sentence of all) {
    if (out.length >= limits.sentences || (out.length && length + sentence.length > limits.chars)) break;
    out.push(sentence);
    length += sentence.length;
  }
  return out;
}

/** Stop speaking at once, for example the moment the person starts to talk. */
export function stopSpeaking(): void {
  generation++;
  stopClip();
  synth()?.cancel();
}
