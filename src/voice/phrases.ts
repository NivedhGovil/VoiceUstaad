import type { LearnedWord, Shop } from '../domain/types';
import { tradeOf } from '../lexicon';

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

/**
 * Words for the engine to lean towards, most important first, because an
 * engine may take only the start of the list (Sarvam takes 50):
 * the confirm words, the terms the shop added for speech, the words it
 * taught, then its parts (the hardest technical words), brands and machines.
 * Only the shop's own equipment is included, its own additions with it.
 */
export function biasPhrases(shop: Pick<Shop, 'trade' | 'equipment' | 'catalog' | 'speechTerms'>, micLang: string, learned: LearnedWord[] = []): string[] {
  const trade = tradeOf(shop);
  const out = new Set<string>(['yes', 'no']);
  for (const term of shop.speechTerms ?? []) out.add(term.term);
  for (const word of learned) out.add(word.phrase);
  const add = (words: string[], plain: string) => {
    const native = inScript(words, micLang);
    if (native) out.add(native);
    // Brand names and part names are often written in Latin letters even in Hindi mode.
    if (LATIN.test(plain)) out.add(plain);
  };
  for (const part of trade.parts) add(part.words, part.label.en);
  for (const brand of trade.brands) add(brand.words, brand.name);
  for (const machine of trade.machines) add(machine.words, machine.label.en);
  return [...out].slice(0, MAX_PHRASES);
}
