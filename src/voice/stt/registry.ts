import type { Lang, User } from '../../domain/types';
import { browserSpeech } from './browserSpeech';
import { sarvamSpeech } from './sarvam';
import type { SttProvider } from './types';

/**
 * Speech-to-text providers, in order of preference.
 *
 * 1. Sarvam AI (Saaras v4): the engine chosen for Indian workshop speech.
 *    Used when the server has SARVAM_API_KEY.
 * 2. The browser's own recognition: needs no key; the fallback.
 *
 * To add another engine, implement `SttProvider` in a new file and put it in
 * this list; nothing else in the app changes.
 */
export const STT_PROVIDERS: SttProvider[] = [sarvamSpeech, browserSpeech];

export function activeSttProvider(): SttProvider | undefined {
  return STT_PROVIDERS.find((provider) => provider.availability().available);
}

/** "Auto" lets an engine that can detect the language do so for every recording. */
export const AUTO_LANG = 'auto';

/** Microphone languages offered in the profile and on the chip next to the Bolo button. */
export const MIC_LANGUAGES: Array<{ code: string; label: string; short: string; auto?: boolean }> = [
  { code: AUTO_LANG, label: 'Auto-detect, mixed languages', short: 'Auto', auto: true },
  { code: 'hi-IN', label: 'Hindi + Hinglish (हिन्दी)', short: 'हिंदी' },
  { code: 'en-IN', label: 'English (India)', short: 'English' },
  { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)', short: 'ગુજરાતી' },
  { code: 'mr-IN', label: 'Marathi (मराठी)', short: 'मराठी' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)', short: 'ಕನ್ನಡ' },
];

/** The languages this engine can listen in. */
export const micLanguagesFor = (provider: SttProvider | undefined) =>
  MIC_LANGUAGES.filter((m) => !m.auto || !!provider?.detectsLanguage);

/** The next microphone language, for one-tap switching. */
export function nextMicLang(current: string, provider?: SttProvider): string {
  const list = micLanguagesFor(provider);
  const at = list.findIndex((m) => m.code === current);
  return list[(at + 1) % list.length].code;
}

const DEFAULT_MIC: Record<Lang, string> = { hinglish: 'hi-IN', hi: 'hi-IN', en: 'en-IN', gu: 'gu-IN', mr: 'mr-IN', kn: 'kn-IN' };

/**
 * The language to listen in. A person's own choice wins; without one, an
 * engine that detects the language does so (mixed speech is never forced into
 * one language), and the browser engine listens in Hindi mode for Hinglish,
 * which returns Hindi words with English ones mixed in.
 */
export function micLangFor(user: Pick<User, 'lang' | 'micLang'>, provider: SttProvider | undefined = activeSttProvider()): string {
  const chosen = user.micLang;
  if (chosen && (chosen !== AUTO_LANG || provider?.detectsLanguage)) return chosen;
  return provider?.detectsLanguage ? AUTO_LANG : DEFAULT_MIC[user.lang];
}
