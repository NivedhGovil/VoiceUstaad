import type { Lexicon } from './lexindex';
import { fold, tokenize, type Token } from './normalize';
import { hasIndicScript } from './translit';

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

/**
 * Marathi, Kannada and Gujarati write "in", "of" and "to" as part of the word
 * before: "मायक्रोवेव्हमध्ये" (in the microwave), "ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ", "ಫ್ರಿಜ್ಜಿನಲ್ಲಿ",
 * "ડ્રમમાં". The ending says nothing the parser needs, so it is dropped, and
 * only when what is left is a name the lists know (or, for longer words, a
 * concept such as "डिस्प्ले"). "बदलला" keeps its "ला": "बदल" names nothing.
 *
 * Endings are matched in the script itself, because a joined word reads
 * differently in Roman letters than its two halves do. A Kannada ending that
 * starts with a vowel is written as the vowel sign ("ಿನಲ್ಲಿ").
 */
const CASE_ENDINGS = [
  // Marathi
  'मध्ये', 'मधे', 'मधील', 'मधून', 'मधला', 'मधली', 'मधलं', 'च्या', 'चा', 'ची', 'चे', 'चं', 'ला', 'ने', 'वर',
  // Kannada
  'ಿನಲ್ಲಿ', 'ನಲ್ಲಿ', 'ದಲ್ಲಿ', 'ಯಲ್ಲಿ', 'ಲ್ಲಿ', 'ನಿಂದ', 'ಯಿಂದ', 'ಿಂದ', 'ಿನ', 'ಿಗೆ', 'ನ', 'ದ', 'ದು', 'ಗೆ', 'ಕ್ಕೆ', 'ನ್ನು',
  // Gujarati
  'માંથી', 'માં', 'નું', 'ની', 'નો', 'ને',
].sort((a, b) => b.length - a.length);

function withoutEnding(lex: Lexicon, token: Token): Token | null {
  if (!hasIndicScript(token.raw) || isKnown(lex, token)) return null;
  for (const ending of CASE_ENDINGS) {
    if (!token.raw.endsWith(ending) || token.raw.length <= ending.length) continue;
    const [base, ...more] = tokenize(token.raw.slice(0, -ending.length));
    if (!base || more.length) continue;
    // A Kannada word before an ending keeps its last vowel: "ಡಯೋಡನ್ನು" leaves "dayoda", which is "dayod".
    for (const norm of base.norm.endsWith('a') ? [base.norm, base.norm.slice(0, -1)] : [base.norm]) {
      if (norm.length < 3 || !LETTERS.test(norm)) continue;
      const candidate: Token = { raw: token.raw, norm, fold: fold(norm) };
      const tags = lex.shop.find([candidate]) ?? lex.builtin.find([candidate]) ?? [];
      const named = isNameWord(lex, norm) || tags.some((tag) => tag.t === 'machine' || tag.t === 'brand' || tag.t === 'part');
      const concept = norm.length >= 4 && tags.some((tag) => tag.t === 'concept');
      if (named || concept) return candidate;
    }
  }
  return null;
}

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

    const stem = withoutEnding(lex, token);
    out.push(stem ?? token);
    i += 1;
  }
  return out;
}
