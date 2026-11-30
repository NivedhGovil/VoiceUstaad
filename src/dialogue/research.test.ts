import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending, WebResult } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianTurn, technicianWebResult } from './technician';

/*
 * The order of help (the owner's choice):
 *  - the shop has records: its answer first, with its counts, and the internet searched beside it,
 *    its answer added below (tagged as the internet's, with its sources);
 *  - no record: the internet only; the guide's checks are the backup when the search fails or
 *    finds nothing, or the internet is off or the phone offline;
 *  - then the Ustaad.
 */
const NOW = Date.UTC(2026, 10, 30, 7, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, payload?: Payload, web = true): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', payload, web, now: (clock += 1000) });
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const messages = (db: DB): Message[] => db.convos[IDS.rohan].messages;
const last = (db: DB): Message => messages(db).at(-1) as Message;
const lookupId = (db: DB): string => {
  const p = pending(db) as TechPending & { id?: string; research?: { id: string } };
  return (p.kind === 'web_lookup' ? p.id : p.research?.id) as string;
};
const answer = (db: DB, result: Partial<WebResult>): DB => technicianWebResult(db, IDS.rohan, lookupId(db), { status: 'found', text: '', sources: [], ...result }, (clock += 1000));
const SOURCES = [{ title: 'TV has sound but no picture', url: 'https://repair.example.org/tv/no-picture' }];

describe('no shop record: the internet only, the guide as the backup', () => {
  afterEach(() => setDeviceLang(undefined));

  it('a TV with a blank screen goes to the internet, and its answer comes with its sources', () => {
    setDeviceLang('en');
    const before = createSeed(NOW);
    let db = tech(before, 'TV has blank screen, what should I check');
    expect(pending(db)).toMatchObject({ kind: 'web_lookup', query: { machine: 'tv', symptoms: ['no_picture'] } });
    expect(messages(db).some((m) => m.card?.type === 'guide')).toBe(false);
    db = answer(db, { text: 'If there is sound but no picture, shine a torch on the screen: a faint picture means the backlight.', sources: SOURCES });
    expect(last(db).text).toMatch(/^TV, no picture\. .*shine a torch on the screen/);
    expect(last(db)).toMatchObject({ tone: 'web', card: { type: 'web_answer', machine: 'tv', sources: SOURCES } });
    expect(db.fixes).toEqual(before.fixes);
  });

  it('a search that fails says why, then the guide\'s checks', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'TV has blank screen');
    db = answer(db, { status: 'error', reason: 'unreachable' });
    const said = messages(db).slice(-2).map((m) => m.text);
    expect(said[0]).toBe('The internet search did not work: the server could not reach the search sites.');
    expect(said[1]).toMatch(/Check these two first: 1\) Backlight/);
    expect(pending(db)).toMatchObject({ kind: 'guide', research: { state: 'failed' } });
  });

  it('nothing found: the guide\'s checks; past them the Ustaad, and the internet is not searched again', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'TV has blank screen');
    db = answer(db, { status: 'not_found' });
    expect(pending(db)?.kind).toBe('guide');
    for (let i = 0; i < 6 && pending(db)?.kind === 'guide'; i++) {
      db = (pending(db) as { stage?: string }).stage === 'probe' ? tech(db, 'No', { kind: 'no' }) : tech(db, 'It did not work', { kind: 'web_failed' });
    }
    expect(pending(db)?.kind).toBe('confirm_escalate');
  });

  it('with the internet off (or the phone offline), the guide\'s checks at once', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'TV has blank screen', undefined, false);
    expect(pending(db)).toMatchObject({ kind: 'guide' });
    expect(last(db).card).toMatchObject({ type: 'guide' });
  });
});

describe('with shop records: the shop\'s answer first, the internet beside it', () => {
  afterEach(() => setDeviceLang(undefined));

  it('the counts from the shop\'s jobs, then the internet\'s answer below them, never as the shop\'s', () => {
    setDeviceLang('hinglish');
    const before = createSeed(NOW);
    let db = tech(before, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    const shop = messages(db).at(-2) as Message;
    expect(shop.text).toMatch(/LG ke aise 11 mein se 9 mein HV diode kharab nikla/);
    expect(shop.card).toMatchObject({ type: 'diagnosis' });
    expect(last(db).text).toBe('Internet par bhi dhoondh raha hoon; jo milega, neeche source ke saath aayega.');
    db = answer(db, { text: 'HV diode ko multimeter se dono taraf check karo', sources: SOURCES });
    expect(last(db)).toMatchObject({ tone: 'web', card: { type: 'web_answer', machine: 'microwave' } });
    expect(last(db).text).toBe('HV diode ko multimeter se dono taraf check karo. Kaam bane toh batao.');
    // "Kaam ban gaya" still saves the shop's fix.
    expect(pending(db)).toMatchObject({ kind: 'diag_check', fix: 'replace:hv_diode', research: { state: 'found' } });
    expect(db.fixes).toEqual(before.fixes);
  });

  it('a search that fails beside the shop\'s answer: one line says why; the shop\'s answer stands', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'LG microwave not heating');
    db = answer(db, { status: 'error', reason: 'timeout' });
    expect(last(db).text).toBe('The internet search did not work: the search sites took too long.');
    expect(pending(db)).toMatchObject({ kind: 'diag_check', fix: 'replace:hv_diode' });
  });

  it('with the internet off: the shop\'s answer alone, as before', () => {
    setDeviceLang('hinglish');
    const db = tech(createSeed(NOW), 'LG microwave garam nahi ho raha', undefined, false);
    expect(last(db).text).toMatch(/LG ke aise 11 mein se 9 mein HV diode kharab nikla/);
    expect(pending(db)).toEqual({ kind: 'diag_check', fix: 'replace:hv_diode', with: 'shop' });
  });
});
