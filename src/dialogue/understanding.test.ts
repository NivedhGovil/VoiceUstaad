import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message, TechPending } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianTurn } from './technician';

/*
 * Understanding what is meant, not only which words were said: a question about past cases,
 * a check that already failed, a reference to "the second one", a detail about the case, and
 * "what should I check before replacing it" — each answered in the case in hand, which is kept.
 */
const NOW = Date.UTC(2026, 10, 30, 8, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string): DB => technicianTurn(db, { userId: IDS.rohan, text, source: 'mic', now: (clock += 1000) });
const msgs = (db: DB): Message[] => db.convos[IDS.rohan].messages;
const said = (db: DB): string => (msgs(db).at(-1) as Message).text;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const start = () => {
  setDeviceLang('en');
  return createSeed(NOW);
};

describe('several things in one line', () => {
  afterEach(() => setDeviceLang(undefined));

  it('"Have we seen this before? The washing machine is making a strange noise. I checked the motor, but that didn\'t solve it."', () => {
    const db = tech(start(), "Have we seen this problem before? The washing machine is making a strange noise. I checked the motor, but that didn't solve it.");
    const replies = msgs(db).slice(-2).map((m) => m.text);
    // The question about past cases is answered from the shop's records: there are none.
    expect(replies[0]).toBe("No. This shop's records have no washing machine job for making noise yet.");
    // Then the checks, without the motor, which is kept as already checked. Not a finished job.
    expect(replies[1]).toMatch(/^Washing machine, making noise\./);
    expect(replies[1]).not.toMatch(/\d\) Motor/);
    expect(pending(db)).toMatchObject({ kind: 'guide', ruledOut: expect.arrayContaining(['replace:motor']) });
    expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(createSeed(NOW).jobs.filter((j) => j.status === 'done').length);
  });

  it('"Have we seen this before?" after an answer: real counts from the jobs, and the case carries on', () => {
    let db = tech(start(), 'LG microwave not heating');
    db = tech(db, 'have we seen this before?');
    expect(said(db)).toBe('Yes. This shop has 11 LG microwave jobs for not heating: replaced HV diode (9), replaced magnetron (2). No customer came back.');
    expect(pending(db)?.kind).toBe('diag_check');
    expect(msgs(db).at(-1)?.choices?.length).toBeGreaterThan(0);
  });

  it('in Hindi words too: "pehle bhi aaya hai kya?"', () => {
    setDeviceLang('hinglish');
    let db = tech(createSeed(NOW), 'LG microwave garam nahi ho raha');
    db = tech(db, 'aisa pehle bhi aaya hai kya?');
    expect(said(db)).toMatch(/^Haan\. Is dukaan mein LG microwave garam nahi ho raha ke 11 job hue: HV diode badla \(9\), magnetron badla \(2\)\./);
  });
});

describe('follow-ups in the guide', () => {
  afterEach(() => setDeviceLang(undefined));

  it('"Can you explain the second possibility?" gives that step on its own', () => {
    let db = tech(start(), 'washing machine making noise');
    db = tech(db, 'Can you explain the second possibility?');
    expect(said(db)).toMatch(/^2\) Shock absorber: .* Tell me what you find\.$/);
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 1 });
  });

  it('"I already checked the power supply" rules it out and moves on', () => {
    let db = tech(start(), 'TV has blank screen');
    db = tech(db, 'I already checked the power supply.');
    expect(pending(db)).toMatchObject({ kind: 'guide', ruledOut: expect.arrayContaining(['replace:power_board']) });
    expect(said(db)).not.toMatch(/Okay, try it/);
  });

  it('"The customer says the screen worked yesterday" is kept with the case, and the next check is said', () => {
    let db = tech(start(), 'TV has blank screen');
    db = tech(db, 'The customer says the screen worked yesterday.');
    expect(said(db)).toMatch(/^Noted with this job\. Next, check: 1\) Backlight/);
    expect((pending(db) as { statement: string }).statement).toContain('the screen worked yesterday');
  });

  it('"TV has no display" is its no-picture fault: the guide, not the Ustaad offer', () => {
    const db = tech(start(), 'TV has no display');
    expect(pending(db)).toMatchObject({ kind: 'guide', query: { machine: 'tv', symptoms: ['no_picture'] } });
  });

  it('"The display is damaged. What should I check before replacing it?" — the cheaper causes first, never a job', () => {
    let db = tech(start(), 'TV has no display');
    db = tech(db, 'The display is damaged. What should I check before replacing it?');
    expect(said(db)).toMatch(/^Before replacing the display panel, check these: 1\) Backlight: .* 2\) Power board: .* Display panel: /);
    expect(pending(db)?.kind).not.toBe('job_missing');
  });

  it('"not the bearing" rules the bearing out', () => {
    let db = tech(start(), 'washing machine making noise');
    db = tech(db, 'not the bearing');
    expect(pending(db)).toMatchObject({ kind: 'guide', ruledOut: expect.arrayContaining(['replace:bearing']) });
  });
});

describe('the reported microwave conversation', () => {
  afterEach(() => setDeviceLang(undefined));

  it('help asked with parts already tried, then "don\'t know" the fault: advice, never a bill or an invented machine', () => {
    let db = tech(start(), 'the microwave is broken Magnetron the HV diode the inductor and restarted it but it is still not working what should I do');
    expect(said(db)).not.toMatch(/What did you replace or repair/);
    db = tech(db, "Don't know");
    expect(said(db)).toMatch(/My guess: not heating/);
    db = tech(db, "Don't know");
    // Went by the likeliest fault, with the diode and the magnetron already ruled out.
    expect(said(db)).not.toMatch(/Yes or no\?$|HP desktop|₹350/);
    expect(said(db)).not.toMatch(/\d\) (HV diode|Magnetron):/);
    expect(db.convos[IDS.rohan].pending?.kind).not.toMatch(/confirm_job|job_missing/);
  });
});
