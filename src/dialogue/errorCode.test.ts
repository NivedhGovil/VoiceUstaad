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
    // A known code: its meaning first (the root cause), then its own checks.
    expect(m.text).toMatch(/^Daikin AC, error code U4 means a communication \(transmission\) failure between the indoor and outdoor units\./);
    expect(m.card).toMatchObject({ type: 'guide', machine: 'ac', code: 'U4', round: 1 });
    expect(m.text).toContain('1) Reset: switch it off at the MCB');
    expect(m.choices?.map((c) => c.label)).toEqual(['It worked', 'It did not work', 'Send to Rameshbhai']);
  });

  it('said in Hinglish, the same', () => {
    setDeviceLang('hinglish');
    const db = tech(createSeed(NOW), 'Daikin inverter window AC mein U4 error aa raha hai');
    expect(last(db).text).toMatch(/^Daikin AC, error code U4 ka matlab: indoor aur outdoor unit ke beech communication/);
  });

  it('IFB ACH: a high voltage alert, said first; with no brand said, the code tells it is IFB', () => {
    setDeviceLang('en');
    for (const text of ['IFB washing machine ACH error', 'ACH error in washing machine']) {
      const m = last(tech(createSeed(NOW), text));
      expect(m.text, text).toMatch(/^IFB washing machine, error code ACH means a high voltage alert: the supply voltage is too high/);
      expect(m.card).toMatchObject({ type: 'guide', code: 'ACH', source: expect.stringContaining('IFB') });
    }
  });

  it('a known code goes through its own checks two at a time, with no question in between, then the Ustaad', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'Daikin AC U4 error');
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).card).toMatchObject({ type: 'guide', round: 2 });
    expect(last(db).text).toContain('connecting wires between indoor and outdoor units');
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).card).toMatchObject({ type: 'guide', round: 3 });
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).text).toMatch(/Rameshbhai/);
  });

  it('an unknown code: six general checks in three rounds of two, then the Ustaad', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'Daikin window AC Z9 error');
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    db = tech(db, 'No', { kind: 'no' });
    expect(last(db).card).toMatchObject({ type: 'guide', round: 2 });
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).card).toMatchObject({ type: 'guide', round: 3 });
    db = tech(db, 'It did not work', { kind: 'web_failed' });
    expect(last(db).text).toMatch(/Rameshbhai/);
  });

  it('Daikin AF, and every brand, machine and code shape: the code is read back and the options are offered', () => {
    setDeviceLang('en');
    const cases: Array<[string, string, string]> = [
      ['appliance', 'Daikin AC AF error code', 'AF'],
      ['appliance', 'Daikin split AC mein AF error aa raha hai', 'AF'],
      ['appliance', 'LG washing machine UE error', 'UE'],
      ['appliance', 'Whirlpool washing machine dE code aa raha', 'dE'],
      ['appliance', 'IFB washing machine ACH error', 'ACH'],
      ['appliance', 'IFB washing machine mein ach error aa raha hai', 'ACH'],
      ['appliance', 'IFB front load washing machine error code ACH', 'ACH'],
      ['appliance', 'Samsung fridge 22E error', '22E'],
      ['appliance', 'IFB microwave E-04 error', 'E-04'],
      ['appliance', 'Sony TV error code 2', '2'],
      ['appliance', 'Kent RO E3 error', 'E3'],
      ['appliance', 'Voltas AC error code CH05', 'CH05'],
      ['electronics', 'Luminous inverter E1 error', 'E1'],
      ['automobile', 'Bajaj scooter mein E5 error aa raha', 'E5'],
      ['electrical', 'Microtek inverter F03 error', 'F03'],
      ['mobile_computer', 'HP laptop error code 0x0007', '0x0007'],
    ];
    for (const [trade, text, code] of cases) {
      const seed = createSeed(NOW);
      (seed.shop as { trade?: string }).trade = trade;
      const m = last(tech(seed, text));
      expect(m.card, text).toMatchObject({ type: 'guide', code });
      expect(m.text, text).toMatch(new RegExp(`showing an error code \\(${code}\\)|error code ${code} means`));
      expect(m.choices?.map((c) => c.payload.kind), text).toEqual(['web_worked', 'web_failed', 'escalate']);
    }
  });

  it('an error with no code still gets the options; "error de raha" is not a code', () => {
    setDeviceLang('en');
    for (const text of ['Daikin AC error code', 'AC error de raha hai', 'AC mein koi error aa raha', 'fan error hai', 'Hero splendor bike error code']) {
      const seed = createSeed(NOW);
      if (/bike/.test(text)) (seed.shop as { trade?: string }).trade = 'automobile';
      const m = last(tech(seed, text));
      expect(m.card, text).toMatchObject({ type: 'guide' });
      expect((m.card as { code?: string }).code, text).toBeUndefined();
    }
  });

  it('a code not in the chart says so plainly, points to the manual, and gives the usual checks', () => {
    setDeviceLang('en');
    const m = last(tech(createSeed(NOW), 'LG AC ZZ9 error code'));
    expect(m.text).toMatch(/^LG AC, showing an error code \(ZZ9\)\./);
    expect(m.text).toContain("This code is not in the app's chart yet: check the model's manual or the sticker on the machine for its meaning (with internet answers switched on, the app looks it up by itself).");
    expect(m.card).toMatchObject({ type: 'guide', code: 'ZZ9' });
  });

  it('Daikin AF and a washing machine dE: the meaning first, as the brand documents it', () => {
    setDeviceLang('en');
    const af = last(tech(createSeed(NOW), 'Daikin AC AF error code'));
    expect(af.text).toMatch(/^Daikin AC, error code AF means usually an indoor blower\/fan motor or airflow fault on ductable units/);
    const de = last(tech(createSeed(NOW), 'IFB washing machine dE error'));
    expect(de.text).toMatch(/^IFB washing machine, error code dE means a door error: the door is not properly closed or locked/);
    const anyBrand = last(tech(createSeed(NOW), 'washing machine dE error aa raha'));
    expect(anyBrand.text).toMatch(/door error/);
  });

  it('with the internet on: a code in the chart is answered from it; any other code is searched', () => {
    setDeviceLang('en');
    const known = technicianTurn(createSeed(NOW), { userId: IDS.rohan, text: 'Daikin AC U4 error', source: 'typed', now: NOW + 1000, web: true });
    expect(last(known).card).toMatchObject({ type: 'guide', code: 'U4' });
    const unknown = technicianTurn(createSeed(NOW), { userId: IDS.rohan, text: 'Daikin AC ZZ9 error', source: 'typed', now: NOW + 1000, web: true });
    // Not in the chart: the usual checks at once, and the internet searched for the code beside them.
    expect(unknown.convos[IDS.rohan].pending).toMatchObject({ kind: 'guide', research: { state: 'searching' } });
  });

  it('reads codes, not model numbers', () => {
    expect(errorCodeIn('LG fridge 22 error')).toBe('22');
    expect(errorCodeIn('U4 error code')).toBe('U4');
    expect(errorCodeIn('error E1 aa raha')).toBe('E1');
    expect(errorCodeIn('display par F-07')).toBe('F-07');
    expect(errorCodeIn('LG MS2049 microwave')).toBeUndefined();
    expect(errorCodeIn('1.5 ton AC')).toBeUndefined();
  });
});
