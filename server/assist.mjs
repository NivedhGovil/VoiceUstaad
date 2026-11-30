// @ts-check
/**
 * Internet answers for faults the shop has no record of.
 *
 * When a technician asks about a fault and the shop has neither three
 * verified jobs nor the Ustaad's own reply, the app may look on the web
 * before it offers to send the question to the Ustaad. This module is that
 * step: it asks Claude, with the web search tool, what usually causes the
 * fault, and returns a short answer the app can read aloud, with the pages
 * it came from.
 *
 * It is off unless an Anthropic API key is set on the server, in this app's
 * own variable (INTERNET_ANSWERS_API_KEY), so that a key someone already has
 * exported for other tools never switches it on by accident. The key never
 * reaches the browser. What it returns is always labelled by the app as
 * "from the internet, not the shop's confirmed record", and is never stored
 * as a fix or counted as verified.
 */

/** @typedef {'hinglish' | 'hi' | 'en' | 'gu' | 'mr' | 'kn'} Lang */
/** @typedef {{ role: 'technician' | 'assistant', text: string }} Turn */
/**
 * @typedef {object} AssistRequest
 * @property {Lang} lang Language of the reply.
 * @property {string} machine English name of the machine, e.g. "microwave".
 * @property {string} [brand]
 * @property {string} [model] A model code he said, e.g. "MS2049".
 * @property {string} fault English description of the symptoms, e.g. "sparking".
 * @property {string} [code] The error code on the display, when there is one.
 * @property {string} [statement] The technician's own words.
 * @property {string[]} ruledOut Parts already checked and found fine.
 * @property {string} [safety] The warning the app speaks before the reply.
 * @property {Turn[]} turns What was said after the first internet answer.
 */
/** @typedef {{ title: string, url: string }} Source */
/**
 * @typedef {object} AssistResult
 * @property {'found' | 'not_found' | 'ask_ustaad' | 'declined'} status
 * @property {string} text Short reply in the technician's language. Empty when nothing was found.
 * @property {Source[]} sources Pages the answer came from.
 */
/**
 * @typedef {object} AssistSettings
 * @property {boolean} enabled
 * @property {string} model
 * @property {'low' | 'medium' | 'high' | 'xhigh' | 'max'} effort
 * @property {number} maxSearches
 * @property {number} timeoutMs
 * @property {number} dailyLimit Most lookups in a day, from everyone together.
 * @property {string} baseURL Where the Anthropic API is reached.
 */

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const DEFAULT_BASE_URL = 'https://api.anthropic.com';
/** How long one lookup may take before it is given up: a technician is waiting. */
const TIMEOUT_MS = 75_000;
const EFFORTS = /** @type {const} */ (['low', 'medium', 'high', 'xhigh', 'max']);
const LANGS = /** @type {const} */ (['hinglish', 'hi', 'en', 'gu', 'mr', 'kn']);

/** A request the caller got wrong, or an upstream failure, with a short machine-readable reason. */
export class AssistError extends Error {
  /**
   * @param {string} reason
   * @param {number} status HTTP status to answer with.
   * @param {string} [detail]
   */
  constructor(reason, status, detail) {
    super(detail ?? reason);
    this.reason = reason;
    this.status = status;
  }
}

/**
 * Settings from the environment. Internet answers are on only when a key is
 * present; everything else has a default. Only this app's own variables are
 * read: ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL, which other tools use, are
 * left alone on purpose.
 * @param {Record<string, string | undefined>} env
 * @returns {AssistSettings}
 */
export function assistSettings(env) {
  const effort = EFFORTS.find((level) => level === env.INTERNET_ANSWERS_EFFORT?.trim().toLowerCase()) ?? 'low';
  const searches = Number(env.INTERNET_ANSWERS_MAX_SEARCHES);
  const daily = Number(env.INTERNET_ANSWERS_DAILY_LIMIT);
  const base = env.INTERNET_ANSWERS_BASE_URL?.trim() ?? '';
  return {
    enabled: !!env.INTERNET_ANSWERS_API_KEY?.trim(),
    model: env.INTERNET_ANSWERS_MODEL?.trim() || DEFAULT_MODEL,
    effort,
    maxSearches: Number.isInteger(searches) && searches >= 1 && searches <= 10 ? searches : 3,
    timeoutMs: TIMEOUT_MS,
    dailyLimit: Number.isInteger(daily) && daily >= 1 && daily <= 100000 ? daily : 300,
    baseURL: /^https?:\/\/[^\s]+$/i.test(base) ? base : DEFAULT_BASE_URL,
  };
}

/* ------------------------------------------------------------------ */
/* What the browser may send                                           */
/* ------------------------------------------------------------------ */

const MAX_TURNS = 8;

/**
 * @param {unknown} value
 * @param {number} max
 * @returns {string}
 */
const text = (value, max) =>
  typeof value === 'string'
    ? value
        .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

/**
 * Check and tidy a request from the browser. Everything is length-capped:
 * the body is free text typed or spoken by anyone who can open the page.
 * @param {unknown} body
 * @returns {AssistRequest}
 */
export function validateRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AssistError('bad_request', 400);
  const input = /** @type {Record<string, unknown>} */ (body);
  const lang = LANGS.find((code) => code === input.lang);
  const machine = text(input.machine, 60);
  const fault = text(input.fault, 200);
  if (!lang || !machine || !fault) throw new AssistError('bad_request', 400);
  const ruledOut = Array.isArray(input.ruledOut) ? input.ruledOut.map((part) => text(part, 60)).filter(Boolean).slice(0, 8) : [];
  /** @type {Turn[]} */
  const turns = [];
  if (Array.isArray(input.turns)) {
    for (const item of input.turns.slice(-MAX_TURNS)) {
      const turn = /** @type {Record<string, unknown>} */ (item && typeof item === 'object' ? item : {});
      const said = text(turn.text, 600);
      if (said && (turn.role === 'technician' || turn.role === 'assistant')) turns.push({ role: turn.role, text: said });
    }
  }
  return {
    lang,
    machine,
    brand: text(input.brand, 40) || undefined,
    // A model code only: letters, digits and dashes.
    model: /^[A-Za-z0-9][A-Za-z0-9 -]{2,23}$/.test(text(input.model, 24)) ? text(input.model, 24) : undefined,
    fault,
    // An error code as shown on the display: letters, digits, dashes, at most 10.
    code: /^[A-Za-z0-9][A-Za-z0-9-]{0,9}$/.test(text(input.code, 10)) ? text(input.code, 10) : undefined,
    statement: text(input.statement, 400) || undefined,
    ruledOut,
    safety: text(input.safety, 200) || undefined,
    turns,
  };
}

/* ------------------------------------------------------------------ */
/* What Claude is asked                                                */
/* ------------------------------------------------------------------ */

/** @type {Record<Lang, string>} */
const LANGUAGE = {
  hinglish:
    'Hinglish: everyday Hindi written in Roman letters, with the English words technicians use for machines and parts (for example "Mica sheet jal gayi hogi, pehle use dekho").',
  hi: 'Hindi in Devanagari script. Keep machine and part names the way technicians say them.',
  en: 'simple, plain English.',
  gu: 'Gujarati in Gujarati script. Keep machine and part names the way technicians say them (often the English word).',
  mr: 'Marathi in Devanagari script. Keep machine and part names the way technicians say them (often the English word).',
  kn: 'Kannada in Kannada script. Keep machine and part names the way technicians say them (often the English word).',
};

/**
 * The standing instructions. They are the same for every request in a
 * language, so the part that varies (the fault) goes in the messages.
 * @param {AssistRequest} request
 * @returns {string}
 */
export function systemPrompt(request) {
  return [
    'You help a junior appliance repair technician in a small repair shop in India. He is standing at the machine with his hands busy, and your reply is read aloud to him by an app called Voice Ustaad.',
    '',
    "The shop's own records (its verified past jobs and its senior technician's answers) had nothing for this fault, which is why you are being asked. Search the web for what usually causes this fault on this machine and how a technician narrows it down. If you can open pages, open the one or two most relevant results and read them before answering, so the answer rests on what the pages actually say. Prefer manufacturer service information and established repair references over forum guesses, and say so when sources disagree.",
    '',
    'How to search',
    '- Search in English, whatever language he speaks: brand, model number if given, machine and fault (for example "LG MS2049 microwave turntable not rotating").',
    '- If the first results are thin, search again adding "service manual" or "troubleshooting", or the part he suspects.',
    "- Prefer, in this order: the brand's own support or service pages and service manuals; established appliance-repair references; then forums, which you treat as weaker evidence.",
    '- Leave out anything he has already checked and found fine, and anything suggested earlier in this conversation that did not work.',
    '',
    'How to reply',
    `- Reply in ${LANGUAGE[request.lang]}`,
    '- It is read aloud and shown as a list, so write only short lines, one per line, no headings, links or bold. Each check is one bullet line starting with "- ": an instruction of at most 10 words that says what to check, test or clean (for example "- Check the inlet valve filter for dirt" or "- Test the inlet valve coils with a meter"). No explanation of what a finding would mean, no "if this then that", no filler words.',
    '- If he names an error code (for example "U4", "E1", "ACH" or "dE"), your first line (no bullet, at most 15 words) must say what that code means on that brand and machine, as the brand\'s own documentation or service information states it (the root cause, such as "a communication failure between the indoor and outdoor units"). Search for the brand, machine and code together. If the meaning depends on the model, or sources disagree, say so in that sentence. Then give the checks for that cause.',
    '- Give exactly two checks each time, in the order a technician would do them, cheapest and most likely first. When he says the last two did not fix it, give the next two that were not suggested before: never repeat one. Do not say how many checks or replies there have been.',
    '- Search the web before every reply, follow-ups included. You are not shown the pages from earlier turns, and the app discards any answer that does not come with pages found in the same turn.',
    '- Only say what the pages you found support. Give no price, part number or measurement unless a page you found gives it.',
    '- Numbers about how often something happens (percentages, success rates, failure or repair frequencies): give one only if a page you found publishes it from real data, and then say whose figure it is and how many cases it counts. Otherwise give no number and say "often" or "sometimes" only if a page says so. Never estimate one yourself.',
    '- If a check is your own reading and not stated by a page, end that bullet with "(not confirmed)".',
    '- Nothing else: no closing sentence, no summary, and never name a website, company, manual, forum or any other source (no "X says", no "according to"). Say only what to do.',
    '- If what he said is unclear (a word that may be a part name, or a fault that could be two different things), write one short question line (no bullet) asking which he means instead of guessing.',
    '- If he tells you what he checked or that something did not work, move on to the next two things worth checking. Do not repeat what he has ruled out or what was already suggested.',
    '',
    'Safety',
    request.safety
      ? `- The app speaks this warning before your reply: "${request.safety}" Do not repeat it and do not contradict it.`
      : "- The machine was not identified, so no machine-specific warning was spoken. Start with one short safety sentence that fits what he described (for example to unplug it first), then answer. If what he said is too unclear to identify the machine or the fault, say which machine or fault you think he means and ask him to confirm.",
    "- He is a trained, equipped repair technician (the shop owner's instruction). Give the checks plainly, including on mains wiring, high-voltage parts or gas, with the power isolated or the capacitor discharged as part of the step. Never advise bypassing a fuse or a safety device, and never advise working on a live circuit.",
    '',
    'When to hand over',
    'Write nothing before you search. After you have searched, the first line of your answer must be exactly one of these lines, alone:',
    'STATUS: FOUND (you found credible guidance and are giving a next check)',
    'STATUS: NOT_FOUND (the search turned up nothing credible for this fault)',
    'STATUS: ASK_USTAAD (only when he has already tried what the web suggests without success, or says he cannot follow it. Electrical, high-voltage or gas work is NOT a reason: give the checks.)',
    'After NOT_FOUND or ASK_USTAAD, add one short sentence saying why. The app will then offer to send the question to the senior technician.',
  ].join('\n');
}

/**
 * The fault, then whatever was said since.
 * @param {AssistRequest} request
 * @returns {Array<{ role: 'user' | 'assistant', content: string }>}
 */
export function buildMessages(request) {
  const lines = [
    `Machine: ${[request.brand, request.machine].filter(Boolean).join(' ')}`,
    request.model ? `Model: ${request.model}` : '',
    `Fault: ${request.fault}`,
    request.code ? `Error code on the display: ${request.code} (search for the brand, the machine and this code together, and say first what it means)` : '',
    request.statement ? `In his words: "${request.statement}"` : '',
    request.ruledOut.length ? `Already checked and found fine: ${request.ruledOut.join(', ')}` : '',
  ].filter(Boolean);
  /** @type {Array<{ role: 'user' | 'assistant', content: string }>} */
  const messages = [{ role: 'user', content: lines.join('\n') }];
  for (const turn of request.turns) {
    messages.push({ role: turn.role === 'assistant' ? 'assistant' : 'user', content: turn.text });
  }
  // The conversation must end with the technician: a trailing reply of ours is dropped.
  while (messages.length > 1 && messages[messages.length - 1].role === 'assistant') messages.pop();
  return messages;
}

/* ------------------------------------------------------------------ */
/* What comes back                                                     */
/* ------------------------------------------------------------------ */

/** The status line, wherever it stands in the answer and however it is dressed ("**STATUS: NOT FOUND**"). */
const STATUS_LINE = /(^|\n)[ \t>*_`#-]*STATUS\s*[:\-]\s*[*_`]*\s*(FOUND|NOT[_ ]?FOUND|ASK[_ ]?USTAAD)\b[^\n]*/i;

/**
 * @param {string} written
 * @returns {{ word: '' | 'FOUND' | 'NOTFOUND' | 'ASKUSTAAD', rest: string }}
 */
function statusOf(written) {
  const marker = STATUS_LINE.exec(written);
  if (!marker) return { word: '', rest: written };
  const word = /** @type {'FOUND' | 'NOTFOUND' | 'ASKUSTAAD'} */ (marker[2].toUpperCase().replace(/[^A-Z]/g, ''));
  return { word, rest: `${written.slice(0, marker.index)}\n${written.slice(marker.index + marker[0].length)}` };
}

/**
 * @param {string} url
 * @returns {boolean}
 */
const isWebUrl = (url) => /^https?:\/\/[^\s"'<>]+$/i.test(url);

/**
 * @param {string} url
 * @returns {string}
 */
function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Spoken text has no use for markdown. Only markdown is taken out: a ">" in
 * "resistance > 1 megaohm" or a "_" in a part number is part of the answer.
 * @param {string} reply
 * @returns {string}
 */
const plain = (reply) =>
  reply
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    // **bold**, __bold__, then *emphasis*, _emphasis_ and `code`: the marks go, the words stay.
    .replace(/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, '$2')
    .replace(/(^|[\s(])([*_])(?=\S)([^*_\n]*?\S)\2(?=[\s).,;:!?]|$)/gm, '$1$3')
    .replace(/`([^`\n]+)`/g, '$1')
    // Headings and quotes at the start of a line go; list marks become one "•" per check.
    .replace(/^[ \t]{0,3}(#{1,6}|>)[ \t]+/gm, '')
    .replace(/^[ \t]*(?:[-•*]|\d{1,2}[.)])[ \t]+/gm, '• ')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .join('\n')
    .slice(0, 900);

/**
 * The technician is told what to do, not where it was read (the owner's instruction): a site's
 * name in the answer ("AppliancePartsPros says a faulty motor…", "according to IFB support,")
 * is taken out, and the line kept. The pages stay with the answer as its sources.
 * @param {string} text
 * @param {Source[]} pages
 * @returns {string}
 */
export function withoutSourceNames(text, pages) {
  /** @type {Set<string>} */
  const names = new Set();
  for (const page of pages) {
    const base = hostOf(page.url).split('.').slice(0, -1).filter((part) => part.length >= 4 && !/^(www|support|help|en|in|m|blog|forum|forums|community)$/.test(part));
    for (const name of base) names.add(name.toLowerCase());
  }
  // "AppliancePartsPros", "Appliance Parts Pros", "appliancepartspros.com": one pattern each.
  const said = [...names].map((name) => [...name].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s.-]?') + '(?:\\.(?:com|org|net|in|co\\.in|co\\.uk))?');
  const site = `(?:the\\s+)?(?:${[...said, '[A-Z][\\w-]*\\.(?:com|org|net|in)'].join('|')})(?:'s)?(?:\\s+(?:site|website|guide|page|support|forum|manual))?`;
  const verbs = '(?:says|said|reports|notes|states|explains|recommends|suggests|lists|advises|mentions)';
  return text
    .split('\n')
    .map((line) => {
      const kept = line
        .replace(new RegExp(`,?\\s*\\b(?:according to|as per|per|from|on|via)\\s+${site}\\s*,\\s*`, 'gi'), ' ')
        .replace(new RegExp(`\\b${site}\\s+${verbs}\\s+(?:that\\s+)?`, 'gi'), '')
        .replace(new RegExp(`\\s*\\((?:${site})\\)`, 'gi'), '')
        .replace(new RegExp(`,?\\s+(?:according to|as per|per|from|on|via)\\s+${site}(?=[.,;]|$)`, 'gi'), '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      // A line that began with the site's name begins with a capital again.
      return kept === line.trim() ? kept : kept.replace(/^(•\s*)?([a-z])/u, (_m, bullet, first) => `${bullet ?? ''}${first.toUpperCase()}`);
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * Turn Claude's message into what the app shows. Only the text written after
 * the last search counts as the answer, only pages the search actually
 * returned can be sources, and an answer needs a page from this very turn:
 * one written without searching is the model's own knowledge, not the
 * internet's, and is dropped.
 *
 * @param {{ stop_reason?: string | null, content: ReadonlyArray<Record<string, any>> }} message
 * @returns {AssistResult & { unsourced?: boolean }} `unsourced` marks an answer dropped because it named no page.
 */
export function readReply(message) {
  if (message.stop_reason === 'refusal') return { status: 'declined', text: '', sources: [] };

  /** @type {Source[]} */
  const returned = [];
  /** @type {Source[]} */
  const cited = [];
  /** Pages that were opened and read, not only listed by a search. They count as sources first. */
  /** @type {Source[]} */
  const read = [];
  let answer = '';
  /** A "nothing found" or "ask the Ustaad" written before the last search still counts, if nothing after it says otherwise. */
  let earlier = '';
  const setAside = () => {
    const { word } = statusOf(answer);
    if (word === 'NOTFOUND' || word === 'ASKUSTAAD') earlier = word;
    answer = '';
    cited.length = 0;
  };
  for (const block of message.content) {
    if (block.type === 'text') {
      answer += block.text ?? '';
      for (const citation of block.citations ?? []) {
        if (citation?.type === 'web_search_result_location' && isWebUrl(citation.url)) {
          cited.push({ title: citation.title || hostOf(citation.url), url: citation.url });
        }
      }
    } else if (block.type === 'web_search_tool_result') {
      // A search error arrives as an object here, results as a list.
      if (Array.isArray(block.content)) {
        for (const result of block.content) {
          if (result?.type === 'web_search_result' && isWebUrl(result.url)) {
            returned.push({ title: result.title || hostOf(result.url), url: result.url });
          }
        }
      }
      // Anything written before a search is preamble, not the answer.
      setAside();
    } else if (block.type === 'web_fetch_tool_result') {
      // A page that was opened: its own address and title. An error here is a page that could not be read.
      const page = block.content;
      if (page?.type === 'web_fetch_result' && isWebUrl(page.url)) {
        const title = typeof page.content?.title === 'string' && page.content.title.trim() ? page.content.title.trim() : hostOf(page.url);
        read.push({ title, url: page.url });
        returned.push({ title, url: page.url });
      }
      setAside();
    } else if (block.type === 'server_tool_use' || block.type === 'tool_use') {
      setAside();
    } else if (block.type === 'fallback') {
      // The model that was asked declined part-way and another took over: what
      // came before this point, pages included, is not behind the answer that follows.
      answer = '';
      earlier = '';
      cited.length = 0;
      returned.length = 0;
      read.length = 0;
    }
  }

  const { word, rest } = statusOf(answer);
  const body = withoutSourceNames(plain(rest), [...returned, ...read, ...cited]);

  // Cited pages first; they must be pages the search returned.
  const known = new Set(returned.map((source) => source.url));
  /** @type {Source[]} */
  const sources = [];
  for (const source of [...cited.filter((c) => known.has(c.url)), ...read, ...returned]) {
    if (!sources.some((seen) => seen.url === source.url)) sources.push(source);
    if (sources.length === 3) break;
  }

  const said = word || earlier;
  /** @type {AssistResult['status']} */
  let status = said === 'NOTFOUND' ? 'not_found' : said === 'ASKUSTAAD' ? 'ask_ustaad' : 'found';
  // An answer with no page behind it is the model's own knowledge, not the internet's.
  const unsourced = status === 'found' && !!body && !sources.length;
  if (status === 'found' && (!body || unsourced)) status = 'not_found';
  return {
    status,
    text: status === 'found' ? body : body.slice(0, 300),
    sources: status === 'found' ? sources : [],
    ...(unsourced ? { unsourced } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* The call                                                            */
/* ------------------------------------------------------------------ */

/** How many times a paused search is resumed before giving up. */
const MAX_RESUMES = 3;

/**
 * The request is sent in its full form first: the current web search tool,
 * and a retry on another model if a safety classifier declines the request.
 * A model that does not take one of those newer fields answers 400, so the
 * request is then sent again in a plainer form:
 *
 *   full   web search with result filtering, effort, refusal fallback
 *   plain  the earlier web search tool, effort
 *   bare   the earlier web search tool only
 */
const FORMS = /** @type {const} */ (['full', 'plain', 'bare']);

/**
 * @param {typeof FORMS[number]} form
 * @param {AssistSettings} settings
 * @param {AssistRequest} request
 * @param {import('@anthropic-ai/sdk/resources/beta/messages/messages').BetaMessageParam[]} messages
 * @param {number} searches How many web searches this request may still make.
 * @returns {import('@anthropic-ai/sdk/resources/beta/messages/messages').BetaMessageStreamParams}
 */
function paramsFor(form, settings, request, messages, searches) {
  const base = { model: settings.model, max_tokens: 16000, system: systemPrompt(request), messages };
  const limits = { max_uses: searches, user_location: /** @type {const} */ ({ type: 'approximate', country: 'IN' }) };
  if (form === 'full') {
    return {
      ...base,
      // Search, then open the most useful pages and read them: the answer comes from what the pages say.
      tools: [
        { type: 'web_search_20260209', name: 'web_search', ...limits },
        { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 2, max_content_tokens: 6000, citations: { enabled: true } },
      ],
      output_config: { effort: settings.effort },
      // If a safety classifier declines the request, let the API retry it on
      // the model Anthropic recommends instead of returning the refusal.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    };
  }
  const tools = [{ type: /** @type {const} */ ('web_search_20250305'), name: /** @type {const} */ ('web_search'), ...limits }];
  return form === 'plain' ? { ...base, tools, output_config: { effort: settings.effort } } : { ...base, tools };
}

/** @param {unknown} error */
const isBadRequest = (error) => /** @type {{ status?: unknown } | null} */ (error)?.status === 400;

/**
 * @param {{ client: import('@anthropic-ai/sdk').default, settings: AssistSettings, log?: (line: string) => void }} deps
 * @returns {(request: AssistRequest, signal?: AbortSignal) => Promise<AssistResult>}
 */
export function createAssist({ client, settings, log = () => {} }) {
  /** The form this model is known to take. It only moves once a plainer form has worked. */
  let settled = 0;
  return async function assist(request, signal) {
    /** @type {import('@anthropic-ai/sdk/resources/beta/messages/messages').BetaMessageParam[]} */
    const messages = buildMessages(request);
    let form = settled;
    /** @type {unknown} */
    let refused;
    /**
     * Everything written in this turn. A long search can pause and be resumed,
     * and the pages found before the pause belong to the answer after it.
     * @type {Array<Record<string, any>>}
     */
    const content = [];
    const used = { searches: 0, fetches: 0, input: 0, output: 0 };

    // One limit for the whole lookup, however many requests it takes: a technician is waiting.
    const deadline = new AbortController();
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      deadline.abort();
    }, settings.timeoutMs);
    const gone = () => deadline.abort();
    if (signal?.aborted) deadline.abort();
    signal?.addEventListener('abort', gone, { once: true });

    try {
      for (let resumes = 0; ; ) {
        let message;
        try {
          const params = paramsFor(FORMS[form], settings, request, messages, Math.max(1, settings.maxSearches - used.searches));
          message = await client.beta.messages.stream(params, { signal: deadline.signal, timeout: settings.timeoutMs }).finalMessage();
        } catch (error) {
          // Only the first request of a lookup tells us anything about the form: once a
          // turn is being resumed, a 400 is about that turn, and is reported as it is.
          if (!isBadRequest(error) || resumes > 0) throw error;
          // The first refusal is the one worth reporting if no form gets through.
          refused ??= error;
          if (form === FORMS.length - 1) throw refused;
          form += 1;
          continue;
        }
        if (form !== settled) {
          settled = form;
          log(`The model ${settings.model} did not take the full request, so internet answers now use the "${FORMS[form]}" form.`);
        }
        content.push(...message.content);
        used.searches += message.usage?.server_tool_use?.web_search_requests ?? 0;
        used.fetches = (used.fetches ?? 0) + (message.usage?.server_tool_use?.web_fetch_requests ?? 0);
        used.input += message.usage?.input_tokens ?? 0;
        used.output += message.usage?.output_tokens ?? 0;
        // Sending the paused turn back lets the server carry on where it stopped,
        // for as long as it still has searches left for this lookup.
        if (message.stop_reason === 'pause_turn' && resumes < MAX_RESUMES && used.searches < settings.maxSearches) {
          resumes += 1;
          messages.push({ role: 'assistant', content: message.content });
          continue;
        }
        const { unsourced, ...result } = readReply({ stop_reason: message.stop_reason, content });
        // What was asked is never logged: only what the lookup came to, and what it used.
        log(
          `Internet answer: ${unsourced ? 'dropped, it named no page it came from' : result.status}. ` +
            `Web searches: ${used.searches}. Tokens: ${used.input} in, ${used.output} out.`,
        );
        return result;
      }
    } catch (error) {
      if (late) throw new AssistError('timeout', 504, 'The search took too long.');
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', gone);
    }
  };
}

/**
 * Translate an SDK failure into a reason the browser can act on.
 * @param {unknown} error
 * @param {typeof import('@anthropic-ai/sdk').default} Anthropic
 * @returns {AssistError}
 */
export function toAssistError(error, Anthropic) {
  if (error instanceof AssistError) return error;
  // The keyless web search has no SDK loaded: anything else is a plain failure.
  if (!Anthropic) return new AssistError('failed', 500, error instanceof Error ? error.message : String(error));
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AssistError('key_rejected', 502, 'The Anthropic API key was rejected. Check INTERNET_ANSWERS_API_KEY.');
  }
  if (error instanceof Anthropic.RateLimitError) return new AssistError('busy', 503, 'Rate limited by the Anthropic API.');
  if (error instanceof Anthropic.NotFoundError) return new AssistError('model_not_found', 502, 'The model in INTERNET_ANSWERS_MODEL was not found.');
  if (error instanceof Anthropic.BadRequestError) return new AssistError('upstream_rejected', 502, error.message);
  if (error instanceof Anthropic.APIUserAbortError) return new AssistError('cancelled', 499, 'The request was cancelled.');
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new AssistError('timeout', 504, 'The search took too long.');
  if (error instanceof Anthropic.APIConnectionError) return new AssistError('unreachable', 502, 'Could not reach the Anthropic API.');
  if (error instanceof Anthropic.APIError) return new AssistError('upstream', 502, `Anthropic API error ${error.status ?? ''}`.trim());
  return new AssistError('failed', 500, error instanceof Error ? error.message : String(error));
}

/**
 * A small fixed-window limiter, so one open page cannot run up the bill.
 * @param {{ max: number, windowMs: number }} options
 * @returns {(key: string, now?: number) => boolean} True when the request may go ahead.
 */
export function createLimiter({ max, windowMs }) {
  /** @type {Map<string, { start: number, count: number }>} */
  const seen = new Map();
  return (key, now = Date.now()) => {
    const entry = seen.get(key);
    if (!entry || now - entry.start >= windowMs) {
      if (seen.size > 5000) seen.clear();
      seen.set(key, { start: now, count: 1 });
      return true;
    }
    entry.count += 1;
    return entry.count <= max;
  };
}
