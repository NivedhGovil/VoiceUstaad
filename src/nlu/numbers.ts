import {
  ENGLISH_NUMBER_WORDS, FRACTION_PREFIX, FRACTION_WHOLE, MULTIPLIERS, SMALL_NUMBERS, SPELT_NUMBERS,
} from '../lexicon/numbers';
import { tokenize, words, type Token } from './normalize';

/** `hundreds`: a count of hundreds in one word, as Marathi (तीनशे, 300) and Kannada (ಮುನ್ನೂರು) say them. */
type NumKind = 'digits' | 'small' | 'hundreds' | 'mult' | 'fracPrefix' | 'fracWhole' | 'and';

interface NumTok {
  kind: NumKind;
  value: number;
  english: boolean;
}

const exactMap = new Map<string, NumTok>();
const foldMap = new Map<string, NumTok>();

/** `spelt`: matched by its spelling only, never by its folded sound. */
function register(spellings: string[], kind: NumKind, value: number, spelt = false): void {
  for (const spelling of spellings) {
    const [tok] = words(tokenize(spelling));
    if (!tok) continue;
    const entry: NumTok = { kind, value, english: ENGLISH_NUMBER_WORDS.has(tok.norm) || tok.norm === 'hundred' || tok.norm === 'thousand' };
    if (!exactMap.has(tok.norm)) exactMap.set(tok.norm, entry);
    if (!spelt && !foldMap.has(tok.fold)) foldMap.set(tok.fold, entry);
  }
}

for (const [value, spellings] of SMALL_NUMBERS) register(spellings, 'small', value);
for (const [value, spellings] of MULTIPLIERS) register(spellings, 'mult', value);
for (const [value, spellings] of FRACTION_PREFIX) register(spellings, 'fracPrefix', value);
for (const [value, spellings] of FRACTION_WHOLE) register(spellings, 'fracWhole', value);
// Marathi and Kannada, after the rest so they never change what an existing spelling means.
for (const [value, spellings] of SPELT_NUMBERS.small) register(spellings, 'small', value, true);
for (const [value, spellings] of SPELT_NUMBERS.hundreds) register(spellings, 'hundreds', value, true);
for (const [value, spellings] of SPELT_NUMBERS.mult) register(spellings, 'mult', value, true);
for (const [value, spellings] of SPELT_NUMBERS.fracPrefix) register(spellings, 'fracPrefix', value, true);
for (const [value, spellings] of SPELT_NUMBERS.fracWhole) register(spellings, 'fracWhole', value, true);

/** Read one token as part of a number, or null when it is not number-like. */
export function numTok(token: Token | undefined): NumTok | null {
  if (!token) return null;
  const digits = /^(\d+(?:\.\d+)?)(k?)$/.exec(token.norm);
  if (digits) {
    return { kind: 'digits', value: Number(digits[1]) * (digits[2] ? 1000 : 1), english: false };
  }
  if (token.norm === 'and') return { kind: 'and', value: 0, english: true };
  return exactMap.get(token.norm) ?? foldMap.get(token.fold) ?? null;
}

/**
 * Read a number phrase starting at `start`:
 *   "350", "teen sau pachaas", "saade teen sau", "dhai hazaar",
 *   "ek hazaar aath sau", "three hundred and fifty", "three fifty",
 *   Marathi "तीनशे पन्नास", Kannada "ಮುನ್ನೂರ ಐವತ್ತು".
 */
export function readNumber(tokens: Token[], start: number): { value: number; len: number } | null {
  let total = 0; // finished thousands / lakhs
  let hundreds = 0; // finished hundreds of the current group
  let unit: number | null = null; // count waiting for a multiplier, or the trailing units
  let unitEnglish = false;
  let frac = 0; // "saade" (+0.5), "sava" (+0.25), "paune" (-0.25)
  let lastMult = Infinity; // the multiplier most recently applied
  let consumed = 0;
  let i = start;

  for (; i < tokens.length; i++) {
    const nt = numTok(tokens[i]);
    if (!nt) break;
    const next = numTok(tokens[i + 1]);

    if (nt.kind === 'and') {
      if (!consumed || !next || next.kind === 'and') break;
      continue;
    }
    if (nt.kind === 'digits') {
      // Digits start a phrase ("24 sau"), or finish one a multiplier began
      // ("3 sau 50", "2 hazaar 8 sau"). Two bare numbers in a row are two numbers.
      if (consumed && (unit !== null || frac !== 0 || nt.value >= lastMult || !Number.isInteger(nt.value))) break;
      unit = nt.value;
      unitEnglish = false;
    } else if (nt.kind === 'fracPrefix') {
      if (unit !== null || frac !== 0 || !next || next.kind === 'and' || next.kind === 'fracPrefix') break;
      frac = nt.value;
      continue; // not counted as consumed until a number follows
    } else if (nt.kind === 'fracWhole') {
      if (unit !== null || !next || next.kind !== 'mult') break;
      unit = nt.value;
      unitEnglish = false;
    } else if (nt.kind === 'hundreds') {
      // "तीनशे" is "teen sau" in one word: it finishes the hundreds of the current group.
      if (hundreds !== 0 || unit !== null || frac !== 0 || nt.value >= lastMult) break;
      hundreds = nt.value;
      unitEnglish = false;
      lastMult = 100;
    } else if (nt.kind === 'small') {
      if (unit === null) {
        unit = nt.value;
      } else if (unitEnglish && nt.english && unit >= 20 && unit < 100 && unit % 10 === 0 && nt.value < 10) {
        unit += nt.value; // "twenty five"
      } else if (unitEnglish && nt.english && unit >= 1 && unit <= 9 && nt.value >= 10 && hundreds === 0) {
        hundreds = unit * 100; // "three fifty"
        unit = nt.value;
      } else {
        break;
      }
      unitEnglish = nt.english;
    } else {
      // multiplier
      if (nt.value === 100) {
        if (hundreds !== 0) break;
        hundreds = ((unit ?? 1) + frac) * 100;
      } else {
        const group = hundreds + (unit ?? (hundreds ? 0 : 1)) + frac;
        total += group * nt.value;
        hundreds = 0;
      }
      unit = null;
      frac = 0;
      unitEnglish = false;
      lastMult = nt.value;
    }
    consumed = i - start + 1;
  }

  if (!consumed) return null;
  const value = total + hundreds + (unit ?? 0);
  if (!Number.isFinite(value)) return null;
  return { value: Math.round(value * 100) / 100, len: consumed };
}

export interface NumberPhrase {
  value: number;
  start: number;
  end: number;
  /** Written with digits ("350") or carrying a multiplier ("teen sau"): unlikely to be an ordinary word. */
  firm: boolean;
}

/** Every number phrase in the utterance, left to right. */
export function allNumbers(tokens: Token[]): NumberPhrase[] {
  const found: NumberPhrase[] = [];
  let i = 0;
  while (i < tokens.length) {
    const nt = numTok(tokens[i]);
    if (nt && nt.kind !== 'and') {
      const read = readNumber(tokens, i);
      if (read) {
        const kinds = tokens.slice(i, i + read.len).map((token) => numTok(token)?.kind);
        found.push({
          value: read.value, start: i, end: i + read.len,
          firm: kinds.includes('digits') || kinds.includes('mult') || kinds.includes('hundreds'),
        });
        i += read.len;
        continue;
      }
    }
    i++;
  }
  return found;
}

/**
 * The number phrase that ends exactly at `end` (exclusive). The phrase is
 * read backwards from the money word, so in "badal do, 350 rupaye" the "do"
 * is never read as 2.
 */
export function numberEndingAt(tokens: Token[], end: number): { value: number; start: number } | null {
  if (end <= 0) return null;
  const lastTok = numTok(tokens[end - 1]);
  if (!lastTok || lastTok.kind === 'and' || lastTok.kind === 'fracPrefix') return null;
  let start = end - 1;
  while (start - 1 >= 0 && numTok(tokens[start - 1])) start--;
  for (let s = start; s < end; s++) {
    const read = readNumber(tokens, s);
    if (read && s + read.len === end) return { value: read.value, start: s };
  }
  return null;
}
