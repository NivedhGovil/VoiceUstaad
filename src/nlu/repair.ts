import type { Lexicon } from './lexindex';
import { fold, type Token } from './normalize';

/**
 * Speech recognisers split, join and spell out the words of a trade:
 * "micro wave", "magnet ron", "washingmachine", "L G", "h v diode".
 *
 * Before anything is matched, the tokens are put back together when, and
 * only when, the result is a name the shop's lists already contain. Nothing
 * is guessed: "megnet ron" is still not "magnetron" here (that gets the
 * "Magnetron bola?" question), because "megnetron" is on no list.
 */

const LETTERS = /^[a-z]+$/;

const join = (parts: Token[]): Token => {
  const norm = parts.map((p) => p.norm).join('');
  return { raw: parts.map((p) => p.raw).join(''), norm, fold: fold(norm) };
};

/** A name word, or a word that is part of a longer name ("washing" in "washing machine"). */
const isNameWord = (lex: Lexicon, norm: string): boolean => lex.builtin.vocab.has(norm) || lex.shop.vocab.has(norm);

/** A small word the app reads by itself: a negation, a joining word, "hai", a number. */
const isHardWord = (lex: Lexicon, token: Token): boolean => {
  const tags = lex.shop.find([token]) ?? lex.builtin.find([token]) ?? [];
  return tags.some((tag) => ['neg', 'conj', 'copula', 'yes', 'no', 'softYes', 'softNo', 'machine', 'brand', 'part', 'concept', 'action'].includes(tag.t));
};

const isKnown = (lex: Lexicon, token: Token): boolean => !!(lex.shop.find([token]) ?? lex.builtin.find([token]));

export function repairTokens(tokens: Token[], lex: Lexicon): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];

    // "L G", "h v", "I F B", "R O": letters said one by one.
    if (token.norm.length === 1 && LETTERS.test(token.norm)) {
      let run = 1;
      while (run < 4 && tokens[i + run] && tokens[i + run].norm.length === 1 && LETTERS.test(tokens[i + run].norm)) run++;
      let merged = 0;
      for (let n = run; n >= 2 && !merged; n--) {
        if (isNameWord(lex, tokens.slice(i, i + n).map((t) => t.norm).join(''))) merged = n;
      }
      if (merged) {
        out.push(join(tokens.slice(i, i + merged)));
        i += merged;
        continue;
      }
    }

    // "micro wave", "magnet ron", "thermo stat", "wash ing machine": one word heard as two.
    const next = tokens[i + 1];
    if (next && LETTERS.test(token.norm) && LETTERS.test(next.norm) && token.norm.length > 1 && next.norm.length > 1) {
      const joined = join([token, next]);
      const strangers = Number(!isKnown(lex, token)) + Number(!isKnown(lex, next));
      if (joined.norm.length >= 5 && isNameWord(lex, joined.norm) && strangers >= 1 && !isHardWord(lex, token) && !isHardWord(lex, next)) {
        out.push(joined);
        i += 2;
        continue;
      }
    }

    // "washingmachine", "doorswitch": two words heard as one.
    if (token.norm.length >= 8 && LETTERS.test(token.norm) && !isKnown(lex, token)) {
      const pair = lex.builtin.pairs.get(token.norm) ?? lex.shop.pairs.get(token.norm);
      if (pair) {
        const [left, right] = pair;
        out.push({ raw: left, norm: left, fold: fold(left) }, { raw: right, norm: right, fold: fold(right) });
        i += 1;
        continue;
      }
    }

    out.push(token);
    i += 1;
  }
  return out;
}
