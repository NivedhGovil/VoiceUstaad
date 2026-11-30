import { describe, expect, it } from 'vitest';
import { askInternet, assistRequest, modelOf, onlyKnownWords } from '../assist/client';
import type { DB, Message, Payload, TechPending, WebResult } from '../domain/types';
import { verificationOf, verifiedJobs } from '../kb/kb';
import { buildLexicon } from '../nlu/lexindex';
import { createSeed, IDS } from '../store/seed';
import { MAX_WEB_ANSWERS, technicianTurn, technicianWebResult } from './technician';
import { ustaadEnter, ustaadTurn } from './ustaad';
import { pastGuide } from './testkit';

/**
 * Internet answers. When the shop has no record, the app looks on the web
 * before it offers the Ustaad. What comes back is said as "from the
 * internet", is talked through, and never becomes shop knowledge by itself.
 * If it does not help, the standard line follows:
 * "Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?"
 */

const NOW = Date.UTC(2026, 10, 29, 9, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);

/** A turn with internet answers switched on (the last argument turns them off). */
// With the internet off, through the guided troubleshooting to the Ustaad offer (testkit.ts).
const tech = (db: DB, text: string, userId: string = IDS.rohan, payload?: Payload, web = true): DB =>
  pastGuide(technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', payload, web, now: tick() }), userId, tick);
const lookup = (db: DB, userId: string = IDS.rohan) => db.convos[userId].pending as Extract<TechPending, { kind: 'web_lookup' }>;
/** The internet comes back for whatever lookup is open. */
const internet = (db: DB, result: Partial<WebResult>, userId: string = IDS.rohan): DB =>
  technicianWebResult(db, userId, lookup(db, userId).id, { status: 'found', text: '', sources: [], ...result }, tick());

const messages = (db: DB, userId: string): Message[] => db.convos[userId].messages;
const last = (db: DB, userId: string = IDS.rohan): Message => messages(db, userId).at(-1) as Message;
const said = (db: DB, userId: string = IDS.rohan): string => last(db, userId).text;
const replies = (db: DB, userId: string = IDS.rohan): string[] => {
  const all = messages(db, userId);
  const from = all.map((m) => m.from).lastIndexOf('user');
  return all.slice(from + 1).map((m) => m.text);
};

const seed = () => createSeed(NOW);
const SPARK = 'IFB microwave mein sparking';
const SEARCHING = 'Ek pal, dekh raha hoon.';
const NO_RECORD = 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?';
const MICA = 'Sparking aksar jali hui mica sheet se hoti hai. Pehle andar jama khana saaf karo, phir mica sheet par jalne ka nishaan dekho';
const SOURCES = [
  { title: 'Why a microwave arcs', url: 'https://repair.example.org/microwave/arcing' },
  { title: 'IFB support', url: 'https://www.ifbappliances.com/support/sparking' },
];
const WEB_ANSWER =
  `IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. ${MICA}. ` +
  'Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.';

const asked = () => tech(seed(), SPARK);
const answered = () => internet(asked(), { text: MICA, sources: SOURCES });

describe('no record in the shop: the internet is tried first', () => {
  it('says the shop has nothing and that it is searching', () => {
    const db = asked();
    expect(said(db)).toBe(SEARCHING);
    expect(lookup(db)).toMatchObject({ kind: 'web_lookup', query: { machine: 'microwave', brand: 'ifb', symptoms: ['sparking'] }, turns: [], ruledOut: [] });
    expect(db.questions).toHaveLength(0);
  });

  it('gives only the answer (never "from the internet"), with the safety warning first and the pages it came from on the card', () => {
    const db = answered();
    expect(said(db)).toBe(WEB_ANSWER);
    expect(last(db)).toMatchObject({ tone: 'web', card: { type: 'web_answer', machine: 'microwave', brand: 'ifb', symptoms: ['sparking'], sources: SOURCES } });
    expect(last(db).choices?.map((choice) => choice.label)).toEqual(['Kaam ban gaya', 'Nahi bana', 'Rameshbhai ko bhejo']);
    // The technician hears and reads only the solution; the card keeps the pages, as a silent tag.
    expect(last(db).say?.en).not.toMatch(/internet/i);
    expect(last(db).text).not.toMatch(/internet/i);
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'web_followup', turns: [{ role: 'assistant', text: MICA }] });
  });

  it('never turns an internet answer into shop knowledge', () => {
    const before = seed();
    const db = answered();
    expect(db.fixes).toEqual(before.fixes);
    expect(db.questions).toEqual([]);
    expect(verifiedJobs(db)).toHaveLength(40);
    // Whoever asks next is searched for afresh; nothing was remembered as a fix.
    expect(said(tech(db, SPARK, IDS.imran), IDS.imran)).toBe(SEARCHING);
  });

  it('with a shop record, it is searched beside the shop\'s answer, which comes first; with the Ustaad\'s answer, not at all', () => {
    const fromJobs = tech(seed(), 'LG microwave garam nahi ho raha');
    expect(replies(fromJobs)[0]).toContain('LG ke aise 11 mein se 9 mein HV diode kharab nikla.');
    expect(said(fromJobs)).toBe('Internet par bhi dhoondh raha hoon; jo milega, neeche source ke saath aayega.');
    // "Did it work?" stays open; the internet's answer is added below the shop's.
    const open = fromJobs.convos[IDS.rohan].pending as Extract<TechPending, { kind: 'diag_check' }>;
    expect(open).toMatchObject({ kind: 'diag_check', with: 'shop', research: { state: 'searching' } });
    const added = technicianWebResult(fromJobs, IDS.rohan, open.research?.id as string, { status: 'found', text: 'Diode ko multimeter se dono taraf check karo', sources: SOURCES }, tick());
    expect(said(added)).toBe('Diode ko multimeter se dono taraf check karo. Kaam bane toh batao.');
    expect(last(added)).toMatchObject({ tone: 'web', card: { type: 'web_answer', sources: SOURCES } });
    expect(added.convos[IDS.rohan].pending).toMatchObject({ kind: 'diag_check', research: { state: 'found' } });
    expect(added.fixes).toEqual(fromJobs.fixes);

    let db = tech(tech(seed(), SPARK, IDS.rohan, undefined, false), 'yes', IDS.rohan, undefined, false);
    db = ustaadEnter(db, IDS.ramesh, tick());
    db = ustaadTurn(db, { userId: IDS.ramesh, text: 'no', source: 'typed', now: tick() });
    db = ustaadTurn(db, { userId: IDS.ramesh, text: 'Mica sheet jal gayi hogi, badal do', source: 'typed', now: tick() });
    db = ustaadTurn(db, { userId: IDS.ramesh, text: 'yes', source: 'typed', now: tick() });
    expect(said(tech(db, SPARK, IDS.imran), IDS.imran)).toBe(
      'IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.',
    );
  });

  it('is skipped when it is switched off or the device is offline', () => {
    expect(said(tech(seed(), SPARK, IDS.rohan, undefined, false))).toBe(NO_RECORD);
  });

  it('a question already with the Ustaad is not searched for again', () => {
    const sent = tech(tech(seed(), SPARK, IDS.rohan, undefined, false), 'yes', IDS.rohan, undefined, false);
    expect(said(tech(sent, SPARK, IDS.imran), IDS.imran)).toBe('Ye sawaal pehle se Rameshbhai ke paas hai. Jawab aane tak part mat badlo.');
  });

  it('comes after the recorded fixes are ruled out, and is told what was checked', () => {
    let db = tech(seed(), 'LG microwave garam nahi ho raha');
    db = tech(db, 'Diode theek hai.');
    db = tech(db, 'Magnetron bhi theek hai');
    expect(said(db)).toBe(SEARCHING);
    expect(lookup(db).ruledOut).toEqual(['replace:hv_diode', 'replace:magnetron']);
    const request = assistRequest(db, db.users[0], lookup(db));
    expect(request).toMatchObject({ machine: 'microwave', brand: 'LG', fault: 'not heating', ruledOut: ['HV diode', 'magnetron'], lang: 'hinglish' });
  });
});

describe('talking it through', () => {
  it.each([
    ['Kaam ban gaya', undefined],
    ['ho gaya', undefined],
    ['theek ho gaya', undefined],
    ['chalu ho gaya', undefined],
    ['chal gaya', undefined],
    ['it worked', undefined],
    ['काम बन गया', undefined],
    ['yes', undefined],
    ['Kaam ban gaya', { kind: 'web_worked' } as Payload],
  ])('"%s" ends it well', (line, payload) => {
    const db = tech(answered(), line, IDS.rohan, payload);
    // It worked: the record is next, so it asks what fixed it.
    expect(said(db)).toBe('Badhiya! Kis cheez se kaam bana? Record mein wahi likhunga.');
    expect(db.convos[IDS.rohan].pending?.kind).toBe('solved_which');
  });

  it('a job logged after that knows the machine and the fault; the fix that worked is a trial, not queued', () => {
    let db = tech(answered(), 'ho gaya');
    db = tech(db, 'mica sheet badli, 250 rupaye');
    expect(said(db)).toBe('Record mein daal diya, ₹250 ke saath. Bill tayyar hai.');
    const job = db.jobs.at(-1)!;
    expect(job).toMatchObject({ machine: 'microwave', brand: 'ifb', symptoms: ['sparking'], fix: 'replace:mica_sheet', amount: 250, solvedWith: 'web' });
    // It worked on one job: a trial (trusted after one more), not queued for the Ustaad.
    expect(verificationOf(db, job)).toBe('pending');
    expect(db.fixes.find((f) => f.id === job.fixRecordId)).toMatchObject({ trial: true });
  });

  it('"theek hai" is heard as "I will try", and the buttons stay', () => {
    const db = tech(answered(), 'theek hai');
    expect(said(db)).toBe('Theek hai, karke dekho. Kaam bane toh batao; na bane toh bolo.');
    expect(last(db).choices).toHaveLength(3);
    expect(db.convos[IDS.rohan].pending?.kind).toBe('web_followup');
  });

  it('what he found goes back to the internet, with what he has now ruled out', () => {
    let db = tech(answered(), 'mica sheet theek hai, ab kya dekhun');
    expect(said(db)).toBe('Aur dekh raha hoon.');
    expect(lookup(db).turns).toEqual([
      { role: 'assistant', text: MICA },
      { role: 'technician', text: 'mica sheet theek hai, ab kya dekhun' },
    ]);
    expect(lookup(db).ruledOut).toEqual(['replace:mica_sheet']);
    db = internet(db, { text: 'Toh waveguide ke aas-paas jala hua paint dekho' });
    // A second answer is shorter: no need to repeat the machine and the warning.
    const second = last(db);
    expect(second.text).toBe(
      'Toh waveguide ke aas-paas jala hua paint dekho. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.',
    );
    // The pages from the first answer are still shown when the second brings none.
    expect(second.card).toMatchObject({ type: 'web_answer', sources: SOURCES });
    // The app keeps count of its searches to itself: no message says how many were made.
    expect(db.convos[IDS.rohan].messages.some((m) => /do baar|teen baar|two (internet )?searches/i.test(m.text))).toBe(false);
    expect(second.choices?.length).toBeGreaterThan(0);
  });

  it('"band ho gaya" is not "it worked"', () => {
    const db = tech(answered(), 'ab toh bilkul band ho gaya');
    expect(said(db)).not.toContain('Badhiya');
  });

  it(`after ${MAX_WEB_ANSWERS} internet answers the question goes to the Ustaad`, () => {
    let db = answered();
    for (let n = 1; n < MAX_WEB_ANSWERS; n++) {
      db = tech(db, 'wo bhi dekh liya, aur batao');
      expect(said(db)).toBe('Aur dekh raha hoon.');
      db = internet(db, { text: `Agla check number ${n}` });
    }
    db = tech(db, 'wo bhi dekh liya, aur batao');
    expect(said(db)).toBe(NO_RECORD);
  });

  it('a different machine is a new question', () => {
    const db = tech(answered(), 'LG microwave garam nahi ho raha');
    expect(replies(db)[0]).toContain('LG ke aise 11 mein se 9 mein HV diode kharab nikla.');
  });
});

describe('when it does not help: the internet again, then the standard line and the Ustaad', () => {
  // Three internet answers on this fault, none of which fixed it.
  const answeredThrice = () =>
    internet(tech(internet(tech(answered(), 'nahi bana'), { text: 'Toh waveguide ke aas-paas jala hua paint dekho' }), 'nahi bana'), { text: 'Toh stirrer motor dekho' });

  it.each([
    ['Nahi bana', undefined],
    ['nahi hua', undefined],
    ['kaam nahi bana', undefined],
    ['samajh nahi aaya', undefined],
    ['chalu nahi hua', undefined],
    ['abhi bhi nahi chal raha', undefined],
    ['not working', undefined],
    ['no', undefined],
    ['Nahi bana', { kind: 'web_failed' } as Payload],
  ])('"%s" after the first answer: the internet is asked once more, saying that did not fix it', (line, payload) => {
    const db = tech(answered(), line, IDS.rohan, payload);
    expect(said(db)).toBe('Aur dekh raha hoon.');
    expect(lookup(db).turns.at(-1)?.text).toMatch(/\(that did not fix it\)$/);
    expect(db.questions).toHaveLength(0);
  });

  it.each([
    ['Nahi bana', undefined],
    ['no', undefined],
    ['Nahi bana', { kind: 'web_failed' } as Payload],
  ])('"%s" after the third answer: the standard offer, and nothing is sent until "yes"', (line, payload) => {
    const db = tech(answeredThrice(), line, IDS.rohan, payload);
    expect(said(db)).toBe(NO_RECORD);
    expect(last(db).choices?.map((choice) => choice.label)).toEqual(['Yes', 'No']);
    expect(db.questions).toHaveLength(0);
  });

  it.each([
    ['Rameshbhai ko bhejo', undefined],
    ['bhej do', undefined],
    ['Rameshbhai ko bhejo', { kind: 'escalate' } as Payload],
  ])('"%s" at any point: the standard offer at once', (line, payload) => {
    const db = tech(answered(), line, IDS.rohan, payload);
    expect(said(db)).toBe(NO_RECORD);
    expect(db.questions).toHaveLength(0);
  });

  it('"abhi mat bhejo" is not a request to send: he keeps trying', () => {
    const db = tech(answered(), 'abhi mat bhejo');
    expect(said(db)).toBe('Theek hai, karke dekho. Kaam bane toh batao; na bane toh bolo.');
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'web_followup' });
    expect(db.questions).toHaveLength(0);
    // The same three buttons are still there.
    expect(last(db).choices?.map((choice) => choice.label)).toEqual(['Kaam ban gaya', 'Nahi bana', 'Rameshbhai ko bhejo']);
  });

  it('on "yes" the question goes with what the internet said, so the Ustaad sees what was tried', () => {
    let db = tech(answered(), 'Rameshbhai ko bhejo');
    db = tech(db, 'haan');
    expect(said(db)).toBe('Yes ya no boliye.');
    db = tech(db, 'yes');
    expect(said(db)).toBe('Bhej diya. Jawab aane tak part mat badlo.');
    expect(db.questions[0]).toMatchObject({ machine: 'microwave', brand: 'ifb', symptoms: ['sparking'], ustaadId: IDS.ramesh, web: { text: MICA } });
    // He still hears the brief's own line.
    const ustaad = ustaadTurn(ustaadEnter(db, IDS.ramesh, tick()), { userId: IDS.ramesh, text: 'no', source: 'typed', now: tick() });
    expect(said(ustaad, IDS.ramesh)).toBe('Rohan ka sawaal: IFB microwave mein sparking.');
  });

  it.each([
    ['not_found', 'Iska pakka jawab nahi mila.'],
    ['declined', 'Iska pakka jawab nahi mila.'],
    ['error', 'Abhi jawab nahi aa paya.'],
    ['ask_ustaad', 'Ye Ustaad ke saath karne ka kaam hai.'],
  ] as const)('a search that comes back "%s" says so; the guide\'s checks are the backup, then the Ustaad', (status, line) => {
    const found = internet(asked(), { status, text: 'ignored' });
    const said3 = replies(found);
    expect(said3.slice(0, 2)).toEqual([SEARCHING, line]);
    if (status === 'ask_ustaad') {
      expect(said3[2]).toBe(NO_RECORD);
    } else {
      // Never left with nothing: the guide's checks, and past them no second search.
      expect(said3[2]).toMatch(/Pehle ye do cheezein dekho/);
      expect(found.convos[IDS.rohan].pending).toMatchObject({ kind: 'guide', research: { state: 'failed' } });
    }
    const db = pastGuide(found, IDS.rohan, tick);
    expect(said(db)).toBe(NO_RECORD);
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'confirm_escalate' });
    // It is not searched for a second time.
    expect(said(tech(db, 'haan'))).toBe('Yes ya no boliye.');
  });

  it('an empty "found" is treated as nothing found', () => {
    const db = internet(asked(), { status: 'found', text: '   ' });
    expect(replies(db).slice(0, 2)).toEqual([SEARCHING, 'Iska pakka jawab nahi mila.']);
    expect(said(pastGuide(db, IDS.rohan, tick))).toBe(NO_RECORD);
  });

  it('a fridge fault names the fridge Ustaad throughout', () => {
    let db = tech(seed(), 'Samsung fridge se awaaz aa rahi hai');
    db = internet(db, { text: 'Condenser fan ki blade dekho', sources: SOURCES });
    expect(said(db)).toBe(
      'Samsung fridge, awaaz aa rahi hai. Plug nikaalo. Condenser fan ki blade dekho. Kaam bane toh batao. Na bane toh bolo, Mukeshbhai ko bhej dunga.',
    );
    expect(last(db).choices?.at(-1)?.label).toBe('Mukeshbhai ko bhejo');
    // "Nahi bana" gets the internet again; after the third answer, the fridge Ustaad.
    db = internet(tech(db, 'nahi bana'), { text: 'Fan motor ki bearing dekho' });
    db = internet(tech(db, 'nahi bana'), { text: 'Compressor mounting dekho' });
    expect(said(tech(db, 'nahi bana'))).toBe('Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');
  });
});

describe('while the search is out', () => {
  const STILL = 'Abhi dekh raha hoon. Ek pal ruko.';

  it.each(['theek hai', 'haan', 'ok', 'hmm', 'accha', 'ek minute', '', 'khrrr', SPARK])('"%s" does not cancel it: the answer still arrives', (line) => {
    const waiting = asked();
    const id = lookup(waiting).id;
    let db = tech(waiting, line);
    expect(said(db)).toBe(STILL);
    expect(lookup(db)).toMatchObject({ kind: 'web_lookup', id });
    db = technicianWebResult(db, IDS.rohan, id, { status: 'found', text: MICA, sources: SOURCES }, tick());
    expect(said(db)).toBe(WEB_ANSWER);
  });

  it('"Rameshbhai ko bhejo" stops waiting: the standard offer, and the late answer is dropped', () => {
    const waiting = asked();
    const id = lookup(waiting).id;
    const db = tech(waiting, 'Rameshbhai ko bhejo');
    expect(said(db)).toBe(NO_RECORD);
    expect(db.questions).toHaveLength(0);
    expect(technicianWebResult(db, IDS.rohan, id, { status: 'found', text: MICA, sources: SOURCES }, tick())).toBe(db);
    // It is not searched for a second time.
    expect(said(tech(db, 'yes'))).toBe('Bhej diya. Jawab aane tak part mat badlo.');
  });

  it('a job, a new word or another question does take over', () => {
    expect(said(tech(asked(), 'LG microwave, heating issue, HV diode badla, 350 rupaye.'))).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
    expect(said(tech(asked(), 'Naya shabd: pankho matlab fan'))).toBe('Pankho matlab fan?');
    expect(said(tech(asked(), 'IFB microwave garam nahi ho raha'))).not.toBe(STILL);
  });

  it('a lookup started after a demo reset can never be taken for an earlier one', () => {
    const before = asked();
    const after = tech(createSeed(tick()), SPARK);
    expect(lookup(after).id).not.toBe(lookup(before).id);
    // The earlier search comes back late, into the new shop: it is not this lookup's answer.
    expect(technicianWebResult(after, IDS.rohan, lookup(before).id, { status: 'found', text: MICA, sources: SOURCES }, tick())).toBe(after);
  });
});

describe('after an answer: only what is about the repair goes back to the internet', () => {
  // A typed line that is not about the repair; an empty one gets "no words".
  const NOISE = /^(Ye samajh nahi aaya\. Machine aur dikkat likho|Koi shabd nahi mila\.)/;
  const BUTTONS = ['Kaam ban gaya', 'Nahi bana', 'Rameshbhai ko bhejo'];

  it.each(['khrrr shhh', 'customer aa gaya', 'Shah ji ka phone aaya tha 9876543210', '', 'ho gaya kya', 'kaam ho gaya tha lekin'])(
    '"%s" starts no search and keeps the three buttons',
    (line) => {
      const db = tech(answered(), line);
      expect(said(db)).toMatch(NOISE);
      expect(last(db).choices?.map((choice) => choice.label)).toEqual(BUTTONS);
      expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'web_followup' });
    },
  );

  it('however often he is not understood, "Nahi bana" still gets the next step', () => {
    let db = answered();
    for (let n = 0; n < 5; n++) db = tech(db, n % 2 ? '' : 'khrrr shhh');
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'web_followup' });
    expect(last(db).choices?.map((choice) => choice.label)).toEqual(BUTTONS);
    expect(said(tech(db, 'Nahi bana'))).toBe('Aur dekh raha hoon.');
  });

  it.each(['mica sheet theek hai, ab kya dekhun', 'wo bhi dekh liya, aur batao', 'kaise check karun', 'mica sheet kahan hoti hai', 'phir bhi sparking ho rahi hai'])(
    '"%s" is a follow-up and goes back to the search',
    (line) => {
      const db = tech(answered(), line);
      expect(said(db)).toBe('Aur dekh raha hoon.');
      expect(lookup(db).turns.at(-1)).toEqual({ role: 'technician', text: line });
    },
  );

  it('a word taught in between does not lose it: "nahi bana" still leads to the Ustaad', () => {
    let db = tech(answered(), 'Naya shabd: pankho matlab fan');
    expect(said(db)).toBe('Pankho matlab fan?');
    db = tech(db, 'yes');
    expect(db.words.some((word) => word.phrase === 'pankho')).toBe(true);
    expect(said(tech(db, 'Rameshbhai ko bhejo'))).toBe(NO_RECORD);
    // And what he checked still goes back to the same conversation, not to a new one.
    const more = tech(db, 'mica sheet theek hai, ab kya dekhun');
    expect(lookup(more).turns).toEqual([
      { role: 'assistant', text: MICA },
      { role: 'technician', text: 'mica sheet theek hai, ab kya dekhun' },
    ]);
  });

  it('"ho gaya" said too soon does not restart the count of internet answers', () => {
    let db = tech(answered(), 'ho gaya');
    for (let n = 1; n < MAX_WEB_ANSWERS; n++) {
      db = tech(db, 'mica sheet theek hai, ab kya dekhun');
      expect(said(db)).toBe('Aur dekh raha hoon.');
      db = internet(db, { text: `Agla check number ${n}`, sources: SOURCES });
      db = tech(db, 'ho gaya');
    }
    // The internet has had its three turns on this fault: now it is the Ustaad's.
    expect(said(tech(db, 'mica sheet theek hai, ab kya dekhun'))).toBe(NO_RECORD);
  });

  it('once the question is with the Ustaad, the internet is not asked again', () => {
    let db = tech(tech(answered(), 'Rameshbhai ko bhejo'), 'yes');
    expect(said(db)).toBe('Bhej diya. Jawab aane tak part mat badlo.');
    db = tech(db, 'mica sheet theek hai, ab kya dekhun');
    expect(said(db)).toBe('Ye sawaal pehle se Rameshbhai ke paas hai. Jawab aane tak part mat badlo.');
    expect(db.questions).toHaveLength(1);
  });

  it('the fault is "the job in hand" for a few hours, not for the next customer', () => {
    const soon = tech(tech(answered(), 'ho gaya'), 'mica sheet badli, 250 rupaye');
    expect(soon.jobs.at(-1)).toMatchObject({ machine: 'microwave', symptoms: ['sparking'], fix: 'replace:mica_sheet' });
    // The next day, a job on an IFB microwave is its own job: the fault is asked, not assumed.
    const done = tech(answered(), 'ho gaya');
    clock += 26 * 60 * 60 * 1000;
    const later = tech(done, 'IFB microwave, fuse badla, 250 rupaye');
    const draft = (later.convos[IDS.rohan].pending as { draft?: { symptoms: string[] } } | null)?.draft;
    expect(draft?.symptoms ?? []).toEqual([]);
  });
});

describe('answers that arrive late', () => {
  it('are dropped once the conversation has moved on', () => {
    const waiting = asked();
    const id = lookup(waiting).id;
    const moved = tech(waiting, 'LG microwave garam nahi ho raha');
    expect(replies(moved)[0]).toContain('HV diode kharab nikla.');
    const late = technicianWebResult(moved, IDS.rohan, id, { status: 'found', text: MICA, sources: SOURCES }, tick());
    expect(late).toBe(moved);
  });

  it('are used once only', () => {
    const waiting = asked();
    const id = lookup(waiting).id;
    const first = technicianWebResult(waiting, IDS.rohan, id, { status: 'found', text: MICA, sources: SOURCES }, tick());
    const again = technicianWebResult(first, IDS.rohan, id, { status: 'found', text: 'something else', sources: [] }, tick());
    expect(again).toBe(first);
    expect(technicianWebResult(waiting, IDS.imran, id, { status: 'found', text: MICA, sources: [] }, tick())).toBe(waiting);
  });

  it('"rehne do" while it searches leaves it', () => {
    const db = tech(asked(), 'rehne do');
    expect(db.convos[IDS.rohan].pending).toBeNull();
  });
});

describe('replies stay in the person’s language', () => {
  const as = (lang: 'hi' | 'en') => {
    const db = seed();
    db.users.find((u) => u.id === IDS.rohan)!.lang = lang;
    return db;
  };
  it('Hindi', () => {
    let db = tech(as('hi'), SPARK);
    expect(said(db)).toBe('एक पल, देख रहा हूँ।');
    db = internet(db, { text: 'माइका शीट देखो', sources: SOURCES });
    expect(said(db)).toBe(
      'IFB माइक्रोवेव, स्पार्किंग। प्लग निकालो, कैपेसिटर डिस्चार्ज करो। माइका शीट देखो। काम बने तो बताओ। न बने तो बोलो, Rameshbhai को भेज दूँगा।',
    );
    expect(last(db).choices?.map((choice) => choice.label)).toEqual(['काम बन गया', 'नहीं बना', 'Rameshbhai को भेजो']);
    expect(lookup(tech(seed(), SPARK)).kind).toBe('web_lookup');
  });
  it('English', () => {
    let db = tech(as('en'), 'IFB microwave is sparking');
    expect(said(db)).toBe('One moment, looking it up.');
    db = internet(db, { text: 'Check the mica sheet for burn marks.', sources: SOURCES });
    expect(said(db)).toBe(
      "IFB microwave, sparking. Unplug it and discharge the capacitor. Check the mica sheet for burn marks. Tell me if it works. If it does not, say so and I will send it to Rameshbhai.",
    );
    // The first "it did not work" gets the internet once more; after the second answer, the Ustaad.
    expect(said(tech(db, 'it did not work'))).toBe('Looking a little further.');
    db = internet(tech(db, 'it did not work'), { text: 'Check the waveguide cover.' });
    db = internet(tech(db, 'it did not work'), { text: 'Check the stirrer motor.' });
    expect(said(tech(db, 'it did not work'))).toBe('We have tried what we could. Shall I send it to Rameshbhai now?');
  });
});

describe('what leaves the device', () => {
  it('is the machine, the fault and what was said about it: never a customer', () => {
    // Rohan has Mrs Shah's LG microwave open.
    const db = tech(seed(), 'LG microwave mein sparking');
    const request = assistRequest(db, db.users[0], lookup(db));
    expect(request).toEqual({
      lang: 'hinglish', machine: 'microwave', brand: 'LG', fault: 'sparking', statement: 'LG microwave mein sparking', ruledOut: [],
      safety: 'Unplug it and discharge the capacitor.', turns: [],
    });
    expect(JSON.stringify(request)).not.toMatch(/Shah|Vasna|Rohan/);
  });

  it('only words the app knows: a name, a phone number or noise is taken out first', () => {
    const lex = buildLexicon('appliance', []);
    expect(onlyKnownWords('Shah ji ke IFB microwave mein sparking ho rahi hai, phone 9876543210', lex)).toBe('ji ke IFB microwave mein sparking ho rahi hai');
    expect(onlyKnownWords('mica sheet theek hai, ab kya dekhun', lex)).toBe('mica sheet theek hai, ab kya dekhun');
    expect(onlyKnownWords('wo bhi dekh liya, aur batao', lex)).toContain('aur batao');
    expect(onlyKnownWords('Sharma aunty 22 Alkapuri Society 9825012345', lex)).not.toMatch(/Sharma|Alkapuri|9825012345/);
    expect(onlyKnownWords('2 saal purana hai, 350 rupaye', lex)).toBe('2 saal purana hai, 350 rupaye');
    expect(onlyKnownWords('Zzkrrt Qwpl', lex)).toBe('');
    expect(onlyKnownWords('माइका शीट ठीक है', lex)).toBe('माइका शीट ठीक है');
  });

  it('what he says in the conversation is cleaned the same way before it goes', () => {
    let db = tech(seed(), 'Shah ji ke IFB microwave mein sparking ho rahi hai');
    db = internet(db, { text: MICA, sources: SOURCES });
    db = tech(db, 'mica sheet theek hai, Shah ji bol rahe hain 9876543210 par call karo');
    const request = assistRequest(db, db.users[0], lookup(db));
    expect(JSON.stringify(request)).not.toMatch(/Shah|9876543210/);
    expect(request.statement).toContain('IFB microwave mein sparking');
    expect(request.turns[0]).toEqual({ role: 'assistant', text: MICA });
    expect(request.turns[1].text).toContain('mica sheet theek hai');
  });

  it('a failed or malformed reply from the server is an error, never an exception', async () => {
    const request = assistRequest(asked(), seed().users[0], lookup(asked()));
    const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    expect(await askInternet(request, reply(200, { status: 'found', text: 'Dekho', sources: [...SOURCES, { title: 'bad', url: 'javascript:alert(1)' }, 'junk'] }))).toEqual({
      status: 'found', text: 'Dekho', sources: SOURCES,
    });
    expect(await askInternet(request, reply(502, { status: 'error', reason: 'key_rejected' }))).toMatchObject({ status: 'error', text: '', sources: [] });
    expect(await askInternet(request, reply(200, { status: 'weird' }))).toMatchObject({ status: 'error', text: '', sources: [] });
    expect(await askInternet(request, reply(200, 'not an object'))).toMatchObject({ status: 'error', text: '', sources: [] });
    const offline = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await askInternet(request, offline)).toMatchObject({ status: 'error', text: '', sources: [] });
  });
});

describe('the model number helps the search', () => {
  it.each([
    ['LG MS2049 microwave garam nahi ho raha', 'MS2049'],
    ['Samsung fridge RT28-K3022 thanda nahi kar raha', 'RT28-K3022'],
    ['IFB 25PM-MEC2B mein sparking', '25PM-MEC2B'],
  ])('"%s" sends %s', (line, model) => {
    expect(modelOf(line)).toBe(model);
  });
  it.each(['Shah ji ka number 9876543210 hai', 'Mrs Shah, Vasna Bhayli', 'microwave garam nahi ho raha', 'bill 350 rupaye'])('"%s" sends no model', (line) => {
    expect(modelOf(line)).toBeUndefined();
  });
});
