import { technicianEnter, technicianTurn, undoLastJob } from '../dialogue/technician';
import { ustaadEnter, ustaadOpen, ustaadTurn } from '../dialogue/ustaad';
import { newId, ustaadFor } from '../dialogue/core';
import type { DB, InputSource, Job, Lang, LearnedWord, Payload, Role, Shop, User, WordTargetKind } from '../domain/types';
import { recheckIfRepeated, sendForRecheck } from '../kb/kb';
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
    const turn = { userId: user.id, text, source, payload, replyTo, now: Date.now() };
    return user.role === 'ustaad' ? ustaadTurn(db, turn) : technicianTurn(db, turn);
  });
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
}

export function switchUser(userId: string): void {
  let role: Role | undefined;
  update((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return db;
    role = user.role;
    if (db.currentUserId === userId) return db;
    return { ...db, currentUserId: userId, lastTechnicianId: user.role === 'technician' ? userId : db.lastTechnicianId };
  });
  if (role) setPrefs({ screen: homeScreen(role) });
  enterScreen();
}

/** The three screens. Technician and Ustaad are role screens, so the person follows the screen. */
export function goScreen(screen: Prefs['screen']): void {
  const db = getDB();
  const user = currentUser(db);
  if (screen === 'technician' && user.role === 'ustaad') {
    const tech = db.users.find((u) => u.id === db.lastTechnicianId && u.role !== 'ustaad') ?? db.users.find((u) => u.role === 'technician');
    if (tech) update((d) => ({ ...d, currentUserId: tech.id }));
  } else if (screen === 'ustaad' && user.role !== 'ustaad') {
    const ustaad = ustaadFor(db, user) ?? db.users.find((u) => u.role === 'ustaad');
    if (ustaad) {
      update((d) => ({ ...d, currentUserId: ustaad.id, lastTechnicianId: user.role === 'technician' ? user.id : d.lastTechnicianId }));
    }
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
  id?: string;
  name: string;
  lang: Lang;
  role: Role;
  ustaadId?: string;
  micLang?: string;
}

export function saveProfile(input: ProfileInput): string {
  let id = input.id ?? '';
  update((db) => {
    const next = structuredClone(db);
    const name = input.name.trim();
    const existing = next.users.find((u) => u.id === input.id);
    if (existing) {
      Object.assign(existing, { name, lang: input.lang, role: input.role, ustaadId: input.ustaadId || undefined, micLang: input.micLang || undefined });
    } else {
      id = newId(next, 'user', 'u', 2).toLowerCase().replace('-', '_');
      next.users.push({ id, name, lang: input.lang, role: input.role, ustaadId: input.ustaadId || undefined, micLang: input.micLang || undefined });
      next.convos[id] = emptyConversation();
    }
    return next;
  });
  return id;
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
