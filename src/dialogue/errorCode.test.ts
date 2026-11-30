import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { errorCodeIn } from './guide';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 11, 1, 6, 0, 0);
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;
const tech = (db: DB, text: string, payload?: { kind: string }) =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', now: NOW + 1000, ...(payload ? { payload: payload as never } : {}) });

describe('an error code on the display', () => {
  afterEach(() => setDeviceLang(undefined));

  it('"Daikin Inverter Window AC, U4 error code": the code is read back and the checks are offered as options', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'Daikin Inverter Window AC, U4 error code');
    const m = last(db);
    expect(m.text).toMatch(/^Daikin AC, showing an error code \(U4\)\./);
    expect(m.card).toMatchObject({ type: 'guide', machine: 'ac', code: 'U4', round: 1 });
    expect(m.choices?.map((c) => c.label)).toEqual(['It worked', 'It did not work', 'Send to Rameshbhai']);
  });

  it('said in Hinglish, the same', () => {
    setDeviceLang('hinglish');
    const db = tech(createSeed(NOW), 'Daikin inverter window AC mein U4 error aa raha hai');
    expect(last(db).text).toMatch(/^Daikin AC, error code dikha raha hai \(U4\)\./);
  });

  it('six checks in three rounds of two, then the Ustaad', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'Daikin window AC U4 error');
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    db = tech(db, 'No', { kind: 'no' });
    expect(last(db).card).toMatchObject({ type: 'guide', round: 2 });
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).card).toMatchObject({ type: 'guide', round: 3 });
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).text).toMatch(/Rameshbhai/);
  });

  it('reads codes, not model numbers', () => {
    expect(errorCodeIn('U4 error code')).toBe('U4');
    expect(errorCodeIn('error E1 aa raha')).toBe('E1');
    expect(errorCodeIn('display par F-07')).toBe('F-07');
    expect(errorCodeIn('LG MS2049 microwave')).toBeUndefined();
    expect(errorCodeIn('1.5 ton AC')).toBeUndefined();
  });
});
