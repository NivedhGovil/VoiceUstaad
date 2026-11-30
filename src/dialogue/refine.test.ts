import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message, TechPending } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianTurn } from './technician';

/*
 * After an answer, a correction or a new detail is merged into the case and the
 * answer is looked up again for the whole case: the app never goes on advising
 * on what was first heard.
 */
const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
function talk(lines: string[]): { db: DB; replies: string[] } {
  let db = createSeed(NOW);
  const replies: string[] = [];
  for (const text of lines) {
    db = technicianTurn(db, { userId: IDS.rohan, text, source: 'mic', now: (clock += 1000) });
    replies.push((db.convos[IDS.rohan].messages.at(-1) as Message).text);
  }
  return { db, replies };
}
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const lastCase = (db: DB) => {
  const p = pending(db);
  if (p && 'query' in p) return p.query;
  const d = db.convos[IDS.rohan].lastDiagnosis;
  return d ? { machine: d.machine, brand: d.brand, symptoms: d.symptoms } : undefined;
};

describe('corrections and new details change the advice', () => {
  afterEach(() => setDeviceLang(undefined));

  it('"RO nahi, geyser…" during the RO guide: the geyser is answered, not the Ustaad offered', () => {
    setDeviceLang('hinglish');
    const { db, replies } = talk(['RO mein paani nahi aa raha', 'nahi RO nahi, geyser mein paani garam nahi ho raha']);
    expect(replies[1]).toMatch(/^Geyser, garam nahi ho raha/);
    expect(lastCase(db)).toMatchObject({ machine: 'geyser', symptoms: ['not_heating'] });
  });

  it('"microwave nahi, fridge, cooling nahi kar raha": the fridge is answered', () => {
    setDeviceLang('hinglish');
    const { db, replies } = talk(['LG microwave garam nahi ho raha', 'microwave nahi, fridge, cooling nahi kar raha']);
    expect(replies[1]).toMatch(/^Fridge, thanda nahi kar raha/);
    // The LG was the microwave's brand; it does not carry over to another machine.
    expect(lastCase(db)).toMatchObject({ machine: 'fridge', brand: undefined });
  });

  it('"maine Samsung bola tha, LG nahi": the same fault, for a Samsung', () => {
    setDeviceLang('hinglish');
    const { db, replies } = talk(['LG microwave garam nahi ho raha', 'maine Samsung bola tha, LG nahi']);
    expect(replies[1]).toMatch(/^Samsung microwave, garam nahi ho raha/);
    expect(lastCase(db)).toMatchObject({ machine: 'microwave', brand: 'samsung', symptoms: ['not_heating'] });
  });

  for (const line of ['LG nahi Samsung hai', 'not LG, it is Samsung']) {
    it(`"${line}": the brand is corrected`, () => {
      setDeviceLang('hinglish');
      const { db } = talk(['LG microwave garam nahi ho raha', line]);
      expect(lastCase(db)).toMatchObject({ machine: 'microwave', brand: 'samsung' });
    });
  }

  it('"aur sparking bhi ho rahi hai": added to the fault, the microwave kept (no "Kaunsi machine hai?")', () => {
    setDeviceLang('hinglish');
    const { db, replies } = talk(['LG microwave garam nahi ho raha', 'aur sparking bhi ho rahi hai']);
    expect(replies[1]).not.toMatch(/Kaunsi machine/);
    expect(lastCase(db)).toMatchObject({ machine: 'microwave', brand: 'lg', symptoms: expect.arrayContaining(['not_heating', 'sparking']) });
  });

  it('"ice bhi jam rahi hai": added, with the Samsung and "not cooling" kept', () => {
    setDeviceLang('hinglish');
    const { db } = talk(['Samsung fridge cooling nahi kar raha', 'ice bhi jam rahi hai freezer mein']);
    expect(lastCase(db)).toMatchObject({ machine: 'fridge', brand: 'samsung', symptoms: expect.arrayContaining(['not_cooling', 'ice_forming']) });
  });

  it('"actually paani aa raha hai par khara hai" at the guide\'s yes/no question: the new fault is answered, not "Yes ya no"', () => {
    setDeviceLang('hinglish');
    const { db, replies } = talk(['RO mein paani nahi aa raha', 'nahi', 'actually paani aa raha hai par khara hai']);
    expect(replies[2]).not.toBe('Yes ya no boliye.');
    expect(lastCase(db)).toMatchObject({ machine: 'ro', symptoms: ['bad_taste'] });
  });

  it('"compressor chal raha hai, fan bhi chal raha hai": both are ruled out, not taken as a fan', () => {
    setDeviceLang('hinglish');
    const { db, replies } = talk(['Samsung fridge cooling nahi kar raha', 'compressor chal raha hai, fan bhi chal raha hai']);
    expect(replies[1]).not.toMatch(/ghoom raha/);
    const d = db.convos[IDS.rohan].lastDiagnosis;
    expect(d?.machine).toBe('fridge');
    expect(d?.fixes.map((f) => f.fix)).not.toEqual(expect.arrayContaining(['replace:compressor']));
  });

  it('the whole case, both lines, is what is looked up (and what the internet would be given)', () => {
    setDeviceLang('hinglish');
    const { db } = talk(['LG microwave garam nahi ho raha', 'aur sparking bhi ho rahi hai']);
    const p = pending(db) as { statement?: string } | null;
    const statement = p?.statement ?? db.convos[IDS.rohan].lastDiagnosis?.statement ?? '';
    expect(statement).toContain('LG microwave garam nahi ho raha');
    expect(statement).toContain('sparking');
  });

  it('"chalu nahi hua" after an answer is still "that did not work", not a new fault', () => {
    setDeviceLang('hinglish');
    const { db } = talk(['RO mein paani nahi aa raha', 'chalu nahi hua']);
    expect(lastCase(db)).toMatchObject({ machine: 'ro', symptoms: ['no_water'] });
  });

  it('a new error code is added: "IFB front load hai, error dE aa raha"', () => {
    setDeviceLang('hinglish');
    const { replies } = talk(['washing machine mein drum nahi ghoom raha', 'IFB front load hai, error dE aa raha']);
    expect(replies[1]).toMatch(/IFB washing machine, error code dE ka matlab/);
  });
});
