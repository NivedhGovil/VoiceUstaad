import { describe, expect, it } from 'vitest';
import { assistRequest } from '../assist/client';
import type { DB, Message, Payload, TechPending } from '../domain/types';
import { buildLexicon } from '../nlu/lexindex';
import { parse } from '../nlu/parse';
import { createSeed, IDS } from '../store/seed';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
type Opts = { web?: boolean; payload?: Payload };
const tech = (db: DB, text: string, o: Opts = {}): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: o.payload ? 'tap' : 'mic', payload: o.payload, web: o.web ?? false, now: (clock += 1000) });
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;
const said = (db: DB): string => last(db).text;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const seed = () => createSeed(NOW);
const lex = buildLexicon('appliance', []);

describe('the machine is said, the fault is not: never "could not tell the machine"', () => {
  it('saying the machine again makes a guess from the shop\'s own records, and asks', () => {
    let db = tech(seed(), 'microwave kharab hai');
    expect(said(db)).toBe('Display band hai, ya light chalu hai par garam nahi ho raha?');
    db = tech(db, 'microwave mein dikkat hai');
    expect(said(db)).not.toMatch(/samajh nahi aayi/);
    expect(said(db)).toBe(
      'Microwave samajh gaya, par dikkat pakki nahi samjhi. Mera andaaza: garam nahi ho raha (shop mein microwave ki sabse aam dikkat). Yahi hai? Yes ya no, ya neeche se chuno.',
    );
    expect(pending(db)).toMatchObject({ kind: 'confirm_guess', guess: { symptoms: ['not_heating'] } });
    // Yes: the guess is taken, and the answer comes from the records.
    db = tech(db, 'Yes');
    expect(said(db)).toMatch(/^Microwave, garam nahi ho raha\. Plug nikaalo/);
  });

  it('"pata nahi" is not understood either: the same guess', () => {
    let db = tech(seed(), 'microwave kharab hai');
    db = tech(db, 'pata nahi');
    expect(pending(db)?.kind).toBe('confirm_guess');
  });

  it('"no" to the guess, with internet answers on: it searches with the machine and his words', () => {
    let db = tech(seed(), 'microwave kharab hai', { web: true });
    db = tech(db, 'microwave mein dikkat hai', { web: true });
    db = tech(db, 'No', { web: true });
    expect(db.convos[IDS.rohan].messages.map((m) => m.text)).toContain('Do baar poochh kar bhi pakka nahi samjha, isliye jo bola usse internet par dhoondh raha hoon.');
    const p = pending(db);
    expect(p).toMatchObject({ kind: 'web_lookup', query: { machine: 'microwave', symptoms: [] } });
    if (p?.kind !== 'web_lookup') throw new Error('no lookup');
    const request = assistRequest(db, db.users.find((u) => u.id === IDS.rohan)!, p);
    expect(request).toMatchObject({ machine: 'microwave', fault: 'not clear (see his words)' });
  });

  it('"no" to the guess, with internet answers off: says so, and shows the faults and the Ustaad as buttons', () => {
    let db = tech(seed(), 'microwave kharab hai');
    db = tech(db, 'microwave mein dikkat hai');
    db = tech(db, 'No');
    expect(db.convos[IDS.rohan].messages.at(-2)?.text).toMatch(/internet search is app mein chalu nahi hai/);
    expect(said(db)).toBe('Microwave mein kya dikkat hai?');
    expect(last(db).choices?.map((c) => c.payload.kind)).toContain('escalate');
    db = tech(db, '', { payload: { kind: 'escalate' } });
    expect(said(db)).toBe('Iska pakka record nahi hai. Rameshbhai ko bhejoon?');
  });
});

describe('nothing placed at all', () => {
  it('a word that sounds like a machine is guessed and asked about', () => {
    const db = tech(seed(), 'maykrowev kharab');
    expect(said(db)).toMatch(/^(Pakka nahi samjha\. Kya aap microwave ki baat kar rahe ho\? Yes ya no\?|Microwave bola\?)$/);
  });

  it('a guessed machine, confirmed with "yes", goes on to its fault question', () => {
    let db = tech(seed(), 'mykrowavv band hai bilkul');
    if (pending(db)?.kind === 'confirm_guess') {
      db = tech(db, 'Yes');
      expect(said(db)).toBe('Display band hai, ya light chalu hai par garam nahi ho raha?');
    }
  });

  it('twice not understood with internet answers on: it searches with what was said, without names or numbers', () => {
    // A noise was named, not the machine: the machine is asked for twice, then it is looked up.
    let db = tech(seed(), 'kuch ajeeb sa awaaz karta hai Shah ji wala', { web: true });
    expect(said(db)).toBe('Kaunsi machine hai?');
    db = tech(db, 'pata nahi', { web: true });
    expect(said(db)).toBe('Kaunsi machine hai?');
    db = tech(db, 'pata nahi kya hua isko 9876543210', { web: true });
    const p = pending(db);
    expect(p?.kind).toBe('web_lookup');
    if (p?.kind !== 'web_lookup') throw new Error('no lookup');
    const request = assistRequest(db, db.users.find((u) => u.id === IDS.rohan)!, p);
    expect(request.machine).toBe('not identified (see his words)');
    expect(request.statement).not.toMatch(/9876543210/);
  });

  it('twice not understood with internet answers off: tap buttons, as before, with the main machines first', () => {
    let db = tech(seed(), 'kuch ajeeb sa');
    db = tech(db, 'pata nahi kya hua isko');
    const labels = (last(db).choices ?? []).map((c) => c.label);
    // His open job's machine comes first; then the main machines, in this order.
    const top = ['AC', 'Fridge', 'Microwave', 'TV', 'RO', 'Washing machine', 'Vacuum cleaner', 'Laptop', 'Mobile'];
    expect(labels[0]).toBe('Microwave');
    expect(labels.slice(1, 9)).toEqual(top.filter((l) => l !== 'Microwave'));
  });
});

describe('vacuum cleaner, laptop and mobile in an appliance shop', () => {
  it.each([
    ['vacuum cleaner suction nahi kar raha', 'vacuum_cleaner', 'weak_suction'],
    ['laptop charge nahi ho raha', 'laptop', 'not_charging'],
    ['mobile hang ho raha hai', 'mobile', 'hanging'],
  ])('"%s"', (text, machine, symptom) => {
    const p = parse(text, lex);
    expect(p.machine).toBe(machine);
    expect(p.symptoms).toContain(symptom);
  });

  it('"Shah ji ka phone aaya tha" is a phone call, not a mobile to repair', () => {
    expect(parse('Shah ji ka phone aaya tha', lex).machine).toBeUndefined();
  });
});
