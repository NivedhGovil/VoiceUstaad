import type { DB, TechPending, User, WebResult, WebSource } from '../domain/types';
import { errorCodeIn } from '../dialogue/guide';
import { getBrand, getMachine, getPart, getSymptom, tradeOf } from '../lexicon';
import { ASK_MORE } from '../lexicon/common';
import { buildLexicon, scan, type Lexicon } from '../nlu/lexindex';
import { tokenize } from '../nlu/normalize';
import { numTok } from '../nlu/numbers';
import { repairTokens } from '../nlu/repair';
import { runtimeConfig } from '../store/config';
import { langFor } from '../store/prefs';

/**
 * The browser's side of internet answers.
 *
 * When the shop has no record of a fault, the app may ask its own server to
 * look on the web (see server/assist.mjs). The key for that lives on the
 * server; nothing here holds one. If the server has no key, or the device is
 * offline, the app goes on to offer sending it to the Ustaad.
 */

/** Internet answers are switched on at the server and this device is online. */
export function webAvailable(): boolean {
  if (!runtimeConfig().assist) return false;
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Why the internet cannot be searched now, if it cannot. */
export function webOff(): 'not_set_up' | 'offline' | undefined {
  if (!runtimeConfig().assist) return 'not_set_up';
  return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : undefined;
}

/** Longer than the server's own limit, so the server's answer (or error) always arrives first. */
const CLIENT_TIMEOUT_MS = 90_000;

type Lookup = Extract<TechPending, { kind: 'web_lookup' }>;

const MORE_CUES = new Set(ASK_MORE.flatMap((word) => tokenize(word).map((token) => token.norm)));

/**
 * The technician's words, with everything the app does not know taken out.
 *
 * Whatever he says is said in a customer's kitchen, and may hold a name or a
 * phone number. Only words on the app's own lists (machines, parts, faults,
 * the shop's taught words, everyday small words) and short numbers are kept.
 * A word no list knows, and any run of five or more digits, never leaves the
 * device.
 */
/**
 * Everyday verbs and particles that carry the meaning of a fault ("current lag raha hai") and can
 * never be a name or a number: kept with the known words.
 */
const GLUE = new Set(['lag', 'lagta', 'lagti', 'laga', 'lagi', 'lage', 'aa', 'aata', 'aati', 'aaya', 'aayi', 'kar', 'karta', 'karti', 'ho', 'hota', 'hoti', 'hua', 'hui', 'gaya', 'gayi', 'de', 'deta', 'deti', 'mein', 'se', 'ka', 'ki', 'ke', 'par', 'bhi', 'is', 'it', 'the', 'a', 'and', 'but', 'not', 'no', 'when', 'after']);

export function onlyKnownWords(text: string, lex: Lexicon): string {
  const tokens = repairTokens(tokenize(text), lex);
  const kept: string[] = [];
  for (const span of scan(tokens, lex)) {
    const first = tokens[span.start];
    if (first.norm === ',') {
      // Keep the pause where it was said.
      if (kept.length && !kept[kept.length - 1].endsWith(',')) kept[kept.length - 1] += ',';
      continue;
    }
    const number = span.end - span.start === 1 ? numTok(first) : null;
    const longDigits = /\d{5,}/.test(first.norm);
    const known = span.tags.length > 0 || MORE_CUES.has(first.norm) || (span.end - span.start === 1 && GLUE.has(first.norm)) || (!!number && !longDigits);
    if (known && !longDigits) kept.push(...tokens.slice(span.start, span.end).map((token) => token.raw));
  }
  return kept.join(' ').replace(/,$/, '');
}

/**
 * What is sent to the server: the machine, the fault and what was said
 * about it. The machine, fault and parts go as the app's own English labels,
 * so the search works; his own words go through `onlyKnownWords`. No customer
 * name, phone number or bill ever leaves the device.
 */
/**
 * His words, for a line the app could not place (no machine or no fault):
 * then they are all the search has to go on, so they go as said, except
 * names of the shop's people and customers and anything like a phone number.
 */
export function withoutPersonal(text: string, db: DB): string {
  const names = new Set<string>();
  for (const name of [...db.users.map((u) => u.name), ...db.jobs.map((j) => j.customer?.name ?? '')]) {
    for (const token of tokenize(name)) if (token.norm.length > 1) names.add(token.fold);
  }
  return tokenize(text)
    .filter((token) => !names.has(token.fold) && !/\d{5,}/.test(token.norm))
    .map((token) => token.raw)
    .join(' ')
    .replace(/\s+([,.?!])/g, '$1')
    .slice(0, 300);
}

/**
 * A model number he said ("MS2049", "RT28-K3", "MC 28H5"), which helps the
 * search more than anything else. Only codes that mix letters and digits are
 * taken, so a phone number or a name never is.
 */
export function modelOf(text: string): string | undefined {
  const codes = text.match(/\b(?=[a-z0-9-]*[a-z])(?=[a-z0-9-]*\d)[a-z0-9]+(?:-[a-z0-9]+)*\b/gi) ?? [];
  const model = codes.find((code) => code.length >= 4 && code.length <= 16 && !/\d{7,}/.test(code));
  return model?.toUpperCase();
}

export function assistRequest(db: DB, user: User, lookup: Lookup) {
  const machine = getMachine(lookup.query.machine);
  const lex = buildLexicon(tradeOf(db.shop).id, db.words);
  // A line the app could not place goes with his own words; a placed one with the app's labels only.
  const unplaced = !machine || !lookup.query.symptoms.length;
  return {
    // Internet answers come in the language the app is in on this device.
    lang: langFor(user.lang),
    machine: machine?.label.en ?? (lookup.query.machine || 'not identified (see his words)'),
    brand: getBrand(lookup.query.brand)?.name,
    model: modelOf(lookup.statement),
    // An error code goes as its own field: the cleaned words below keep only known words, which would drop it.
    code: lookup.query.symptoms.includes('error_code') ? errorCodeIn(lookup.statement) : undefined,
    fault: lookup.query.symptoms.map((id) => getSymptom(id)?.label.en ?? id).join(', ') || 'not clear (see his words)',
    statement: unplaced ? withoutPersonal(lookup.statement, db) : onlyKnownWords(lookup.statement, lex),
    ruledOut: lookup.ruledOut.map((key) => {
      const part = key.slice(key.indexOf(':') + 1);
      return getPart(part)?.label.en ?? part;
    }),
    safety: machine?.safety.en,
    // What the internet said before goes back as it was; what he said goes back cleaned.
    turns: lookup.turns
      .map((turn) => (turn.role === 'technician' ? { role: turn.role, text: onlyKnownWords(turn.text, lex) } : turn))
      .filter((turn) => turn.text.trim()),
  };
}

const failed: WebResult = { status: 'error', text: '', sources: [] };

const isSource = (value: unknown): value is WebSource => {
  const source = value as WebSource | null;
  return !!source && typeof source.title === 'string' && typeof source.url === 'string' && /^https?:\/\//i.test(source.url);
};

/** Ask the server to look on the web. Never throws: a failure is an `error` result. */
export async function askInternet(request: ReturnType<typeof assistRequest>, fetcher: typeof fetch = fetch): Promise<WebResult> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CLIENT_TIMEOUT_MS);
  try {
    const response = await fetcher('./api/assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: abort.signal,
    });
    if (!response.ok) {
      const reason = response.status === 429 ? 'busy' : response.status === 404 ? 'not_set_up' : response.status >= 502 ? 'unreachable' : 'error';
      return { ...failed, reason };
    }
    const body = (await response.json()) as Omit<Partial<WebResult>, 'reason'> & { reason?: string };
    const status = body.status;
    // The search did not work, and the server says why.
    if (status === 'error') {
      const why = body.reason === 'timeout' ? 'timeout' : body.reason === 'busy' ? 'busy' : body.reason === 'disabled' ? 'not_set_up' : 'unreachable';
      return { ...failed, reason: why };
    }
    if (status !== 'found' && status !== 'not_found' && status !== 'ask_ustaad' && status !== 'declined') return failed;
    return {
      status,
      text: typeof body.text === 'string' ? body.text : '',
      sources: Array.isArray(body.sources) ? body.sources.filter(isSource).slice(0, 3) : [],
    };
  } catch {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return { ...failed, reason: offline ? 'offline' : abort.signal.aborted ? 'timeout' : 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}
