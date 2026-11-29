import { askInternet, assistRequest, webAvailable } from '../assist/client';
import { technicianEnter, technicianTurn, technicianWebResult, undoLastJob } from '../dialogue/technician';
import { ustaadEnter, ustaadOpen, ustaadTurn } from '../dialogue/ustaad';
import { newId, ustaadFor } from '../dialogue/core';
import type { DB, InputSource, Job, Lang, LearnedWord, Payload, Role, Shop, TechPending, User, WordTargetKind } from '../domain/types';
import { activeUstaads, recheckIfRepeated, sendForRecheck, ustaadIdFor, ustaadQueue } from '../kb/kb';
import { getTrade } from '../lexicon';
import { buildLexicon, hasTag, scan } from '../nlu/lexindex';
import { foldKey, tokenize, words as wordTokens } from '../nlu/normalize';
import { isValidUpiId } from '../store/config';
import { getDB, resetDemo, update } from '../store/db';
import { getPrefs, resetPrefs, setPrefs, type Prefs } from '../store/prefs';
import { emptyConversation } from '../store/seed';

/**
 * Everything the screens can do. Each action is a small, pure change applied
 * to the stored shop, so the same code runs in tests and in the browser.
 */

export const currentUser = (db: DB): User => db.users.find((u) => u.id === db.currentUserId) ?? db.users[0];

const homeScreen = (role: Role): Prefs['screen'] => (role === 'technician' ? 'technician' : role === 'ustaad' ? 'ustaad' : 'records');

/**
 * Say a line as a named person. The line always belongs to whoever said it,
 * even if the screen has moved on to someone else by the time it is handled,
 * so a "yes" can never land in another person's conversation.
 */
export function sendTurnAs(userId: string, text: string, source: InputSource, payload?: Payload, replyTo?: string): void {
  update((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return db;
    const turn = { userId: user.id, text, source, payload, replyTo, web: webAvailable(), now: Date.now() };
    return user.role === 'ustaad' ? ustaadTurn(db, turn) : technicianTurn(db, turn);
  });
  runWebLookup(userId);
}

/** Internet lookups that are on their way, so one is never sent twice. */
const lookupsInFlight = new Set<string>();

/**
 * If this person's conversation is waiting for the internet, go and ask.
 * The answer is handed back to the dialogue engine, which drops it if the
 * conversation has moved on in the meantime.
 */
export function runWebLookup(userId: string): void {
  const db = getDB();
  const user = db.users.find((u) => u.id === userId);
  const pending = db.convos[userId]?.pending as TechPending | null | undefined;
  if (!user || pending?.kind !== 'web_lookup' || lookupsInFlight.has(pending.id)) return;
  const id = pending.id;
  lookupsInFlight.add(id);
  void askInternet(assistRequest(db, user, pending))
    .then((result) => update((current) => technicianWebResult(current, userId, id, result, Date.now())))
    .finally(() => lookupsInFlight.delete(id));
}

/** Deliver anything that arrived while the person was away. */
export function enterScreen(): void {
  const screen = getPrefs().screen;
  update((db) => {
    const user = currentUser(db);
    const now = Date.now();
    if (screen === 'ustaad' && user.role === 'ustaad') return ustaadEnter(db, user.id, now);
    if (screen === 'technician' && user.role !== 'ustaad') return technicianEnter(db, user.id, now);
    return db;
  });
  // A lookup that was open when the page was closed or refreshed is asked again.
  if (screen === 'technician') runWebLookup(currentUser(getDB()).id);
}

/** Remember who was last on each role's screen, so one tap on a tab returns there. */
function becoming(db: DB, user: User): DB {
  return {
    ...db,
    currentUserId: user.id,
    lastTechnicianId: user.role === 'technician' ? user.id : db.lastTechnicianId,
    lastUstaadId: user.role === 'ustaad' ? user.id : db.lastUstaadId,
  };
}

/** Change person without a password. The login portal does the same with the Ustaad choices on top. */
export function switchUser(userId: string): void {
  let role: Role | undefined;
  update((db) => {
    const user = db.users.find((u) => u.id === userId && u.active !== false);
    if (!user) return db;
    role = user.role;
    if (db.currentUserId === userId) return db;
    return becoming(db, user);
  });
  if (role) setPrefs({ loggedIn: true, screen: homeScreen(role) });
  enterScreen();
}

/**
 * A technician's own choice of Ustaad per machine. Only choices that differ
 * from the shop's list are kept, so a later change by the owner still reaches
 * everyone who did not choose otherwise.
 */
function ownChoices(db: DB, chosen: Record<string, string>): Record<string, string> | undefined {
  const own: Record<string, string> = {};
  for (const [machine, id] of Object.entries(chosen)) {
    if (id && id !== db.shop.ustaadByMachine?.[machine] && activeUstaads(db).some((u) => u.id === id)) own[machine] = id;
  }
  return Object.keys(own).length ? own : undefined;
}

/**
 * The login portal: who you are and, for a technician, which Ustaad you turn
 * to for each machine. There is no password, as the brief asks.
 */
export function login(userId: string, ustaadByMachine?: Record<string, string>): void {
  let role: Role | undefined;
  update((db) => {
    const next = structuredClone(db);
    const user = next.users.find((u) => u.id === userId && u.active !== false);
    if (!user) return db;
    role = user.role;
    if (ustaadByMachine && user.role !== 'ustaad') user.ustaadByMachine = ownChoices(next, ustaadByMachine);
    return becoming(next, user);
  });
  if (!role) return;
  setPrefs({ loggedIn: true, screen: homeScreen(role) });
  enterScreen();
}

/** Back to the login portal. Nothing in the shop's records changes. */
export function logout(): void {
  setPrefs({ loggedIn: false });
}

/** The Ustaad whose screen a tap on the Ustaad tab opens: the one with the newest thing waiting. */
export function ustaadToVisit(db: DB, user: User): User | undefined {
  const ustaads = activeUstaads(db);
  let newest: { ustaad: User; at: number } | undefined;
  for (const ustaad of ustaads) {
    for (const item of ustaadQueue(db, ustaad.id)) {
      if (!newest || item.at > newest.at) newest = { ustaad, at: item.at };
    }
  }
  return newest?.ustaad ?? ustaads.find((u) => u.id === db.lastUstaadId) ?? ustaadFor(db, user) ?? ustaads[0];
}

/** The screens. Technician and Ustaad are role screens, so the person follows the screen. */
export function goScreen(screen: Prefs['screen']): void {
  const db = getDB();
  const user = currentUser(db);
  if (screen === 'technician' && user.role === 'ustaad') {
    const tech =
      db.users.find((u) => u.id === db.lastTechnicianId && u.role !== 'ustaad' && u.active !== false) ??
      db.users.find((u) => u.role === 'technician' && u.active !== false);
    if (tech) update((d) => becoming(d, tech));
  } else if (screen === 'ustaad' && user.role !== 'ustaad') {
    const ustaad = ustaadToVisit(db, user);
    if (ustaad) update((d) => becoming(d, ustaad));
  }
  setPrefs({ screen });
  enterScreen();
}

/** Open one waiting item on the Ustaad screen. */
export function openQueueItem(itemId: string): void {
  update((db) => ustaadOpen(db, currentUser(db).id, itemId, Date.now()));
}

export function undoJob(): void {
  update((db) => undoLastJob(db, currentUser(db).id, Date.now()));
}

/**
 * Details added after the job was saved. They live on the job itself, so every output agrees.
 * Returns true when recording a repeat visit sent the job's fix back to the Ustaad.
 */
export function patchJob(
  jobId: string,
  patch: Partial<Pick<Job, 'warrantyMonths' | 'payment' | 'repeatVisits'>> & { customerName?: string; customerPhone?: string },
): boolean {
  let sentBack = false;
  update((db) => {
    const next = structuredClone(db);
    const job = next.jobs.find((j) => j.id === jobId);
    if (!job) return db;
    if ('warrantyMonths' in patch) job.warrantyMonths = patch.warrantyMonths;
    if ('payment' in patch) job.payment = patch.payment;
    if (patch.customerName !== undefined || patch.customerPhone !== undefined) {
      const name = (patch.customerName ?? job.customer?.name ?? '').trim();
      const phone = (patch.customerPhone ?? job.customer?.phone ?? '').replace(/\D/g, '');
      job.customer = name || phone ? { ...(job.customer ?? { name: '' }), name, phone: phone || undefined } : undefined;
    }
    if ('repeatVisits' in patch) {
      job.repeatVisits = Math.max(0, patch.repeatVisits ?? 0);
      // Two repeat visits against a fix send it back to the Ustaad.
      sentBack = recheckIfRepeated(next, job.fixRecordId, Date.now());
    }
    return next;
  });
  return sentBack;
}

/** Send a decided fix back to the Ustaad by hand, for example after a wrong "yes". */
export function recheckFix(fixRecordId: string): void {
  update((db) => {
    const next = structuredClone(db);
    const record = next.fixes.find((f) => f.id === fixRecordId);
    // A new fix is already waiting for him; one sent back once is not sent twice.
    if (!record || record.status === 'pending' || record.recheck) return db;
    sendForRecheck(next, record, 'manual', Date.now(), currentUser(next).id);
    return next;
  });
}

export interface ProfileInput {
  id: string;
  name: string;
  lang: Lang;
  micLang?: string;
  /** For a technician or the owner: their Ustaad for each machine. */
  ustaadByMachine?: Record<string, string>;
}

/** A person's own settings: name, language, microphone language and their Ustaads. */
export function saveProfile(input: ProfileInput): void {
  update((db) => {
    const next = structuredClone(db);
    const person = next.users.find((u) => u.id === input.id);
    if (!person || !input.name.trim()) return db;
    person.name = input.name.trim();
    person.lang = input.lang;
    person.micLang = input.micLang || undefined;
    if (input.ustaadByMachine && person.role !== 'ustaad') person.ustaadByMachine = ownChoices(next, input.ustaadByMachine);
    return next;
  });
}

/** One tap on the mic language chip next to the Bolo button. */
export function setMicLang(userId: string, micLang: string): void {
  update((db) => {
    const next = structuredClone(db);
    const person = next.users.find((u) => u.id === userId);
    if (!person) return db;
    person.micLang = micLang || undefined;
    return next;
  });
}

/* ------------------------------------------------------------------ */
/* The owner's setup page: people, and which Ustaad covers which machine */
/* ------------------------------------------------------------------ */

export interface PersonInput {
  id?: string;
  name: string;
  role: 'technician' | 'ustaad';
  lang: Lang;
  /** For an Ustaad: the machines he covers from now on. */
  machines?: string[];
}

/** Add a newly empanelled technician or Ustaad, or change an existing one. Returns the person's id. */
export function savePerson(input: PersonInput): string {
  let id = input.id ?? '';
  update((db) => {
    const name = input.name.trim();
    if (!name) return db;
    const next = structuredClone(db);
    let person = next.users.find((u) => u.id === input.id);
    if (person) {
      person.name = name;
      person.lang = input.lang;
      if (person.role !== 'owner') person.role = input.role;
    } else {
      id = newId(next, 'user', 'u', 2).toLowerCase().replace('-', '_');
      person = { id, name, role: input.role, lang: input.lang };
      next.users.push(person);
      next.convos[id] = emptyConversation();
    }
    if (person.role === 'ustaad') {
      delete person.ustaadByMachine;
      delete person.ustaadId;
      for (const machine of input.machines ?? []) next.shop.ustaadByMachine = { ...next.shop.ustaadByMachine, [machine]: person.id };
    }
    return settle(next);
  });
  return id;
}

/** Say which Ustaad covers a machine. */
export function setMachineUstaad(machine: string, ustaadId: string): void {
  update((db) => {
    if (!activeUstaads(db).some((u) => u.id === ustaadId)) return db;
    const next = structuredClone(db);
    next.shop.ustaadByMachine = { ...next.shop.ustaadByMachine, [machine]: ustaadId };
    return settle(next);
  });
}

export type RemoveResult = 'ok' | 'last-ustaad' | 'owner' | 'last-technician';

/**
 * Someone has left the shop. Their jobs, fixes and answers stay on record;
 * they are no longer offered at login, and an Ustaad's machines and waiting
 * questions pass to another Ustaad.
 */
export function removePerson(userId: string): RemoveResult {
  let result: RemoveResult = 'ok';
  update((db) => {
    const person = db.users.find((u) => u.id === userId);
    if (!person) return db;
    const sameRole = db.users.filter((u) => u.role === person.role && u.active !== false && u.id !== userId);
    if (person.role === 'owner') result = 'owner';
    else if (!sameRole.length) result = person.role === 'ustaad' ? 'last-ustaad' : 'last-technician';
    if (result !== 'ok') return db;
    const next = structuredClone(db);
    (next.users.find((u) => u.id === userId) as User).active = false;
    return settle(next);
  });
  return result;
}

/**
 * After any change to people or to the shop's list: every machine has an
 * Ustaad who is still here, waiting questions are with someone who can
 * answer them, and whoever is logged in still exists.
 */
function settle(db: DB): DB {
  const ustaads = activeUstaads(db);
  if (ustaads.length) {
    const byMachine: Record<string, string> = { ...db.shop.ustaadByMachine };
    for (const machine of getTrade(db.shop.trade).machines) {
      if (!ustaads.some((u) => u.id === byMachine[machine.id])) byMachine[machine.id] = ustaads[0].id;
    }
    db.shop.ustaadByMachine = byMachine;
    for (const question of db.questions) {
      if (question.status === 'pending' && !ustaads.some((u) => u.id === question.ustaadId)) {
        question.ustaadId = ustaadIdFor(db, question.askedBy, question.machine) ?? ustaads[0].id;
      }
    }
  }
  if (!db.users.some((u) => u.id === db.currentUserId && u.active !== false)) {
    db.currentUserId = (db.users.find((u) => u.role === 'owner') ?? db.users[0]).id;
  }
  return db;
}

export function saveShop(input: Pick<Shop, 'name' | 'city' | 'upiId' | 'upiName'>): boolean {
  const upiId = input.upiId?.trim();
  if (upiId && !isValidUpiId(upiId)) return false;
  update((db) => ({
    ...db,
    shop: { ...db.shop, name: input.name.trim(), city: input.city.trim(), upiId: upiId || undefined, upiName: input.upiName?.trim() || undefined },
  }));
  return true;
}

export type AddWordResult = 'ok' | 'unknown-meaning' | 'known-word';

/**
 * Add a word by hand in Records. The meaning must be a machine, part or brand
 * the list knows, and the word itself must not already be on the built-in list.
 */
export function addWord(phrase: string, meaning: string): AddWordResult {
  const said = phrase.trim().toLowerCase();
  if (!said || !meaning.trim()) return 'unknown-meaning';
  const db = getDB();
  const lex = buildLexicon(db.shop.trade, db.words);
  const saidTokens = wordTokens(tokenize(said));
  if (!saidTokens.length || lex.builtin.find(saidTokens)) return 'known-word';
  const spans = scan(wordTokens(tokenize(meaning)), lex);
  let target: { kind: WordTargetKind; id: string } | undefined;
  for (const kind of ['machine', 'part', 'brand'] as const) {
    for (const span of spans) {
      const tag = hasTag(span, kind);
      if (tag && !target) target = { kind, id: tag.id };
    }
  }
  if (!target) return 'unknown-meaning';
  const found = target;
  update((d) => {
    const next = structuredClone(d);
    const key = foldKey(said);
    const user = currentUser(next);
    const existing = next.words.find((w) => w.key === key);
    if (existing) {
      existing.target = found;
      existing.origin = 'manual';
    } else {
      const word: LearnedWord = { id: newId(next, 'word', 'W', 3), phrase: said, key, target: found, origin: 'manual', addedBy: user.id, addedAt: Date.now() };
      next.words.push(word);
    }
    return next;
  });
  return 'ok';
}

export function removeWord(id: string): void {
  update((db) => ({ ...db, words: db.words.filter((w) => w.id !== id) }));
}

/** Restore the seeded demo state on this device. */
export function resetEverything(): void {
  resetDemo();
  resetPrefs();
}
