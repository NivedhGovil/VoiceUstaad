import { asciiDigits, hasIndicScript, transliterate } from './translit';

export interface Token {
  /** The word as it was said: original script and case. */
  raw: string;
  /** Lower-case Roman form. */
  norm: string;
  /** Phonetic key with spelling and accent differences folded away. */
  fold: string;
}

/**
 * Fold a Roman word to a phonetic key so accent and spelling variants meet:
 *   phuse → fuse,  woltage → voltage,  theek / thik → tik,
 *   ghoom / ghum → gum,  awaaz / awaj → avaj,  kapasitor / capacitor → kapasitor
 */
export function fold(word: string): string {
  if (!word || /^[\d.]+k?$/.test(word) || word === ',' || word === '₹') return word;
  let s = word;
  s = s.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks');
  // "ch" is one sound; keep it apart from a bare "c".
  s = s.replace(/chh/g, 'C').replace(/ch/g, 'C').replace(/sh/g, 's');
  s = s.replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/C/g, 'c');
  // Aspiration is often dropped in a Gujarati accent and in casual spelling.
  s = s.replace(/([gkdtbjp])h/g, '$1');
  s = s.replace(/aa+/g, 'a').replace(/ee+/g, 'i').replace(/ii+/g, 'i').replace(/oo+/g, 'u').replace(/uu+/g, 'u');
  s = s.replace(/([a-z])\1+/g, '$1');
  return s;
}

/**
 * Split speech or typed text into tokens. Punctuation becomes a "," token so
 * clauses can be told apart; amounts keep their digits ("₹3,500" → ₹ 3500).
 */
export function tokenize(text: string): Token[] {
  let s = asciiDigits((text ?? '').normalize('NFC'));
  s = s.replace(/(\d),(?=\d)/g, '$1');
  s = s.replace(/₹/g, ' ₹ ');
  s = s.replace(/\brs\.?\s*(?=\d)/gi, ' rs ');
  s = s.replace(/(\d)\s*\/-/g, '$1 rupaye ');
  s = s.replace(/(\d)\.(\d)/g, '$1\u0001$2');
  // Dotted initials: "a.c" → "a c", "p.c.b" → "p c b".
  s = s.replace(/(?<![A-Za-z])([A-Za-z])\.(?=[A-Za-z])/g, '$1 ');
  s = s.replace(/['’‘`]/g, '');
  s = s.replace(/[.,;:!?।॥|()[\]{}"“”…]+/g, ' , ');
  s = s.replace(/[-–—_/\\*+=<>~^]+/g, ' ');
  s = s.replace(/\u0001/g, '.');

  const tokens: Token[] = [];
  for (const raw of s.split(/\s+/)) {
    if (!raw) continue;
    if (raw === ',') {
      // Collapse repeated separators.
      if (tokens.length && tokens[tokens.length - 1].norm !== ',') tokens.push({ raw, norm: ',', fold: ',' });
      continue;
    }
    if (raw === '₹') {
      tokens.push({ raw, norm: '₹', fold: '₹' });
      continue;
    }
    let norm = hasIndicScript(raw) ? transliterate(raw) : raw;
    norm = norm
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9.]/g, '');
    norm = norm.replace(/^\.+|\.+$/g, '');
    if (!norm) continue;
    tokens.push({ raw, norm, fold: fold(norm) });
  }
  // Drop leading / trailing separators.
  while (tokens.length && tokens[0].norm === ',') tokens.shift();
  while (tokens.length && tokens[tokens.length - 1].norm === ',') tokens.pop();
  return tokens;
}

/** Words only (no separator tokens). */
export function words(tokens: Token[]): Token[] {
  return tokens.filter((t) => t.norm !== ',');
}

export function exactKey(text: string): string {
  return words(tokenize(text)).map((t) => t.norm).join(' ');
}

export function foldKey(text: string): string {
  return words(tokenize(text)).map((t) => t.fold).join(' ');
}
