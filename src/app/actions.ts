import { askInternet, assistRequest, webAvailable, webOff } from '../assist/client';
import { deliveryStatuses, messagingAvailable, sendRecord } from '../assist/send';
import { checkPhotos, photoRequest, photosAvailable } from '../assist/photos';
import * as photos from '../dialogue/photos';
import * as send from '../dialogue/send';
import * as tech from '../dialogue/technician';
import * as ustaad from '../dialogue/ustaad';
import { allLangs, newId, ustaadFor } from '../dialogue/core';

// Every reply is kept in all six languages, so a language change shows on screen at once.
const technicianPhotoResult = allLangs(photos.technicianPhotoResult);
const technicianSendResult = allLangs(send.technicianSendResult);
const technicianEnter = allLangs(tech.technicianEnter);
const technicianTurn = allLangs(tech.technicianTurn);
const technicianWebResult = allLangs(tech.technicianWebResult);
const undoLastJob = allLangs(tech.undoLastJob);
const ustaadEnter = allLangs(ustaad.ustaadEnter);
const ustaadOpen = allLangs(ustaad.ustaadOpen);
const ustaadTurn = allLangs(ustaad.ustaadTurn);
import type {
  CatalogItem, DB, Heard, InputSource, Job, Lang, LearnedWord, Payload, Role, Shop, ShopCatalog, TechPending, User, WebResult, WordTargetKind,
} from '../domain/types';
import { setCurrency } from '../i18n/format';
import { activeUstaads, canSetUp, followUstaads, recheckIfRepeated, sendForRecheck, ustaadQueue } from '../kb/kb';
import { tradeOf } from '../lexicon';
import { buildLexicon, hasTag, scan } from '../nlu/lexindex';
import { foldKey, tokenize, words as wordTokens } from '../nlu/normalize';
import { isValidUpiId } from '../store/config';
import { addShop, closeShop, getActive, getDB, noteLogin, openDemo, openShop, removeShop, resetDemo, update } from '../store/db';
import { missingSetup, newCatalogItem, newShop, newShopId, type PersonDraft, type ShopProfile } from '../store/newShop';
import { getPrefs, resetPrefs, setPrefs, type Prefs } from '../store/prefs';
import { DEMO_SHOP_ID, emptyConversation } from '../store/seed';
import { deleteShopOnServer } from '../store/sync';

/**
 * Everything the screens can do. Each action is a small, pure change applied
 * to the stored shop, so the same code runs in tests and in the browser.
 */

export const currentUser = (db: DB): User => db.users.find((u) => u.id === db.currentUserId) ?? db.users[0];

/** Where a person lands: the Ustaad on his queue, everyone else on the Home screen with the Bolo button. */
/** Where a person lands after logging in: the owner on their portal, everyone else on their own screen. */
const homeScreen = (role: Role): Prefs['screen'] => (role === 'ustaad' ? 'ustaad' : role === 'owner' ? 'owner' : 'technician');

/* ------------------------------------------------------------------ */
/* Shops on this device                                                */
/* ------------------------------------------------------------------ */

/** Finish onboarding: the new shop is stored in its own slot and opened, with its owner logged in. */
export function setUpShop(profile: ShopProfile, ustaad: PersonDraft | null, technicians: PersonDraft[], incomplete = false): void {
  const now = Date.now();
  const db = newShop(profile, ustaad, technicians, now, newShopId(now), incomplete);
  addShop(db);
  setCurrency(db.shop.currency);
  const me = db.users.find((u) => u.id === db.currentUserId);
  if (me) noteLogin(me.id, me.name);
  setPrefs({ loggedIn: true, screen: 'technician' });
}

/** Open the demonstration shop with its sample records. Real shops are not touched. */
export function enterDemo(): void {
  openDemo();
  setCurrency(getActive()?.shop.currency);
  setPrefs({ loggedIn: false, screen: 'technician' });
}

/** Open another shop on this device; whoever uses it says who they are first. */
export function switchShop(id: string): void {
  openShop(id);
  setCurrency(getActive()?.shop.currency);
  setPrefs({ loggedIn: false, screen: 'technician' });
}

/** Open a shop on this device and carry on as the person who was last in, if they still work there. */
export function continueShop(id: string, userId?: string): void {
  switchShop(id);
  const db = getActive();
  if (userId && db?.users.some((u) => u.id === userId && u.active !== false)) login(userId);
}

/** Back to the welcome page, to set up or choose another shop. Every shop stays as it is. */
export function leaveShop(): void {
  closeShop();
  setPrefs({ loggedIn: false, screen: 'technician' });
}

/** Restore the demonstration shop's sample records. Only the demo is touched. */
export function resetDemoData(): void {
  resetDemo();
  if (getActive()?.shop.id === DEMO_SHOP_ID) setPrefs({ loggedIn: false, screen: 'technician' });
}

/** Remove a shop and everything it recorded from this device. */
/**
 * Delete a shop for good: its copy on the server (if it was kept there) and on this phone. If the
 * server cannot be reached, nothing is deleted, so no copy is left behind with its key gone.
 */
export async function deleteShop(id: string): Promise<'deleted' | 'failed'> {
  if ((await deleteShopOnServer(id)) === 'failed') return 'failed';
  removeShop(id);
  if (!getActive()) setPrefs({ loggedIn: false, screen: 'technician' });
  return 'deleted';
}

/**
 * Say a line as a named person. The line always belongs to whoever said it,
 * even if the screen has moved on to someone else by the time it is handled,
 * so a "yes" can never land in another person's conversation.
 */
export function sendTurnAs(userId: string, text: string, source: InputSource, payload?: Payload, replyTo?: string, heard?: Heard): void {
  update((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return db;
    const turn = { userId: user.id, text, source, payload, replyTo, heard, web: webAvailable(), webOff: webOff(), messaging: messagingAvailable(), photos: photosAvailable(), now: Date.now() };
    return user.role === 'ustaad' ? ustaadTurn(db, turn) : technicianTurn(db, turn);
  });
  runWebLookup(userId);
  runOutbox();
  runSend(userId);
  runPhotoCheck(userId);
}

/** Photo checks on their way. */
const photoChecksInFlight = new Set<string>();

/** If this person's conversation is waiting for the photos to be looked at, send them. */
export function runPhotoCheck(userId: string): void {
  const db = getDB();
  const user = db.users.find((u) => u.id === userId);
  const pending = db.convos[userId]?.pending as TechPending | null | undefined;
  if (!user || pending?.kind !== 'photo_check' || photoChecksInFlight.has(pending.id)) return;
  const q = db.questions.find((item) => item.id === pending.questionId);
  if (!q) return;
  const id = pending.id;
  photoChecksInFlight.add(id);
  const shopId = db.shop.id;
  void checkPhotos(photoRequest(db, user, q))
    .then((result) => updateIfOpen(shopId, (current) => technicianPhotoResult(current, userId, id, result, Date.now())))
    .catch(() => undefined)
    .finally(() => photoChecksInFlight.delete(id));
}

/**
 * Apply a late result (photo check, send, internet answer) to the shop it was
 * asked from, only while that shop is still open: if it was closed or another
 * shop opened meanwhile, the result is dropped quietly instead of throwing.
 */
function updateIfOpen(shopId: string | undefined, change: (db: DB) => DB): void {
  const open = getActive();
  if (!open || open.shop.id !== shopId) return;
  update(change);
}

/** A photo for a question, already made small (assist/photos.ts). At most three are kept. */
/** Questions that keep their photos on the device, newest first. */
const KEEP_PHOTOS_ON = 6;

export function addQuestionPhoto(questionId: string, dataUrl: string): void {
  update((db) => {
    const next = structuredClone(db);
    const q = next.questions.find((item) => item.id === questionId);
    if (!q || !/^data:image\/jpeg;base64,/.test(dataUrl)) return db;
    q.photos = [...(q.photos ?? []), dataUrl].slice(-3);
    // The browser keeps only a few megabytes: photos stay on the newest few questions only.
    const withPhotos = next.questions.filter((item) => item.photos?.length);
    for (const old of withPhotos.slice(0, Math.max(0, withPhotos.length - KEEP_PHOTOS_ON))) if (old.id !== q.id) delete old.photos;
    return next;
  });
}

export function removeQuestionPhoto(questionId: string, index: number): void {
  update((db) => {
    const next = structuredClone(db);
    const q = next.questions.find((item) => item.id === questionId);
    if (!q?.photos) return db;
    q.photos = q.photos.filter((_, i) => i !== index);
    return next;
  });
}

/** Sends on their way, so one is never sent twice. */
const sendsInFlight = new Set<string>();

/**
 * If this person said "yes" to sending a record, send it. The answer is
 * given in their conversation, whatever screen they are on.
 */
export function runSend(userId: string): void {
  const db = getDB();
  const pending = db.convos[userId]?.pending as TechPending | null | undefined;
  if (pending?.kind !== 'sending' || sendsInFlight.has(pending.id)) return;
  const id = pending.id;
  const shopId = db.shop.id;
  sendsInFlight.add(id);
  // The send's own id as its key: a retry of this same send never sends twice.
  void sendRecord(pending.request, fetch, `${shopId ?? 'shop'}-${pending.key ?? id}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80))
    .then((result) => updateIfOpen(shopId, (current) => technicianSendResult(current, userId, id, result, Date.now())))
    .catch(() => undefined)
    .finally(() => sendsInFlight.delete(id));
}

const outboxInFlight = new Set<string>();

/**
 * The job record to the owner by WhatsApp, for each finished job waiting to go. Sent by
 * itself (the owner asked for every job); what WhatsApp answered is kept on the job and in the
 * owner's feed. A retry of the same send (its key) never sends twice.
 */
export function runOutbox(): void {
  const db = getDB();
  const shopId = db.shop.id;
  if (!messagingAvailable()) return;
  for (const item of db.outbox ?? []) {
    if (item.status !== 'queued' || !item.request || outboxInFlight.has(item.id)) continue;
    outboxInFlight.add(item.id);
    void sendRecord(item.request, fetch, `${shopId}-${item.key}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80))
      .then((result) =>
        updateIfOpen(shopId, (current) => {
          const next = structuredClone(current);
          const entry = next.outbox?.find((o) => o.id === item.id);
          if (!entry || entry.status !== 'queued') return current;
          if (result.status === 'ok') {
            entry.status = 'accepted';
            const job = next.jobs.find((j) => j.id === entry.jobId);
            if (job) job.sent = [...(job.sent ?? []), { to: entry.to, by: job.technicianId, at: Date.now(), channel: 'whatsapp', messages: result.messageIds.length, ids: [...result.messageIds], status: 'accepted', statusAt: Date.now() }];
          } else {
            entry.status = 'failed';
            entry.reason = result.reason;
          }
          delete entry.request;
          return next;
        }),
      )
      .catch(() => undefined)
      .finally(() => outboxInFlight.delete(item.id));
  }
}

/** The owner or Ustaad has looked at the new jobs. */
export function markJobsSeen(userId: string): void {
  update((db) => {
    if (!(db.jobNotices ?? []).some((n) => n.to === userId && !n.seen)) return db;
    const next = structuredClone(db);
    for (const n of next.jobNotices ?? []) if (n.to === userId) n.seen = true;
    return next;
  });
}

/** The Ustaad has looked at a job's new words (added them in Settings, or left them as they are). */
export function markWordsReviewed(jobId: string): void {
  update((db) => {
    const job = db.jobs.find((j) => j.id === jobId);
    if (!job?.review || job.review.status === 'done') return db;
    const next = structuredClone(db);
    const target = next.jobs.find((j) => j.id === jobId);
    if (target?.review) target.review.status = 'done';
    return next;
  });
}

const RANK = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 4 } as const;
const FOLLOW_MS = 3 * 24 * 60 * 60_000;

/**
 * What WhatsApp has reported since (sent, delivered, read, failed), put on each job's sends.
 * Only for sends of the last 3 days that have not reached "read" or "failed".
 */
export async function refreshDeliveries(fetcher: typeof fetch = fetch): Promise<void> {
  const db = getDB();
  const shopId = db.shop.id;
  const now = Date.now();
  const ids = db.jobs.flatMap((j) => (j.sent ?? []).filter((s) => s.ids?.length && now - s.at < FOLLOW_MS && s.status !== 'read' && s.status !== 'failed').flatMap((s) => s.ids ?? []));
  if (!ids.length) return;
  const reported = await deliveryStatuses([...new Set(ids)].slice(0, 50), fetcher);
  if (!Object.keys(reported).length) return;
  updateIfOpen(shopId, (current) => {
    // A new copy, so the change is saved and shown (the store keeps the same object as no change).
    let changed = false;
    const next = structuredClone(current);
    for (const job of next.jobs) {
      for (const s of job.sent ?? []) {
        // A send is as far as its least advanced message (the record and the receipt), or failed if either failed.
        const states = (s.ids ?? []).map((id) => reported[id]).filter(Boolean);
        if (!states.length) continue;
        const failed = states.find((r) => r.status === 'failed');
        const least = failed ?? states.reduce((a, b) => (RANK[a.status] <= RANK[b.status] ? a : b));
        if (states.length < (s.ids ?? []).length && !failed) continue;
        if (RANK[least.status] <= RANK[s.status ?? 'accepted']) continue;
        s.status = least.status;
        s.statusAt = least.at;
        if (failed?.error) s.error = `${failed.error.code}${failed.error.title ? `: ${failed.error.title}` : ''}`;
        changed = true;
      }
    }
    return changed ? next : current;
  });
}

/**
 * The screen actually shown. Technician and Ustaad are role screens, so the
 * screen always matches the person; Setup is the owner's page.
 */
export function screenShown(db: DB, screen: Prefs['screen']): Prefs['screen'] {
  const user = currentUser(db);
  if (screen === 'setup' && !canSetUp(db, user)) return user.role === 'ustaad' ? 'ustaad' : 'technician';
  if (screen === 'owner' && !canSetUp(db, user)) return user.role === 'ustaad' ? 'ustaad' : 'technician';
  if (screen === 'ustaad' && user.role !== 'ustaad') return 'technician';
  if (screen === 'technician' && user.role === 'ustaad') return 'ustaad';
  return screen;
}

/** Internet lookups that are on their way, so one is never sent twice. */
const lookupsInFlight = new Set<string>();
/**
 * Answers that came back while their technician was looking at something
 * else (Records, the login page, another person). They are given when he is
 * back on his screen, so the reply, and the safety warning it starts with, is
 * spoken and not just left in the list.
 */
const answersHeld = new Map<string, WebResult>();

const onTechnicianScreen = (userId: string): boolean => {
  const prefs = getPrefs();
  const db = getDB();
  return prefs.loggedIn && currentUser(db).id === userId && screenShown(db, prefs.screen) === 'technician';
};

/**
 * If this person's conversation is waiting for the internet, go and ask.
 * The answer is handed back to the dialogue engine, which drops it if the
 * conversation has moved on in the meantime.
 */
export function runWebLookup(userId: string): void {
  const db = getDB();
  const user = db.users.find((u) => u.id === userId);
  const open = db.convos[userId]?.pending as TechPending | null | undefined;
  // A search of its own, or one made beside the guide's checks.
  const pending =
    open?.kind === 'web_lookup'
      ? open
      : open?.kind === 'guide' && open.research?.state === 'searching'
        ? { kind: 'web_lookup' as const, id: open.research.id, query: open.query, statement: open.statement, ruledOut: open.ruledOut, turns: [], sources: [] }
        : open?.kind === 'diag_check' && open.research?.state === 'searching' && db.convos[userId]?.lastDiagnosis
          ? (() => {
              const d = db.convos[userId].lastDiagnosis as NonNullable<DB['convos'][string]['lastDiagnosis']>;
              return { kind: 'web_lookup' as const, id: open.research.id, query: { machine: d.machine, brand: d.brand, symptoms: [...d.symptoms] }, statement: d.statement ?? '', ruledOut: [...d.ruledOut], turns: [], sources: [] };
            })()
          : undefined;
  if (!user || !pending) return;
  const id = pending.id;
  const give = (result: WebResult) => update((current) => technicianWebResult(current, userId, id, result, Date.now()));

  const held = answersHeld.get(id);
  if (held) {
    if (!onTechnicianScreen(userId)) return;
    answersHeld.delete(id);
    give(held);
    return;
  }
  if (lookupsInFlight.has(id)) return;
  lookupsInFlight.add(id);
  const shopId = db.shop.id;
  void askInternet(assistRequest(db, user, pending))
    .then((result) => {
      if (getActive()?.shop.id !== shopId) return;
      if (onTechnicianScreen(userId)) give(result);
      else answersHeld.set(id, result);
    })
    .catch(() => undefined)
    .finally(() => lookupsInFlight.delete(id));
}

/** Deliver anything that arrived while the person was away. */
export function enterScreen(): void {
  const screen = screenShown(getDB(), getPrefs().screen);
  update((db) => {
    const user = currentUser(db);
    const now = Date.now();
    if (screen === 'ustaad' && user.role === 'ustaad') return ustaadEnter(db, user.id, now);
    if (screen === 'technician' && user.role !== 'ustaad') return technicianEnter(db, user.id, now);
    return db;
  });
  // A lookup that was open when the page was closed or refreshed is asked again,
  // and an answer that was held back is given now.
  if (screen === 'technician') runWebLookup(currentUser(getDB()).id);
  // A photo check that was on its way when the page closed: the photos go to the Ustaad as they are.
  const meNow = currentUser(getDB()).id;
  const checking = getDB().convos[meNow]?.pending as TechPending | null | undefined;
  if (checking?.kind === 'photo_check' && !photoChecksInFlight.has(checking.id)) {
    update((db) => technicianPhotoResult(db, meNow, checking.id, { status: 'error' }, Date.now()));
  }
  // A send that was on its way when the page closed is never sent again on its own:
  // nobody can tell from here whether WhatsApp got it, and the reply says so.
  const me = currentUser(getDB()).id;
  const sending = getDB().convos[me]?.pending as TechPending | null | undefined;
  if (sending?.kind === 'sending' && !sendsInFlight.has(sending.id)) {
    update((db) => technicianSendResult(db, me, sending.id, { status: 'error', reason: 'interrupted', sent: 0 }, Date.now()));
  }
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
  if (role) {
    const who = getActive()?.users.find((u) => u.id === userId);
    if (who) noteLogin(who.id, who.name);
    setPrefs({ loggedIn: true, screen: homeScreen(role) });
  }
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
    if (ustaadByMachine && user.role !== 'ustaad') {
      user.ustaadByMachine = ownChoices(next, ustaadByMachine);
      followUstaads(next);
    }
    return becoming(next, user);
  });
  if (!role) return;
  const who = getActive()?.users.find((u) => u.id === userId);
  if (who) noteLogin(who.id, who.name);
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
  /** The app's language on this device. */
  lang: Lang;
  /** The language this person is answered in; undefined: the same as the app. */
  answerLang?: Lang;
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
    person.answerLang = input.answerLang && input.answerLang !== input.lang ? input.answerLang : undefined;
    // The app language is this device's: the whole screen follows it.
    if (input.id === next.currentUserId) setPrefs({ lang: input.lang });
    person.micLang = input.micLang || undefined;
    if (input.ustaadByMachine && person.role !== 'ustaad') {
      person.ustaadByMachine = ownChoices(next, input.ustaadByMachine);
      followUstaads(next);
    }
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
  /** What the shop calls their job ("Apprentice", "Head mechanic"). */
  designation?: string;
  experience?: string;
  phone?: string;
}

export type SavePersonResult = 'ok' | 'last-ustaad' | 'last-technician';

/**
 * Add a newly empanelled technician or Ustaad, or change an existing one.
 * The shop always keeps at least one Ustaad and one technician, so the last
 * of either cannot be turned into the other.
 */
export function savePerson(input: PersonInput): SavePersonResult {
  let result: SavePersonResult = 'ok';
  update((db) => {
    const name = input.name.trim();
    if (!name) return db;
    const next = structuredClone(db);
    let person = next.users.find((u) => u.id === input.id);
    if (person) {
      const was = person;
      if (was.role !== 'owner' && was.role !== input.role) {
        const others = next.users.filter((u) => u.role === was.role && u.active !== false && u.id !== was.id);
        if (!others.length) {
          result = was.role === 'ustaad' ? 'last-ustaad' : 'last-technician';
          return db;
        }
      }
      person.name = name;
      person.lang = input.lang;
      if (person.role !== 'owner') person.role = input.role;
    } else {
      const id = newId(next, 'user', 'u', 2).toLowerCase().replace('-', '_');
      // A new technician turns to the shop's Ustaad, like everyone else.
      const ustaadId = input.role === 'technician' ? activeUstaads(next)[0]?.id : undefined;
      person = { id, name, role: input.role, lang: input.lang, createdAt: Date.now(), ...(ustaadId ? { ustaadId } : {}) };
      next.users.push(person);
      next.convos[id] = emptyConversation();
    }
    // Past records keep pointing at this person by id, so a new name shows everywhere at once.
    if (input.designation !== undefined) person.designation = input.designation.trim() || undefined;
    if (input.experience !== undefined) person.experience = input.experience.trim() || undefined;
    if (input.phone !== undefined) person.phone = input.phone.trim() || undefined;
    if (person.role === 'ustaad') {
      const self = person.id;
      delete person.ustaadByMachine;
      delete person.ustaadId;
      if (input.machines) {
        const covers = new Set(input.machines);
        const another = activeUstaads(next).find((u) => u.id !== self);
        const byMachine: Record<string, string> = { ...next.shop.ustaadByMachine };
        for (const machine of tradeOf(next.shop).machines) {
          if (covers.has(machine.id)) byMachine[machine.id] = self;
          // A machine he no longer covers passes to another Ustaad. With no other Ustaad it stays his:
          // every machine must have someone.
          else if (byMachine[machine.id] === self && another) byMachine[machine.id] = another.id;
        }
        next.shop.ustaadByMachine = byMachine;
      }
    }
    return settle(next);
  });
  return result;
}

/** Add someone new from the login portal; returns their id, or null when no name was given. */
export function addPerson(name: string, role: 'technician' | 'ustaad', lang: Lang): string | null {
  const before = new Set(getDB().users.map((u) => u.id));
  if (savePerson({ name, role, lang }) !== 'ok') return null;
  return getDB().users.find((u) => !before.has(u.id))?.id ?? null;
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
  // A shop started early is complete once nothing is missing; Settings stops asking.
  if (db.shop.setupIncomplete && !missingSetup(db).length) delete db.shop.setupIncomplete;
  const ustaads = activeUstaads(db);
  if (ustaads.length) {
    const byMachine: Record<string, string> = { ...db.shop.ustaadByMachine };
    for (const machine of tradeOf(db.shop).machines) {
      if (!ustaads.some((u) => u.id === byMachine[machine.id])) byMachine[machine.id] = ustaads[0].id;
    }
    db.shop.ustaadByMachine = byMachine;
    // Waiting questions go with the machine, as waiting fixes do.
    followUstaads(db);
  }
  if (!db.users.some((u) => u.id === db.currentUserId && u.active !== false)) {
    db.currentUserId = (db.users.find((u) => u.role === 'owner') ?? db.users[0]).id;
  }
  return db;
}

export type ShopInput = Partial<
  Pick<Shop, 'name' | 'city' | 'location' | 'trade' | 'tradeName' | 'services' | 'phone' | 'lang' | 'currency' | 'upiId' | 'upiName'>
>;

/** The shop's own details. Only what is given changes. A name and a city are never emptied. */
export function saveShop(input: ShopInput): boolean {
  const upiId = input.upiId?.trim();
  if (upiId && !isValidUpiId(upiId)) return false;
  update((db) => {
    const next = structuredClone(db);
    const shop = next.shop;
    const text = (value: string | undefined) => value?.trim() || undefined;
    if (input.name !== undefined && input.name.trim()) shop.name = input.name.trim();
    if (input.city !== undefined && input.city.trim()) shop.city = input.city.trim();
    if (input.location !== undefined) shop.location = text(input.location);
    if (input.services !== undefined) shop.services = text(input.services);
    if (input.phone !== undefined) shop.phone = text(input.phone);
    if (input.lang) shop.lang = input.lang;
    if (input.currency) shop.currency = input.currency;
    if (input.upiId !== undefined) shop.upiId = upiId || undefined;
    if (input.upiName !== undefined) shop.upiName = text(input.upiName);
    if (input.trade && input.trade !== shop.trade) {
      // A new shop type brings its own equipment list; what the shop added itself stays.
      shop.trade = input.trade;
      delete shop.equipment;
    }
    if (input.tradeName !== undefined) shop.tradeName = shop.trade === 'other' ? text(input.tradeName) : undefined;
    setCurrency(shop.currency);
    return settle(next);
  });
  return true;
}

/** Which built-in equipment the shop repairs. Records about other equipment stay as they are. */
export function setEquipment(ids: string[]): void {
  update((db) => {
    const next = structuredClone(db);
    next.shop.equipment = [...new Set(ids)];
    return settle(next);
  });
}

export type CatalogKind = keyof ShopCatalog;
export type AddCatalogResult = 'ok' | 'empty' | 'known';
const PREFIX: Record<CatalogKind, 'm' | 'p' | 'b' | 'f'> = { machines: 'm', parts: 'p', brands: 'b', faults: 'f' };
const TAG: Record<CatalogKind, string> = { machines: 'machine', parts: 'part', brands: 'brand', faults: 'symptom' };

/**
 * The shop adds its own equipment, part, brand or fault, with other ways it
 * is said. A name the shop's word list already reads as the same kind of
 * thing is refused, so nothing is listed twice.
 */
export function addCatalogItem(kind: CatalogKind, name: string, otherWords: string[] = []): AddCatalogResult {
  if (!name.trim()) return 'empty';
  let result: AddCatalogResult = 'ok';
  update((db) => {
    const lex = buildLexicon(tradeOf(db.shop).id, db.words);
    const tokens = wordTokens(tokenize(name));
    const known = (lex.shop.find(tokens) ?? lex.builtin.find(tokens) ?? []).some((tag) => tag.t === TAG[kind]);
    if (known) {
      result = 'known';
      return db;
    }
    const next = structuredClone(db);
    const item: CatalogItem = newCatalogItem(PREFIX[kind], name, otherWords, currentUser(db).id, Date.now());
    next.shop.catalog = { ...next.shop.catalog, [kind]: [...(next.shop.catalog?.[kind] ?? []), item] };
    return settle(next);
  });
  return result;
}

/** Remove something the shop added. Records that name it keep its name. */
export function removeCatalogItem(kind: CatalogKind, id: string): void {
  update((db) => {
    const list = db.shop.catalog?.[kind];
    if (!list?.some((item) => item.id === id)) return db;
    const next = structuredClone(db);
    next.shop.catalog = { ...next.shop.catalog, [kind]: list.filter((item) => item.id !== id) };
    return settle(next);
  });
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
  const lex = buildLexicon(tradeOf(db.shop).id, db.words);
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

/** Correct what a learned word means. Only the owner and the Ustaads may (see `canEditWords`). */
export function editWord(id: string, meaning: string): AddWordResult {
  const word = getDB().words.find((w) => w.id === id);
  if (!word) return 'unknown-meaning';
  return addWord(word.phrase, meaning);
}

/** The owner and the Ustaads look after the shop's dictionary. */
export const canEditWords = (db: DB, user: User): boolean => user.role === 'ustaad' || canSetUp(db, user);

export type SpeechTermResult = 'ok' | 'empty' | 'long' | 'known' | 'full' | 'not-allowed';
export const MAX_SPEECH_TERMS = 50;

/**
 * A term the speech engine should listen for (a part, brand or abbreviation).
 * The owner and the Ustaads add them; they only help the engine hear, and
 * never change a transcript.
 */
export function addSpeechTerm(term: string): SpeechTermResult {
  const clean = term.trim().replace(/\s+/g, ' ');
  if (!clean) return 'empty';
  if (clean.length > 64) return 'long';
  let result: SpeechTermResult = 'ok';
  update((db) => {
    const user = currentUser(db);
    if (!canEditWords(db, user)) {
      result = 'not-allowed';
      return db;
    }
    const terms = db.shop.speechTerms ?? [];
    if (terms.some((t) => t.term.toLowerCase() === clean.toLowerCase())) {
      result = 'known';
      return db;
    }
    if (terms.length >= MAX_SPEECH_TERMS) {
      result = 'full';
      return db;
    }
    const now = Date.now();
    const next = { id: `st_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, term: clean, addedBy: user.id, addedAt: now };
    return { ...db, shop: { ...db.shop, speechTerms: [...terms, next] } };
  });
  return result;
}

export function removeSpeechTerm(id: string): void {
  update((db) => {
    if (!canEditWords(db, currentUser(db))) return db;
    const terms = db.shop.speechTerms ?? [];
    if (!terms.some((t) => t.id === id)) return db;
    return { ...db, shop: { ...db.shop, speechTerms: terms.filter((t) => t.id !== id) } };
  });
}

/**
 * The Ustaad decides on a new fix from the Records Portal. It goes through
 * exactly the same path as his tap on "Yes" or "No" on his own screen: the
 * item is opened in his conversation and answered there, so the rules about
 * what "yes" saves are the same wherever he decides. Only the Ustaad the
 * item is waiting for can do this.
 */
export function reviewFromRecords(itemId: string, decision: 'yes' | 'no' | 'info'): boolean {
  const db = getDB();
  const user = currentUser(db);
  if (user.role !== 'ustaad' || !ustaadQueue(db, user.id).some((item) => (item.kind === 'fix' ? item.record.id : item.question.id) === itemId)) return false;
  update((d) => ustaadOpen(d, user.id, itemId, Date.now()));
  const opened = getDB().convos[user.id];
  const pending = opened?.pending as { kind?: string; fixRecordId?: string } | null;
  if (pending?.kind !== 'review_fix' || pending.fixRecordId !== itemId) return false;
  if (decision === 'info') {
    // What to ask is said on the Ustaad's own screen, by voice or typing.
    sendTurnAs(user.id, 'Aur jaankari maango', 'tap', { kind: 'ask_info' }, opened.messages.at(-1)?.id);
    goScreen('ustaad');
    return true;
  }
  sendTurnAs(user.id, decision === 'yes' ? 'Yes' : 'No', 'tap', { kind: decision }, opened.messages.at(-1)?.id);
  return true;
}

export function removeWord(id: string): void {
  update((db) => ({ ...db, words: db.words.filter((w) => w.id !== id) }));
}

/** Restore the seeded demo state on this device. */
/** The demonstration shop, freshly reset and open, with nobody logged in. Used by tests. */
export function resetEverything(): void {
  resetDemo();
  openDemo();
  resetPrefs();
  answersHeld.clear();
}
