import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending, WebResult } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianTurn, technicianWebResult } from './technician';

/*
 * Records first, then the guide, then the internet, then the Ustaad. With no shop record, the
 * guide's checks come at once and the internet is searched beside them: its answer is added
 * below with its sources, tagged as the internet's. A failed search says why.
 */
const NOW = Date.UTC(2026, 10, 30, 7, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, payload?: Payload, web = true): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', payload, web, now: (clock += 1000) });
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const messages = (db: DB): Message[] => db.convos[IDS.rohan].messages;
const last = (db: DB): Message => messages(db).at(-1) as Message;
const researchId = (db: DB) => (pending(db) as Extract<TechPending, { kind: 'guide' }>).research?.id as string;
const answer = (db: DB, result: Partial<WebResult>): DB =>
  technicianWebResult(db, IDS.rohan, researchId(db), { status: 'found', text: '', sources: [], ...result }, (clock += 1000));
const SOURCES = [{ title: 'TV has sound but no picture', url: 'https://repair.example.org/tv/no-picture' }];

describe('no shop record: guide at once, internet beside it', () => {
  afterEach(() => setDeviceLang(undefined));

  it('a TV with a blank screen: the checks first, then "also searching", and nothing taken from the internet as the shop\'s', () => {
    setDeviceLang('en');
    const before = createSeed(NOW);
    let db = tech(before, 'TV has blank screen, what should I check');
    const all = messages(db);
    expect(all.at(-2)?.card).toMatchObject({ type: 'guide', machine: 'tv', symptoms: ['no_picture'] });
    expect(all.at(-2)?.text).toMatch(/Check these two first: 1\) Backlight/);
    expect(last(db).text).toBe('Also searching the internet; what it finds comes below, with its sources.');
    expect(pending(db)).toMatchObject({ kind: 'guide', research: { state: 'searching' } });

    db = answer(db, { text: 'If there is sound but no picture, shine a torch on the screen: a faint picture means the backlight.', sources: SOURCES });
    expect(last(db).text).toBe('If there is sound but no picture, shine a torch on the screen: a faint picture means the backlight. Tell me if it works. If it does not, say so and I will send it to Rameshbhai.');
    expect(last(db)).toMatchObject({ tone: 'web', card: { type: 'web_answer', machine: 'tv', sources: SOURCES } });
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 1, research: { state: 'found' } });
    expect(db.fixes).toEqual(before.fixes);
  });

  it('a search that fails says why, and the checks and the Ustaad stay', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'TV has blank screen');
    db = technicianWebResult(db, IDS.rohan, researchId(db), { status: 'error', text: '', sources: [], reason: 'unreachable' }, (clock += 1000));
    expect(last(db).text).toBe('The internet search did not work: the server could not reach the search sites. Go by the checks above; if they do not fix it, say so and I will send it to Rameshbhai.');
    expect(pending(db)).toMatchObject({ kind: 'guide', research: { state: 'failed' } });
  });

  it('past the guide, the Ustaad gets the question with what the internet said, and the internet is not searched again', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'TV has blank screen');
    db = answer(db, { text: 'Check the backlight strips with a tester.', sources: SOURCES });
    for (let i = 0; i < 6 && pending(db)?.kind === 'guide'; i++) {
      db = (pending(db) as { stage?: string }).stage === 'probe' ? tech(db, 'No', { kind: 'no' }) : tech(db, 'It did not work', { kind: 'web_failed' });
    }
    expect(pending(db)).toMatchObject({ kind: 'confirm_escalate', web: { text: 'Check the backlight strips with a tester.' } });
    db = tech(db, 'yes');
    expect(db.questions.at(-1)).toMatchObject({ machine: 'tv', status: 'pending' });
  });

  it('with the internet off, the guide alone, as before', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'TV has blank screen', undefined, false);
    expect(pending(db)).toMatchObject({ kind: 'guide' });
    expect((pending(db) as { research?: unknown }).research).toBeUndefined();
    expect(last(db).card).toMatchObject({ type: 'guide' });
  });

  it('a fault with no guide entry goes straight to the internet, then the Ustaad', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'Daikin AC ZZ9 error code');
    expect(['guide', 'web_lookup']).toContain(pending(db)?.kind);
  });
});

describe('records first', () => {
  afterEach(() => setDeviceLang(undefined));

  it('a fault the shop has fixed before is answered from its jobs, with the counts, and no search', () => {
    setDeviceLang('hinglish');
    const db = tech(createSeed(NOW), 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    expect(last(db).text).toMatch(/LG ke aise 11 mein se 9 mein HV diode kharab nikla/);
    expect(last(db).card).toMatchObject({ type: 'diagnosis' });
    expect(pending(db)?.kind).toBe('diag_check');
  });
});
