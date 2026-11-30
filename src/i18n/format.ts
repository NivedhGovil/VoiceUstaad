import { isExtraLang, type BaseLang, type CurrencyCode, type Customer, type FixKey, type Lang, type LocalText } from '../domain/types';
import { getBrand, getMachine, getPart, getSymptom } from '../lexicon';
import { HINDI_0_99 } from '../lexicon/numbers';
import type { Gender, Label } from '../lexicon/types';
import { hinglishForHindiVoice, nameForHindiVoice } from './hinglishSpeech';
import { LANG_INFO, LOCALE_LABELS } from './locales/registry';

/* ------------------------------------------------------------------ */
/* Numbers the way people say them                                     */
/* ------------------------------------------------------------------ */

export function numberWordsHi(value: number): string {
  let n = Math.round(Math.abs(value));
  if (n < 100) return HINDI_0_99[n];
  const parts: string[] = [];
  const take = (unit: number, name: string) => {
    if (n >= unit) {
      parts.push(`${numberWordsHi(Math.floor(n / unit))} ${name}`);
      n %= unit;
    }
  };
  take(10000000, 'करोड़');
  take(100000, 'लाख');
  take(1000, 'हज़ार');
  take(100, 'सौ');
  if (n > 0) parts.push(HINDI_0_99[n]);
  return parts.join(' ');
}

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function numberWordsEn(value: number): string {
  let n = Math.round(Math.abs(value));
  if (n < 20) return EN_ONES[n];
  if (n < 100) return EN_TENS[Math.floor(n / 10)] + (n % 10 ? ` ${EN_ONES[n % 10]}` : '');
  const parts: string[] = [];
  const take = (unit: number, name: string) => {
    if (n >= unit) {
      parts.push(`${numberWordsEn(Math.floor(n / unit))} ${name}`);
      n %= unit;
    }
  };
  take(10000000, 'crore');
  take(100000, 'lakh');
  take(1000, 'thousand');
  take(100, 'hundred');
  if (n > 0) parts.push(numberWordsEn(n));
  return parts.join(' ');
}

/**
 * The open shop's currency. Indian rupees unless the shop chose otherwise in
 * onboarding or Shop settings. One shop is open at a time.
 */
export interface Currency {
  code: CurrencyCode;
  symbol: string;
  /** Digit grouping: 1,00,000 in India and Nepal, 100,000 elsewhere. */
  locale: string;
  say: Record<BaseLang, string>;
}

export const CURRENCIES: Record<CurrencyCode, Currency> = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', say: { hinglish: 'rupaye', hi: 'रुपये', en: 'rupees' } },
  NPR: { code: 'NPR', symbol: 'रू', locale: 'en-IN', say: { hinglish: 'rupaye', hi: 'रुपये', en: 'Nepali rupees' } },
  LKR: { code: 'LKR', symbol: 'Rs', locale: 'en-US', say: { hinglish: 'rupaye', hi: 'रुपये', en: 'rupees' } },
  BDT: { code: 'BDT', symbol: '৳', locale: 'en-IN', say: { hinglish: 'taka', hi: 'टका', en: 'taka' } },
  AED: { code: 'AED', symbol: 'AED ', locale: 'en-US', say: { hinglish: 'dirham', hi: 'दिरहम', en: 'dirhams' } },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', say: { hinglish: 'dollar', hi: 'डॉलर', en: 'dollars' } },
};

let currency: Currency = CURRENCIES.INR;

/** Called when a shop is opened, and by the dialogue engine for the shop it is working on. */
export function setCurrency(code: CurrencyCode | undefined): void {
  currency = CURRENCIES[code ?? 'INR'] ?? CURRENCIES.INR;
}

export const currentCurrency = (): Currency => currency;

/** ₹3,500 with Indian digit grouping, or the open shop's own currency. */
export function rupees(value: number): string {
  return `${currency.symbol}${Math.round(value).toLocaleString(currency.locale)}`;
}

export function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/* ------------------------------------------------------------------ */
/* Formatter: one template renders the shown text and the spoken text   */
/* ------------------------------------------------------------------ */

export type Mode = 'show' | 'say';

/**
 * The spoken text is written separately from the shown text: numbers and
 * amounts become words, and "LG" / "HV" get a sayable form, so a device
 * voice never reads "₹3,500" as "rupee sign three comma five hundred".
 */
export interface Fmt {
  lang: Lang;
  mode: Mode;
  n(value: number): string;
  rs(value: number): string;
  yes: string;
  no: string;
  label(label: Label): string;
  machine(id?: string): string;
  brand(id?: string): string;
  part(id?: string): string;
  symptom(id: string): string;
  /** Free text someone said (a tip, an answer): kept verbatim, amounts made sayable. */
  free(text: string): string;
  /** A person's name. */
  name(text: string): string;
  /** Text that has a variant per language, or is the same in all. */
  local(text: LocalText): string;
}

export function pickLocal(text: LocalText, lang: Lang): string {
  return typeof text === 'string' ? text : isExtraLang(lang) ? (text[lang] ?? text.en) : text[lang];
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function sayAmountsIn(text: string, toWords: (n: number) => string): string {
  const symbols = ['₹', currency.symbol.trim()].map(escape).join('|');
  return text.replace(new RegExp(`(?:${symbols})\\s?([\\d,]+)`, 'g'), (_m, digits: string) => toWords(Number(digits.replace(/,/g, ''))));
}

/** A catalogue label as shown in a language: the base forms, or the added language's translation (English for a kept technical term). */
export function labelText(label: Label, lang: Lang): string {
  if (isExtraLang(lang)) return LOCALE_LABELS[lang]?.[label.en] ?? label.en;
  return label[lang];
}

export function makeFmt(lang: Lang, mode: Mode): Fmt {
  const say = mode === 'say';
  const pick = (label: Label): string => {
    // Added languages: the label's translation, or the English term where a technical word is kept.
    if (isExtraLang(lang)) return LOCALE_LABELS[lang]?.[label.en] ?? label.en;
    if (!say) return label[lang];
    if (lang === 'hi') return label.sayHi ?? label.hi;
    if (lang === 'en') return label.sayEn ?? label.en;
    return label.sayEn ?? label.hinglish;
  };
  const n = (value: number): string => {
    if (!say) return String(value);
    if (lang === 'hi') return numberWordsHi(value);
    if (lang === 'en') return numberWordsEn(value);
    return String(value);
  };
  const rs = (value: number): string => {
    if (!say) return rupees(value);
    if (isExtraLang(lang)) return `${Math.round(value)} ${currency.code === 'INR' ? LANG_INFO[lang].currencyWord : currency.say.en}`;
    if (lang === 'hi') return `${numberWordsHi(value)} ${currency.say.hi}`;
    if (lang === 'en') return `${numberWordsEn(value)} ${currency.say.en}`;
    return `${Math.round(value)} ${currency.say.hinglish}`;
  };
  const free = (text: string): string => {
    if (!say) return text;
    const spoken = sayAmountsIn(text, rs);
    // A Hindi voice reads Roman letters with English sounds; respell everyday Hindi words for it.
    return lang === 'hi' ? hinglishForHindiVoice(spoken) : spoken;
  };

  return {
    lang,
    mode,
    n,
    rs,
    yes: say && lang === 'hi' ? 'यस' : say ? 'yes' : 'Yes',
    no: say && lang === 'hi' ? 'नो' : 'no',
    label: pick,
    machine: (id) => {
      const def = getMachine(id);
      return def ? pick(def.label) : '';
    },
    brand: (id) => {
      const def = getBrand(id);
      if (!def) return '';
      if (!say) return def.name;
      return lang === 'hi' ? def.sayHi ?? def.name : def.sayEn ?? def.name;
    },
    part: (id) => {
      const def = getPart(id);
      return def ? pick(def.label) : id ?? '';
    },
    symptom: (id) => {
      const def = getSymptom(id);
      return def ? pick(def.label) : id;
    },
    free,
    name: (text) => (say && lang === 'hi' ? nameForHindiVoice(text) : text),
    local: (text) => free(pickLocal(text, lang)),
  };
}

/* ------------------------------------------------------------------ */
/* Phrases built from the word lists                                   */
/* ------------------------------------------------------------------ */

export const isFault = (symptomId: string): boolean => getSymptom(symptomId)?.kind !== 'observation';

/** "garam nahi ho raha" — the complaint, without the things that still work. */
export function faultPhrase(f: Fmt, symptoms: string[]): string {
  const faults = symptoms.filter(isFault);
  return (faults.length ? faults : symptoms).map((id) => f.symptom(id)).join(', ');
}

/** "LG microwave" */
export function machinePhrase(f: Fmt, machine?: string, brand?: string): string {
  return [f.brand(brand), f.machine(machine)].filter(Boolean).join(' ');
}

/** A part sold over the counter, not a repair. */
export const isSale = (key: FixKey | undefined): boolean => !!key && key.startsWith('sell:');

export function splitFix(key: FixKey): { action: string; part: string } {
  const at = key.indexOf(':');
  return { action: key.slice(0, at), part: key.slice(at + 1) };
}

const genderOf = (partId: string): Gender => getPart(partId)?.gender ?? 'm';

/** What was done: "HV diode badla" / "HV डायोड बदला" / "replaced HV diode". */
export function fixDone(f: Fmt, key: FixKey): string {
  const { action, part } = splitFix(key);
  const fem = genderOf(part) === 'f';
  const p = f.part(part);
  // A reset (power off, wait, on again) is a repair with no part changed.
  if (part === 'reset') return f.lang === 'hi' ? 'रीसेट किया' : f.lang === 'en' ? 'reset it (power off, then on)' : 'reset kiya';
  if (part === 'service') {
    return f.lang === 'hi' ? 'सर्विस की' : f.lang === 'en' ? 'serviced it' : 'service ki';
  }
  if (action === 'sell') return f.lang === 'hi' ? `${p} ${fem ? 'बेची' : 'बेचा'}` : f.lang === 'en' ? `sold ${p}` : `${p} ${fem ? 'bechi' : 'becha'}`;
  if (f.lang === 'hi') {
    if (action === 'clean') return `${p} साफ़ ${fem ? 'की' : 'किया'}`;
    if (action === 'repair') return `${p} रिपेयर ${fem ? 'की' : 'किया'}`;
    if (action === 'refill') return `${p} ${fem ? 'भरी' : 'भरा'}`;
    return `${p} ${fem ? 'बदली' : 'बदला'}`;
  }
  if (f.lang === 'en') {
    if (action === 'clean') return `cleaned ${p}`;
    if (action === 'repair') return `repaired ${p}`;
    if (action === 'refill') return `refilled ${p}`;
    return `replaced ${p}`;
  }
  if (action === 'clean') return `${p} saaf ${fem ? 'ki' : 'kiya'}`;
  if (action === 'repair') return `${p} repair ${fem ? 'ki' : 'kiya'}`;
  if (action === 'refill') return `${p} ${fem ? 'bhari' : 'bhara'}`;
  return `${p} ${fem ? 'badli' : 'badla'}`;
}

/** What the jobs found: "HV diode kharab nikla". */
export function fixFinding(f: Fmt, key: FixKey): string {
  const { action, part } = splitFix(key);
  const fem = genderOf(part) === 'f';
  const p = f.part(part);
  if (f.lang === 'hi') {
    if (part === 'service') return 'सर्विस करने से ठीक हुआ';
    if (part === 'reset') return 'रीसेट करने से ठीक हुआ';
    if (action === 'clean') return `${p} साफ़ करने से ठीक हुआ`;
    if (action === 'repair') return `${p} रिपेयर करने से ठीक हुआ`;
    if (action === 'refill') return `${p} भरने से ठीक हुआ`;
    return `${p} ख़राब ${fem ? 'निकली' : 'निकला'}`;
  }
  if (f.lang === 'en') {
    if (part === 'service') return 'a service fixed it';
    if (part === 'reset') return 'a reset fixed it';
    if (action === 'clean') return `cleaning the ${p} fixed it`;
    if (action === 'repair') return `repairing the ${p} fixed it`;
    if (action === 'refill') return `refilling the ${p} fixed it`;
    return `the ${p} was faulty`;
  }
  if (part === 'service') return 'service karne se theek hua';
  if (part === 'reset') return 'reset karne se theek hua';
  if (action === 'clean') return `${p} saaf karne se theek hua`;
  if (action === 'repair') return `${p} repair karne se theek hua`;
  if (action === 'refill') return `${p} bharne se theek hua`;
  return `${p} kharab ${fem ? 'nikli' : 'nikla'}`;
}

/** What to look at next: "magnetron check karo". */
export function fixCheck(f: Fmt, key: FixKey): string {
  const { action, part } = splitFix(key);
  const p = f.part(part);
  if (f.lang === 'hi') return action === 'clean' ? `${p} साफ़ करके देखो` : `${p} चेक करो`;
  if (f.lang === 'en') return action === 'clean' ? `try cleaning the ${p}` : `check the ${p}`;
  return action === 'clean' ? `${p} saaf karke dekho` : `${p} check karo`;
}

/** "11 mein se 2 baar wahi nikla." */
export function fixTally(f: Fmt, key: FixKey, count: number, total: number): string {
  const { action, part } = splitFix(key);
  const fem = genderOf(part) === 'f';
  const replaced = action === 'replace';
  if (f.lang === 'hi') {
    return replaced
      ? `${f.n(total)} में से ${f.n(count)} बार वही ${fem ? 'निकली' : 'निकला'}।`
      : `${f.n(total)} में से ${f.n(count)} बार उसी से ठीक हुआ।`;
  }
  if (f.lang === 'en') {
    const times = count === 1 ? 'time' : 'times';
    return replaced
      ? `It was the cause ${f.n(count)} ${times} out of ${f.n(total)}.`
      : `That fixed it ${f.n(count)} ${times} out of ${f.n(total)}.`;
  }
  return replaced
    ? `${f.n(total)} mein se ${f.n(count)} baar wahi ${fem ? 'nikli' : 'nikla'}.`
    : `${f.n(total)} mein se ${f.n(count)} baar usi se theek hua.`;
}

/** "Shah ji ka" / "शाह जी का" / "Mrs Shah's" — agrees with the machine's gender. */
export function customerPossessive(f: Fmt, customer: Customer | undefined, machineId?: string): string {
  if (!customer?.name) return '';
  const fem = getMachine(machineId)?.gender === 'f';
  if (f.lang === 'hi') return `${f.name(customer.name)} जी ${fem ? 'की' : 'का'}`;
  if (f.lang === 'en') return `${customer.title ? `${customer.title} ` : ''}${customer.name}'s`;
  return `${customer.name} ji ${fem ? 'ki' : 'ka'}`;
}

/** "Shah ji" / "Mrs Shah" */
export function customerName(lang: Lang, customer: Customer | undefined): string {
  if (!customer?.name) return '';
  if (lang === 'hi') return `${customer.name} जी`;
  if (lang === 'en') return `${customer.title ? `${customer.title} ` : ''}${customer.name}`;
  return `${customer.name} ji`;
}

/** "9 of 11 LG jobs" — the count and the group it comes from, never a bare score. */
export function evidenceLine(lang: Lang, count: number, total: number, group: { kind: 'brand' | 'machine'; id: string }): string {
  const f = makeFmt(lang, 'show');
  const name = group.kind === 'brand' ? f.brand(group.id) : f.machine(group.id);
  if (lang === 'hi') return `${total} में से ${count} ${name} जॉब`;
  return `${count} of ${total} ${name} jobs`;
}

/*
 * Shown, not said. Some words are for the screen only: the machine and fault the
 * technician just said ("LG microwave, completely dead."), lead-ins such as "Check
 * these two first:", a step's label ("Inlet valve: …") and the likely bill. They
 * stay on the screen and are left out when the reply is spoken, so the voice gets
 * straight to the point and no amount is said in front of the customer before the
 * job is done.
 */
const SHOWN_START = '\uE000';
const SHOWN_END = '\uE001';
/** Marks words to be shown but not spoken. */
export function screenOnly<T extends string | false | undefined | null>(text: T): T {
  return (text ? `${SHOWN_START}${text}${SHOWN_END}` : text) as T;
}
/** Marks words to be said but not shown: the spoken form of something the screen puts another way. */
export function sayOnly<T extends string | false | undefined | null>(text: T): T {
  return (text ? `\uE002${text}\uE003` : text) as T;
}
/**
 * Checks shown one per line, each with a bullet, and said one after another. `text` is an
 * answer whose lines are its checks ("• Check the inlet filter for dirt"); each line ends
 * as a sentence so it is said as one. An answer written on one line stays one line.
 */
export function checkLines(f: Fmt, text: string): string {
  const stop = f.lang === 'hi' ? '।' : '.';
  const lines = text
    .split('\n')
    .map((line) => f.free(line.trim()))
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .map((line) => (/[.!?।)]$/u.test(line) ? line : `${line}${stop}`));
  return `\n${lines.join('\n')}\n`;
}
/** The text as shown: the said-only words removed, the other marks removed, the words kept, and its lines. */
export const asShown = (text: string): string =>
  text
    .replace(/\uE002[^\uE003]*\uE003/g, ' ')
    .replace(/[\uE000-\uE003]/g, '')
    .replace(/[ \t]*\n\s*/g, '\n')
    .replace(/[ \t]+([,.।:;])/gu, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
/** The text as said: the marked words left out, bullets and lines said as sentences. */
export const asSaid = (text: string): string =>
  text
    .replace(/\uE000[^\uE001]*\uE001/g, ' ')
    .replace(/•/g, ' ')
    .replace(/[\uE000-\uE003]/g, '')
    .replace(/\s+([,.।:;])/gu, '$1')
    .replace(/^[\s,.।:;]+/u, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

/** Prices inside a tip ("₹40 ka diode") are shown, not said: no amount is spoken before the job is done. */
export const quietPrices = (text: string): string =>
  text.replace(/(?:the\s+)?₹\s?[\d,]+(?:\s*(?:ka|ki|ke|wala|wali|wale|का|की|के|वाला|वाली|નો|ની|નું|વાળો|चा|ची|चे|ರ)(?=\s))?\s*/gu, (m) => screenOnly(m));
/** The same, for a tip kept in several languages, before it is shown or said. */
export const quietTip = (tip: LocalText): LocalText =>
  typeof tip === 'string' ? quietPrices(tip) : (Object.fromEntries(Object.entries(tip).map(([lang, text]) => [lang, typeof text === 'string' ? quietPrices(text) : text])) as LocalText);
