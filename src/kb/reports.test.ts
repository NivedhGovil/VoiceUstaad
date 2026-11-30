import { describe, expect, it } from 'vitest';
import type { DB, Payload } from '../domain/types';
import { technicianEnter, technicianTurn } from '../dialogue/technician';
import { pastGuide } from '../dialogue/testkit';
import { ustaadEnter, ustaadTurn } from '../dialogue/ustaad';
import { createSeed, IDS } from '../store/seed';
import { helpDirection, helpTrend, middle, teamReport, techReport, ustaadReport, type HelpWeek } from './stats';

/*
 * The owner's reports: each person's jobs, bills and the help they needed from
 * the Ustaad, how fast he answered, how long from asking to fixed, the rounds
 * of back and forth, and whether the help needed is going down. All counted
 * from the records; nothing estimated.
 */
const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
const MIN = 60_000;
let clock = NOW;
const tech = (db: DB, text: string, payload?: Payload, at = (clock += 1000)): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', payload, now: at });
const ust = (db: DB, text: string, at = (clock += 1000)): DB => ustaadTurn(db, { userId: IDS.ramesh, text, source: 'typed', now: at });

describe('the owner\'s reports', () => {
  it('one problem sent to the Ustaad, answered after 30 minutes, fixed 15 minutes later: every figure follows', () => {
    clock = NOW;
    const asked = NOW;
    let db = pastGuide(tech(createSeed(NOW - 200 * 24 * 3600_000), 'IFB microwave mein sparking', undefined, asked), IDS.rohan, () => (clock += 1000));
    db = tech(db, 'yes');
    const question = db.questions.at(-1)!;
    // Rameshbhai answers 30 minutes after it was asked (after the seeded fix waiting before it).
    clock = question.askedAt + 30 * MIN - 2000;
    db = ustaadEnter(db, IDS.ramesh, clock);
    db = ust(ust(db, 'yes', clock), 'next', clock);
    db = ust(ust(db, 'Mica sheet jal gayi hogi, badal do', question.askedAt + 30 * MIN), 'yes', question.askedAt + 30 * MIN);
    db = technicianEnter(db, IDS.rohan, question.askedAt + 31 * MIN);
    db = tech(db, 'Kaam ban gaya', { kind: 'web_worked' }, question.askedAt + 45 * MIN);
    db = tech(db, '300', undefined, question.askedAt + 46 * MIN);

    const rohan = db.users.find((u) => u.id === IDS.rohan)!;
    const r = techReport(db, rohan, NOW - 1);
    expect(r.asked).toBe(1);
    expect(r.answered).toBe(1);
    expect(r.solvedByUstaad).toBe(1);
    expect(r.done).toBe(1);
    expect(r.billed).toBe(300);
    expect(r.waitMs).toBe(30 * MIN);
    expect(r.resolveMs).toBe(45 * MIN);
    expect(r.rounds).toBe(1);
    // 1 question for 1 job done (and nothing still waiting): 100% of this person's problems.
    expect(r.share).toBe(1);
    // The job knows which question solved it.
    expect(db.jobs.find((j) => j.solvedWith === 'ustaad')?.questionId).toBe(question.id);

    const ramesh = ustaadReport(db, NOW - 1, Infinity, question.askedAt + 50 * MIN).find((u) => u.user.id === IDS.ramesh)!;
    expect(ramesh.answered).toBe(1);
    expect(ramesh.responseMs).toBe(30 * MIN);
    expect(ramesh.waiting).toBe(0);
    expect(teamReport(db, NOW - 1).find((x) => x.user.id === IDS.rohan)?.done).toBe(1);
  });

  it('a question still waiting counts as sent, and its age shows for the Ustaad', () => {
    clock = NOW;
    let db = pastGuide(tech(createSeed(NOW), 'IFB microwave mein sparking', undefined, NOW), IDS.rohan, () => (clock += 1000));
    db = tech(db, 'yes');
    const rohan = db.users.find((u) => u.id === IDS.rohan)!;
    const r = techReport(db, rohan, NOW - 1);
    expect(r).toMatchObject({ asked: 1, answered: 0, done: 0, share: 1 });
    expect(r.waitMs).toBeUndefined();
    const ramesh = ustaadReport(db, NOW - 1, Infinity, NOW + 3600_000).find((u) => u.user.id === IDS.ramesh)!;
    expect(ramesh.waiting).toBe(1);
    expect(ramesh.oldestWaitingAt).toBe(db.questions.at(-1)!.askedAt);
  });

  it('the seeded demo shop: bills add up to the jobs, and no help is invented', () => {
    const db = createSeed(NOW);
    const report = teamReport(db);
    expect(report.reduce((sum, r) => sum + r.billed, 0)).toBe(db.jobs.filter((j) => j.status === 'done').reduce((sum, j) => sum + (j.amount ?? 0), 0));
    expect(report.every((r) => r.asked === 0 && r.solvedByUstaad === 0 && r.waitMs === undefined)).toBe(true);
    expect(helpTrend(db, 8, NOW)).toHaveLength(8);
  });

  it('the trend is said only with enough work behind it, and in the right direction', () => {
    const week = (done: number, asked: number): HelpWeek => ({ start: 0, done, asked, share: done + asked ? asked / (done + asked) : undefined });
    expect(helpDirection([week(1, 1), week(0, 0), week(1, 0), week(0, 1)])).toBe('unknown');
    expect(helpDirection([week(5, 5), week(5, 5), week(9, 1), week(9, 1)])).toBe('down');
    expect(helpDirection([week(9, 1), week(9, 1), week(5, 5), week(5, 5)])).toBe('up');
    expect(helpDirection([week(8, 2), week(8, 2), week(8, 2), week(8, 2)])).toBe('flat');
    expect(middle([5, 1, 3])).toBe(3);
    expect(middle([])).toBeUndefined();
  });
});
