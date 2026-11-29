import type { LearnedWord } from '../domain/types';
import { getTrade } from '../lexicon';

/**
 * Words the recogniser should lean towards: the shop's machines, brands and
 * parts, in the script the chosen microphone language writes. Newer browsers
 * accept such a list ("contextual biasing"); older ones ignore it.
 */

const DEVANAGARI = /[ऀ-ॿ]/;
const GUJARATI = /[઀-૿]/;
const LATIN = /^[a-z0-9 .'-]+$/i;

/** The first spelling of a name in the script a microphone language writes. */
function inScript(words: string[], lang: string): string | undefined {
  if (lang.startsWith('hi')) return words.find((w) => DEVANAGARI.test(w));
  if (lang.startsWith('gu')) return words.find((w) => GUJARATI.test(w));
  return undefined;
}

const MAX_PHRASES = 160;

export function biasPhrases(tradeId: string, micLang: string, learned: LearnedWord[] = []): string[] {
  const trade = getTrade(tradeId);
  // What matters most comes first, in case an engine takes only part of the list:
  // the confirm words, the shop's own words, then machines, parts and brands.
  const out = new Set<string>(['yes', 'no']);
  for (const word of learned) out.add(word.phrase);
  const add = (words: string[], plain: string) => {
    const native = inScript(words, micLang);
    if (native) out.add(native);
    // Brand names and part names are often written in Latin letters even in Hindi mode.
    if (LATIN.test(plain)) out.add(plain);
  };
  for (const machine of trade.machines) add(machine.words, machine.label.en);
  for (const part of trade.parts) add(part.words, part.label.en);
  for (const brand of trade.brands) add(brand.words, brand.name);
  return [...out].slice(0, MAX_PHRASES);
}
