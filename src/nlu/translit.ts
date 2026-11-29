/**
 * Devanagari (Hindi, Marathi), Gujarati and Kannada to rough Roman script.
 *
 * Browser speech recognition in Hindi mode returns Devanagari ("गरम नहीं हो
 * रहा"), while Wispr Flow's Hinglish mode and typing return Roman script
 * ("garam nahi ho raha"). Both must land on the same words, so native script
 * is transliterated before matching. Accuracy only needs to be good enough to
 * agree with casual Hinglish spellings after phonetic folding.
 *
 * Kannada is read through the same tables (its letters sit 0x380 above their
 * Devanagari twins), but keeps its inherent vowels: ಇಲ್ಲ is "illa", not
 * "ill", because Kannada pronounces them, and so do technicians who type it
 * in Roman script ("illa", "bisi aagtilla").
 */

const INDEPENDENT_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai',
  'ओ': 'o', 'औ': 'au', 'ऍ': 'e', 'ऑ': 'o', 'ऎ': 'e', 'ऒ': 'o',
  // Marathi "ॲ" for an English "a" sound (ॲडजस्ट).
  'ॲ': 'a',
};

const MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o',
  'ौ': 'au', 'ॅ': 'e', 'ॉ': 'o', 'ॆ': 'e', 'ॊ': 'o',
};

const CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh',
  'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd',
  'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r',
  'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
  // Kannada ಱ (an old r), read through its Devanagari twin.
  'ऱ': 'r',
  // pre-composed nukta letters
  'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y',
};

/** Base letter + nukta (U+093C). */
const NUKTA: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f', 'य': 'y',
};

const VIRAMA = '्';
const NUKTA_SIGN = '़';
const ANUSVARA = 'ं';
const CHANDRABINDU = 'ँ';
const VISARGA = 'ः';

const DEVANAGARI = /[\u0900-\u097f]/;
const GUJARATI = /[\u0a80-\u0aff]/;
const KANNADA = /[\u0c80-\u0cff]/;

export function hasIndicScript(text: string): boolean {
  return DEVANAGARI.test(text) || GUJARATI.test(text) || KANNADA.test(text);
}

/** Gujarati letters sit exactly 0x180 above their Devanagari twins. */
function gujaratiToDevanagari(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    out += code >= 0x0a80 && code <= 0x0aff ? String.fromCodePoint(code - 0x180) : ch;
  }
  return out;
}

/**
 * Kannada letters sit 0x380 above their Devanagari twins, with one exception:
 * the archaic ೞ would land on the precomposed फ़, so it is read as ळ.
 */
function kannadaToDevanagari(text: string): string {
  let out = '';
  for (const ch of text) {
    if (ch === 'ೞ') {
      out += 'ळ';
      continue;
    }
    const code = ch.codePointAt(0)!;
    out += code >= 0x0c80 && code <= 0x0cff ? String.fromCodePoint(code - 0x380) : ch;
  }
  return out;
}

interface Unit {
  /** Consonant sound, or '' for a bare vowel. */
  c: string;
  /** Vowel sound: explicit, 'a' for the inherent vowel, or '' when silenced. */
  v: string;
  /** True when `v` is the inherent vowel (a candidate for schwa deletion). */
  inherent: boolean;
  /** Trailing nasal / breath sound. */
  tail: string;
}

function transliterateWord(word: string, keepSchwa = false): string {
  const units: Unit[] = [];
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch in INDEPENDENT_VOWELS) {
      units.push({ c: '', v: INDEPENDENT_VOWELS[ch], inherent: false, tail: '' });
    } else if (ch in CONSONANTS) {
      let sound = CONSONANTS[ch];
      if (chars[i + 1] === NUKTA_SIGN) {
        sound = NUKTA[ch] ?? sound;
        i++;
      }
      const next = chars[i + 1];
      if (next === VIRAMA) {
        units.push({ c: sound, v: '', inherent: false, tail: '' });
        i++;
      } else if (next !== undefined && next in MATRAS) {
        units.push({ c: sound, v: MATRAS[next], inherent: false, tail: '' });
        i++;
      } else {
        units.push({ c: sound, v: 'a', inherent: true, tail: '' });
      }
    } else if (ch === ANUSVARA || ch === CHANDRABINDU) {
      if (units.length) units[units.length - 1].tail += 'n';
    } else if (ch === VISARGA) {
      if (units.length) units[units.length - 1].tail += 'h';
    } else if (ch in MATRAS) {
      // A stray vowel sign (no consonant before it): keep the sound.
      units.push({ c: '', v: MATRAS[ch], inherent: false, tail: '' });
    }
    // Anything else (ZWJ, avagraha, stress marks) is dropped.
  }

  if (keepSchwa) return units.map((u) => u.c + u.v + u.tail).join('');

  // Schwa deletion, so बदला reads "badla" and गरम reads "garam".
  const last = units.length - 1;
  if (units.length > 1 && units[last].inherent && !units[last].tail) {
    units[last].v = '';
  }
  for (let i = last - 1; i >= 1; i--) {
    const unit = units[i];
    if (!unit.inherent || unit.tail) continue;
    const prev = units[i - 1];
    const next = units[i + 1];
    const prevHasVowel = prev.v !== '';
    const nextHasVowel = next.v !== '' && next.c !== '';
    if (prevHasVowel && nextHasVowel) unit.v = '';
  }

  return units.map((u) => u.c + u.v + u.tail).join('');
}

/** Convert any Devanagari / Gujarati / Kannada runs in `text` to Roman script. */
export function transliterate(text: string): string {
  if (!hasIndicScript(text)) return text;
  // Kannada first, inherent vowels kept. Joiners (common in Kannada: ಎಲ್‌ಜಿ) stay inside the word.
  const kannada = text.replace(/[\u0c80-\u0ce5\u0cf0-\u0cff][\u0c80-\u0ce5\u0cf0-\u0cff\u200c\u200d]*/g, (run) =>
    transliterateWord(kannadaToDevanagari(run), true),
  );
  const deva = gujaratiToDevanagari(kannada);
  return deva.replace(/[\u0900-\u0963\u0970-\u097f]+/g, (run) => transliterateWord(run));
}

const INDIC_DIGITS: Record<string, string> = {};
'०१२३४५६७८९'.split('').forEach((d, i) => (INDIC_DIGITS[d] = String(i)));
'૦૧૨૩૪૫૬૭૮૯'.split('').forEach((d, i) => (INDIC_DIGITS[d] = String(i)));
'೦೧೨೩೪೫೬೭೮೯'.split('').forEach((d, i) => (INDIC_DIGITS[d] = String(i)));

export function asciiDigits(text: string): string {
  return text.replace(/[\u0966-\u096f\u0ae6-\u0aef\u0ce6-\u0cef]/g, (d) => INDIC_DIGITS[d] ?? d);
}
