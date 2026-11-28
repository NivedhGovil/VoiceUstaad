import type { FixAction, FixKey, WordTargetKind } from '../domain/types';
import { getTrade } from '../lexicon';
import type { SymptomRule } from '../lexicon/types';
import { hasTag, scan, type Lexicon, type Span, type Tag } from './lexindex';
import { tokenize, type Token } from './normalize';
import { allNumbers, numberEndingAt, numTok, readNumber } from './numbers';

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
  /** Every number that was said, for answers such as "350". */
  numbers: number[];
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
  'baar', 'bar', 'times', 'door',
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
        bindables.push({
          span, pos, concepts: conceptTags.map((c) => c.id), aux: conceptTags.every((c) => c.aux),
          isAction: false, negated: false,
        });
      } else if (action) {
        bindables.push({ span, pos, concepts: [], aux: false, isAction: true, negated: false });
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

function findWarranty(tokens: Token[], lex: Lexicon): (Found & { months: number }) | undefined {
  for (let i = 0; i < tokens.length; i++) {
    const duration = tokenTags(tokens[i], lex).find((tag) => tag.t === 'duration') as
      | Extract<Tag, { t: 'duration' }>
      | undefined;
    if (!duration) continue;
    const number = numberEndingAt(tokens, i);
    if (!number) continue;
    let near = false;
    for (let j = Math.max(0, number.start - 4); j <= Math.min(tokens.length - 1, i + 4); j++) {
      if (tokHas(tokens[j], lex, 'warranty')) near = true;
    }
    if (!near) continue;
    return { value: number.value, start: number.start, end: i + 1, months: number.value * duration.months };
  }
  return undefined;
}

function findAmount(tokens: Token[], lex: Lexicon, skip: Found | undefined, allowBare: boolean): Found | undefined {
  const inSkip = (i: number) => !!skip && i >= skip.start && i < skip.end;

  // "350 rupaye", "teen sau pachaas rupaye". "0 rupaye" is a real answer: a free job.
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
  // "free mein", "muft": no charge.
  const spans = scan(tokens, lex);
  const free = spans.find((span) => hasTag(span, 'free'));
  if (free) return { value: 0, start: free.start, end: free.end };
  if (!allowBare) return undefined;
  // A bare trailing number in a job line: "HV diode badla 350"
  for (let i = tokens.length - 1; i >= 0; i--) {
    const nt = numTok(tokens[i]);
    if (!nt || nt.kind !== 'digits' || inSkip(i) || nt.value < 10) continue;
    const next = tokens[i + 1];
    if (next && (NOT_MONEY_UNITS.has(next.norm) || tokHas(next, lex, 'duration'))) continue;
    const prev = tokens[i - 1];
    if (prev && MODEL_WORDS.has(prev.norm)) continue;
    return { value: nt.value, start: i, end: i + 1 };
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

function findUnsure(tokens: Token[], spans: Span[], lex: Lexicon): Parsed['unsure'] {
  for (const span of spans) {
    if (span.tags.length || span.end - span.start !== 1) continue;
    const tok = tokens[span.start];
    if (tok.fold.length < 5 || !/^[a-z]+$/.test(tok.fold) || numTok(tok)) continue;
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
    if (best && !tie) return { said: tok.raw, target: best.target };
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
}

export function parse(text: string, lex: Lexicon, options: ParseOptions = {}): Parsed {
  const tokens = tokenize(text);
  const out: Parsed = {
    raw: text, tokens, empty: false, yes: false, no: false, soft: false, leading: null, rest: '',
    symptoms: [], parts: [], adviceNegated: false, partStatus: [], numbers: [], next: false, cancel: false, other: false,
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
  const isPadding = (s: Span) => !!hasTag(s, 'filler') || !!hasTag(s, 'copula');
  const substance = content.filter((s) => !isYes(s) && !isNo(s) && !isSoft(s) && !isPadding(s));
  const short = wordToks.length <= 4;
  const saidYes = content.some(isYes);
  const saidNo = content.some(isNo);
  if (short && !substance.length) {
    if (saidYes && !saidNo) out.yes = true;
    else if (saidNo && !saidYes) out.no = true;
    else if (saidYes || saidNo || content.some(isSoft)) out.soft = true;
  }
  if (content.length > 1 && (isYes(content[0]) || isNo(content[0])) && substance.length) {
    out.leading = isYes(content[0]) ? 'yes' : 'no';
    out.rest = tokens
      .slice(content[0].end)
      .map((t) => t.raw)
      .join(' ')
      .replace(/^[\s,]+/, '')
      .replace(/\s+,/g, ',')
      .trim();
  }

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

  for (const clause of clauses) {
    if (!clause.parts.length) continue;
    const ok = clause.concepts.get('OK');
    const faulty = clause.concepts.has('FAULTY') ? clause.concepts.get('FAULTY') : clause.concepts.get('BURNT');
    if (ok !== undefined) {
      for (const part of clause.parts) out.partStatus.push({ part, ok: !ok });
    } else if (faulty !== undefined) {
      for (const part of clause.parts) out.partStatus.push({ part, ok: faulty });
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
      const said = tokens.slice(span.start, span.end).map((t) => t.fold).join(' ');
      if (/servi[sc]/.test(said)) chosen = 'service';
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
  if (warranty) out.warrantyMonths = warranty.months;
  const amount = findAmount(tokens, lex, warranty, !!options.allowBareAmount || !!out.fix || !!out.doneAction);
  if (amount) out.amount = amount.value;
  out.numbers = allNumbers(tokens)
    .filter((n) => !warranty || n.start < warranty.start || n.start >= warranty.end)
    .map((n) => n.value);

  /* ---- short command words ---- */
  if (wordToks.length <= 4) {
    out.field = content.map((s) => hasTag(s, 'field')?.field).find((f) => !!f);
    out.next = content.some((s) => !!hasTag(s, 'next'));
    out.cancel = content.some((s) => !!hasTag(s, 'cancel'));
    out.other = content.some((s) => !!hasTag(s, 'other'));
  }

  /* ---- a word that is nearly a known name ---- */
  if (!options.skipUnsure && !out.yes && !out.no && !out.soft) {
    out.unsure = findUnsure(tokens, spans, lex);
  }

  return out;
}
