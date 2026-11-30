import type {
  AnswerEvent, Card, Choice, Conversation, DB, FixAction, Lang, LearnedWord, Message, Payload, Tone, Turn, Understood,
  User, WordTargetKind,
} from '../domain/types';
import { makeFmt, setCurrency, labelText } from '../i18n/format';
import * as M from '../i18n/messages';
import { render, type Rendered, type Tpl } from '../i18n/messages';
import '../i18n/locales';
import { activeUstaads, ustaadIdFor } from '../kb/kb';
import { getMachine, getSymptom, getTrade, tradeOf } from '../lexicon';
import { buildLexicon, type Lexicon } from '../nlu/lexindex';
import { foldKey } from '../nlu/normalize';
import type { Parsed } from '../nlu/parse';
import { emptyConversation } from '../store/seed';

/* ------------------------------------------------------------------ */
/* Every reply in every language                                       */
/* ------------------------------------------------------------------ */

/** The six languages a reply is kept in, so a language change shows at once. */
export const ALL_LANGS: readonly Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];

const PER = '__perLang';
type PerLang = { [PER]: (lang: Lang) => string };
const isPer = (v: unknown): v is PerLang => !!v && typeof v === 'object' && PER in (v as object);

/**
 * A word or line that differs by language, put into a reply's parameters,
 * buttons or card: the reply is kept in all six languages, so it is worked
 * out for each. Only for values handed straight to `reply` (never joined
 * into another string first).
 */
export const per = (fn: (lang: Lang) => string): string => ({ [PER]: fn }) as unknown as string;

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

/** `value` with every `per(...)` inside it worked out for `lang`. */
export function inLang<T>(value: T, lang: Lang): T {
  if (isPer(value)) return value[PER](lang) as T;
  if (Array.isArray(value)) return value.map((v) => inLang(v, lang)) as T;
  if (plain(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = inLang(v, lang);
    return out as T;
  }
  return value;
}

/** Whether anything inside `value` differs by language. */
function hasPer(value: unknown): boolean {
  if (isPer(value)) return true;
  if (Array.isArray(value)) return value.some(hasPer);
  return plain(value) && Object.values(value).some(hasPer);
}

/** While a turn is replayed in another language: that language, and no alt-building inside it. */
let replayLang: Lang | undefined;

/**
 * Runs a dialogue step, then runs it again on the same data in each other
 * language and keeps the new replies it produced, so every reply (its text,
 * spoken form, card and buttons) is stored in all six. The steps are pure
 * functions of the data and the turn, so the replays line up message for
 * message; a conversation whose replay does not line up keeps what it has.
 */
export function allLangs<A extends unknown[]>(step: (db: DB, ...args: A) => DB): (db: DB, ...args: A) => DB {
  return (source: DB, ...args: A): DB => {
    if (replayLang) return step(source, ...args);
    const out = step(source, ...args);
    if (out === source) return out;
    const before = new Map(Object.entries(source.convos).map(([id, c]) => [id, new Set(c.messages.map((m) => m.id))]));
    const freshIn = (db: DB) =>
      Object.fromEntries(
        Object.entries(db.convos).map(([id, c]) => [id, c.messages.filter((m) => m.from === 'app' && !before.get(id)?.has(m.id))]),
      ) as Record<string, Message[]>;
    const fresh = freshIn(out);
    if (!Object.values(fresh).some((list) => list.length)) return out;
    for (const lang of ALL_LANGS) {
      let again: Record<string, Message[]>;
      replayLang = lang;
      try {
        again = freshIn(step(source, ...args));
      } catch {
        continue;
      } finally {
        replayLang = undefined;
      }
      for (const [id, list] of Object.entries(fresh)) {
        const other = again[id] ?? [];
        if (other.length !== list.length || other.some((m, i) => m.id !== list[i].id)) continue;
        list.forEach((m, i) => {
          const o = other[i];
          m.alt = { ...m.alt, [lang]: { text: o.text, say: o.say, ...(o.card ? { card: o.card } : {}), ...(o.choices ? { labels: o.choices.map((c) => c.label) } : {}) } };
        });
      }
    }
    return out;
  };
}

/** Longest history kept per person. */
const MAX_MESSAGES = 150;

/** Everything a handler needs for one turn. The `db` here is a private copy. */
export interface Ctx {
  db: DB;
  user: User;
  convo: Conversation;
  lang: Lang;
  lex: Lexicon;
  turn: Turn;
  now: number;
}

/**
 * The language chosen for this device, if any: it wins over each person's own,
 * so the whole app, replies included, is in one language. Set by the page from
 * the device preferences; unset in tests and on a device where nobody chose.
 */
let deviceLang: Lang | undefined;
export function setDeviceLang(lang: Lang | undefined): void {
  deviceLang = lang;
}

export function openCtx(source: DB, turn: Turn): Ctx | null {
  const db = structuredClone(source);
  const user = db.users.find((u) => u.id === turn.userId);
  if (!user) return null;
  if (!db.convos[user.id]) db.convos[user.id] = emptyConversation();
  // Amounts are said in the shop's own currency.
  setCurrency(db.shop.currency);
  return {
    db,
    user,
    convo: db.convos[user.id],
    // Replies come in the person's answer language, if they chose one; otherwise the app's.
    lang: replayLang ?? user.answerLang ?? deviceLang ?? user.lang,
    lex: buildLexicon(tradeOf(db.shop).id, db.words),
    turn,
    now: turn.now,
  };
}

export function nextSeq(db: DB, kind: string): number {
  db.seq[kind] = (db.seq[kind] ?? 0) + 1;
  return db.seq[kind];
}

const pad = (n: number, width = 4) => String(n).padStart(width, '0');
export const newId = (db: DB, kind: string, prefix: string, width = 4) => `${prefix}-${pad(nextSeq(db, kind), width)}`;

function push(ctx: Ctx, message: Omit<Message, 'id' | 'at'>): Message {
  const full: Message = { id: `m${nextSeq(ctx.db, 'message')}`, at: ctx.now, ...message };
  ctx.convo.messages.push(full);
  if (ctx.convo.messages.length > MAX_MESSAGES) {
    ctx.convo.messages.splice(0, ctx.convo.messages.length - MAX_MESSAGES);
  }
  return full;
}

/** Record what the person said, with how it arrived and what was understood. */
export function pushUser(ctx: Ctx, parsed: Parsed | null, textOverride?: string): Message {
  const understood: Understood | undefined = parsed
    ? {
        machine: parsed.machine,
        brand: parsed.brand,
        symptoms: parsed.symptoms,
        fix: parsed.fix?.key,
        part: parsed.fix?.part ?? parsed.parts[0],
        amount: parsed.amount,
        warrantyMonths: parsed.warrantyMonths,
      }
    : undefined;
  const hasAny =
    understood &&
    (understood.machine || understood.brand || understood.symptoms.length || understood.fix || understood.part || understood.amount !== undefined);
  return push(ctx, {
    from: 'user',
    text: textOverride ?? ctx.turn.text.trim(),
    source: ctx.turn.source,
    // The engine's raw transcript is kept beside what was sent.
    heard: ctx.turn.source === 'mic' ? ctx.turn.heard : undefined,
    understood: hasAny ? understood : undefined,
  });
}

/**
 * A tap that answers a question no longer in front of the person: a second
 * tap on the same button, or a tab that fell behind. It is dropped, so it can
 * never answer whatever question came next.
 */
export function isStaleTap(convo: Conversation, turn: Turn): boolean {
  if (!turn.payload || !turn.replyTo) return false;
  return convo.messages[convo.messages.length - 1]?.id !== turn.replyTo;
}

/** Say an earlier line again, with its buttons, so an open question is back in front of the person. */
export function repeat(ctx: Ctx, message: Message): Message {
  return push(ctx, { from: 'app', text: message.text, say: message.say, tone: message.tone, card: message.card, choices: message.choices, alt: message.alt });
}

export interface ReplyExtra {
  tone?: Tone;
  card?: Card;
  choices?: Choice[];
}

export function reply<P>(ctx: Ctx, tpl: Tpl<P>, params: P, extra: ReplyExtra = {}): Message {
  const own = ctx.lang;
  const renderIn = (lang: Lang): Rendered => render(tpl, lang, inLang(params, lang));
  let rendered: Rendered = renderIn(own);
  // The machine's safety warning is given the first time, in the reply or on its card; later replies
  // on the same machine leave it out of both.
  const fromParams = params && typeof params === 'object' ? (params as { machine?: unknown }).machine : undefined;
  const card = extra.card;
  const cardMachine =
    card?.type === 'diagnosis' ? card.diagnosis.machine
    : card?.type === 'web_answer' || card?.type === 'no_record' || card?.type === 'guide' ? card.machine
    : undefined;
  const machine = typeof fromParams === 'string' ? fromParams : cardMachine;
  let noSafety = false;
  let strip = false;
  if (machine && getMachine(machine)) {
    const forms = safetyForms(machine, own);
    const inText = forms.some((form) => rendered.text.includes(form));
    const said = (ctx.convo.safetySaid ??= {});
    const last = said[machine];
    if (last !== undefined && ctx.now - last < SAFETY_WINDOW_MS) {
      strip = inText;
      if (inText) rendered = withoutSafety(rendered, forms);
      noSafety = inText || !!cardMachine;
    } else if (inText || cardMachine) {
      said[machine] = ctx.now;
    }
  }
  // The same reply in every language, so changing the language changes it on screen at once.
  // (A replay in another language only needs its own.)
  if (replayLang) return push(ctx, { from: 'app', text: rendered.text, say: rendered.say, ...(noSafety ? { noSafety } : {}), ...extra, card: inLang(card, own), choices: inLang(extra.choices, own) });
  const cardPer = hasPer(card);
  const labelsPer = hasPer(extra.choices?.map((c) => c.label));
  const alt: NonNullable<Message['alt']> = {};
  for (const lang of ALL_LANGS) {
    let r = lang === own ? rendered : renderIn(lang);
    if (strip && lang !== own && machine) r = withoutSafety(r, safetyForms(machine, lang));
    alt[lang] = {
      text: r.text,
      say: r.say,
      ...(cardPer ? { card: inLang(card, lang) } : {}),
      ...(labelsPer ? { labels: (extra.choices ?? []).map((c) => inLang(c.label, lang)) } : {}),
    };
  }
  return push(ctx, {
    from: 'app',
    text: rendered.text,
    say: rendered.say,
    ...(noSafety ? { noSafety } : {}),
    ...extra,
    card: inLang(card, own),
    choices: inLang(extra.choices, own),
    alt,
  });
}

/** A message as it reads in `lang`: the same object when nothing differs. */
const viewCache = new WeakMap<Message, Partial<Record<Lang, Message>>>();
export function messageIn(message: Message, lang: Lang): Message {
  const a = message.alt?.[lang];
  if (!a) return message;
  const views = viewCache.get(message) ?? {};
  const hit = views[lang];
  if (hit) return hit;
  const view: Message = {
    ...message,
    text: a.text,
    say: a.say ?? message.say,
    card: a.card ?? message.card,
    choices: message.choices?.map((c, i) => (a.labels?.[i] !== undefined ? { ...c, label: a.labels[i] } : c)),
  };
  views[lang] = view;
  viewCache.set(message, views);
  return view;
}

const dbCache = new WeakMap<DB, Map<string, DB>>();
/** The data as it reads on screen: each person's conversation in the language their replies are in now. */
export function dbIn(db: DB, device: Lang | undefined): DB {
  const key = device ?? '-';
  const byLang = dbCache.get(db) ?? new Map<string, DB>();
  const hit = byLang.get(key);
  if (hit) return hit;
  const convos: DB['convos'] = {};
  for (const [id, convo] of Object.entries(db.convos)) {
    const owner = db.users.find((u) => u.id === id);
    convos[id] = owner ? conversationIn(convo, owner.answerLang ?? device ?? owner.lang) : convo;
  }
  const view = { ...db, convos };
  byLang.set(key, view);
  dbCache.set(db, byLang);
  return view;
}

const convoCache = new WeakMap<Conversation, Partial<Record<Lang, Conversation>>>();
/** A conversation as it reads in `lang`. */
export function conversationIn(convo: Conversation, lang: Lang): Conversation {
  const views = convoCache.get(convo) ?? {};
  const hit = views[lang];
  if (hit) return hit;
  const view = { ...convo, messages: convo.messages.map((m) => messageIn(m, lang)) };
  views[lang] = view;
  convoCache.set(convo, views);
  return view;
}

/** A safety warning given in a conversation covers that machine for this long. */
const SAFETY_WINDOW_MS = 12 * 60 * 60_000;

/** The machine's safety line, as it appears shown and spoken in each voice. */
function safetyForms(machine: string, lang: Lang): string[] {
  const def = getMachine(machine);
  if (!def) return [];
  const fmts = [makeFmt(lang, 'show'), makeFmt(lang, 'say'), makeFmt('hi', 'say'), makeFmt('hinglish', 'say'), makeFmt('en', 'say')];
  return [...new Set(fmts.map((f) => f.label(def.safety)).filter((text) => text.trim().length > 3))];
}

function withoutSafety(rendered: Rendered, forms: string[]): Rendered {
  const strip = (text: string) => forms.reduce((out, form) => out.split(form).join(''), text).replace(/\s{2,}/g, ' ').replace(/^\s+|\s+$/g, '').replace(/\s+([.,।])/g, '$1');
  return { text: strip(rendered.text), say: { hi: strip(rendered.say.hi), en: strip(rendered.say.en) } };
}

/** Most answer events kept; the oldest go first. */
const MAX_ANSWERS = 5000;

/** Note how a question about a fault was answered, for the shop's figures. */
export function logAnswer(ctx: Ctx, machine: string | undefined, symptoms: string[], source: AnswerEvent['source']): void {
  if (!machine) return;
  const log = (ctx.db.answers ??= []);
  log.push({ at: ctx.now, userId: ctx.user.id, machine, symptoms: [...symptoms], source });
  if (log.length > MAX_ANSWERS) log.splice(0, log.length - MAX_ANSWERS);
}

/** Reply with a template that takes no parameters. */
export function say(ctx: Ctx, tpl: Tpl<void>, extra: ReplyExtra = {}): Message {
  return reply(ctx, tpl, undefined, extra);
}

/**
 * A line that could not be used, answered with its real cause:
 *
 * - no words, with the microphone level measured: weak input (the brief's
 *   "Phone paas laakar…"), a noisy room, a silent microphone, a recording too
 *   short to hold a word, no speech at all, or speech the engine could not
 *   turn into words;
 * - no words, with nothing measured: just that no words came;
 * - words that name no machine or fault: what was heard is shown, to correct.
 *   Only a measured weak level adds "bring the phone closer" here.
 */
export function sayUnclear(ctx: Ctx, extra: ReplyExtra = {}, forUstaad = false): Message {
  const text = ctx.turn.text.trim();
  const audio = ctx.turn.source === 'mic' ? ctx.turn.heard?.audio : undefined;
  if (audio === 'weak') return say(ctx, M.noise, { tone: 'warning', ...extra });
  if (!text) {
    if (audio === 'noisy') return say(ctx, M.noisyAudio, { tone: 'warning', ...extra });
    if (audio === 'silent') return say(ctx, M.silentMic, { tone: 'warning', ...extra });
    if (audio === 'too-short') return say(ctx, M.tooShort, { tone: 'warning', ...extra });
    if (audio === 'no-speech') return say(ctx, M.noSpeech, { tone: 'warning', ...extra });
    if (audio === 'ok') return say(ctx, M.unclearWords, { tone: 'warning', ...extra });
    return say(ctx, forUstaad ? M.unclearForUstaad : M.noWords, { tone: 'warning', ...extra });
  }
  if (forUstaad) return say(ctx, M.unclearForUstaad, { tone: 'warning', ...extra });
  if (ctx.turn.source === 'typed') return say(ctx, M.notUnderstoodTyped, { tone: 'warning', ...extra });
  return reply(ctx, M.notUnderstoodHeard, { text }, { tone: 'warning', ...extra });
}

/* ------------------------------------------------------------------ */
/* Tap buttons                                                         */
/* ------------------------------------------------------------------ */

export function yesNoChoices(): Choice[] {
  return [
    { label: 'Yes', payload: { kind: 'yes' }, tone: 'yes' },
    { label: 'No', payload: { kind: 'no' }, tone: 'no' },
  ];
}

const T = {
  more: { hinglish: 'Kuch aur', hi: 'कुछ और', en: 'Something else', gu: 'બીજું કંઈ', mr: 'दुसरे काही', kn: 'ಬೇರೆ ಏನಾದರೂ' },
  skip: { hinglish: 'Pata nahi', hi: 'पता नहीं', en: "Don't know", gu: 'ખબર નથી', mr: 'माहीत नाही', kn: 'ಗೊತ್ತಿಲ್ಲ' },
  next: { hinglish: 'Next', hi: 'अगला', en: 'Next', gu: 'આગળ', mr: 'पुढे', kn: 'ಮುಂದೆ' },
  machine: { hinglish: 'Machine', hi: 'मशीन', en: 'Machine', gu: 'મશીન', mr: 'मशीन', kn: 'ಯಂತ್ರ' },
  part: { hinglish: 'Part', hi: 'पार्ट', en: 'Part', gu: 'પાર્ટ', mr: 'पार्ट', kn: 'ಪಾರ್ಟ್' },
  amount: { hinglish: 'Paisa', hi: 'पैसा', en: 'Amount', gu: 'રકમ', mr: 'रक्कम', kn: 'ಮೊತ್ತ' },
  askInfo: { hinglish: 'Aur jaankari maango', hi: 'और जानकारी माँगें', en: 'Ask for more info', gu: 'વધુ માહિતી માંગો', mr: 'अधिक माहिती मागा', kn: 'ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಕೇಳಿ' },
} as const;

export const word = (key: keyof typeof T, lang: Lang): string => T[key][lang];

export function machineChoices(ctx: Ctx, first?: string): Choice[] {
  const trade = ctx.lex.tradeId;
  const ids = (getMachine(first) ? [first as string] : []).concat(
    // order of the trade list, skipping the one already shown first
    Array.from(new Set(listMachines(trade))).filter((id) => id !== first),
  );
  return ids.map((id) => ({ label: per((lang) => cap(makeFmt(lang, 'show').machine(id))), payload: { kind: 'machine', id } as Payload, tone: 'plain' }));
}

const listMachines = (tradeId: string): string[] => getTrade(tradeId).machines.map((m) => m.id);
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** The machine's two-way question as buttons, plus "something else". */
export function clarifyChoices(ctx: Ctx, machine: string): Choice[] {
  const def = getMachine(machine);
  if (!def) return [];
  // Equipment with no either-or question shows its faults as buttons instead.
  if (!def.clarify) return symptomChoices(ctx, machine);
  const choices: Choice[] = def.clarify.options.map((option) => ({
    label: per((lang) => labelText(option.label, lang)),
    payload: { kind: 'symptoms', ids: option.symptoms },
    tone: 'plain',
  }));
  choices.push({ label: per((lang) => word('more', lang)), payload: { kind: 'more_symptoms' }, tone: 'plain' });
  return choices;
}

/** Every symptom the trade lists for this machine, as buttons. */
export function symptomChoices(_ctx: Ctx, machine: string, withSkip = false): Choice[] {
  const def = getMachine(machine);
  if (!def) return [];
  const choices: Choice[] = def.symptoms.map((id) => ({
    label: per((lang) => { const s = getSymptom(id); return s ? labelText(s.short, lang) : id; }),
    payload: { kind: 'symptoms', ids: [id] } as Payload,
    tone: 'plain',
  }));
  if (withSkip) choices.push({ label: per((lang) => word('skip', lang)), payload: { kind: 'skip' }, tone: 'plain' });
  return choices;
}

/* ------------------------------------------------------------------ */
/* Shop vocabulary                                                     */
/* ------------------------------------------------------------------ */

export function learnWord(
  ctx: Ctx,
  phrase: string,
  target: { kind: WordTargetKind; id: string },
  origin: LearnedWord['origin'],
): LearnedWord {
  const key = foldKey(phrase);
  const existing = ctx.db.words.find((w) => w.key === key);
  if (existing) {
    existing.target = target;
    existing.origin = origin;
    existing.addedBy = ctx.user.id;
    existing.addedAt = ctx.now;
    return existing;
  }
  const created: LearnedWord = {
    id: newId(ctx.db, 'word', 'W', 3),
    phrase: phrase.trim().toLowerCase(),
    key,
    target,
    origin,
    addedBy: ctx.user.id,
    addedAt: ctx.now,
  };
  ctx.db.words.push(created);
  // The lexicon for the rest of this turn must know the new word.
  ctx.lex = buildLexicon(tradeOf(ctx.db.shop).id, ctx.db.words);
  return created;
}

/** A blank parse, used for tap buttons that carry their meaning directly. */
export function blankParsed(text: string): Parsed {
  return {
    raw: text, tokens: [], empty: false, yes: false, no: false, soft: false, leading: null, rest: '',
    symptoms: [], parts: [], adviceNegated: false, partStatus: [], numbers: [], next: false, cancel: false, other: false,
    noWarranty: false, still: false, negated: false, negWord: false, approves: false, saysWrong: false, both: false,
    worked: false, saidDone: false, toUstaad: false, bare: false, about: false, unknown: [],
  };
}

export function parsedFromPayload(payload: Payload, text: string): Parsed {
  const parsed = blankParsed(text);
  switch (payload.kind) {
    case 'yes':
      parsed.yes = true;
      break;
    case 'no':
      parsed.no = true;
      break;
    case 'machine':
      parsed.machine = payload.id;
      break;
    case 'symptoms':
      parsed.symptoms = [...payload.ids];
      break;
    case 'field':
      parsed.field = payload.field;
      break;
    case 'amount':
      parsed.amount = payload.value;
      parsed.numbers = [payload.value];
      parsed.bareNumber = payload.value;
      break;
    case 'part':
      parsed.parts = [payload.id];
      break;
    case 'fix': {
      const at = payload.key.indexOf(':');
      const action = payload.key.slice(0, at) as FixAction;
      const part = payload.key.slice(at + 1);
      parsed.fix = { action, part, key: payload.key };
      parsed.parts = [part];
      break;
    }
    case 'next':
      parsed.next = true;
      break;
    default:
      break;
  }
  return parsed;
}

/** The Ustaad this person asks about a machine. Never the person themselves. */
export function ustaadFor(db: DB, user: User, machine?: string): User | undefined {
  const id = ustaadIdFor(db, user.id, machine);
  if (id && id !== user.id) return db.users.find((u) => u.id === id);
  return activeUstaads(db).find((u) => u.id !== user.id);
}

export const nameOf = (db: DB, userId?: string): string => db.users.find((u) => u.id === userId)?.name ?? '';

export { M };
