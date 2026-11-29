import type { TechPending, UstaadPending } from '../domain/types';
import type { Lexicon } from '../nlu/lexindex';
import { parse, type Parsed } from '../nlu/parse';

/**
 * A speech recogniser offers several guesses for what was said, best first.
 * The best general guess is often not the best for a repair shop: it hears
 * "magnet run" where the technician said "magnetron". So the app asks for a
 * few guesses and keeps the one the shop's own word lists understand.
 *
 * This only ever chooses among the recogniser's own guesses. It never invents
 * words, and it is deliberately timid about "yes".
 */

/** What the question on screen is waiting for. */
export type Expect = 'yesno' | 'amount' | 'part' | 'machine' | 'any';

export interface HeardContext {
  lex: Lexicon;
  expect: Expect;
  /** The machine already under discussion, so "thanda hi rehta hai" is read in its light. */
  machineHint?: string;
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

const read = (text: string, ctx: HeardContext): Parsed =>
  parse(text, ctx.lex, { allowBareAmount: ctx.expect === 'amount', machineHint: ctx.machineHint, expect: ctx.expect === 'part' || ctx.expect === 'machine' ? ctx.expect : undefined });

/** How much of a guess the shop's lists understand. Unknown words count against it. */
export function scoreHeard(text: string, ctx: HeardContext): number {
  const p = read(text, ctx);
  if (p.empty) return -5;
  let score = 0;
  if (p.newWord) score += p.newWord.target ? 6 : 2;
  if (p.machine) score += 3;
  if (p.brand) score += 3;
  score += Math.min(p.symptoms.length, 2) * 3;
  score += Math.min(p.parts.length, 2) * 3;
  if (p.fix || p.advice) score += 2;
  if (p.partStatus.length) score += 1;
  if (p.amount !== undefined || (ctx.expect === 'amount' && p.bareNumber !== undefined)) score += ctx.expect === 'amount' ? 4 : 2;
  if (p.warrantyMonths !== undefined) score += 1;
  if (ctx.expect === 'part' && (p.parts.length || p.fix)) score += 2;
  if (ctx.expect === 'machine' && p.machine) score += 2;
  // A near miss of a known name ("megnetron") is better than noise: the app can ask about it.
  if (p.unsure) score += 2;
  if (p.yes || p.no || p.soft || p.cancel || p.next || p.other || p.field) score += 1;
  score -= Math.min(p.unknown.length, 4);
  // A guess the lists understand from end to end is more likely what was said.
  if (score > 0 && !p.unknown.length) score += 1;
  return score;
}

/** A guess must be this much better than the recogniser's own first choice to replace it. */
const MARGIN = 2;

/**
 * Which guess to keep: an index into `alternatives`. The recogniser's first
 * choice stays unless another guess is clearly better understood.
 */
export function pickHeard(alternatives: string[], ctx: HeardContext): number {
  if (alternatives.length < 2) return 0;
  if (ctx.expect === 'yesno') return pickYesNo(alternatives, ctx);

  const first = scoreHeard(alternatives[0], ctx);
  let best = 0;
  let bestScore = first;
  for (let i = 1; i < alternatives.length; i++) {
    const score = scoreHeard(alternatives[i], ctx);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  }
  return bestScore - first >= MARGIN ? best : 0;
}

/**
 * When the app asked "Yes ya no?".
 *
 * Only "yes" saves, and "haan" or "hmm" must get "Yes ya no boliye." So a
 * guess of "yes" replaces the first choice only when the first choice is
 * noise: not a word the app knows, not "haan", not "nahi", not a correction.
 * A recogniser in Hindi mode often writes a spoken "yes" as a name or a
 * stray syllable; this recovers that case and nothing else. If the guesses
 * disagree between yes and no, the first choice stands.
 */
function pickYesNo(alternatives: string[], ctx: HeardContext): number {
  const first = read(alternatives[0], ctx);
  const firstIsNoise =
    !first.yes && !first.no && !first.soft && !first.negated && !first.approves && !first.cancel && !first.field &&
    !first.machine && !first.brand && !first.symptoms.length && !first.parts.length && first.amount === undefined &&
    first.bareNumber === undefined && !first.newWord;
  if (!firstIsNoise) return 0;

  let yes = -1;
  let no = -1;
  for (let i = 1; i < alternatives.length; i++) {
    const p = read(alternatives[i], ctx);
    if (p.yes && yes < 0) yes = i;
    if (p.no && no < 0) no = i;
  }
  if (yes >= 0 && no < 0) return yes;
  if (no >= 0 && yes < 0) return no;
  return 0;
}
