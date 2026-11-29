import { describe, expect, it } from 'vitest';
import { technicianTurn } from '../dialogue/technician';
import type { DB } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { verificationOf } from './kb';
import { pastGuide } from '../dialogue/testkit';
import {
  answerStats, customersOf, jobStats, knowledgeGaps, knowledgeStats, leaderboard, pendingPayments, periodStart, technicianStats, topFaults,
} from './stats';

const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);
// Through the guided troubleshooting to the Ustaad offer (testkit.ts).
const ask = (db: DB, text: string, userId = IDS.rohan): DB => pastGuide(technicianTurn(db, { userId, text, source: 'typed', now: tick() }), userId, tick);

describe('every figure comes from the records, and they agree', () => {
  const db = createSeed(NOW);
  const s = jobStats(db);

  it('jobs: open + done = all; verified + pending + rejected + nothing-to-verify = done', () => {
    expect(s.total).toBe(db.jobs.length);
    expect(s.open + s.done).toBe(s.total);
    expect(s.verified + s.pending + s.rejected + s.unverifiable).toBe(s.done);
    expect(s.verified).toBe(db.jobs.filter((j) => j.status === 'done' && verificationOf(db, j) === 'verified').length);
  });

  it('money: billed is the sum of amounts; received + due + unrecorded cover every amount', () => {
    const done = db.jobs.filter((j) => j.status === 'done' && typeof j.amount === 'number');
    expect(s.billed).toBe(done.reduce((sum, j) => sum + (j.amount as number), 0));
    const unrecorded = done.filter((j) => !j.payment).reduce((sum, j) => sum + (j.amount as number), 0);
    expect(s.received + s.due + unrecorded).toBe(s.billed);
    expect(pendingPayments(db).reduce((sum, j) => sum + (j.amount ?? 0), 0)).toBe(s.due);
  });

  it('per technician: the totals add up to the shop\'s', () => {
    const board = leaderboard(db);
    expect(board.reduce((sum, t) => sum + t.done, 0)).toBe(s.done);
    expect(board.reduce((sum, t) => sum + t.verified, 0)).toBe(s.verified);
    for (let i = 1; i < board.length; i++) expect(board[i - 1].done).toBeGreaterThanOrEqual(board[i].done);
  });

  it('a filtered set gives figures for that set only', () => {
    const lg = db.jobs.filter((j) => j.brand === 'lg' && j.machine === 'microwave');
    const f = jobStats(db, lg);
    expect(f.total).toBe(lg.length);
    expect(f.done + f.open).toBe(lg.length);
  });

  it('customers are only those jobs name; nobody is invented', () => {
    const named = db.jobs.filter((j) => j.customer?.name);
    const customers = customersOf(db);
    expect(customers.reduce((sum, c) => sum + c.jobs.length, 0)).toBe(named.length);
    expect(customers.length).toBeLessThanOrEqual(named.length);
  });

  it('knowledge counts match the fix records and questions', () => {
    const k = knowledgeStats(db);
    expect(k.approved + k.pending + k.rejected).toBe(db.fixes.length);
    expect(k.questionsPending + k.questionsAnswered).toBe(db.questions.length);
  });

  it('the most common faults are counted from done jobs', () => {
    const [first] = topFaults(db, 1);
    const same = db.jobs.filter((j) => j.status === 'done' && j.machine === first.machine && j.symptoms.includes(first.symptom));
    expect(first.count).toBe(same.length);
  });
});

describe('figures move with the records', () => {
  it('a job logged by voice counts at once, for the shop and for the technician', () => {
    let db = createSeed(NOW);
    const before = jobStats(db);
    const rohanBefore = technicianStats(db, db.users.find((u) => u.id === IDS.rohan)!);
    db = ask(db, 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
    db = ask(db, 'yes');
    const after = jobStats(db);
    expect(after.done).toBe(before.done + 1);
    expect(after.open).toBe(before.open - 1);
    expect(after.billed).toBe(before.billed + 350);
    expect(technicianStats(db, db.users.find((u) => u.id === IDS.rohan)!).done).toBe(rohanBefore.done + 1);
  });

  it('answers are logged by source, and a fault with no record becomes a knowledge gap until it is answered', () => {
    let db = createSeed(NOW);
    expect(answerStats(db).total).toBe(0);
    db = ask(db, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    expect(answerStats(db)).toMatchObject({ total: 1, fromShop: 1, noRecord: 0 });
    db = ask(db, 'IFB microwave mein sparking');
    expect(answerStats(db)).toMatchObject({ total: 2, fromShop: 1, noRecord: 1 });
    const gaps = knowledgeGaps(db);
    expect(gaps.some((g) => g.machine === 'microwave' && g.symptoms.includes('sparking'))).toBe(true);
    db = ask(db, 'yes');
    expect(answerStats(db).escalated).toBe(db.questions.length);
    expect(knowledgeGaps(db).find((g) => g.symptoms.includes('sparking'))?.waiting).toBe(true);
  });

  it('periods start at midnight, Monday and the 1st', () => {
    const d = new Date(2026, 10, 26, 15, 30); // a Thursday
    expect(new Date(periodStart('today', d.getTime())).getHours()).toBe(0);
    expect(new Date(periodStart('week', d.getTime())).getDay()).toBe(1);
    expect(new Date(periodStart('month', d.getTime())).getDate()).toBe(1);
    expect(periodStart('all', d.getTime())).toBe(0);
  });
});

describe('the knowledge map is the records, read as relationships', () => {
  it('counts every verified job once per machine, never counts a rejected fix, and shows waiting ones apart', async () => {
    const { knowledgeMap, partsMap } = await import('./map');
    const db = createSeed(NOW);
    const map = knowledgeMap(db);
    const verified = db.jobs.filter((j) => j.status === 'done' && j.machine && j.fix && verificationOf(db, j) === 'verified');
    expect(map.reduce((sum, m) => sum + m.verified, 0)).toBe(verified.length);
    const pending = db.jobs.filter((j) => j.status === 'done' && j.machine && j.fix && verificationOf(db, j) === 'pending');
    expect(map.reduce((sum, m) => sum + m.pending, 0)).toBe(pending.length);
    // LG and other microwaves that light up but do not heat: the brief's fifteen, by fix.
    const microwave = map.find((m) => m.machine === 'microwave')!;
    const notHeating = microwave.faults.find((f) => f.symptom === 'not_heating')!;
    expect(notHeating.fixes[0]).toMatchObject({ fix: 'replace:hv_diode' });
    expect(notHeating.fixes[0].verified).toBeGreaterThanOrEqual(12);
    // Each fix lists who did the jobs and who approved it.
    expect(notHeating.fixes[0].technicians.length).toBeGreaterThan(0);
    // Read from the other end, the same totals.
    const parts = partsMap(db);
    expect(parts.find((p) => p.part === 'hv_diode')!.verified).toBe(
      microwave.faults.flatMap((f) => f.fixes).filter((x) => x.part === 'hv_diode').reduce((sum, x) => sum + x.verified, 0),
    );
  });

  it('a new shop has an empty map', async () => {
    const { knowledgeMap } = await import('./map');
    const { newShop } = await import('../store/newShop');
    const db = newShop({ name: 'X', ownerName: 'Y', city: 'Z', trade: 'electronics', lang: 'en', currency: 'INR' }, { name: 'U', lang: 'en' }, [{ name: 'T', lang: 'en' }], NOW);
    expect(knowledgeMap(db)).toEqual([]);
  });
});
