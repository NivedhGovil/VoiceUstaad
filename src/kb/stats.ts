import type { AnswerEvent, Customer, DB, Job, MachineId, SymptomId, User } from '../domain/types';
import { verificationOf } from './kb';

/**
 * Every figure the app shows, computed here and nowhere else.
 *
 * Each function reads the shop's own collections (jobs, fixes, questions,
 * the answer log) and nothing else: there are no stored counters to drift
 * out of step, so an edit, a deletion or a filter changes every figure that
 * depends on it. Screens pass in the records they are showing (already
 * filtered) where a figure should follow the filter.
 */

export type Period = 'today' | 'week' | 'month' | 'all';

const DAY = 24 * 60 * 60 * 1000;

/** Start of a period, in local time: today from midnight, this week from Monday, this month from the 1st. */
export function periodStart(period: Period, now: number): number {
  if (period === 'all') return 0;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (period === 'month') d.setDate(1);
  return d.getTime();
}

export const isDone = (job: Job): boolean => job.status === 'done';
/** When a job counts in a period: when it was finished, or opened if it is still open. */
export const jobTime = (job: Job): number => job.doneAt ?? job.openedAt;

export interface JobStats {
  /** All jobs in the set, open and done. */
  total: number;
  done: number;
  open: number;
  /** Done jobs whose fix the Ustaad has approved for that fault. */
  verified: number;
  /** Done jobs whose fix is waiting for the Ustaad. */
  pending: number;
  rejected: number;
  /** Done jobs with no fix to verify. */
  unverifiable: number;
  /** Sum of amounts on done jobs that have one. */
  billed: number;
  /** Amount still owed: done jobs marked as due. */
  due: number;
  /** Amount received: done jobs paid in cash or UPI. */
  received: number;
  /** Done jobs with an amount but no payment recorded. */
  paymentUnrecorded: number;
  withAmount: number;
  warranties: number;
  /** Jobs logged in the app (not part of the demo's sample history). */
  logged: number;
  /** Of those, logged by voice (microphone or dictation). */
  byVoice: number;
  repeatVisits: number;
}

export function jobStats(db: DB, jobs: Job[] = db.jobs): JobStats {
  const s: JobStats = {
    total: jobs.length, done: 0, open: 0, verified: 0, pending: 0, rejected: 0, unverifiable: 0,
    billed: 0, due: 0, received: 0, paymentUnrecorded: 0, withAmount: 0, warranties: 0, logged: 0, byVoice: 0, repeatVisits: 0,
  };
  for (const job of jobs) {
    if (!isDone(job)) {
      s.open++;
      continue;
    }
    s.done++;
    const v = verificationOf(db, job);
    if (v === 'verified') s.verified++;
    else if (v === 'pending') s.pending++;
    else if (v === 'rejected') s.rejected++;
    else s.unverifiable++;
    if (typeof job.amount === 'number') {
      s.withAmount++;
      s.billed += job.amount;
      if (job.payment === 'due') s.due += job.amount;
      else if (job.payment === 'cash' || job.payment === 'upi') s.received += job.amount;
      else s.paymentUnrecorded++;
    }
    if ((job.warrantyMonths ?? 0) > 0) s.warranties++;
    if (job.source && job.source !== 'seed') {
      s.logged++;
      if (job.source === 'mic' || job.source === 'dictation') s.byVoice++;
    }
    s.repeatVisits += job.repeatVisits ?? 0;
  }
  return s;
}

export const jobsSince = (db: DB, since: number): Job[] => db.jobs.filter((job) => jobTime(job) >= since);

export interface KnowledgeStats {
  approved: number;
  pending: number;
  rejected: number;
  /** Approved fixes that came from the shop's own logged jobs or the Ustaad's answers, not the demo seed. */
  approvedByShop: number;
  questionsPending: number;
  questionsAnswered: number;
}

export function knowledgeStats(db: DB): KnowledgeStats {
  return {
    approved: db.fixes.filter((f) => f.status === 'approved').length,
    pending: db.fixes.filter((f) => f.status === 'pending').length,
    rejected: db.fixes.filter((f) => f.status === 'rejected').length,
    approvedByShop: db.fixes.filter((f) => f.status === 'approved' && f.origin !== 'seed').length,
    questionsPending: db.questions.filter((q) => q.status === 'pending').length,
    questionsAnswered: db.questions.filter((q) => q.status === 'answered').length,
  };
}

export interface AnswerStats {
  /** Fault questions the app answered, by where the answer came from. */
  total: number;
  fromShop: number;
  fromUstaad: number;
  fromInternet: number;
  noRecord: number;
  /** Questions actually sent to an Ustaad. */
  escalated: number;
  /** When the answer log starts (null if empty). */
  since: number | null;
}

export function answerStats(db: DB, since = 0): AnswerStats {
  const log = (db.answers ?? []).filter((a) => a.at >= since);
  const count = (source: AnswerEvent['source']) => log.filter((a) => a.source === source).length;
  return {
    total: log.length,
    fromShop: count('shop'),
    fromUstaad: count('ustaad'),
    fromInternet: count('internet'),
    noRecord: count('none'),
    escalated: db.questions.filter((q) => q.askedAt >= since).length,
    since: log.length ? log[0].at : null,
  };
}

export interface TechnicianStats {
  user: User;
  done: number;
  verified: number;
  pending: number;
  open: number;
  questions: number;
  billed: number;
}

export function technicianStats(db: DB, user: User, since = 0): TechnicianStats {
  const mine = db.jobs.filter((job) => job.technicianId === user.id && jobTime(job) >= since);
  const s = jobStats(db, mine);
  return {
    user,
    done: s.done,
    verified: s.verified,
    pending: s.pending,
    open: s.open,
    questions: db.questions.filter((q) => q.askedBy === user.id && q.askedAt >= since).length,
    billed: s.billed,
  };
}

/** People who do jobs (technicians, and the owner if they log any), most jobs done first. */
export function leaderboard(db: DB, since = 0): TechnicianStats[] {
  return db.users
    .filter((u) => u.role === 'technician' || db.jobs.some((j) => j.technicianId === u.id))
    .map((u) => technicianStats(db, u, since))
    .filter((s) => s.user.active !== false || s.done > 0)
    .sort((a, b) => b.done - a.done || b.verified - a.verified || a.user.name.localeCompare(b.user.name));
}

export interface FaultCount {
  machine: MachineId;
  symptom: SymptomId;
  /** Done jobs with this machine and fault. */
  count: number;
  verified: number;
}

/** The faults the shop meets most, from its done jobs. */
export function topFaults(db: DB, limit = 5, since = 0): FaultCount[] {
  const map = new Map<string, FaultCount>();
  for (const job of db.jobs) {
    if (!isDone(job) || !job.machine || jobTime(job) < since) continue;
    for (const symptom of job.symptoms) {
      const key = `${job.machine}|${symptom}`;
      const entry = map.get(key) ?? { machine: job.machine, symptom, count: 0, verified: 0 };
      entry.count++;
      if (verificationOf(db, job) === 'verified') entry.verified++;
      map.set(key, entry);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.verified - a.verified).slice(0, limit);
}

export interface Gap {
  machine: MachineId;
  symptoms: SymptomId[];
  /** Times technicians asked and the shop had nothing verified. */
  asked: number;
  lastAt: number;
  /** A question on it is with an Ustaad now. */
  waiting: boolean;
}

/**
 * Knowledge gaps: faults technicians asked about where the shop had no
 * verified answer, most asked first. Taken from the answer log and from
 * questions sent to the Ustaad.
 */
export function knowledgeGaps(db: DB, limit = 6): Gap[] {
  const map = new Map<string, Gap>();
  const add = (machine: string, symptoms: string[], at: number, waiting: boolean) => {
    const key = `${machine}|${[...symptoms].sort().join(',')}`;
    const gap = map.get(key) ?? { machine, symptoms: [...symptoms], asked: 0, lastAt: 0, waiting: false };
    gap.asked++;
    gap.lastAt = Math.max(gap.lastAt, at);
    gap.waiting ||= waiting;
    map.set(key, gap);
  };
  for (const a of db.answers ?? []) {
    if (a.source === 'none' || a.source === 'internet') add(a.machine, a.symptoms, a.at, false);
  }
  for (const q of db.questions) {
    const key = `${q.machine}|${[...q.symptoms].sort().join(',')}`;
    if (q.status === 'answered' && !map.has(key)) continue;
    if (map.has(key)) {
      const gap = map.get(key) as Gap;
      gap.waiting ||= q.status === 'pending';
      gap.lastAt = Math.max(gap.lastAt, q.askedAt);
    } else add(q.machine, q.symptoms, q.askedAt, q.status === 'pending');
  }
  // A gap the Ustaad has since answered, or that now has an approved fix, is closed.
  const closed = (g: Gap) =>
    db.questions.some((q) => q.status === 'answered' && q.machine === g.machine && q.symptoms.some((s) => g.symptoms.includes(s))) ||
    db.fixes.some((f) => f.status === 'approved' && f.machine === g.machine && f.symptoms.some((s) => g.symptoms.includes(s)));
  return [...map.values()]
    .filter((g) => !closed(g))
    .sort((a, b) => b.asked - a.asked || b.lastAt - a.lastAt)
    .slice(0, limit);
}

/** The faults technicians ask the Ustaad about most. */
export function frequentQuestions(db: DB, limit = 5): Array<{ machine: MachineId; symptoms: SymptomId[]; count: number; lastAt: number }> {
  const map = new Map<string, { machine: MachineId; symptoms: SymptomId[]; count: number; lastAt: number }>();
  for (const q of db.questions) {
    const key = `${q.machine}|${[...q.symptoms].sort().join(',')}`;
    const entry = map.get(key) ?? { machine: q.machine, symptoms: [...q.symptoms], count: 0, lastAt: 0 };
    entry.count++;
    entry.lastAt = Math.max(entry.lastAt, q.askedAt);
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt).slice(0, limit);
}

export interface CustomerSummary {
  key: string;
  customer: Customer;
  jobs: Job[];
  done: number;
  open: number;
  billed: number;
  due: number;
  lastAt: number;
  machines: MachineId[];
}

/** A customer is the same person when the phone matches, else the same name and area. */
const customerKey = (c: Customer): string =>
  c.phone ? `p:${c.phone.replace(/\D/g, '').slice(-10)}` : `n:${c.title ?? ''}|${c.name.trim().toLowerCase()}|${(c.area ?? '').trim().toLowerCase()}`;

/** Customers, from the jobs that name one. None is invented: a job with no customer is not counted. */
export function customersOf(db: DB, jobs: Job[] = db.jobs): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();
  for (const job of jobs) {
    if (!job.customer?.name) continue;
    const key = customerKey(job.customer);
    const entry = map.get(key) ?? { key, customer: job.customer, jobs: [], done: 0, open: 0, billed: 0, due: 0, lastAt: 0, machines: [] };
    entry.jobs.push(job);
    if (isDone(job)) entry.done++;
    else entry.open++;
    if (isDone(job) && typeof job.amount === 'number') {
      entry.billed += job.amount;
      if (job.payment === 'due') entry.due += job.amount;
    }
    entry.lastAt = Math.max(entry.lastAt, jobTime(job));
    if (job.machine && !entry.machines.includes(job.machine)) entry.machines.push(job.machine);
    if (!entry.customer.phone && job.customer.phone) entry.customer = job.customer;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
}

/** Done jobs whose payment is still owed, newest first. */
export const pendingPayments = (db: DB): Job[] =>
  db.jobs.filter((job) => isDone(job) && job.payment === 'due').sort((a, b) => jobTime(b) - jobTime(a));

export const DAY_MS = DAY;
