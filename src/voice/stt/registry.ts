import type { Lang, User } from '../../domain/types';
import { browserSpeech } from './browserSpeech';
import type { SttProvider } from './types';

/**
 * Speech-to-text providers, in order of preference.
 *
 * Voice Ustaad ships with one: the browser's own recognition, which needs no
 * API key. To add another engine, implement `SttProvider` in a new file and
 * put it in this list; nothing else in the app changes.
 */
export const STT_PROVIDERS: SttProvider[] = [browserSpeech];

export function activeSttProvider(): SttProvider | undefined {
  return STT_PROVIDERS.find((provider) => provider.availability().available);
}

/** Microphone languages offered in the profile and on the chip next to the Bolo button. */
export const MIC_LANGUAGES: Array<{ code: string; label: string; short: string }> = [
  { code: 'hi-IN', label: 'Hindi + Hinglish (हिन्दी)', short: 'हिंदी' },
  { code: 'en-IN', label: 'English (India)', short: 'English' },
  { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)', short: 'ગુજરાતી' },
];

/** The next microphone language, for one-tap switching. */
export function nextMicLang(current: string): string {
  const at = MIC_LANGUAGES.findIndex((m) => m.code === current);
  return MIC_LANGUAGES[(at + 1) % MIC_LANGUAGES.length].code;
}

const DEFAULT_MIC: Record<Lang, string> = { hinglish: 'hi-IN', hi: 'hi-IN', en: 'en-IN' };

/** Hinglish is best heard in Hindi mode: it returns Hindi words with English ones mixed in. */
export function micLangFor(user: Pick<User, 'lang' | 'micLang'>): string {
  return user.micLang || DEFAULT_MIC[user.lang];
}
