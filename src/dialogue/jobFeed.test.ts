import { afterEach, describe, expect, it } from 'vitest';
import type { DB } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { noticesFor, unseenFor } from './jobFeed';
import { technicianTurn, undoLastJob } from './technician';

/* Every finished job goes to the records, to the owner and to the machine's Ustaad; the owner also by WhatsApp. */
const NOW = Date.UTC(2026, 10, 30, 11, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, userId: string = IDS.rohan, messaging = false): DB => technicianTurn(db, { userId, text, source: 'typed', now: (clock += 1000), messaging });
const JOB = 'LG microwave, heating issue, HV diode badla, 350 rupaye.';

describe('a finished job reaches the owner and the Ustaad', () => {
  afterEach(() => setDeviceLang(undefined));

  it('as news to both (no approval asked), and in the records', () => {
    setDeviceLang('hinglish');
    const db = tech(tech(createSeed(NOW), JOB), 'yes');
    const job = db.jobs.at(-1);
    expect(job?.status).toBe('done');
    expect(noticesFor(db, IDS.owner).map((n) => n.jobId)).toEqual([job?.id]);
    expect(noticesFor(db, IDS.ramesh).map((n) => n.jobId)).toEqual([job?.id]);
    expect(unseenFor(db, IDS.owner)).toBe(1);
    // Not to the technician who did it, and not to the fridge Ustaad.
    expect(noticesFor(db, IDS.rohan)).toHaveLength(0);
    expect(noticesFor(db, IDS.mukesh)).toHaveLength(0);
  });

  it('the fridge job goes to the fridge Ustaad', () => {
    setDeviceLang('hinglish');
    const db = tech(tech(createSeed(NOW), 'Samsung fridge thanda nahi kar raha, gas bhari, 2500 rupaye'), 'yes');
    expect(noticesFor(db, IDS.mukesh)).toHaveLength(1);
    expect(noticesFor(db, IDS.ramesh)).toHaveLength(0);
  });

  it('the owner by WhatsApp: "Key not set" kept when WhatsApp is not set up, never called sent', () => {
    setDeviceLang('hinglish');
    const before = createSeed(NOW);
    before.users.find((u) => u.id === IDS.owner)!.phone = '9876543210';
    const db = tech(tech(before, JOB), 'yes');
    expect(db.outbox).toEqual([expect.objectContaining({ to: IDS.owner, status: 'not_set_up' })]);
    expect(db.jobs.at(-1)?.sent).toBeUndefined();
  });

  it('with WhatsApp set up, the record waits to go to the owner\'s number, by itself', () => {
    setDeviceLang('hinglish');
    const before = createSeed(NOW);
    before.users.find((u) => u.id === IDS.owner)!.phone = '9876543210';
    const db = tech(tech(before, JOB, IDS.rohan, true), 'yes', IDS.rohan, true);
    const entry = db.outbox?.[0];
    expect(entry).toMatchObject({ to: IDS.owner, status: 'queued', request: { to: '919876543210' } });
    expect(entry?.request?.text).toMatch(/Rohan/);
  });

  it('with no number for the owner, that is what is kept', () => {
    setDeviceLang('hinglish');
    const db = tech(tech(createSeed(NOW), JOB, IDS.rohan, true), 'yes', IDS.rohan, true);
    expect(db.outbox?.[0]).toMatchObject({ status: 'no_phone' });
  });

  it('a job taken back (undo) takes its news back too', () => {
    setDeviceLang('hinglish');
    let db = tech(tech(createSeed(NOW), JOB), 'yes');
    db = undoLastJob(db, IDS.rohan, (clock += 1000));
    expect(noticesFor(db, IDS.owner)).toHaveLength(0);
    expect(noticesFor(db, IDS.ramesh)).toHaveLength(0);
  });

  it('a job solved from an answer ("Kaam ban gaya") is announced too', () => {
    setDeviceLang('hinglish');
    let db = tech(createSeed(NOW), 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    db = technicianTurn(db, { userId: IDS.rohan, text: 'Kaam ban gaya', source: 'tap', payload: { kind: 'web_worked' }, now: (clock += 1000) });
    const job = db.jobs.at(-1);
    expect(job?.status).toBe('done');
    expect(noticesFor(db, IDS.owner)[0]?.jobId).toBe(job?.id);
  });

  it('the owner doing a job himself is not told about it', () => {
    setDeviceLang('hinglish');
    const db = tech(tech(createSeed(NOW), JOB, IDS.owner), 'yes', IDS.owner);
    expect(noticesFor(db, IDS.owner)).toHaveLength(0);
    expect(noticesFor(db, IDS.ramesh)).toHaveLength(1);
  });
});
