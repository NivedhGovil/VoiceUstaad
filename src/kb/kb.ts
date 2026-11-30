import type {
  DB, Diagnosis, FixKey, FixRecord, Job, Question, QuerySlots, RankedFix, User,
} from '../domain/types';
import { getSymptom } from '../lexicon';

/**
 * The shop's knowledge base.
 *
 * Voice Ustaad never makes up a fix and never uses general repair knowledge.
 * It answers from exactly two sources, both of which a person can inspect:
 *   1. jobs whose fix the Ustaad has approved ("verified jobs"), as counts;
 *   2. the Ustaad's own replies to earlier questions.
 * Pending and rejected fixes are stored but can never reach an answer.
 */

/** Minimum matching jobs before a group may speak. */
export const MIN_GROUP = 3;

const isFault = (symptomId: string): boolean => getSymptom(symptomId)?.kind !== 'observation';

/**
 * Two symptom lists describe the same fault when they share two symptoms,
 * or one if either side names only one.
 *
 * One tightening, always in the safe direction: at least one shared symptom
 * must be a fault. Two jobs that only share "light chalu hai" are not the
 * same fault.
 */
export function sharesSymptoms(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return false;
  const common = a.filter((s) => b.includes(s));
  const need = a.length === 1 || b.length === 1 ? 1 : 2;
  return common.length >= need && common.some(isFault);
}

export function fixRecordOf(db: DB, job: Job): FixRecord | undefined {
  return job.fixRecordId ? db.fixes.find((f) => f.id === job.fixRecordId) : undefined;
}

export type Verification = 'verified' | 'pending' | 'rejected' | 'none';

/** A job counts as verified knowledge only while its fix is approved by the Ustaad. */
export function verificationOf(db: DB, job: Job): Verification {
  if (job.status !== 'done') return 'none';
  const record = fixRecordOf(db, job);
  if (!record) return 'none';
  return record.status === 'approved' ? 'verified' : record.status;
}

export function verifiedJobs(db: DB): Job[] {
  const approved = new Set(db.fixes.filter((f) => f.status === 'approved').map((f) => f.id));
  return db.jobs.filter((j) => j.status === 'done' && !!j.fix && !!j.fixRecordId && approved.has(j.fixRecordId));
}

/** The usual bill. Jobs done free of charge are not a "usual bill" and are left out. */
export function median(all: number[]): number | undefined {
  const values = all.filter((value) => value > 0);
  if (!values.length) return undefined;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  const m = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(m / 10) * 10;
}

/** Usual bill for a fix on a machine, from verified jobs. Undefined when the shop has none. */
export function usualBill(db: DB, machine: string | undefined, fix: FixKey | undefined): number | undefined {
  if (!machine || !fix) return undefined;
  const amounts = verifiedJobs(db)
    .filter((j) => j.machine === machine && j.fix === fix && typeof j.amount === 'number')
    .map((j) => j.amount as number);
  return median(amounts);
}

function rank(jobs: Job[]): RankedFix[] {
  const groups = new Map<FixKey, { jobs: Job[]; latest: number }>();
  for (const job of jobs) {
    const key = job.fix as FixKey;
    const entry = groups.get(key) ?? { jobs: [], latest: 0 };
    entry.jobs.push(job);
    entry.latest = Math.max(entry.latest, job.doneAt ?? 0);
    groups.set(key, entry);
  }
  return [...groups.entries()]
    .sort((x, y) => y[1].jobs.length - x[1].jobs.length || y[1].latest - x[1].latest)
    .map(([fix, entry]) => ({ fix, count: entry.jobs.length, jobIds: entry.jobs.map((j) => j.id) }));
}

/** The Ustaad's reply that covers this fault, preferring one given for the same brand. */
export function findAnswer(db: DB, query: QuerySlots): Question | undefined {
  if (!query.machine) return undefined;
  const hits = db.questions
    .filter((q) => q.status === 'answered' && q.machine === query.machine && sharesSymptoms(query.symptoms, q.symptoms))
    .sort((x, y) => (y.answer?.at ?? 0) - (x.answer?.at ?? 0));
  return hits.find((q) => !!query.brand && q.brand === query.brand) ?? hits[0];
}

/**
 * Answer a question from the shop's records.
 *
 * Take verified jobs on the same machine that share the symptoms, from the
 * most specific group that has three: the same brand, else the whole machine.
 * Group by fix, count, and name the group. Nothing is estimated.
 */
export function diagnose(db: DB, query: QuerySlots, ruledOut: FixKey[], now: number): Diagnosis {
  const machine = query.machine as string;
  const matches = verifiedJobs(db).filter((j) => j.machine === machine && sharesSymptoms(query.symptoms, j.symptoms));

  let group: Diagnosis['group'] = null;
  let jobs: Job[] = [];
  if (query.brand) {
    const sameBrand = matches.filter((j) => j.brand === query.brand);
    if (sameBrand.length >= MIN_GROUP) {
      group = { kind: 'brand', id: query.brand };
      jobs = sameBrand;
    }
  }
  if (!group && matches.length >= MIN_GROUP) {
    group = { kind: 'machine', id: machine };
    jobs = matches;
  }

  const fixes = rank(jobs);
  const first = fixes.find((f) => !ruledOut.includes(f.fix));
  const firstJobs = first ? jobs.filter((j) => j.fix === first.fix) : [];
  const tipRecord = first
    ? db.fixes.find(
        (f) => f.status === 'approved' && !!f.tip && f.machine === machine && f.fix === first.fix && sharesSymptoms(query.symptoms, f.symptoms),
      )
    : undefined;

  return {
    machine,
    brand: query.brand,
    symptoms: [...query.symptoms],
    group,
    total: jobs.length,
    fixes,
    ruledOut: [...ruledOut],
    usualBill: median(firstJobs.filter((j) => typeof j.amount === 'number').map((j) => j.amount as number)),
    tipFixRecordId: tipRecord?.id,
    answerQuestionId: findAnswer(db, query)?.id,
    at: now,
  };
}

/** The first fix in a diagnosis that the technician has not ruled out. */
export function nextFix(d: Diagnosis): RankedFix | undefined {
  return d.fixes.find((f) => !d.ruledOut.includes(f.fix));
}

/** True when the shop has something verified to say. */
export function hasEvidence(d: Diagnosis): boolean {
  return (!!d.group && !!nextFix(d)) || !!d.answerQuestionId;
}

const STATUS_ORDER = { approved: 0, pending: 1, rejected: 2 } as const;

/**
 * The knowledge record a finished job belongs to: same machine, same fix,
 * same fault. An approved record wins, so a fix the Ustaad already approved
 * for that fault counts at once.
 *
 * The fault has to match. A job logged with no fault is only ever grouped
 * with other no-fault jobs: it is never vouched for by a fix approved for a
 * known fault, and a fix approved without a fault never vouches for one.
 */
export function findFixRecord(db: DB, machine: string, symptoms: string[], fix: FixKey): FixRecord | undefined {
  const sameFault = (record: FixRecord): boolean =>
    symptoms.length === 0 || record.symptoms.length === 0
      ? symptoms.length === 0 && record.symptoms.length === 0
      : sharesSymptoms(symptoms, record.symptoms);
  return db.fixes
    .filter((f) => f.machine === machine && f.fix === fix && sameFault(f))
    .sort((x, y) => STATUS_ORDER[x.status] - STATUS_ORDER[y.status])[0];
}

/** Pending items for an Ustaad, oldest first: new fixes and unanswered questions. */
export type QueueItem =
  | { kind: 'fix'; at: number; record: FixRecord }
  | { kind: 'question'; at: number; question: Question };

/** People who are Ustaads in this shop today. */
export function activeUstaads(db: DB): User[] {
  return db.users.filter((u) => u.role === 'ustaad' && u.active !== false);
}

/**
 * The Ustaad a person's question or new fix on a machine goes to. The Ustaad
 * varies by product, so the order is: the person's own choice for that
 * machine (made at login), the shop's list (set by the owner), the person's
 * general Ustaad, then any Ustaad at all. An Ustaad answers for his own
 * machines himself. Nobody's question or fix is left without someone to go to.
 */
export function ustaadIdFor(db: DB, userId: string | undefined, machine: string | undefined): string | undefined {
  const user = db.users.find((u) => u.id === userId);
  const ustaads = activeUstaads(db);
  const candidates = [
    machine ? user?.ustaadByMachine?.[machine] : undefined,
    machine ? db.shop.ustaadByMachine?.[machine] : undefined,
    user?.ustaadId,
  ];
  for (const id of candidates) {
    if (id && ustaads.some((u) => u.id === id)) return id;
  }
  if (user?.role === 'ustaad') return user.id;
  return ustaads[0]?.id;
}

/**
 * A waiting question is always with the Ustaad who would be asked today. Run
 * after the shop's list, the people or someone's own choices change, so that
 * questions move with the machine exactly as waiting fixes do. Changes the
 * questions in place.
 */
export function followUstaads(db: DB): void {
  for (const question of db.questions) {
    if (question.status !== 'pending') continue;
    const target = ustaadIdFor(db, question.askedBy, question.machine);
    if (target && target !== question.ustaadId) question.ustaadId = target;
  }
}

/**
 * The Setup page is the owner's. A shop with no owner at all (possible in
 * data saved by an early build) leaves it open to whoever is there, so the
 * shop can still be put right.
 */
export function canSetUp(db: DB, user: User): boolean {
  return user.role === 'owner' || !db.users.some((u) => u.role === 'owner' && u.active !== false);
}

/** The Ustaad who decides on a fix: the one for its machine, as seen by whoever logged it. */
export function reviewerOfFix(db: DB, record: FixRecord): string | undefined {
  return ustaadIdFor(db, record.submittedBy, record.machine);
}

/** The Ustaad asked the technician about this fix and no reply has come yet. */
export const awaitingInfo = (record: FixRecord): boolean => record.status === 'pending' && !!record.infoRequest && !record.infoRequest.reply;

/** Worked on one job so far: suggested, waiting for a second job, not for the Ustaad. */
export const isTrial = (record: FixRecord): boolean => !!record.trial && record.status === 'pending' && !record.recheck;
/** A fix whose decision is the Ustaad's: new without a fault, sent back, or one he is reviewing. */
export const awaitsUstaad = (record: FixRecord): boolean => (record.status === 'pending' || !!record.recheck) && !isTrial(record);

export function ustaadQueue(db: DB, ustaadId: string): QueueItem[] {
  const items: QueueItem[] = [];
  for (const record of db.fixes) {
    // New fixes, and decided ones that were sent back for another look.
    if (!awaitsUstaad(record)) continue;
    if (reviewerOfFix(db, record) !== ustaadId) continue;
    // Waiting for the technician's reply to the Ustaad's question: not the Ustaad's turn yet.
    if (awaitingInfo(record)) continue;
    items.push({ kind: 'fix', at: record.recheck?.at ?? record.submittedAt, record });
  }
  for (const question of db.questions) {
    if (question.status === 'pending' && question.ustaadId === ustaadId) {
      items.push({ kind: 'question', at: question.askedAt, question });
    }
  }
  return items.sort((x, y) => x.at - y.at);
}

/** Jobs linked to a knowledge record. */
export function jobsOfFix(db: DB, fixRecordId: string): Job[] {
  return db.jobs.filter((j) => j.fixRecordId === fixRecordId);
}

/**
 * The same diagnosis with more fixes ruled out ("Diode theek hai"). Counts
 * stay exactly as first reported; only the fix in front, its usual bill and
 * its tip move on.
 */
export function withRuledOut(db: DB, d: Diagnosis, ruledOut: FixKey[], now: number): Diagnosis {
  const next: Diagnosis = { ...d, ruledOut: [...ruledOut], at: now };
  const first = nextFix(next);
  const amounts = first
    ? db.jobs.filter((j) => first.jobIds.includes(j.id) && typeof j.amount === 'number').map((j) => j.amount as number)
    : [];
  next.usualBill = median(amounts);
  next.tipFixRecordId = first
    ? db.fixes.find(
        (f) => f.status === 'approved' && !!f.tip && f.machine === d.machine && f.fix === first.fix && sharesSymptoms(d.symptoms, f.symptoms),
      )?.id
    : undefined;
  return next;
}

/* ------------------------------------------------------------------ */
/* The main risk: a fix that was followed but did not work              */
/* ------------------------------------------------------------------ */

/**
 * A job counts when it is logged, not when the machine stays fixed. So
 * repeat visits are counted against each fix, and a fix with this many new
 * ones since the Ustaad last looked goes back to him.
 */
export const RECHECK_AFTER_REPEATS = 2;

export function repeatVisitsOfFix(db: DB, fixRecordId: string): number {
  return jobsOfFix(db, fixRecordId).reduce((sum, job) => sum + (job.repeatVisits ?? 0), 0);
}

/**
 * Send a decided fix back to the Ustaad. Changes `record` in place.
 *
 * The fix keeps its place in answers while he looks: hiding it would push
 * the next fix (often the costlier part) to the front on a handful of jobs.
 * Instead every answer that names it says so aloud, and his "no" removes it.
 */
export function sendForRecheck(db: DB, record: FixRecord, reason: 'repeat_visits' | 'manual', now: number, by?: string): void {
  record.recheck = { reason, repeatVisits: repeatVisitsOfFix(db, record.id), at: now, by };
}

/** After a repeat visit is recorded: does this fix now need another look? Changes `db` in place. */
export function recheckIfRepeated(db: DB, fixRecordId: string | undefined, now: number): boolean {
  const record = fixRecordId ? db.fixes.find((f) => f.id === fixRecordId) : undefined;
  if (!record || record.status !== 'approved' || record.recheck) return false;
  const fresh = repeatVisitsOfFix(db, record.id) - (record.reviewedRepeatVisits ?? 0);
  if (fresh < RECHECK_AFTER_REPEATS) return false;
  sendForRecheck(db, record, 'repeat_visits', now);
  return true;
}

/** The re-check that is open on any of these jobs' fixes, if there is one. */
export function recheckOfJobs(db: DB, jobIds: string[]): FixRecord | undefined {
  const recordIds = new Set(db.jobs.filter((j) => jobIds.includes(j.id)).map((j) => j.fixRecordId));
  return db.fixes.find((f) => recordIds.has(f.id) && f.status === 'approved' && !!f.recheck);
}
