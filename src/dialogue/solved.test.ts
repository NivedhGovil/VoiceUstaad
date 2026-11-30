import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending } from '../domain/types';
import { verifiedJobs } from '../kb/kb';
import { createSeed, IDS } from '../store/seed';
import { technicianTurn } from './technician';

/** A problem solved goes into the records by itself. */

const NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, payload?: Payload, userId: string = IDS.rohan): DB =>
  technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', payload, now: (clock += 1000) });
const last = (db: DB, userId: string = IDS.rohan): Message => db.convos[userId].messages.at(-1) as Message;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const WORKED: Payload = { kind: 'web_worked' };
const FAILED: Payload = { kind: 'web_failed' };
const HEATING = 'LG microwave garam nahi ho raha';

describe('after a shop answer', () => {
  it('offers "Kaam ban gaya / Nahi bana"', () => {
    const db = tech(createSeed(NOW), HEATING);
    expect(last(db).text).toContain('HV diode kharab nikla');
    expect(last(db).choices?.map((c) => c.payload.kind)).toEqual(['web_worked', 'web_failed']);
  });

  it('"Kaam ban gaya" saves the job with the fix it named, verified because the fix is approved', () => {
    const seed = createSeed(NOW);
    const before = seed.jobs.filter((j) => j.status === 'done').length;
    let db = tech(tech(seed, HEATING), 'Kaam ban gaya', WORKED);
    expect(last(db).text).toBe("Record mein daal diya (shop ke record se). Kitna paisa liya? Baad mein bhi daal sakte ho.");
    expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(before + 1);
    const job = db.jobs.find((j) => j.solvedWith === 'shop')!;
    expect(job).toMatchObject({ machine: 'microwave', brand: 'lg', fix: 'replace:hv_diode', technicianId: IDS.rohan, customer: { name: 'Shah' } });
    expect(verifiedJobs(db).some((j) => j.id === job.id)).toBe(true);
    db = tech(db, 'saade teen sau');
    expect(last(db).text).toBe('₹350 record mein jod diya. Bill tayyar hai.');
  });

  it('"Nahi bana" moves on to the next recorded fix', () => {
    const db = tech(tech(createSeed(NOW), HEATING), 'Nahi bana', FAILED);
    expect(last(db).text).toMatch(/magnetron/i);
    expect(db.jobs.filter((j) => j.solvedWith)).toHaveLength(0);
  });

  it('a job line said instead is read back for "yes" as before', () => {
    const db = tech(tech(createSeed(NOW), HEATING), 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
    expect(last(db).text).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
    expect(pending(db)?.kind).toBe('confirm_job');
  });

  it('the owner or an Ustaad solving it is recorded as theirs', () => {
    const db = tech(tech(createSeed(NOW), HEATING, undefined, IDS.owner), 'ho gaya', undefined, IDS.owner);
    expect(db.jobs.find((j) => j.solvedWith === 'shop')?.technicianId).toBe(IDS.owner);
  });
});

describe('after an internet answer that worked', () => {
  it('a line naming another machine is a new job, not the answer', () => {
    let db = tech(createSeed(NOW), 'LG microwave mein light jal rahi hai par plate nahi ghoom rahi');
    db = tech(db, 'Kaam ban gaya', WORKED);
    expect(pending(db)?.kind).toBe('solved_which');
    db = tech(db, 'Voltas AC, gas bhari, 2500 rupaye');
    // Its own job, asked about before anything is saved.
    expect(['confirm_job', 'job_missing']).toContain(pending(db)?.kind);
    expect(db.jobs.some((j) => j.machine === 'ac' && j.solvedWith)).toBe(false);
  });
});
