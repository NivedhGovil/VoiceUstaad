import type { FixAction, LearnedWord, WordTargetKind } from '../domain/types';
import {
  BOTH, CANCEL, CONJ, COPULA, DURATION, ENDED, FIELD_WORDS, FILLER, FREE, MEANS, MONEY_AFTER, MONEY_BEFORE, NEG,
  NEW_WORD_FIRST, NEW_WORD_SECOND, NEXT, NO, OTHER, SOFT_NO, SOFT_YES, SPELT_ONLY, STILL, TO_USTAAD, WARRANTY, WORKED, WRONG, YES,
} from '../lexicon/common';
import { getTrade } from '../lexicon';
import { tokenize, words, type Token } from './normalize';

export type Tag =
  | { t: 'machine'; id: string }
  | { t: 'brand'; id: string }
  | { t: 'part'; id: string }
  | { t: 'symptom'; id: string }
  | { t: 'concept'; id: string; aux: boolean }
  | { t: 'action'; action: FixAction | 'check'; done: boolean }
  | { t: 'field'; field: 'machine' | 'part' | 'amount' }
  | { t: 'duration'; months: number }
  | {
      t:
        | 'neg' | 'conj' | 'copula' | 'yes' | 'no' | 'softYes' | 'softNo' | 'moneyAfter'
        | 'moneyBefore' | 'warranty' | 'means' | 'newWord1' | 'newWord2' | 'next' | 'filler' | 'free' | 'cancel'
        | 'other' | 'still' | 'ended' | 'wrong' | 'both' | 'worked' | 'toUstaad';
    };

/**
 * Tags that must be spelt, not merely sounded. "Yes" is the one word that
 * saves, so the name "Yash" (which folds to the same sound) must not pass for it.
 */
const EXACT_ONLY = new Set<Tag['t']>(['yes', 'no']);

/**
 * A word typed this short is only matched by its spelling. Folded, "ise" (this)
 * and "ice" are the same three letters; short words collide too easily to guess
 * at. Longer accent spellings ("phan", "phuse", "thiik") still fold as before.
 */
const MIN_FOLD_MATCH = 4;

export interface Span {
  /** Token range [start, end). */
  start: number;
  end: number;
  tags: Tag[];
}

const NAME_TAGS = new Set<Tag['t']>(['machine', 'brand', 'part']);

export class LexIndex {
  exact = new Map<string, Tag[]>();
  folded = new Map<string, Tag[]>();
  maxLen = 1;
  /** Every word that is a machine, brand or part name, or part of one ("washing" in "washing machine"). */
  vocab = new Set<string>();
  /** Two-word names run together: "washingmachine" → ["washing", "machine"]. */
  pairs = new Map<string, [string, string]>();

  /** `spelt`: match this phrase by its spelling only, never by its sound. */
  add(variant: string, tag: Tag, spelt = false): void {
    const toks = words(tokenize(variant));
    if (!toks.length) return;
    this.maxLen = Math.max(this.maxLen, toks.length);
    if (NAME_TAGS.has(tag.t)) {
      for (const tok of toks) this.vocab.add(tok.norm);
      if (toks.length === 2) this.pairs.set(`${toks[0].norm}${toks[1].norm}`, [toks[0].norm, toks[1].norm]);
    }
    push(this.exact, toks.map((t) => t.norm).join(' '), tag);
    if (!spelt && !EXACT_ONLY.has(tag.t)) push(this.folded, toks.map((t) => t.fold).join(' '), tag);
  }

  /** Exact spelling first, then the phonetic key (never for very short words). */
  find(toks: Token[]): Tag[] | undefined {
    const exact = this.exact.get(toks.map((t) => t.norm).join(' '));
    if (exact) return exact;
    if (toks.length === 1 && toks[0].norm.length < MIN_FOLD_MATCH) return undefined;
    return this.folded.get(toks.map((t) => t.fold).join(' '));
  }
}

function push(map: Map<string, Tag[]>, key: string, tag: Tag): void {
  const list = map.get(key);
  if (!list) {
    map.set(key, [tag]);
  } else if (!list.some((existing) => JSON.stringify(existing) === JSON.stringify(tag))) {
    list.push(tag);
  }
}

export interface FuzzyTarget {
  fold: string;
  target: { kind: WordTargetKind; id: string };
}

export interface Lexicon {
  tradeId: string;
  builtin: LexIndex;
  shop: LexIndex;
  /** Single-word names that a mispronounced word may be compared against. */
  fuzzy: FuzzyTarget[];
}

const builtinCache = new Map<string, { index: LexIndex; fuzzy: FuzzyTarget[] }>();

function buildBuiltin(tradeId: string): { index: LexIndex; fuzzy: FuzzyTarget[] } {
  const cached = builtinCache.get(tradeId);
  if (cached) return cached;

  const trade = getTrade(tradeId);
  const index = new LexIndex();
  const fuzzy: FuzzyTarget[] = [];

  const addNamed = (kind: WordTargetKind, id: string, variants: string[]) => {
    for (const variant of variants) {
      index.add(variant, { t: kind, id } as Tag);
      const toks = words(tokenize(variant));
      if (toks.length === 1 && toks[0].fold.length >= 5 && /^[a-z]+$/.test(toks[0].fold)) {
        fuzzy.push({ fold: toks[0].fold, target: { kind, id } });
      }
    }
  };

  for (const m of trade.machines) addNamed('machine', m.id, m.words);
  for (const b of trade.brands) addNamed('brand', b.id, b.words);
  for (const p of trade.parts) addNamed('part', p.id, p.words);
  for (const c of trade.concepts) {
    for (const w of c.words) index.add(w, { t: 'concept', id: c.id, aux: !!c.aux });
    // The concept with its negation in one word: the parser reads it as already negated.
    for (const w of c.negWords ?? []) {
      index.add(w, { t: 'concept', id: c.id, aux: !!c.aux });
      index.add(w, { t: 'neg' });
    }
  }
  for (const a of trade.actions) {
    for (const w of a.words) index.add(w, { t: 'action', action: a.action, done: a.done });
  }
  for (const symptom of trade.symptoms) {
    for (const w of symptom.words ?? []) index.add(w, { t: 'symptom', id: symptom.id });
  }

  const simple = (list: string[], t: Extract<Tag, { t: string }>['t']) => {
    for (const w of list) index.add(w, { t } as Tag);
  };
  simple(NEG, 'neg');
  simple(CONJ, 'conj');
  simple(COPULA, 'copula');
  simple(YES, 'yes');
  simple(NO, 'no');
  simple(SOFT_YES, 'softYes');
  simple(SOFT_NO, 'softNo');
  simple(MONEY_AFTER, 'moneyAfter');
  simple(MONEY_BEFORE, 'moneyBefore');
  simple(WARRANTY, 'warranty');
  simple(MEANS, 'means');
  simple(NEW_WORD_FIRST, 'newWord1');
  simple(NEW_WORD_SECOND, 'newWord2');
  simple(NEXT, 'next');
  simple(FILLER, 'filler');
  simple(FREE, 'free');
  simple(CANCEL, 'cancel');
  simple(OTHER, 'other');
  simple(ENDED, 'ended');
  simple(WRONG, 'wrong');
  simple(BOTH, 'both');
  // These phrases are still small talk everywhere else ("garam ho gaya"), so they stay filler too.
  for (const w of WORKED) {
    index.add(w, { t: 'worked' });
    index.add(w, { t: 'filler' });
  }
  simple(TO_USTAAD, 'toUstaad');
  for (const w of STILL) {
    index.add(w, { t: 'still' });
    // "Phir bhi" also starts a new clause, as "phir" alone does.
    if (w.includes(' ')) index.add(w, { t: 'conj' });
  }
  for (const [t, list] of Object.entries(SPELT_ONLY)) {
    for (const w of list) index.add(w, { t } as Tag, true);
    // A "worked" phrase is still small talk elsewhere, as above.
    if (t === 'worked') for (const w of list) index.add(w, { t: 'filler' }, true);
  }
  for (const d of DURATION) for (const w of d.words) index.add(w, { t: 'duration', months: d.months });
  for (const f of FIELD_WORDS) for (const w of f.words) index.add(w, { t: 'field', field: f.field });

  const built = { index, fuzzy };
  builtinCache.set(tradeId, built);
  return built;
}

/** The built-in list for the trade plus the shop's own learned words. */
export function buildLexicon(tradeId: string, learned: LearnedWord[]): Lexicon {
  const { index, fuzzy } = buildBuiltin(tradeId);
  const shop = new LexIndex();
  for (const word of learned) {
    shop.add(word.phrase, { t: word.target.kind, id: word.target.id } as Tag);
  }
  return { tradeId, builtin: index, shop, fuzzy };
}

/**
 * Tag every token. Longest phrase wins; the shop's own words win over the
 * built-in list. Tokens nothing matched come back as spans with no tags.
 */
export function scan(tokens: Token[], lex: Lexicon): Span[] {
  const spans: Span[] = [];
  const maxLen = Math.max(lex.builtin.maxLen, lex.shop.maxLen);
  let i = 0;
  while (i < tokens.length) {
    if (tokens[i].norm === ',') {
      spans.push({ start: i, end: i + 1, tags: [{ t: 'conj' }] });
      i++;
      continue;
    }
    let matched: Span | null = null;
    for (let n = Math.min(maxLen, tokens.length - i); n >= 1 && !matched; n--) {
      const slice = tokens.slice(i, i + n);
      if (slice.some((t) => t.norm === ',')) continue;
      const tags = lex.shop.find(slice) ?? lex.builtin.find(slice);
      if (tags) matched = { start: i, end: i + n, tags };
    }
    if (matched) {
      spans.push(matched);
      i = matched.end;
    } else {
      spans.push({ start: i, end: i + 1, tags: [] });
      i++;
    }
  }
  return spans;
}

export function hasTag<T extends Tag['t']>(span: Span, t: T): Extract<Tag, { t: T }> | undefined {
  return span.tags.find((tag) => tag.t === t) as Extract<Tag, { t: T }> | undefined;
}
