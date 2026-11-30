import type { DB, Job, OwnerSend, User } from '../domain/types';
import { ustaadIdFor } from '../kb/kb';
import { newId, type Ctx } from './core';
import { sendRequestFor, whatsappNumber } from './send';

/*
 * Every finished job goes to the records (it is a job), to the owner and to the Ustaad of that
 * machine, as news: who did it, the machine, the fault, the fix and the amount. Nobody is asked
 * to approve it; the fix's own trust rule is unchanged. The owner also gets it by WhatsApp: sent
 * by itself when WhatsApp is set up on the server, and otherwise kept with the reason (Key not
 * set, or no number for the owner), never called sent.
 */

const owners = (db: DB): User[] => db.users.filter((u) => u.role === 'owner' && u.active !== false);
const phoneOf = (db: DB, user: User): string | undefined => user.phone || (user.role === 'owner' ? db.shop.phone : undefined);

export function announceJob(ctx: Ctx, job: Job): void {
  const { db, now } = ctx;
  if (job.status !== 'done') return;
  const ustaadId = job.machine ? ustaadIdFor(db, job.technicianId, job.machine) : undefined;
  const to = [...new Set([...owners(db).map((u) => u.id), ...(ustaadId ? [ustaadId] : [])])].filter((id) => id !== job.technicianId);
  db.jobNotices ??= [];
  for (const id of to) {
    if (db.jobNotices.some((n) => n.jobId === job.id && n.to === id)) continue;
    db.jobNotices.push({ id: newId(db, 'jobNotice', 'JN', 3), jobId: job.id, to: id, at: now, seen: false });
  }
  // The record by WhatsApp to each owner (not to an owner who did the job).
  db.outbox ??= [];
  const technician = db.users.find((u) => u.id === job.technicianId);
  for (const owner of owners(db)) {
    if (owner.id === job.technicianId || !technician) continue;
    if (db.outbox.some((o) => o.jobId === job.id && o.to === owner.id)) continue;
    const number = whatsappNumber(phoneOf(db, owner), db);
    const base = { id: newId(db, 'outbox', 'O', 3), jobId: job.id, to: owner.id, at: now, key: `${job.id}-own-${now.toString(36)}` };
    let entry: OwnerSend;
    if (!number) entry = { ...base, status: 'no_phone' };
    else if (!ctx.turn.messaging) entry = { ...base, status: 'not_set_up' };
    else entry = { ...base, status: 'queued', request: sendRequestFor(db, job, technician, owner, number) };
    db.outbox.push(entry);
  }
}

/** A job taken back ("undo"): its news and any send not yet made are taken back too. */
export function withdrawJob(db: DB, jobId: string): void {
  if (db.jobNotices) db.jobNotices = db.jobNotices.filter((n) => n.jobId !== jobId);
  if (db.outbox) db.outbox = db.outbox.filter((o) => o.jobId !== jobId || o.status === 'accepted');
}

/** The jobs told to this person, newest first. */
export const noticesFor = (db: DB, userId: string) => (db.jobNotices ?? []).filter((n) => n.to === userId).sort((a, b) => b.at - a.at);
export const unseenFor = (db: DB, userId: string): number => (db.jobNotices ?? []).filter((n) => n.to === userId && !n.seen).length;
