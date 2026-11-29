import type { TechPending, UstaadPending } from '../domain/types';
import { scan, type Lexicon, type Span } from '../nlu/lexindex';
import { tokenize, words, type Token } from '../nlu/normalize';
import { numTok } from '../nlu/numbers';
import { parse } from '../nlu/parse';
import { repairTokens } from '../nlu/repair';

/**
 * A speech recogniser offers several guesses for what was said, best first.
 * The best general guess is often not the best for a repair shop: it hears
 * "algae microwave" where the technician said "LG microwave". So the app asks
 * for a few guesses and may keep a lower one.
 *
 * It does so only to add understanding, never to change what was understood:
 *
 * - A first guess made entirely of words the app knows is left alone, even
 *   if another guess names more parts. "Paanch sau" stays ₹500 when a lower
 *   guess is "pump sau".
 * - A lower guess replaces the first only if it keeps everything the first
 *   one said, in the same order (every name, number and negation), and
 *   merely fills in words the first one got wrong.
 * - It never adds or drops a "nahi", and never adds a "yes" or a "no".
 * - If the better guesses disagree with each other, the first one stays.
 *
 * "Yes" has its own, narrower rule (see `pickYesNo`).
 */

/** What the question on screen is waiting for. */
export type Expect = 'yesno' | 'amount' | 'part' | 'machine' | 'any';

export interface HeardContext {
  lex: Lexicon;
  expect: Expect;
  /**
   * False when this stretch of speech is only part of what was said (more
   * came before or after it). A "yes" is only ever recovered from a stretch
   * that stands alone.
   */
  alone?: boolean;
  /** Names of the people in the shop and of its customers, lower case. A name is never read as "yes". */
  names?: ReadonlySet<string>;
}

/** The pending question, reduced to what kind of answer it wants. */
export function expectFrom(pending: TechPending | UstaadPending | null | undefined): Expect {
  if (!pending) return 'any';
  switch (pending.kind) {
    case 'confirm_word':
    case 'confirm_escalate':
    case 'confirm_job':
    case 'confirm_duplicate':
    case 'review_fix':
    case 'tip_confirm':
    case 'answer_confirm':
      return 'yesno';
    case 'confirm_amount':
      return 'amount';
    case 'ask_machine':
      return 'machine';
    case 'fix_field':
    case 'job_missing':
      return pending.field === 'amount' ? 'amount' : pending.field === 'machine' ? 'machine' : pending.field === 'symptom' ? 'any' : 'part';
    default:
      return 'any';
  }
}

/* ------------------------------------------------------------------ */
/* What a guess says, word by word                                     */
/* ------------------------------------------------------------------ */

interface Understood {
  /** Words no list knows. */
  unknown: number;
  /** What the known words mean, in the order they were said. Small words that carry nothing are left out. */
  says: string[];
}

/** Meanings that a lower guess may neither add nor drop. */
const FIXED = ['neg', 'yes', 'no', 'softYes', 'softNo'];

/** One word (or phrase) as a meaning, `null` for a small word that carries none, `undefined` for a word no list knows. */
function meaningOf(span: Span, token: Token): string | null | undefined {
  const tags = span.tags;
  const has = (t: string) => tags.some((tag) => tag.t === t);
  // A negation is the meaning of its word whatever else the word may be ("mat" is also a soft "no").
  if (has('neg')) return 'neg';
  if (has('yes')) return 'yes';
  if (has('no')) return 'no';
  for (const tag of tags) {
    if (tag.t === 'machine' || tag.t === 'brand' || tag.t === 'part' || tag.t === 'symptom') return `${tag.t}:${tag.id}`;
  }
  for (const tag of tags) {
    if (tag.t === 'action') return `action:${tag.action}`;
    if (tag.t === 'concept' && !tag.aux) return `concept:${tag.id}`;
    if (tag.t === 'duration') return `duration:${tag.months}`;
    if (tag.t === 'field') return `field:${tag.field}`;
  }
  if (span.end - span.start === 1) {
    const number = numTok(token);
    if (number && number.kind !== 'and') return `number:${number.value}`;
  }
  if (has('softYes')) return 'softYes';
  if (has('softNo')) return 'softNo';
  for (const t of ['still', 'ended', 'wrong', 'both', 'free', 'cancel', 'next', 'other', 'warranty', 'toUstaad', 'worked']) {
    if (has(t)) return t;
  }
  return tags.length ? null : undefined;
}

function understand(text: string, lex: Lexicon): Understood {
  const tokens = repairTokens(tokenize(text), lex);
  const says: string[] = [];
  let unknown = 0;
  for (const span of scan(tokens, lex)) {
    const token = tokens[span.start];
    if (token.norm === ',') continue;
    const meaning = meaningOf(span, token);
    if (meaning === undefined) unknown += 1;
    else if (meaning !== null) says.push(meaning);
  }
  return { unknown, says };
}

/** Is everything in `kept` still there in `fuller`, in the same order? */
function keepsAll(kept: string[], fuller: string[]): boolean {
  let at = 0;
  for (const meaning of fuller) {
    if (at < kept.length && meaning === kept[at]) at += 1;
  }
  return at === kept.length;
}

const count = (says: string[], meaning: string): number => says.filter((said) => said === meaning).length;

/* ------------------------------------------------------------------ */
/* Choosing                                                            */
/* ------------------------------------------------------------------ */

/**
 * Which guess to keep: an index into `alternatives`. The recogniser's first
 * choice stays unless a lower guess says the same thing with fewer words the
 * app does not know.
 */
export function pickHeard(alternatives: string[], ctx: HeardContext): number {
  if (alternatives.length < 2) return 0;
  if (ctx.expect === 'yesno' && ctx.alone !== false) {
    const recovered = pickYesNo(alternatives, ctx);
    if (recovered) return recovered;
  }

  const first = understand(alternatives[0], ctx.lex);
  // The recogniser's own choice is made of words the app knows: it is what was said.
  if (first.unknown === 0) return 0;

  let least = first.unknown;
  let better: Array<{ index: number; says: string }> = [];
  for (let index = 1; index < alternatives.length; index++) {
    const guess = understand(alternatives[index], ctx.lex);
    if (guess.unknown >= first.unknown || guess.unknown > least) continue;
    if (!keepsAll(first.says, guess.says)) continue;
    if (FIXED.some((meaning) => count(guess.says, meaning) !== count(first.says, meaning))) continue;
    if (guess.unknown < least) {
      least = guess.unknown;
      better = [];
    }
    better.push({ index, says: guess.says.join(' ') });
  }
  if (!better.length) return 0;
  // Guesses that fill the gap differently ("LG…" and "IFB…") settle nothing.
  if (better.some((guess) => guess.says !== better[0].says)) return 0;
  return better[0].index;
}

/**
 * What a recogniser writes when it hears "yes" or "no" and does not know the
 * word. These are sound-alikes that mean nothing else in the shop's
 * languages. Real words that happen to be close ("ye", "is", "ruko", "nau",
 * "wo", "lo") are deliberately not here.
 */
const HEARD_FOR_YES = new Set(['yash', 'yaas', 'yass', 'yesh', 'yeas', 'yez', 'es', 'ess', 's', 'ais', 'jes']);
const HEARD_FOR_NO = new Set(['know', 'noh', 'nou', 'noo']);

/**
 * When the app asked "Yes ya no?".
 *
 * Only the word "yes" saves, so this is deliberately narrow. The first guess
 * is replaced by a lower "yes" only when all of these hold:
 *
 * - the first guess is one word, and it is the whole of what was said;
 * - that word is a known sound-alike of "yes", on no list of the app's, and
 *   not the name of anyone in the shop or of a customer;
 * - the recogniser itself offers a plain "yes" lower down, and no "no".
 *
 * "No" is recovered the same way. "Haan", "hmm", "theek hai", "ruko", an
 * amount or a part are what they are, whatever the other guesses say.
 * Returns 0 when the first guess stays.
 */
function pickYesNo(alternatives: string[], ctx: HeardContext): number {
  const said = words(tokenize(alternatives[0]));
  if (said.length !== 1) return 0;
  const word = said[0].norm;
  const want = HEARD_FOR_YES.has(word) ? 'yes' : HEARD_FOR_NO.has(word) ? 'no' : null;
  if (!want) return 0;
  if (ctx.names?.has(word)) return 0;
  if (ctx.lex.shop.find(said) || ctx.lex.builtin.find(said)) return 0;

  let yes = -1;
  let no = -1;
  for (let index = 1; index < alternatives.length; index++) {
    // "Yes", "yes yes", "yes ji": nothing longer counts as a plain answer.
    if (words(tokenize(alternatives[index])).length > 2) continue;
    const guess = parse(alternatives[index], ctx.lex);
    if (guess.yes && yes < 0) yes = index;
    if (guess.no && no < 0) no = index;
  }
  if (want === 'yes' && yes > 0 && no < 0) return yes;
  if (want === 'no' && no > 0 && yes < 0) return no;
  return 0;
}
