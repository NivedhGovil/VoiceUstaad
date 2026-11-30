/**
 * Internet answers with no API and no key.
 *
 * When the shop has no record of a fault, the server looks it up on the open web
 * the way a person would: it asks a public search page (DuckDuckGo, then Bing if
 * that fails), opens the top result pages, and keeps the sentences that say what
 * to check or do for this machine and fault. Nothing is written by a model: every
 * step is a sentence from a real page, and the pages are given as sources.
 *
 * It is built to keep working when the web does not:
 *  - each request has its own time limit, and the whole lookup has one too;
 *  - if a search page fails, is blocked or changes its layout, the next one is tried;
 *  - pages that cannot be read are skipped; the search snippets are used instead;
 *  - the same question is answered from a short cache;
 *  - when nothing can be reached, the app says it could not search, and goes on
 *    to the Ustaad as before.
 *
 * Settings: WEB_SEARCH=off switches it off. WEB_SEARCH_BASE_URL points every search
 * and page at a stand-in (tests only).
 */

import { AssistError } from './assist.mjs';

/** Every result page and search is given this long. */
const REQUEST_MS = 6000;
/** The whole lookup, however many pages: a technician is waiting at the machine. */
const LOOKUP_MS = 14000;
/** Result pages opened to find the steps. */
const PAGES = 3;
/** Steps kept. */
const MAX_STEPS = 4;
/** A cached answer is reused for this long. */
const CACHE_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE = 500;
/** A page larger than this is cut, not read whole. */
const MAX_PAGE_BYTES = 1_500_000;

const USER_AGENT = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

/** @param {Record<string, string | undefined>} env */
export function webSearchSettings(env) {
  const base = String(env.WEB_SEARCH_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return {
    enabled: !/^(off|0|false|no)$/i.test(String(env.WEB_SEARCH ?? '').trim()),
    // Only a local stand-in may replace the real search pages.
    baseURL: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base) ? base : '',
  };
}

/* ------------------------------------------------------------------ */
/* Reading HTML                                                        */
/* ------------------------------------------------------------------ */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', deg: '°' };

/** Plain text from a bit of HTML. */
export function plainText(html) {
  return String(html ?? '')
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
      }
      return ENTITIES[code.toLowerCase()] ?? m;
    })
    .replace(/[ \t\f\v\r]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

/** The real address behind a search engine's redirect link. */
function realUrl(href) {
  try {
    const raw = href.startsWith('//') ? `https:${href}` : href;
    const url = new URL(raw, 'https://duckduckgo.com');
    const target = url.searchParams.get('uddg') || url.searchParams.get('u') || '';
    const decoded = target.startsWith('a1') ? Buffer.from(target.slice(2).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8') : target;
    const final = new URL(decoded || url.href);
    return /^https?:$/.test(final.protocol) ? final.href : '';
  } catch {
    return '';
  }
}

/** Results to skip: ads, the engines' own pages, video and shopping. */
const SKIP_HOSTS = /(^|\.)(duckduckgo\.com|bing\.com|microsoft\.com|google\.[a-z.]+|amazon\.[a-z.]+|flipkart\.com|youtube\.com|facebook\.com|instagram\.com|pinterest\.[a-z.]+|tiktok\.com)$/i;
const goodResult = (r) => {
  try {
    const host = new URL(r.url).hostname;
    return !!r.title && !SKIP_HOSTS.test(host);
  } catch {
    return false;
  }
};

/** DuckDuckGo's plain HTML results page. */
export function parseDuckDuckGo(html) {
  const out = [];
  const blocks = String(html).split(/<div[^>]+class="[^"]*\bresult\b[^"]*"/i).slice(1);
  for (const block of blocks) {
    if (/result--ad\b/i.test(block.slice(0, 200))) continue;
    const link = block.match(/<a[^>]+class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) ?? block.match(/<a[^>]+href="([^"]+)"[^>]+class="[^"]*result__a[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const snippet = block.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(a|div|td)>/i);
    out.push({ title: plainText(link[2]), url: realUrl(link[1].replace(/&amp;/g, '&')), snippet: plainText(snippet?.[1] ?? '') });
  }
  return out.filter((r) => r.url).filter(goodResult);
}

/** DuckDuckGo Lite: a table of links and snippets. */
export function parseDuckDuckGoLite(html) {
  const out = [];
  // Attributes in any order: the link is the <a> with class "result-link", its snippet the next "result-snippet" cell.
  const re = /<a\b([^>]*\bclass="result-link"[^>]*)>([\s\S]*?)<\/a>[\s\S]*?<td[^>]+class="result-snippet"[^>]*>([\s\S]*?)<\/td>/gi;
  for (const m of String(html).matchAll(re)) {
    const href = m[1].match(/\bhref="([^"]+)"/)?.[1] ?? '';
    out.push({ title: plainText(m[2]), url: realUrl(href.replace(/&amp;/g, '&')), snippet: plainText(m[3]) });
  }
  return out.filter((r) => r.url).filter(goodResult);
}

/** Bing's results page. */
export function parseBing(html) {
  const out = [];
  const blocks = String(html).split(/<li[^>]+class="[^"]*\bb_algo\b[^"]*"/i).slice(1);
  for (const block of blocks) {
    const link = block.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const snippet = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const href = link[1].replace(/&amp;/g, '&');
    out.push({ title: plainText(link[2]), url: /^https?:\/\//.test(href) ? href : '', snippet: plainText(snippet?.[1] ?? '') });
  }
  return out.filter((r) => r.url).filter(goodResult);
}

/* ------------------------------------------------------------------ */
/* Picking the steps                                                   */
/* ------------------------------------------------------------------ */

/** Words that make a sentence something to do. */
const DO = /\b(check|test|inspect|measure|replace|clean|remove|reset|unplug|disconnect|discharge|tighten|verify|look for|make sure|ensure|use a multimeter|continuity|resistance|reseat|refit|swap|descale|defrost|recharge|refill|lubricate|adjust|try)\b/i;
/** Sentences that are never steps: adverts, cookies, contact lines, page furniture. */
const NOISE = /(cookie|privacy|subscribe|newsletter|sign up|log ?in|call us|contact us|book (a|an|your) (service|technician)|whatsapp|©|all rights|click here|read more|advertis|affiliate|\bprice\b|₹|\$\d|buy now|add to cart|our (team|experts|technicians))/i;

/** The words of the question that a useful sentence should mention. */
export function termsOf(request) {
  const words = `${request.machine} ${request.fault} ${request.code ?? ''} ${request.brand ?? ''}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !['not', 'the', 'and', 'see', 'his', 'words', 'clear', 'identified', 'with', 'from'].includes(w));
  return [...new Set(words)];
}

const PART_WORDS = /\b(fuse|diode|capacitor|magnetron|transformer|thermostat|thermistor|sensor|switch|relay|compressor|fan|motor|pump|valve|filter|belt|board|pcb|coil|element|heater|gasket|door|latch|wire|wiring|cable|plug|socket|terminal|connector|drain|hose|inlet|outlet|membrane|adapter|battery|bearing|brush|winding|timer|regulator|lamp|bulb|display|panel|seal|mica|waveguide|cover|stirrer|antenna|cavity|turntable|coupler|roller|paint|cord|trap|evaporator|condenser|refrigerant|gas|blower|impeller|drum|agitator|clutch|lid|nozzle|tank|heating)\b/i;
/** Only a safety precaution: the app already says the machine's own safety line first. */
const SAFETY_ONLY = /^(?=.*\b(unplug|disconnect|switch off|turn off|discharge)\b)(?!.*\b(check|test|inspect|measure|replace|clean|look for)\b)/i;

/** Sentences from the pages (and the search snippets) that say what to check or do, best first. */
export function pickSteps(texts, request, max = MAX_STEPS) {
  const terms = termsOf(request);
  const ruledOut = (request.ruledOut ?? []).map((part) => String(part).toLowerCase().replace(/^\w+:/, '').replace(/_/g, ' '));
  const seen = new Set();
  const scored = [];
  texts.forEach((text, source) => {
    const sentences = String(text)
      .split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9])/)
      .map((s) => s.replace(/^[\s•\-–—*\d.)]+/, '').replace(/\s+/g, ' ').trim());
    sentences.forEach((sentence, index) => {
      if (sentence.length < 35 || sentence.length > 260) return;
      if (!DO.test(sentence) || NOISE.test(sentence)) return;
      const lower = sentence.toLowerCase();
      // Already checked by the technician: not suggested again.
      if (ruledOut.some((part) => part && lower.includes(part))) return;
      const key = lower.replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);
      if (seen.has(key)) return;
      seen.add(key);
      const mentions = terms.filter((term) => lower.includes(term)).length;
      const part = PART_WORDS.test(sentence);
      // A step must be about this machine or fault, or name a part.
      if (!mentions && !part) return;
      let score = 1 + mentions * 2 + (part ? 2 : 0);
      if (/\b(first|start by|most common|usually|often)\b/i.test(sentence)) score += 1;
      if (SAFETY_ONLY.test(sentence)) score -= 3;
      // Earlier on a page, and earlier pages, are a little more likely to be the main advice.
      score -= index * 0.01 + source * 0.3;
      scored.push({ sentence: /[.!?]$/.test(sentence) ? sentence : `${sentence}.`, score });
    });
  });
  return scored
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((s) => s.sentence);
}

/** What is typed into the search box. */
export function searchQuery(request) {
  const code = request.code ? ` error code ${request.code}` : '';
  const fault = /not (clear|identified)/i.test(request.fault) ? '' : ` ${request.fault}`;
  return `${request.brand ? `${request.brand} ` : ''}${request.machine}${request.model ? ` ${request.model}` : ''}${fault}${code} troubleshooting repair`.replace(/\s+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* The lookup                                                          */
/* ------------------------------------------------------------------ */

/**
 * @param {{ settings: ReturnType<typeof webSearchSettings>, fetchImpl?: typeof fetch, log?: (line: string) => void, now?: () => number }} options
 */
export function createWebSearch({ settings, fetchImpl = fetch, log = () => {}, now = Date.now }) {
  const base = settings.baseURL;
  const engines = [
    { name: 'duckduckgo', url: (q) => `${base || 'https://html.duckduckgo.com'}/html/?q=${encodeURIComponent(q)}&kl=in-en`, parse: parseDuckDuckGo },
    { name: 'duckduckgo-lite', url: (q) => `${base || 'https://lite.duckduckgo.com'}/lite/?q=${encodeURIComponent(q)}&kl=in-en`, parse: parseDuckDuckGoLite },
    { name: 'bing', url: (q) => `${base || 'https://www.bing.com'}/search?q=${encodeURIComponent(q)}&setlang=en-IN&cc=IN`, parse: parseBing },
  ];
  /** @type {Map<string, { at: number, result: any }>} */
  const cache = new Map();

  async function get(url, signal) {
    const timer = AbortSignal.timeout(REQUEST_MS);
    const both = AbortSignal.any ? AbortSignal.any([timer, signal]) : timer;
    const response = await fetchImpl(url, {
      signal: both,
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-IN,en;q=0.9' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = response.headers.get('content-type') ?? '';
    if (type && !/html|text\/plain/i.test(type)) throw new Error(`not a page (${type})`);
    const text = await response.text();
    return text.length > MAX_PAGE_BYTES ? text.slice(0, MAX_PAGE_BYTES) : text;
  }

  return async function webSearch(request, outer) {
    const query = searchQuery(request);
    const key = `${query}|${(request.ruledOut ?? []).join(',')}`;
    const hit = cache.get(key);
    if (hit && now() - hit.at < CACHE_MS) return hit.result;

    const deadline = AbortSignal.timeout(LOOKUP_MS);
    const signal = outer && AbortSignal.any ? AbortSignal.any([deadline, outer]) : deadline;

    // 1. Search: the first page that answers with results wins.
    let results = [];
    let reached = false;
    for (const engine of engines) {
      if (signal.aborted) break;
      try {
        const html = await get(engine.url(query), signal);
        reached = true;
        results = engine.parse(html).slice(0, 8);
        if (results.length) break;
        log(`Web search: ${engine.name} answered with no results we could read.`);
      } catch (error) {
        log(`Web search: ${engine.name} failed (${error instanceof Error ? error.message : String(error)}).`);
      }
    }
    if (outer?.aborted) throw new AssistError('cancelled', 499, 'The request was cancelled.');
    if (!reached) throw new AssistError('unreachable', 502, 'No search page could be reached.');
    if (!results.length) return remember(key, { status: 'not_found', text: '', sources: [] });

    // 2. Open the top pages; any that fail are skipped.
    const opened = await Promise.all(
      results.slice(0, PAGES).map(async (r) => {
        try {
          return { result: r, text: plainText(await get(base ? `${base}/page?u=${encodeURIComponent(r.url)}` : r.url, signal)) };
        } catch {
          return { result: r, text: '' };
        }
      }),
    );

    // 3. The steps: from the pages, else from the snippets.
    const texts = [...opened.map((o) => o.text), results.map((r) => r.snippet).join('\n')];
    const steps = pickSteps(texts, request);
    if (!steps.length) return remember(key, { status: 'not_found', text: '', sources: [] });
    const used = opened.filter((o) => steps.some((s) => o.text.includes(s.replace(/\.$/, '').slice(0, 40))));
    const sources = (used.length ? used.map((o) => o.result) : results).slice(0, 3).map((r) => ({ title: r.title.slice(0, 120), url: r.url }));
    const text = steps.map((s, i) => `${i + 1}) ${s}`).join(' ');
    return remember(key, { status: 'found', text, sources, keyless: true });
  };

  function remember(key, result) {
    cache.set(key, { at: now(), result });
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    return result;
  }
}
