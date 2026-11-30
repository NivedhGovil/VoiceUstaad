import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Payload } from '../domain/types';
import { PACKS } from '../lexicon/packs';
import { buildLexicon } from '../nlu/lexindex';
import { parse } from '../nlu/parse';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { guessMachine } from './guess';
import { technicianTurn } from './technician';

/*
 * Reported (30 Nov, an electrical shop): "the washing machine … I checked the magnetron, it was
 * working … the HP diode is blown, what to do now" got "Are you talking about the wiring?".
 * Three causes, each guarded here so it cannot come back:
 *   1. "working" sounded like "wiring" to the guess for a misheard machine name;
 *   2. a machine from outside the shop's trade was only looked for in finished-job lines;
 *   3. parts of another machine (magnetron, HV diode: a microwave's) were not questioned.
 */
const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
let clock = NOW;
const electrical = (): DB => {
  const db = createSeed(NOW);
  db.shop.trade = 'electrical';
  db.shop.equipment = undefined;
  return db;
};
const tech = (db: DB, text: string, payload?: Payload): DB => technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'mic', payload, now: (clock += 1000) });
const said = (db: DB) => db.convos[IDS.rohan].messages.at(-1)?.text ?? '';
const LINE = 'the washing machine was earlier broken and it is still broken I try to check the Magnetron it was working what is the problem with the HP diode it is blown what to do now';

describe('everyday words are never taken for a machine', () => {
  const lines = ['it was working', 'nothing is working now', 'I was waiting for the part', 'it stopped working in the morning', 'something is wrong, still not working', 'kaam nahi kar raha, pehle working tha'];
  for (const pack of PACKS.map((p) => p.id)) {
    it(`in a ${pack} shop`, () => {
      for (const line of lines) {
        const parsed = parse(line, buildLexicon(pack, []), {});
        expect(guessMachine(parsed, pack), `${pack}: "${line}"`).toBeUndefined();
      }
    });
  }
});

describe('the reported line, in an electrical shop', () => {
  afterEach(() => setDeviceLang(undefined));

  it('never asks about the wiring', () => {
    setDeviceLang('en');
    const db = tech(electrical(), LINE);
    expect(said(db)).not.toMatch(/wiring/i);
  });

  it('asks which machine: the parts said are a microwave\'s; then carries on with what was checked', () => {
    setDeviceLang('en');
    let db = tech(electrical(), LINE);
    expect(said(db)).toBe('Washing machine or microwave? The magnetron and HV diode are microwave parts.');
    expect(db.convos[IDS.rohan].messages.at(-1)?.choices?.map((c) => c.label)).toEqual(['Microwave', 'Washing machine']);
    db = tech(db, 'Microwave', { kind: 'machine', id: 'microwave' });
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'clarify_symptom', query: { machine: 'microwave', checked: expect.arrayContaining(['magnetron', 'hv_diode']) } });
  });

  it('a washing machine said in an electrical shop is understood', () => {
    setDeviceLang('en');
    const db = tech(electrical(), 'the washing machine is still broken, what do I do');
    expect(db.convos[IDS.rohan].pending).toMatchObject({ query: { machine: 'washing_machine' } });
  });

  it('a machine and its own parts are not questioned', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'microwave not heating, I checked the magnetron, what next');
    expect(said(db)).not.toMatch(/ or .*\? The .* parts?\./);
  });
});
