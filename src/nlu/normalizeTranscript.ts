import type { LearnedWord } from '../domain/types';
import { getBrand, getMachine, getPart, getSymptom } from '../lexicon';
import type { Lexicon } from './lexindex';
import { foldKey, tokenize } from './normalize';
import { repairTokens } from './repair';
import { asciiDigits } from './translit';

/**
 * The text shown for review, made from the engine's raw transcript.
 *
 * Only three kinds of change are made, each one traceable:
 *
 * - "joined": a name the engine split ("micro wave", "L G", "h v"), put back
 *   together only when the result is a name in the shop's lists;
 * - "corrected": a misheard word the shop already confirmed ("megnetron" →
 *   "magnetron", after someone answered yes to "Magnetron bola?");
 * - digits in Devanagari, Gujarati or Kannada written as 0–9.
 *
 * Nothing is translated: a Hindi or Gujarati word stays as it was said, and a
 * word the shop taught with a meaning ("pankho" = fan) stays too, because the
 * parser understands it. Nothing is added that was not in the raw text. The
 * raw transcript itself is kept unchanged beside this one.
 */

export interface NormalizedTranscript {
  text: string;
  changes: Array<{ from: string; to: string; why: 'joined' | 'corrected' }>;
}

const LATIN_WORD = /^[A-Za-z]+$/;

/** A word, without the punctuation stuck to it. */
function partsOf(word: string): { lead: string; core: string; tail: string } {
  const m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(word) as RegExpExecArray;
  return { lead: m[1], core: m[2], tail: m[3] };
}

function labelOf(target: LearnedWord['target']): string | undefined {
  switch (target.kind) {
    case 'machine':
      return getMachine(target.id)?.label.en;
    case 'part':
      return getPart(target.id)?.label.en;
    case 'brand':
      return getBrand(target.id)?.name;
    case 'symptom':
      return getSymptom(target.id)?.label.en;
    default:
      return undefined;
  }
}

export function normalizeTranscript(raw: string, lex: Lexicon, learned: LearnedWord[] = []): NormalizedTranscript {
  const changes: NormalizedTranscript['changes'] = [];
  const text = asciiDigits(raw.normalize('NFC')).replace(/\s+/g, ' ').trim();
  if (!text) return { text, changes };
  const corrections = new Map<string, string>();
  for (const word of learned) {
    if (word.origin !== 'confirmed') continue;
    const label = labelOf(word.target);
    if (label) corrections.set(foldKey(word.phrase), label);
  }

  const input = text.split(' ');
  const out: string[] = [];
  let i = 0;
  while (i < input.length) {
    const here = partsOf(input[i]);

    // Letters said one by one: "L G", "h v", "I F B".
    if (here.core.length === 1 && LATIN_WORD.test(here.core) && !here.tail) {
      let run = 1;
      while (run < 4 && i + run < input.length) {
        const next = partsOf(input[i + run]);
        if (next.core.length !== 1 || !LATIN_WORD.test(next.core) || next.lead) break;
        run++;
        if (next.tail) break;
      }
      let done = false;
      for (let n = run; n >= 2 && !done; n--) {
        const pieces = input.slice(i, i + n).map((w) => partsOf(w).core);
        if (repairTokens(tokenize(pieces.join(' ')), lex).length === 1) {
          const joined = pieces.join('').toUpperCase();
          const tail = partsOf(input[i + n - 1]).tail;
          changes.push({ from: input.slice(i, i + n).join(' '), to: joined, why: 'joined' });
          out.push(`${here.lead}${joined}${tail}`);
          i += n;
          done = true;
        }
      }
      if (done) continue;
    }

    // One word heard as two: "micro wave", "magnet ron".
    if (i + 1 < input.length && !here.tail && LATIN_WORD.test(here.core)) {
      const next = partsOf(input[i + 1]);
      if (!next.lead && LATIN_WORD.test(next.core) && here.core.length > 1 && next.core.length > 1) {
        const repaired = repairTokens(tokenize(`${here.core} ${next.core}`), lex);
        if (repaired.length === 1) {
          const joined = `${here.core}${next.core.toLowerCase()}`;
          changes.push({ from: `${input[i]} ${input[i + 1]}`, to: joined, why: 'joined' });
          out.push(`${here.lead}${joined}${next.tail}`);
          i += 2;
          continue;
        }
      }
    }

    // A misheard word the shop already confirmed.
    const fixed = here.core ? corrections.get(foldKey(here.core)) : undefined;
    if (fixed && fixed.toLowerCase() !== here.core.toLowerCase()) {
      changes.push({ from: here.core, to: fixed, why: 'corrected' });
      out.push(`${here.lead}${fixed}${here.tail}`);
      i += 1;
      continue;
    }

    out.push(input[i]);
    i += 1;
  }
  return { text: out.join(' '), changes };
}
