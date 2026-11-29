import type { DB, TechPending, User, WebResult, WebSource } from '../domain/types';
import { getBrand, getMachine, getPart, getSymptom } from '../lexicon';
import { runtimeConfig } from '../store/config';

/**
 * The browser's side of internet answers.
 *
 * When the shop has no record of a fault, the app may ask its own server to
 * look on the web (see server/assist.mjs). The key for that lives on the
 * server; nothing here holds one. If the server has no key, or the device is
 * offline, the app goes straight to "Iska pakka record nahi hai…".
 */

/** Internet answers are switched on at the server and this device is online. */
export function webAvailable(): boolean {
  if (!runtimeConfig().assist) return false;
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Longer than the server's own limit, so the server's answer (or error) always arrives first. */
const CLIENT_TIMEOUT_MS = 90_000;

type Lookup = Extract<TechPending, { kind: 'web_lookup' }>;

/**
 * What is sent to the server: the machine, the fault and what was said
 * about it, in English so the search works. No customer name, phone number
 * or bill ever leaves the device.
 */
export function assistRequest(_db: DB, user: User, lookup: Lookup) {
  const machine = getMachine(lookup.query.machine);
  return {
    lang: user.lang,
    machine: machine?.label.en ?? lookup.query.machine ?? '',
    brand: getBrand(lookup.query.brand)?.name,
    fault: lookup.query.symptoms.map((id) => getSymptom(id)?.label.en ?? id).join(', '),
    statement: lookup.statement,
    ruledOut: lookup.ruledOut.map((key) => {
      const part = key.slice(key.indexOf(':') + 1);
      return getPart(part)?.label.en ?? part;
    }),
    safety: machine?.safety.en,
    turns: lookup.turns,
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
    if (!response.ok) return failed;
    const body = (await response.json()) as Partial<WebResult>;
    const status = body.status;
    if (status !== 'found' && status !== 'not_found' && status !== 'ask_ustaad' && status !== 'declined') return failed;
    return {
      status,
      text: typeof body.text === 'string' ? body.text : '',
      sources: Array.isArray(body.sources) ? body.sources.filter(isSource).slice(0, 3) : [],
    };
  } catch {
    return failed;
  } finally {
    clearTimeout(timer);
  }
}
