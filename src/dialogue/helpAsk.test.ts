import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message, TechPending } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianTurn } from './technician';

/*
 * "The microwave is broken. Magnetron, the HV diode, the inductor, restarted, but it is
 * still not working. What should I do?" is a request for help with parts already
 * checked, never a finished job ("What did you replace or repair?" asked again and again).
 */
const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string): DB => technicianTurn(db, { userId: IDS.rohan, text, source: 'mic', now: (clock += 1000) });
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;

describe('a request for help is understood as one', () => {
  afterEach(() => setDeviceLang(undefined));
  const LINE = 'the microwave is broken Magnetron the HV diode the inductor and restarted but it is still not working what should I do';

  it('the reported line: no "What did you replace or repair?", and what was checked is kept', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), LINE);
    expect(last(db).text).not.toMatch(/What did you replace or repair/);
    expect(pending(db)?.kind).not.toBe('job_missing');
    const q = (pending(db) as { query?: { machine?: string; checked?: string[] } }).query;
    expect(q?.machine).toBe('microwave');
    expect(q?.checked).toEqual(expect.arrayContaining(['magnetron', 'hv_diode']));
  });

  it('once the fault is known, the parts already checked are not suggested again', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), LINE);
    db = tech(db, 'not heating');
    const d = db.convos[IDS.rohan].lastDiagnosis;
    expect(d?.ruledOut).toEqual(expect.arrayContaining(['replace:hv_diode', 'replace:magnetron']));
    // The next things to check are others (the HV capacitor, the HV fuse…), not what he already did.
    expect(last(db).text).not.toMatch(/\d\) (HV diode|Magnetron):/);
  });

  for (const line of ['HV diode badla, ab kya karun', 'replaced the fuse, what should I do now', 'magnetron check kiya phir bhi nahi chala']) {
    it(`"${line}" is not saved as a finished job`, () => {
      setDeviceLang('en');
      const db = tech(createSeed(NOW), `LG microwave not heating. ${line}`);
      expect(last(db).text).not.toMatch(/What did you replace or repair|Yes or no\?$/);
      expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(createSeed(NOW).jobs.filter((j) => j.status === 'done').length);
    });
  }

  it('"HD diode" (speech for HV diode) is the HV diode', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'LG microwave not heating, replaced the HD diode, 350 rupees');
    expect(pending(db)).toMatchObject({ kind: 'confirm_job', draft: { fix: 'replace:hv_diode' } });
  });
});
