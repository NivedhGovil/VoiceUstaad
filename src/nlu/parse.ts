import type { FixAction, FixKey, WordTargetKind } from '../domain/types';
import { getTrade } from '../lexicon';
import { POLITE } from '../lexicon/common';
import type { SymptomRule } from '../lexicon/types';
import { hasTag, scan, type Lexicon, type Span, type Tag } from './lexindex';
import { tokenize, type Token } from './normalize';
import { allNumbers, numberEndingAt, numTok, readNumber } from './numbers';
import { repairTokens } from './repair';

export interface ParsedFix {
  action: FixAction;
  part: string;
  key: FixKey;
}

export interface WordTarget {
  kind: WordTargetKind;
  id: string;
}

/** Everything the dictionary could pull out of one line. Anything not said stays empty. */
export interface Parsed {
  raw: string;
  tokens: Token[];
  empty: boolean;
  /** The line is the confirm word "yes" and nothing else of substance. */
  yes: boolean;
  no: boolean;
  /** "haan", "hmm", "theek hai", "nahi": not accepted as an answer. */
  soft: boolean;
  /** First word is yes / no and more follows ("Yes, HV fuse bhi check karna"). */
  leading: 'yes' | 'no' | null;
  /** The words after a leading yes / no. */
  rest: string;
  machine?: string;
  brand?: string;
  symptoms: string[];
  parts: string[];
  /** A finished repair: "HV diode badla". */
  fix?: ParsedFix;
  /** A finished action with no part named: "badal diya". */
  doneAction?: FixAction;
  /** A recommended repair: "mica sheet badal do". */
  advice?: ParsedFix;
  /** Advice was negated ("magnetron mat badlo"): never turn it into a fix. */
  adviceNegated: boolean;
  /** "Diode theek hai" → { part: hv_diode, ok: true } */
  partStatus: Array<{ part: string; ok: boolean }>;
  amount?: number;
  warrantyMonths?: number;
  /** "Warranty nahi", "warranty khatam": this job carries none. */
  noWarranty: boolean;
  /** Every number that was said, for answers such as "350". */
  numbers: number[];
  /** The line is one number and nothing else of substance: an answer to "Kitna paisa liya?" */
  bareNumber?: number;
  /** "Phir bhi", "still": what was tried did not cure the fault. */
  still: boolean;
  /** A negation or "galat" was said somewhere in the line. */
  negated: boolean;
  /** A plain negation word ("nahi", "mat", "not"). */
  negWord: boolean;
  /** "Theek", "sahi", "pakka": an approving word, not counting a polite "ji". */
  approves: boolean;
  /** "Galat", "wrong". */
  saysWrong: boolean;
  /** "Dono", "both". */
  both: boolean;
  /** "Kaam ban gaya", "theek ho gaya": what was tried worked. Only when nothing else in the line says otherwise. */
  worked: boolean;
  /** "Ho gaya", "ban gaya" was said, whether or not the line as a whole says it worked ("ho gaya kya?"). */
  saidDone: boolean;
  /** "Bhej do", "Ustaad se poochho": hand this to the Ustaad. */
  toUstaad: boolean;
  /**
   * Nothing in the line names a machine, part, fault, action or number: it is
   * only small words ("nahi hua", "ho gaya", "samajh nahi aaya").
   */
  bare: boolean;
  /** The line names something about a machine: the machine, a part, a fault, or something done to it. */
  about: boolean;
  /** Words no list knows, numbers aside. */
  unknown: string[];
  field?: 'machine' | 'part' | 'amount';
  next: boolean;
  /** "Rehne do", "cancel": leave the open question without saving. */
  cancel: boolean;
  /** "Kuch aur": none of the offered answers fits. */
  other: boolean;
  /** "Naya shabd: pankho matlab fan" */
  newWord?: {
    phrase: string;
    target?: WordTarget;
    targetText: string;
    /** The word is already on the built-in list; it must not be given a new meaning. */
    known?: boolean;
  };
  /** A word that is close to a known name but not on any list: "megnetron". */
  unsure?: { said: string; target: WordTarget };
}

export const fixKey = (action: FixAction, part: string): FixKey => `${action}:${part}`;

export function splitFixKey(key: FixKey): { action: FixAction; part: string } {
  const at = key.indexOf(':');
  return { action: key.slice(0, at) as FixAction, part: key.slice(at + 1) };
}

/** Units that mean a bare number is not an amount of money. */
const NOT_MONEY_UNITS = new Set([
  'ton', 'tons', 'litre', 'liter', 'ltr', 'l', 'watt', 'watts', 'w', 'kg', 'star', 'inch', 'inches',
  'volt', 'volts', 'v', 'amp', 'mfd', 'uf', 'hp', 'din', 'day', 'days', 'ghante', 'ghanta', 'hour',
  'hours', 'baje', 'minute', 'minutes', 'min', 'second', 'sec', 'percent', 'feet', 'ft', 'mm', 'cm',
  'baar', 'bar', 'times', 'door', 'model', 'series',
]);
const MODEL_WORDS = new Set(['model', 'number', 'no', 'nambar', 'series', 'job']);

function tokenTags(tok: Token | undefined, lex: Lexicon): Tag[] {
  if (!tok) return [];
  return lex.shop.find([tok]) ?? lex.builtin.find([tok]) ?? [];
}
const tokHas = (tok: Token | undefined, lex: Lexicon, t: Tag['t']) => tokenTags(tok, lex).some((tag) => tag.t === t);

/* ------------------------------------------------------------------ */
/* Clauses, negation and symptoms                                      */
/* ------------------------------------------------------------------ */

interface Bindable {
  span: Span;
  /** Position inside the clause. */
  pos: number;
  concepts: string[];
  aux: boolean;
  isAction: boolean;
  /** "Check kiya": looking at a part is not doing anything to it. */
  isCheck: boolean;
  negated: boolean;
}

interface Clause {
  spans: Span[];
  bindables: Bindable[];
  /** concept id → was a negation attached to it */
  concepts: Map<string, boolean>;
  parts: string[];
}

const isBoundary = (span: Span): boolean =>
  !!hasTag(span, 'conj') &&
  !span.tags.some((tag) => ['concept', 'part', 'machine', 'brand', 'action', 'symptom'].includes(tag.t));

function buildClauses(spans: Span[]): Clause[] {
  const groups: Span[][] = [];
  let current: Span[] = [];
  const flush = () => {
    if (current.length) groups.push(current);
    current = [];
  };
  for (const span of spans) {
    if (isBoundary(span)) {
      flush();
      continue;
    }
    current.push(span);
    if (hasTag(span, 'copula')) flush();
  }
  flush();

  return groups.map((group) => {
    const bindables: Bindable[] = [];
    const negPositions: number[] = [];
    const parts: string[] = [];
    group.forEach((span, pos) => {
      const conceptTags = span.tags.filter((tag) => tag.t === 'concept') as Array<Extract<Tag, { t: 'concept' }>>;
      const action = hasTag(span, 'action');
      if (conceptTags.length) {
        // A word that carries its own negation (Kannada ತಿರುಗುತ್ತಿಲ್ಲ, "not turning") starts out negated.
        bindables.push({
          span, pos, concepts: conceptTags.map((c) => c.id), aux: conceptTags.every((c) => c.aux),
          isAction: false, isCheck: false, negated: !!hasTag(span, 'neg'),
        });
      } else if (action) {
        bindables.push({ span, pos, concepts: [], aux: false, isAction: true, isCheck: action.action === 'check', negated: false });
      } else if (hasTag(span, 'neg')) {
        negPositions.push(pos);
      }
      const part = hasTag(span, 'part');
      if (part && !parts.includes(part.id)) parts.push(part.id);
    });

    // A negation attaches to the nearest real concept (the one before it on a tie).
    // Helper words such as "aa raha" or "kaam" only take it when nothing else is there.
    for (const negPos of negPositions) {
      const real = bindables.filter((b) => !b.aux);
      const pool = real.length ? real : bindables;
      let best: Bindable | null = null;
      for (const candidate of pool) {
        if (!best) {
          best = candidate;
          continue;
        }
        const d = Math.abs(candidate.pos - negPos);
        const bd = Math.abs(best.pos - negPos);
        if (d < bd || (d === bd && candidate.pos < negPos && best.pos > negPos)) best = candidate;
      }
      if (best) best.negated = true;
    }

    const concepts = new Map<string, boolean>();
    for (const b of bindables) {
      for (const id of b.concepts) concepts.set(id, (concepts.get(id) ?? false) || b.negated);
    }
    return { spans: group, bindables, concepts, parts };
  });
}

function ruleMatches(rule: SymptomRule, clause: Clause, auxIds: Set<string>, machine: string | undefined): boolean {
  if (rule.machines && (!machine || !rule.machines.includes(machine))) return false;
  for (const id of rule.all) if (!clause.concepts.has(id)) return false;
  if (rule.none) for (const id of rule.none) if (clause.concepts.has(id)) return false;
  const negated = rule.all.some((id) => clause.concepts.get(id));
  if (!!rule.neg !== negated) return false;
  if (rule.alone) {
    for (const id of clause.concepts.keys()) {
      if (!rule.all.includes(id) && !auxIds.has(id)) return false;
    }
  }
  return true;
}

function detectSymptoms(clauses: Clause[], lex: Lexicon, machine?: string): string[] {
  const trade = getTrade(lex.tradeId);
  const auxIds = new Set(trade.concepts.filter((c) => c.aux).map((c) => c.id));
  const found: string[] = [];
  for (const clause of clauses) {
    for (const span of clause.spans) {
      const direct = hasTag(span, 'symptom');
      if (direct && !found.includes(direct.id)) found.push(direct.id);
    }
    if (!clause.concepts.size) continue;
    for (const def of trade.symptoms) {
      if (found.includes(def.id)) continue;
      if (def.rules.some((rule) => ruleMatches(rule, clause, auxIds, machine))) found.push(def.id);
    }
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Amount and warranty                                                 */
/* ------------------------------------------------------------------ */

interface Found {
  value: number;
  start: number;
  end: number;
}

/** Particles that join a duration to "warranty": "3 mahine ki warranty". Compared by sound. */
const POSSESSIVE = new Set(['ki', 'ka', 'ke', 'ni', 'no', 'nu', 'na', 'vali', 'vala', 'of']);

/**
 * A warranty given on this job: "3 mahine ki warranty", "warranty 6 mahine".
 * The duration must sit right next to the word. "2 saal purana hai, warranty
 * khatam" gives none, and so does anything denied or ended.
 */
function findWarranty(tokens: Token[], lex: Lexicon): { found?: Found & { months: number }; none: boolean } {
  let none = false;
  for (let w = 0; w < tokens.length; w++) {
    if (!tokHas(tokens[w], lex, 'warranty')) continue;

    // Denied or over: "warranty nahi", "warranty mein nahi hai", "bina warranty", "warranty khatam".
    let denied = false;
    for (let j = w + 1; j <= w + 2 && j < tokens.length && tokens[j].norm !== ','; j++) {
      if (tokHas(tokens[j], lex, 'neg') || tokHas(tokens[j], lex, 'ended')) denied = true;
    }
    const before = tokens[w - 1];
    if (before && (tokHas(before, lex, 'neg') || before.norm === 'no')) denied = true;
    // "khatam ho gayi", "nikal gayi" are phrases; look for them as spans too.
    const comma = tokens.findIndex((token, at) => at > w && token.norm === ',');
    const tail = scan(tokens.slice(w + 1, Math.min(w + 5, comma < 0 ? tokens.length : comma)), lex);
    if (tail.slice(0, 2).some((span) => hasTag(span, 'ended'))) denied = true;
    if (denied) {
      none = true;
      continue;
    }

    // "3 mahine ki warranty"
    let d = w - 1;
    if (d >= 0 && POSSESSIVE.has(tokens[d].fold)) d--;
    const durationBefore = d >= 0 ? (tokenTags(tokens[d], lex).find((tag) => tag.t === 'duration') as Extract<Tag, { t: 'duration' }> | undefined) : undefined;
    if (durationBefore) {
      const number = numberEndingAt(tokens, d);
      if (number && number.value > 0) {
        return { found: { value: number.value, start: number.start, end: w + 1, months: Math.round(number.value * durationBefore.months) }, none: false };
      }
    }
    // "warranty 6 mahine", "warranty hai ek saal ki"
    let j = w + 1;
    for (let hops = 0; hops < 2 && j < tokens.length; hops++) {
      if (numTok(tokens[j])) break;
      const tags = tokenTags(tokens[j], lex);
      if (!tags.some((tag) => tag.t === 'filler' || tag.t === 'copula')) break;
      j++;
    }
    const read = j < tokens.length ? readNumber(tokens, j) : null;
    if (read && read.value > 0) {
      const durationAfter = tokenTags(tokens[j + read.len], lex).find((tag) => tag.t === 'duration') as
        | Extract<Tag, { t: 'duration' }>
        | undefined;
      if (durationAfter) {
        return { found: { value: read.value, start: w, end: j + read.len + 1, months: Math.round(read.value * durationAfter.months) }, none: false };
      }
    }
  }
  return { none };
}

/**
 * The bill. `inJob` is true for a line that reports finished work, or an
 * answer to "Kitna paisa liya?": only then may "free" or a bare number count.
 */
function findAmount(tokens: Token[], lex: Lexicon, skip: Found | undefined, inJob: boolean): Found | undefined {
  const inSkip = (i: number) => !!skip && i >= skip.start && i < skip.end;

  // "350 rupaye", "teen sau pachaas rupaye", "3 sau 50 rupaye". "0 rupaye" is a real answer: a free job.
  for (let i = 1; i < tokens.length; i++) {
    if (!tokHas(tokens[i], lex, 'moneyAfter') || inSkip(i - 1)) continue;
    const number = numberEndingAt(tokens, i);
    if (number && number.value >= 0) return { value: number.value, start: number.start, end: i + 1 };
  }
  // "₹350", "bill 350", "paisa teen sau"
  for (let i = 0; i < tokens.length - 1; i++) {
    if (!tokHas(tokens[i], lex, 'moneyBefore')) continue;
    let j = i + 1;
    for (let hops = 0; hops < 2 && j < tokens.length; hops++) {
      if (numTok(tokens[j])?.kind === 'digits') break;
      const tags = tokenTags(tokens[j], lex);
      const skippable = tags.some((tag) => ['filler', 'copula', 'moneyBefore'].includes(tag.t)) || tokens[j].norm === ',';
      if (!skippable) break;
      j++;
    }
    if (j >= tokens.length || inSkip(j)) continue;
    const read = readNumber(tokens, j);
    if (!read) continue;
    const isDigits = numTok(tokens[j])?.kind === 'digits';
    if (read.value > 0 && (isDigits || read.value >= 10)) return { value: read.value, start: j, end: j + read.len };
  }
  if (!inJob) return undefined;
  // "free mein", "muft": no charge.
  const free = scan(tokens, lex).find((span) => hasTag(span, 'free'));
  if (free) return { value: 0, start: free.start, end: free.end };
  // A bare trailing number in a job line: "HV diode badla 350", "magnetron badla, 24 sau".
  const phrases = allNumbers(tokens);
  for (let k = phrases.length - 1; k >= 0; k--) {
    const phrase = phrases[k];
    if (!phrase.firm || phrase.value < 10 || inSkip(phrase.start)) continue;
    const next = tokens[phrase.end];
    if (next && (NOT_MONEY_UNITS.has(next.norm) || tokHas(next, lex, 'duration'))) continue;
    const prev = tokens[phrase.start - 1];
    if (prev && MODEL_WORDS.has(prev.norm)) continue;
    return { value: phrase.value, start: phrase.start, end: phrase.end };
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* Fuzzy "… bola?" check                                               */
/* ------------------------------------------------------------------ */

/** Optimal string alignment distance (insert, delete, substitute, swap neighbours). */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => {
    const row = new Array<number>(cols).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Words that turn "ho gaya" into a question or into something that did not last. */
const NOT_SURE = new Set(
  [
    'kya', 'kyun', 'kyon', 'kyu', 'kaise', 'kab', 'kahan', 'tha', 'thi', 'the', 'lekin', 'par', 'magar', 'but', 'phir', 'shayad', 'maybe', 'did', 'does',
    'क्या', 'क्यों', 'कैसे', 'कब', 'था', 'थी', 'थे', 'लेकिन', 'पर', 'मगर', 'फिर', 'शायद', 'શું', 'કેમ', 'પણ', 'હતું',
  ].flatMap((word) => tokenize(word).map((token) => token.norm)),
);
const STATUS_CONCEPTS = ['OK', 'FAULTY', 'BURNT'];
/** Concepts that name nothing by themselves: "theek ho gaya", "chalu nahi hua", "start ho gaya". */
const BARE_CONCEPTS = new Set(['OK', 'ON', 'START']);

/** A clause says something is done to a part, or how a part is: "… badla", "… theek hai". */
const speaksOfPart = (clause: Clause | undefined): boolean =>
  !!clause && clause.bindables.some((b) => b.isAction || b.concepts.some((id) => STATUS_CONCEPTS.includes(id)));

/**
 * "Megnetron" is one letter from a part the list knows, so the app asks
 * "Magnetron bola?" once. It asks only where such a name belongs: a part
 * next to what was done to it or how it is, a brand right before its
 * machine, a machine when none was named. Ordinary words ("220 volts",
 * "bazaar") never trigger it.
 */
function findUnsure(
  tokens: Token[],
  spans: Span[],
  clauses: Clause[],
  lex: Lexicon,
  known: { machine?: string; brand?: string },
  expect: ParseOptions['expect'],
): Parsed['unsure'] {
  for (let at = 0; at < spans.length; at++) {
    const span = spans[at];
    if (span.tags.length || span.end - span.start !== 1) continue;
    const tok = tokens[span.start];
    if (tok.fold.length < 5 || !/^[a-z]+$/.test(tok.fold) || numTok(tok)) continue;
    // "220 volts", "2 times": a word after a number is a unit, not a name.
    if (numTok(tokens[span.start - 1])?.kind === 'digits') continue;
    const limit = tok.fold.length <= 6 ? 1 : 2;
    let best: { d: number; target: WordTarget } | null = null;
    let tie = false;
    for (const candidate of lex.fuzzy) {
      if (candidate.fold[0] !== tok.fold[0]) continue;
      const d = editDistance(tok.fold, candidate.fold, limit);
      if (d === 0 || d > limit) continue;
      if (!best || d < best.d) {
        best = { d, target: candidate.target };
        tie = false;
      } else if (d === best.d && (candidate.target.id !== best.target.id || candidate.target.kind !== best.target.kind)) {
        tie = true;
      }
    }
    if (!best || tie) continue;

    const kind = best.target.kind;
    if (kind === 'machine') {
      if (known.machine) continue;
    } else if (kind === 'brand') {
      // A brand is said right before its machine: "Samsang fridge", "Voltaz ka AC".
      if (known.brand) continue;
      const ahead = spans.slice(at + 1).filter((s) => !hasTag(s, 'filler') && tokens[s.start].norm !== ',');
      if (!ahead[0] || !hasTag(ahead[0], 'machine')) continue;
    } else if (kind === 'part' && expect !== 'part') {
      const index = clauses.findIndex((clause) => clause.spans.includes(span));
      const own = clauses[index];
      // "Megnetron toh theek hai": the verdict may sit in the clause that follows.
      const context = own && !own.bindables.length ? clauses[index + 1] : own;
      if (!speaksOfPart(context) || own?.parts.length || (context !== own && context?.parts.length)) continue;
    }
    return { said: tok.raw, target: best.target };
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* "Naya shabd: pankho matlab fan"                                     */
/* ------------------------------------------------------------------ */

function firstNamedTarget(spans: Span[]): WordTarget | undefined {
  for (const kind of ['machine', 'part', 'brand'] as const) {
    for (const span of spans) {
      const tag = hasTag(span, kind);
      if (tag) return { kind, id: tag.id };
    }
  }
  return undefined;
}

function readNewWord(tokens: Token[], lex: Lexicon): Parsed['newWord'] {
  const toks = tokens.filter((t) => t.norm !== ',');
  if (toks.length < 4) return undefined;
  if (!tokHas(toks[0], lex, 'newWord1') || !tokHas(toks[1], lex, 'newWord2')) return undefined;
  let meansAt = -1;
  for (let i = 3; i < toks.length - 1; i++) {
    if (tokHas(toks[i], lex, 'means')) {
      meansAt = i;
      break;
    }
  }
  if (meansAt < 0) return undefined;
  const phraseToks = toks.slice(2, meansAt);
  const targetToks = toks.slice(meansAt + 1);
  const phrase = phraseToks.map((t) => t.raw).join(' ').toLowerCase();
  // A word the built-in list already knows (a part, a machine, even "wala") keeps its meaning.
  const known = !!lex.builtin.find(phraseToks) || (phraseToks.length === 1 && !!numTok(phraseToks[0]));
  const targetText = targetToks.map((t) => t.raw).join(' ');
  const targetSpans = scan(targetToks, lex);
  let target = firstNamedTarget(targetSpans);
  if (!target) {
    const [symptom] = detectSymptoms(buildClauses(targetSpans), lex);
    if (symptom) target = { kind: 'symptom', id: symptom };
  }
  return { phrase, target, targetText, known };
}

/* ------------------------------------------------------------------ */
/* The parser                                                          */
/* ------------------------------------------------------------------ */

export interface ParseOptions {
  /** Accept a bare trailing number as the amount (job lines and amount answers). */
  allowBareAmount?: boolean;
  /** The machine already under discussion, when this line does not name one. */
  machineHint?: string;
  /** Do not run the "… bola?" check. */
  skipUnsure?: boolean;
  /** The open question asks for exactly this, so a near-miss word is worth asking about. */
  expect?: 'part' | 'machine';
}

/** The sound said to work, next to a missing picture: "has sound but", "awaaz aa rahi hai par", "sound ok". */
const SOUND_WORKS = /\b(has|have|got|with|there is|there's)\s+(the\s+)?(sound|audio)\b|\b(sound|audio|awaaz|awaz|aawaz)\s+(is\s+)?(there|fine|ok|okay|working|comes|coming|aa rahi|aati|aa raha|theek|thik|hai)\b|(आवाज़|आवाज)\s+(आ रही|आती|ठीक|है)|\b(sound|awaaz|awaz)\b[^.]{0,20}\b(but|lekin|par|magar|pan)\b/i;

export function parse(text: string, lex: Lexicon, options: ParseOptions = {}): Parsed {
  // Words a recogniser split, joined or spelt out are put back together first.
  const tokens = repairTokens(tokenize(text), lex);
  const out: Parsed = {
    raw: text, tokens, empty: false, yes: false, no: false, soft: false, leading: null, rest: '',
    symptoms: [], parts: [], adviceNegated: false, partStatus: [], numbers: [], next: false, cancel: false, other: false,
    noWarranty: false, still: false, negated: false, negWord: false, approves: false, saysWrong: false, both: false,
    worked: false, saidDone: false, toUstaad: false, bare: false, about: false, unknown: [],
  };
  const wordToks = tokens.filter((t) => t.norm !== ',');
  if (!wordToks.length) {
    out.empty = true;
    return out;
  }

  const newWord = readNewWord(tokens, lex);
  if (newWord) {
    out.newWord = newWord;
    return out;
  }

  const spans = scan(tokens, lex);
  const content = spans.filter((s) => tokens[s.start].norm !== ',');

  /* ---- yes / no ---- */
  const isYes = (s: Span) => !!hasTag(s, 'yes');
  const isNo = (s: Span) => !!hasTag(s, 'no');
  const isSoft = (s: Span) => !!hasTag(s, 'softYes') || !!hasTag(s, 'softNo');
  const isDenial = (s: Span) => !!hasTag(s, 'neg') || !!hasTag(s, 'softNo') || !!hasTag(s, 'wrong');
  const isPadding = (s: Span) => !!hasTag(s, 'filler') || !!hasTag(s, 'copula');
  const substance = content.filter((s) => !isYes(s) && !isNo(s) && !isSoft(s) && !isDenial(s) && !isPadding(s));
  const short = wordToks.length <= 4;
  const saidYes = content.some(isYes);
  const saidNo = content.some(isNo);
  const denied = content.some(isDenial);
  // "No ji" is still a no; "no, theek hai" says two things at once.
  const approved = content.some((s) => !!hasTag(s, 'softYes') && !POLITE.includes(tokens[s.start].raw.toLowerCase()));
  out.negated = denied;
  out.negWord = content.some((s) => !!hasTag(s, 'neg'));
  out.approves = approved;
  out.saysWrong = content.some((s) => !!hasTag(s, 'wrong'));
  out.both = content.some((s) => !!hasTag(s, 'both'));
  out.toUstaad = content.some((s) => !!hasTag(s, 'toUstaad'));
  // "Theek", "chalu" and "start" may sit in a bare line ("theek ho gaya", "chalu nahi hua"); any other concept may not.
  out.bare = content.every(
    (s) =>
      s.tags.length > 0 &&
      !numTok(tokens[s.start]) &&
      !s.tags.some(
        (tag) =>
          ['machine', 'brand', 'part', 'symptom', 'action'].includes(tag.t) || (tag.t === 'concept' && !tag.aux && !BARE_CONCEPTS.has(tag.id)),
      ),
  );
  out.about = content.some((s) =>
    s.tags.some((tag) => ['machine', 'brand', 'part', 'symptom', 'action'].includes(tag.t) || (tag.t === 'concept' && !tag.aux)),
  );
  // "Band ho gaya" and "kharab ho gaya" are not "it worked"; "nahi ho gaya" is not either.
  // Nor is a question ("ho gaya kya?") or something that held only for a while ("ho gaya tha, lekin…").
  const unsure = wordToks.some((t) => NOT_SURE.has(t.norm));
  out.saidDone = content.some((s) => !!hasTag(s, 'worked'));
  out.worked = out.bare && !denied && !unsure && out.saidDone;
  if (short && !substance.length) {
    // "Yes" saves only when nothing next to it takes it back: "yes nahi", "yes galat hai" do not.
    if (saidYes && !saidNo && !denied) out.yes = true;
    else if (saidNo && !saidYes && !approved) out.no = true;
    else if (saidYes || saidNo || content.some(isSoft)) out.soft = true;
  }
  if (content.length > 1 && (isYes(content[0]) || isNo(content[0])) && substance.length) {
    if (isYes(content[0]) && content.some((s) => !!hasTag(s, 'wrong'))) {
      // "Yes, ye fix galat hai": neither a yes nor a no.
      out.soft = true;
    } else {
      out.leading = isYes(content[0]) ? 'yes' : 'no';
      out.rest = tokens
        .slice(content[0].end)
        .map((t) => t.raw)
        .join(' ')
        .replace(/^[\s,]+/, '')
        .replace(/\s+,/g, ',')
        .trim();
    }
  }
  out.still = content.some((s) => !!hasTag(s, 'still'));
  out.unknown = content.filter((s) => !s.tags.length && !numTok(tokens[s.start])).map((s) => tokens[s.start].raw);

  /* ---- machine, brand, parts ---- */
  const machineIds = content.map((s) => hasTag(s, 'machine')?.id).filter((id): id is string => !!id);
  // "AC ka fan" names the AC: a bare "fan" next to another machine is a part of it.
  out.machine = machineIds.find((id) => id !== 'fan') ?? machineIds[0];
  out.brand = content.map((s) => hasTag(s, 'brand')?.id).find((id): id is string => !!id);
  for (const span of content) {
    const part = hasTag(span, 'part');
    if (part && !out.parts.includes(part.id)) out.parts.push(part.id);
  }

  /* ---- symptoms and part status ---- */
  const clauses = buildClauses(spans);
  out.symptoms = detectSymptoms(clauses, lex, out.machine ?? options.machineHint);
  // "Sound is there but no picture", "awaaz aa rahi hai, picture nahi": the sound works; that is
  // not a noise fault. Only when the picture or display is what is missing.
  if (out.symptoms.includes('noise') && out.symptoms.some((s) => s === 'no_picture' || s === 'display_off') && SOUND_WORKS.test(text)) {
    out.symptoms = out.symptoms.filter((s) => s !== 'noise');
  }

  // "Diode theek hai", and also "diode toh theek hai", "diode check kiya, theek hai",
  // "diode aur magnetron dono theek hain": parts named on their own wait for the verdict.
  const auxIds = new Set(getTrade(lex.tradeId).concepts.filter((c) => c.aux).map((c) => c.id));
  let waiting: string[] = [];
  for (const clause of clauses) {
    const ok = clause.concepts.get('OK');
    const faulty = clause.concepts.has('FAULTY') ? clause.concepts.get('FAULTY') : clause.concepts.get('BURNT');
    // true: the part is fine. false: it is not.
    const verdict = ok !== undefined ? !ok : faulty !== undefined ? faulty : undefined;
    const busy = clause.bindables.some(
      (b) => (b.isAction && !b.isCheck) || b.concepts.some((id) => !auxIds.has(id) && !STATUS_CONCEPTS.includes(id)),
    );
    if (verdict !== undefined) {
      const parts = clause.parts.length ? [...waiting, ...clause.parts] : waiting;
      for (const part of parts) {
        if (!out.partStatus.some((status) => status.part === part)) out.partStatus.push({ part, ok: verdict });
      }
      waiting = [];
    } else if (clause.parts.length && !busy) {
      waiting = [...waiting, ...clause.parts];
    } else if (busy || clause.parts.length) {
      waiting = [];
    }
  }

  /* ---- fix (done) and advice (recommended) ---- */
  const partSpans = content.map((s, idx) => ({ idx, id: hasTag(s, 'part')?.id })).filter((p) => p.id) as Array<{ idx: number; id: string }>;
  content.forEach((span, idx) => {
    const action = hasTag(span, 'action');
    if (!action || action.action === 'check') return;
    const clause = clauses.find((c) => c.spans.includes(span));
    const negated = !!clause?.bindables.find((b) => b.span === span)?.negated;
    // Nearest part: same clause first, the one before the action on a tie.
    const inClause = partSpans.filter((p) => clause?.spans.includes(content[p.idx]));
    const pool = inClause.length ? inClause : partSpans;
    let chosen: string | undefined;
    let bestDistance = Infinity;
    for (const p of pool) {
      const distance = Math.abs(p.idx - idx) - (p.idx < idx ? 0.5 : 0);
      if (distance < bestDistance) {
        bestDistance = distance;
        chosen = p.id;
      }
    }
    if (!chosen) {
      // "Service ki", "safai ki": the work is the whole machine, not one part.
      const said = tokens.slice(span.start, span.end).map((t) => t.fold).join(' ');
      if (/s[ae]rvh?i[sc]|safai/.test(said)) chosen = 'service';
    }
    const act = action.action as FixAction;
    if (action.done) {
      if (negated) return;
      if (chosen && !out.fix) out.fix = { action: act, part: chosen, key: fixKey(act, chosen) };
      else if (!chosen && !out.doneAction) out.doneAction = act;
    } else if (negated) {
      out.adviceNegated = true;
    } else if (chosen && !out.advice) {
      out.advice = { action: act, part: chosen, key: fixKey(act, chosen) };
    }
  });
  if (out.adviceNegated) out.advice = undefined;

  /* ---- amount, warranty, numbers ---- */
  const warranty = findWarranty(tokens, lex);
  if (warranty.found) out.warrantyMonths = warranty.found.months;
  out.noWarranty = warranty.none && !warranty.found;
  const amount = findAmount(tokens, lex, warranty.found, !!options.allowBareAmount || !!out.fix || !!out.doneAction);
  // Bills are whole rupees, so the read-back, the bill and the UPI link all agree.
  if (amount) out.amount = Math.round(amount.value);
  const phrases = allNumbers(tokens).filter((n) => !warranty.found || n.start < warranty.found.start || n.start >= warranty.found.end);
  out.numbers = phrases.map((n) => n.value);
  if (phrases.length === 1) {
    // "350", "pachees sau", "bas 2600": a number and nothing else. "Bata do" and "ek minute" are not.
    const [only] = phrases;
    const around = content.filter((s) => s.end <= only.start || s.start >= only.end);
    const plain = around.every((s) => ['filler', 'copula', 'moneyAfter', 'moneyBefore', 'softYes'].some((t) => !!hasTag(s, t as Tag['t'])));
    const whole = content.every((s) => s.end <= only.start || s.start >= only.end || (s.start >= only.start && s.end <= only.end));
    const digits = tokens.slice(only.start, only.end).some((t) => numTok(t)?.kind === 'digits');
    if (plain && whole && (digits || only.value >= 10)) out.bareNumber = Math.round(only.value);
  }

  /* ---- short command words ---- */
  if (wordToks.length <= 4) {
    out.field = content.map((s) => hasTag(s, 'field')?.field).find((f) => !!f);
    out.next = content.some((s) => !!hasTag(s, 'next'));
    out.cancel = content.some((s) => !!hasTag(s, 'cancel'));
    out.other = content.some((s) => !!hasTag(s, 'other'));
  }

  /* ---- a word that is nearly a known name ---- */
  if (!options.skipUnsure && !out.yes && !out.no && !out.soft) {
    out.unsure = findUnsure(tokens, spans, clauses, lex, { machine: out.machine ?? options.machineHint, brand: out.brand }, options.expect);
  }

  return out;
}
