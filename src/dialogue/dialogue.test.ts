import { describe, expect, it } from 'vitest';
import type { AudioVerdict, DB, Message, Payload } from '../domain/types';
import { diagnose, recheckIfRepeated, repeatVisitsOfFix, ustaadQueue, usualBill, verificationOf, verifiedJobs } from '../kb/kb';
import { createSeed, IDS } from '../store/seed';
import { technicianEnter, technicianTurn, undoLastJob } from './technician';
import { ustaadEnter, ustaadTurn } from './ustaad';
import { pastGuide } from './testkit';

/**
 * Acceptance tests. Every quoted line in the brief is asserted here, word for
 * word, against the seeded shop.
 */

const NOW = Date.UTC(2026, 10, 28, 9, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);

// Through the guided troubleshooting to the Ustaad offer, as before it existed (testkit.ts).
const tech = (db: DB, text: string, userId: string = IDS.rohan, payload?: Payload): DB =>
  pastGuide(technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', payload, now: tick() }), userId, tick);
/** A line from the microphone, with what was measured. `audio` absent = not measured. */
const spoken = (db: DB, text: string, audio?: AudioVerdict, userId: string = IDS.rohan): DB =>
  technicianTurn(db, { userId, text, source: 'mic', heard: { engine: 'sarvam', raw: text, shown: text, audio }, now: tick() });
const ust = (db: DB, text: string, payload?: Payload): DB =>
  ustaadTurn(db, { userId: IDS.ramesh, text, source: payload ? 'tap' : 'typed', payload, now: tick() });

const messages = (db: DB, userId: string): Message[] => db.convos[userId].messages;
const last = (db: DB, userId: string = IDS.rohan): Message => messages(db, userId).at(-1) as Message;
const said = (db: DB, userId: string = IDS.rohan): string => last(db, userId).text;
/** App lines since the last thing the person said. */
const replies = (db: DB, userId: string): string[] => {
  const all = messages(db, userId);
  const from = all.map((m) => m.from).lastIndexOf('user');
  return all.slice(from + 1).map((m) => m.text);
};

const Q1 = 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.';
const A1 =
  'LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.';
const JOB = 'LG microwave, heating issue, HV diode badla, 350 rupaye.';
const JOB_CONFIRM = 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?';

const seed = () => createSeed(NOW);

describe('seed data makes every number true', () => {
  const db = seed();
  const verified = verifiedJobs(db);
  const lit = verified.filter((j) => j.machine === 'microwave' && j.symptoms.includes('not_heating'));

  it('has exactly 40 verified jobs', () => {
    expect(verified).toHaveLength(40);
  });
  it('has fifteen microwaves that light up but do not heat', () => {
    expect(lit).toHaveLength(15);
    const lg = lit.filter((j) => j.brand === 'lg');
    expect(lg).toHaveLength(11);
    expect(lg.filter((j) => j.fix === 'replace:hv_diode')).toHaveLength(9);
    expect(lg.filter((j) => j.fix === 'replace:magnetron')).toHaveLength(2);
    const others = lit.filter((j) => j.brand !== 'lg');
    expect(others).toHaveLength(4);
    expect(new Set(others.map((j) => j.brand)).size).toBe(4);
    expect(others.filter((j) => j.fix === 'replace:hv_diode')).toHaveLength(3);
    expect(others.filter((j) => j.fix === 'replace:magnetron')).toHaveLength(1);
  });
  it('has the stated prices and usual bill', () => {
    expect(db.prices.hv_diode).toBe(40);
    expect(db.prices.magnetron).toBe(1800);
    expect(usualBill(db, 'microwave', 'replace:hv_diode')).toBe(350);
  });
  it('covers no sparking job', () => {
    expect(db.jobs.some((j) => j.symptoms.includes('sparking'))).toBe(false);
  });
  it("has Rohan's pending Samsung HV capacitor fix and Mrs Shah's open LG microwave", () => {
    const pending = db.fixes.filter((f) => f.status === 'pending');
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ machine: 'microwave', brand: 'samsung', fix: 'replace:hv_capacitor', submittedBy: IDS.rohan });
    const open = db.jobs.filter((j) => j.status === 'open');
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ technicianId: IDS.rohan, machine: 'microwave', brand: 'lg', customer: { name: 'Shah', title: 'Mrs' } });
  });
  it('is a shop of four technicians, two Ustaads (the Ustaad varies by product) and the owner', () => {
    expect(db.users).toHaveLength(7);
    expect(db.users.filter((u) => u.role === 'technician')).toHaveLength(4);
    expect(db.users.filter((u) => u.role === 'ustaad').map((u) => u.name)).toEqual(['Rameshbhai', 'Mukeshbhai']);
    expect(db.users.filter((u) => u.role === 'owner').map((u) => u.name)).toEqual(['Hasmukhbhai']);
    expect(db.shop.ustaadByMachine).toMatchObject({ microwave: IDS.ramesh, fridge: IDS.mukesh, ac: IDS.ramesh });
  });
});

describe('when Rohan is stuck', () => {
  it('steps 1–2: answers from the shop record, warning first', () => {
    const db = tech(seed(), Q1);
    expect(said(db)).toBe(A1);
    const card = last(db).card;
    expect(card?.type).toBe('diagnosis');
    if (card?.type !== 'diagnosis') throw new Error('no card');
    expect(card.diagnosis.group).toEqual({ kind: 'brand', id: 'lg' });
    expect(card.diagnosis.total).toBe(11);
    expect(card.diagnosis.fixes.map((f) => [f.fix, f.count])).toEqual([
      ['replace:hv_diode', 9],
      ['replace:magnetron', 2],
    ]);
    // Every count can be traced to real job records.
    expect(card.diagnosis.fixes[0].jobIds).toHaveLength(9);
  });

  it('speaks numbers as words, gets to the point, and says no amount before the job is done', () => {
    const db = tech(seed(), Q1);
    const say = last(db).say;
    // The machine and fault he just said, the likely bill and the part's price stay on the screen only.
    // What to do comes first, then how often it was the cause.
    expect(say?.hi).toBe('प्लग निकालो, कैपेसिटर डिस्चार्ज करो। एच वी डायोड चेक करो। ग्यारह में से नौ बार वही निकला। मैग्नेट्रॉन से पहले डायोड चेक करो।');
    expect(say?.en).not.toMatch(/rupaye|bill/i);
    expect(said(db)).toContain('Bill lagbhag ₹350.');
    expect(said(db)).toMatch(/^LG microwave, garam nahi ho raha\./);
  });

  it('step 3: "Diode theek hai." moves to the next fix', () => {
    let db = tech(seed(), Q1);
    db = tech(db, 'Diode theek hai.');
    expect(said(db)).toBe('Toh magnetron check karo. 11 mein se 2 baar wahi nikla.');
  });

  it('when every recorded fix is ruled out it offers the Ustaad', () => {
    let db = tech(seed(), Q1);
    db = tech(db, 'Diode theek hai.');
    db = tech(db, 'Magnetron bhi theek hai');
    expect(said(db)).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  });

  it('step 4: with no symptom it asks the either-or question first', () => {
    let db = tech(seed(), 'Microwave nahi chal raha');
    expect(said(db)).toBe('Display band hai, ya light chalu hai par garam nahi ho raha?');
    expect(last(db).choices?.map((c) => c.label)).toEqual(['Display band hai', 'Light chalu, garam nahi', 'Kuch aur']);
    // Answering by voice keeps the machine that was already said.
    const spoken = tech(db, 'light chalu hai par garam nahi ho raha');
    expect(said(spoken)).toContain('Microwave ke aise 15 mein se 12 mein HV diode kharab nikla.');
    // Answering by tap works the same way.
    db = tech(db, 'Display band hai', IDS.rohan, { kind: 'symptoms', ids: ['display_off'] });
    expect(said(db)).toBe(
      'Microwave, display band hai. Plug nikaalo, capacitor discharge karo. Microwave ke aise 4 mein se 3 mein fuse kharab nikla. Bill lagbhag ₹250.',
    );
  });

  it('every button has a spoken equivalent: "kuch aur" and "rehne do"', () => {
    let db = tech(seed(), 'Microwave nahi chal raha');
    db = tech(db, 'kuch aur');
    expect(said(db)).toBe('Microwave mein kya dikkat hai?');
    expect(last(db).choices?.map((c) => c.label)).toContain('Sparking');
    db = tech(db, 'rehne do');
    expect(said(db)).toBe('Theek hai.');
    expect(db.convos[IDS.rohan].pending).toBeNull();
    // Leaving a job that is waiting for "yes" saves nothing.
    let job = tech(seed(), JOB);
    job = tech(job, 'rehne do');
    expect(said(job)).toBe('Theek hai, save nahi kiya.');
    expect(job.jobs.filter((j) => j.status === 'done')).toHaveLength(41);
    expect(job.jobs.some((j) => j.status === 'open')).toBe(true);
  });

  it('never makes up a fix: no record means it only offers to ask Rameshbhai', () => {
    let db = tech(seed(), 'IFB microwave mein sparking');
    expect(said(db)).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
    // No fix is offered: only a card saying the shop has no verified record.
    expect(last(db).card).toMatchObject({ type: 'no_record' });
    db = tech(db, 'yes');
    expect(said(db)).toBe('Bhej diya. Jawab aane tak part mat badlo.');
    expect(db.questions).toHaveLength(1);
    expect(db.questions[0]).toMatchObject({ askedBy: IDS.rohan, machine: 'microwave', brand: 'ifb', symptoms: ['sparking'], status: 'pending' });
    // Asking the same thing again does not send it twice.
    db = tech(db, 'IFB microwave mein sparking');
    expect(said(db)).toBe('Ye sawaal pehle se Rameshbhai ke paas hai. Jawab aane tak part mat badlo.');
    expect(db.questions).toHaveLength(1);
  });
});

describe('when the job is done', () => {
  it('steps 5–7: one sentence, read back, saved on "yes"', () => {
    let db = tech(seed(), JOB);
    expect(said(db)).toBe(JOB_CONFIRM);
    expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(41);
    db = tech(db, 'Yes.');
    expect(said(db)).toBe('Ho gaya. Bill tayyar hai.');
    const job = db.jobs.find((j) => j.customer?.name === 'Shah');
    expect(job).toMatchObject({
      status: 'done', machine: 'microwave', brand: 'lg', symptoms: ['not_heating'], fix: 'replace:hv_diode', part: 'hv_diode',
      amount: 350, technicianId: IDS.rohan, statement: JOB,
    });
    expect(job?.billNo).toBeTruthy();
    // Nothing waits for Rameshbhai: a fix he approved for that fault counts at once.
    expect(verificationOf(db, job!)).toBe('verified');
    expect(verifiedJobs(db)).toHaveLength(41);
    expect(db.jobs.some((j) => j.status === 'open')).toBe(false);
    const again = tech(db, Q1);
    expect(said(again)).toContain('LG ke aise 12 mein se 10 mein HV diode kharab nikla.');
  });

  it('asking first is optional, and what was asked is not asked again', () => {
    let db = tech(seed(), Q1);
    db = tech(db, 'HV diode badla, 350 rupaye');
    expect(said(db)).toBe(JOB_CONFIRM);
    db = tech(db, 'yes');
    const job = db.jobs.find((j) => j.customer?.name === 'Shah');
    expect(job?.symptoms).toEqual(['light_on', 'plate_rotating', 'not_heating']);
  });

  it('does not carry the fault over to a job with a fix the answer never listed', () => {
    let db = tech(seed(), Q1);
    db = tech(db, 'LG microwave, fuse badla, 300 rupaye');
    // Fuse was not among the fixes for "not heating", so the fault is asked, not assumed.
    expect(said(db)).toBe('Dikkat kya thi?');
    expect(last(db).choices?.at(-1)?.label).toBe('Pata nahi');
    db = tech(db, 'bilkul band tha');
    expect(said(db)).toBe('Shah ji ka LG microwave, fuse badla, bill ₹300. Yes ya no?');
    db = tech(db, 'yes');
    expect(db.jobs.find((j) => j.customer?.name === 'Shah')?.symptoms).toEqual(['no_power']);
  });

  it('in every language only "yes" saves', () => {
    let db = tech(seed(), JOB);
    for (const word of ['haan', 'hmm', 'ok', 'theek hai', 'हाँ', 'ji']) {
      db = tech(db, word);
      expect(said(db), word).toBe('Yes ya no boliye.');
      expect(db.jobs.filter((j) => j.status === 'done'), word).toHaveLength(41);
      expect(db.convos[IDS.rohan].pending?.kind, word).toBe('confirm_job');
    }
    db = tech(db, 'yes');
    expect(said(db)).toBe('Ho gaya. Bill tayyar hai.');
  });

  it('on "no" it asks what is wrong and re-asks only that', () => {
    let db = tech(seed(), JOB);
    db = tech(db, 'no');
    expect(said(db)).toBe('Kya galat hai: machine, part ya paisa?');
    expect(last(db).choices?.map((c) => c.label)).toEqual(['Machine', 'Part', 'Paisa']);
    db = tech(db, 'paisa');
    expect(said(db)).toBe('Kitna paisa liya?');
    db = tech(db, '400');
    expect(said(db)).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹400. Yes ya no?');
    db = tech(db, 'no');
    db = tech(db, 'part');
    expect(said(db)).toBe('Kya badla ya theek kiya?');
    db = tech(db, 'magnetron');
    expect(said(db)).toBe('Shah ji ka LG microwave, magnetron badla, bill ₹400. Yes ya no?');
    db = tech(db, 'no');
    db = tech(db, 'machine');
    expect(said(db)).toBe('Kaunsi machine thi?');
    db = tech(db, 'Samsung microwave');
    // A different machine is no longer Mrs Shah's open job.
    expect(said(db)).toBe('Samsung microwave, magnetron badla, bill ₹400. Yes ya no?');
  });

  it('an amount over three times the usual bill is checked', () => {
    let db = tech(seed(), 'LG microwave, heating issue, HV diode badla, 3500 rupaye.');
    expect(said(db)).toBe('₹3,500 ya ₹350?');
    expect(last(db).choices?.map((c) => c.label)).toEqual(['₹3,500', '₹350']);
    db = tech(db, '350');
    expect(said(db)).toBe(JOB_CONFIRM);
    // The other answer is accepted too, and is not asked twice.
    let other = tech(seed(), 'LG microwave, heating issue, HV diode badla, 3500 rupaye.');
    other = tech(other, 'teen hazaar paanch sau');
    expect(said(other)).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹3,500. Yes ya no?');
  });

  it('asks one thing at a time for what is missing', () => {
    let db = tech(seed(), 'Voltas AC, thanda nahi kar raha, gas bhari');
    expect(said(db)).toBe('Kitna paisa liya?');
    db = tech(db, '2800 rupaye');
    expect(said(db)).toBe('Voltas AC, gas bhari, bill ₹2,800. Yes ya no?');
  });

  it('a job done free of charge can be logged, and does not drag the usual bill down', () => {
    let db = tech(seed(), 'LG microwave, heating issue, HV diode badla, free mein');
    expect(said(db)).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹0. Yes ya no?');
    db = tech(db, 'yes');
    expect(db.jobs.find((j) => j.customer?.name === 'Shah')?.amount).toBe(0);
    expect(usualBill(db, 'microwave', 'replace:hv_diode')).toBe(350);
    // Asked for the amount, "free" is an answer.
    let asked = tech(seed(), 'Voltas AC, thanda nahi kar raha, gas bhari');
    expect(said(asked)).toBe('Kitna paisa liya?');
    asked = tech(asked, 'free');
    expect(said(asked)).toBe('Voltas AC, gas bhari, bill ₹0. Yes ya no?');
  });

  it('a new fix that worked is a trial: never in Rameshbhai\'s queue, trusted once it works on a second job', () => {
    const before = ustaadQueue(seed(), IDS.ramesh).length;
    let db = tech(seed(), 'IFB microwave, garam nahi ho raha, HV transformer badla, 2200 rupaye');
    expect(said(db)).toBe('IFB microwave, HV transformer badla, bill ₹2,200. Yes ya no?');
    db = tech(db, 'yes');
    expect(said(db)).toBe('Ho gaya. Bill tayyar hai.');
    const record = () => db.fixes.find((f) => f.fix === 'replace:hv_transformer' && f.machine === 'microwave')!;
    // One job: a trial, not yet counted, and not queued for the Ustaad.
    expect(verificationOf(db, db.jobs.at(-1)!)).toBe('pending');
    expect(record()).toMatchObject({ status: 'pending', trial: true });
    expect(verifiedJobs(db)).toHaveLength(40);
    expect(ustaadQueue(db, IDS.ramesh)).toHaveLength(before);
    // The same fix works on a second job for the same fault: trusted, both jobs count.
    db = tech(db, 'Samsung microwave, garam nahi ho raha, HV transformer badla, 2100 rupaye', IDS.imran);
    db = tech(db, 'yes', IDS.imran);
    expect(record()).toMatchObject({ status: 'approved', trusted: 'worked' });
    expect(record().trial).toBeUndefined();
    expect(verifiedJobs(db)).toHaveLength(42);
    expect(ustaadQueue(db, IDS.ramesh)).toHaveLength(before);
  });

  it('a double submission is caught', () => {
    let db = tech(seed(), 'Samsung fridge, thanda nahi kar raha, relay badla, 600 rupaye');
    db = tech(db, 'yes');
    const count = db.jobs.length;
    db = tech(db, 'Samsung fridge, thanda nahi kar raha, relay badla, 600 rupaye');
    expect(said(db)).toBe('Ye job abhi save hua hai. Dobara save karoon? Yes ya no?');
    db = tech(db, 'no');
    expect(said(db)).toBe('Theek hai, save nahi kiya.');
    expect(db.jobs).toHaveLength(count);
  });

  it('the last save can be undone in one step', () => {
    let db = tech(seed(), JOB);
    db = tech(db, 'yes');
    db = undoLastJob(db, IDS.rohan, tick());
    expect(said(db)).toBe('Job hata diya.');
    const shah = db.jobs.find((j) => j.customer?.name === 'Shah');
    expect(shah?.status).toBe('open');
    expect(shah?.fix).toBeUndefined();
    expect(verifiedJobs(db)).toHaveLength(40);
  });
});

describe('when Rameshbhai is free', () => {
  const enter = (db: DB) => ustaadEnter(db, IDS.ramesh, tick());

  it('step 8: new fixes only, approved with "yes", tip saved on "yes"', () => {
    let db = enter(seed());
    expect(said(db, IDS.ramesh)).toBe('Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
    expect(last(db, IDS.ramesh).choices?.map((c) => c.label)).toEqual(['Yes', 'No', 'Aur jaankari maango']);

    db = ust(db, 'haan');
    expect(said(db, IDS.ramesh)).toBe('Yes ya no boliye.');
    expect(db.fixes.find((f) => f.fix === 'replace:hv_capacitor')?.status).toBe('pending');

    db = ust(db, 'yes');
    expect(said(db, IDS.ramesh)).toBe('Pakka ho gaya.');
    const record = () => db.fixes.find((f) => f.fix === 'replace:hv_capacitor')!;
    expect(record()).toMatchObject({ status: 'approved', decidedBy: IDS.ramesh });

    db = ust(db, 'HV fuse bhi check karna');
    expect(said(db, IDS.ramesh)).toBe('Tip: HV fuse bhi check karna. Yes ya no?');
    expect(record().tip).toBeUndefined();
    db = ust(db, 'yes');
    expect(replies(db, IDS.ramesh)[0]).toBe('Pakka ho gaya.');
    expect(record().tip?.text).toBe('HV fuse bhi check karna');
  });

  it('"yes" and the tip in one breath: approved at once, the tip still read back and saved on its own "yes"', () => {
    let db = enter(seed());
    db = ust(db, 'Yes, HV fuse bhi check karna');
    expect(replies(db, IDS.ramesh)).toEqual(['Pakka ho gaya.', 'Tip: HV fuse bhi check karna. Yes ya no?']);
    const record = () => db.fixes.find((f) => f.fix === 'replace:hv_capacitor')!;
    expect(record().status).toBe('approved');
    expect(record().tip).toBeUndefined();
    db = ust(db, 'yes');
    expect(record().tip?.text).toBe('HV fuse bhi check karna');
  });

  it('an approved fix is available to technicians immediately', () => {
    const before = diagnose(seed(), { machine: 'microwave', brand: 'samsung', symptoms: ['not_heating'] }, [], NOW);
    expect(before.total).toBe(15);
    expect(before.fixes.map((f) => f.fix)).not.toContain('replace:hv_capacitor');

    let db = enter(seed());
    db = ust(db, 'yes');
    expect(verifiedJobs(db)).toHaveLength(41);
    const asked = tech(db, 'Samsung microwave garam nahi ho raha', IDS.imran);
    expect(said(asked, IDS.imran)).toContain('Microwave ke aise 16 mein se 12 mein HV diode kharab nikla.');
    const card = last(asked, IDS.imran).card;
    if (card?.type !== 'diagnosis') throw new Error('no card');
    expect(card.diagnosis.fixes.map((f) => [f.fix, f.count])).toContainEqual(['replace:hv_capacitor', 1]);

    // Rohan hears that his fix was confirmed the next time he opens the app.
    const rohan = technicianEnter(db, IDS.rohan, tick());
    expect(said(rohan)).toBe('Rameshbhai ne aapka fix pakka kar diya: Samsung microwave, HV capacitor badla.');
  });

  it('a rejected fix never enters the knowledge base', () => {
    let db = enter(seed());
    db = ust(db, 'no');
    expect(replies(db, IDS.ramesh)[0]).toBe('Theek hai. Ye fix record mein nahi jayega.');
    const record = db.fixes.find((f) => f.fix === 'replace:hv_capacitor')!;
    expect(record.status).toBe('rejected');
    expect(verifiedJobs(db)).toHaveLength(40);
    const job = db.jobs.find((j) => j.fix === 'replace:hv_capacitor')!;
    expect(job.status).toBe('done'); // the job and its bill stay on record
    expect(verificationOf(db, job)).toBe('rejected');
    const asked = tech(db, 'Samsung microwave garam nahi ho raha', IDS.imran);
    const card = last(asked, IDS.imran).card;
    if (card?.type !== 'diagnosis') throw new Error('no card');
    expect(card.diagnosis.total).toBe(15);
    expect(card.diagnosis.fixes.map((f) => f.fix)).not.toContain('replace:hv_capacitor');
    // The same fix logged again does not sneak in as verified.
    let again = tech(db, 'Samsung microwave, garam nahi ho raha, HV capacitor badla, 650 rupaye', IDS.imran);
    again = tech(again, 'yes', IDS.imran);
    expect(verifiedJobs(again)).toHaveLength(40);
    expect(verificationOf(again, again.jobs.at(-1)!)).toBe('rejected');
  });

  it('step 9: his answer is read back, saved on "yes", and heard by Rohan and whoever asks next', () => {
    let db = tech(seed(), 'IFB microwave mein sparking');
    db = tech(db, 'yes');
    db = enter(db);
    db = ust(db, 'yes'); // the pending Samsung fix comes first
    db = ust(db, 'next');
    // What the guide had him check comes with the question.
    expect(said(db, IDS.ramesh)).toBe('Rohan ka sawaal: IFB microwave mein sparking. mica sheet, andar ki body (cavity), magnetron check ho chuka hai.');

    db = ust(db, 'Mica sheet jal gayi hogi, badal do');
    expect(said(db, IDS.ramesh)).toBe('Jawab: Mica sheet jal gayi hogi, badal do. Yes ya no?');
    expect(db.questions[0].status).toBe('pending');
    db = ust(db, 'hmm');
    expect(said(db, IDS.ramesh)).toBe('Yes ya no boliye.');
    db = ust(db, 'yes');
    expect(replies(db, IDS.ramesh)).toEqual(['Pakka ho gaya. Rohan ko bhej diya.', 'Abhi koi sawaal ya naya fix baaki nahi hai.']);
    expect(db.questions[0]).toMatchObject({ status: 'answered', answer: { text: 'Mica sheet jal gayi hogi, badal do', by: IDS.ramesh } });

    // Rohan hears it. He was warned when he first asked, so the warning is not repeated.
    const rohan = technicianEnter(db, IDS.rohan, tick());
    expect(messages(rohan, IDS.rohan).map((m) => m.text)).toContain(
      'Jawab aa gaya. IFB microwave, sparking. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.',
    );
    // Whoever asks next hears it too, with the safety warning first.
    const imran = tech(db, 'IFB microwave mein sparking ho rahi hai', IDS.imran);
    expect(said(imran, IDS.imran)).toBe(
      'IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.',
    );
    // The fix he named is approved for that fault, so the job counts at once.
    let job = tech(db, 'IFB microwave, sparking, mica sheet badli, 250 rupaye');
    expect(said(job)).toBe('IFB microwave, mica sheet badli, bill ₹250. Yes ya no?');
    job = tech(job, 'yes');
    expect(verificationOf(job, job.jobs.at(-1)!)).toBe('verified');
  });

  it('a negated answer is kept as words and never becomes a fix', () => {
    let db = tech(seed(), 'IFB microwave mein sparking');
    db = tech(db, 'yes');
    db = enter(db);
    db = ust(db, 'no');
    const fixesBefore = db.fixes.length;
    db = ust(db, 'Magnetron mat badlo, pehle andar safai karo');
    db = ust(db, 'yes');
    expect(db.fixes).toHaveLength(fixesBefore);
    expect(db.questions[0].answer?.fixRecordId).toBeUndefined();
  });

  it('a fix with no fault named, from someone with no Ustaad set, still reaches the shop’s Ustaad', () => {
    const db = seed();
    db.users.push({ id: 'u_new', name: 'Farhan', role: 'technician', lang: 'hinglish' });
    // With no fault it vouches for nothing yet, so the Ustaad says what it fixed.
    let logged = technicianTurn(db, { userId: 'u_new', text: 'Kent RO, pump badla, 1500 rupaye', source: 'typed', now: tick() });
    logged = technicianTurn(logged, { userId: 'u_new', text: 'pata nahi', source: 'typed', now: tick() });
    logged = technicianTurn(logged, { userId: 'u_new', text: 'yes', source: 'typed', now: tick() });
    const waiting = ustaadQueue(logged, IDS.ramesh).map((item) => (item.kind === 'fix' ? item.record.fix : 'question'));
    expect(waiting).toEqual(['replace:hv_capacitor', 'replace:pump']);
  });

  it('says so when nothing is waiting', () => {
    let db = enter(seed());
    db = ust(db, 'no');
    expect(replies(db, IDS.ramesh)).toEqual(['Theek hai. Ye fix record mein nahi jayega.', 'Abhi koi sawaal ya naya fix baaki nahi hai.']);
  });
});

describe('the main risk: a fix that was followed but did not work', () => {
  const fanAnswer = 'Fan, dheere chal raha hai. Main switch band karo. Fan ke aise 3 mein se 3 mein capacitor kharab nikla. Bill lagbhag ₹180.';

  it('two repeat visits send the fix back to Rameshbhai; until he decides it is still named, with the caution said aloud', () => {
    const db = seed();
    const fanJobs = db.jobs.filter((j) => j.machine === 'fan');
    const recordId = fanJobs[0].fixRecordId as string;
    expect(said(tech(db, 'fan dheere chal raha hai'))).toBe(fanAnswer);

    fanJobs[0].repeatVisits = 1;
    expect(recheckIfRepeated(db, recordId, NOW)).toBe(false);
    fanJobs[1].repeatVisits = 1;
    expect(repeatVisitsOfFix(db, recordId)).toBe(2);
    expect(recheckIfRepeated(db, recordId, NOW)).toBe(true);

    const record = db.fixes.find((f) => f.id === recordId)!;
    expect(record).toMatchObject({ status: 'approved', recheck: { reason: 'repeat_visits', repeatVisits: 2 } });
    expect(verifiedJobs(db)).toHaveLength(40);
    // The counts stay as recorded. Hiding the fix would only push the next one forward on fewer jobs.
    expect(said(tech(db, 'fan dheere chal raha hai'))).toBe(
      'Fan, dheere chal raha hai. Main switch band karo. Fan ke aise 3 mein se 3 mein capacitor kharab nikla. Is fix ke baad 2 baar customer wapas aaya, Rameshbhai dobara check kar rahe hain. Bill lagbhag ₹180.',
    );
    // The same visits do not send it twice while he has not answered.
    expect(recheckIfRepeated(db, recordId, NOW)).toBe(false);

    // Rameshbhai is asked again, with the reason.
    let u = ustaadEnter(db, IDS.ramesh, tick());
    u = ust(u, 'yes'); // Rohan's Samsung fix, which was waiting first
    u = ust(u, 'next');
    expect(said(u, IDS.ramesh)).toBe('Dobara check: Fan, dheere chal raha hai, capacitor badla. Is par 2 baar customer wapas aaya. Abhi bhi pakka hai? Yes ya no?');
    u = ust(u, 'yes');
    expect(u.fixes.find((f) => f.id === recordId)).toMatchObject({ status: 'approved', reviewedRepeatVisits: 2 });
    expect(u.fixes.find((f) => f.id === recordId)?.recheck).toBeUndefined();
    expect(said(tech(u, 'fan dheere chal raha hai', IDS.imran), IDS.imran)).toBe(fanAnswer);
    // The same two visits do not send it back a second time.
    expect(recheckIfRepeated(u, recordId, NOW)).toBe(false);
  });

  it('if he says no on the re-check, the fix leaves the knowledge base', () => {
    const db = seed();
    const fanJobs = db.jobs.filter((j) => j.machine === 'fan');
    const recordId = fanJobs[0].fixRecordId as string;
    fanJobs[0].repeatVisits = 2;
    recheckIfRepeated(db, recordId, NOW);
    let u = ustaadEnter(db, IDS.ramesh, tick());
    u = ust(u, 'no'); // Rohan's Samsung fix
    expect(said(u, IDS.ramesh)).toContain('Dobara check: Fan, dheere chal raha hai');
    u = ust(u, 'no');
    expect(u.fixes.find((f) => f.id === recordId)?.status).toBe('rejected');
    expect(u.jobs.filter((j) => j.machine === 'fan').every((j) => verificationOf(u, j) === 'rejected')).toBe(true);
    expect(said(tech(u, 'fan dheere chal raha hai'))).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  });
});

describe('noise, accents, mixed languages and misheard input', () => {
  it('noise: empty or unintelligible input, then tap buttons after two tries', () => {
    let db = tech(seed(), '');
    expect(said(db)).toBe('Koi shabd nahi mila. Dobara bolo, ya likh do.');
    db = tech(db, 'khrrr shhh');
    expect(said(db)).toBe('Abhi bhi samajh nahi aaya. Button dabakar batao: kaunsi machine hai?');
    expect(db.convos[IDS.rohan].tapMode).toBe(true);
    expect(last(db).choices?.[0].label).toBe('Microwave'); // the open job's machine comes first
    db = tech(db, 'Microwave', IDS.rohan, { kind: 'machine', id: 'microwave' });
    expect(said(db)).toBe('Microwave mein kya dikkat hai?');
    db = tech(db, 'Garam nahi ho raha', IDS.rohan, { kind: 'symptoms', ids: ['not_heating'] });
    expect(said(db)).toContain('Microwave ke aise 15 mein se 12 mein HV diode kharab nikla.');
    expect(db.convos[IDS.rohan].tapMode).toBe(false);
    expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(41); // nothing was saved along the way
  });

  it('a job with neither machine nor symptom is not saved; only the machine is asked for, and the amount is kept', () => {
    const before = seed();
    const db = tech(before, 'badla 350 rupaye');
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'job_missing', field: 'machine', draft: { amount: 350 } });
    expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(seed().jobs.filter((j) => j.status === 'done').length);
  });

  describe('a line that could not be used gets its real cause, never a guess about distance', () => {
    it.each<[AudioVerdict | undefined, string]>([
      ['weak', 'Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.'],
      ['no-speech', 'Koi bolta hua sunai nahi diya. Bolo dabao aur dobara bolo.'],
      ['silent', 'Mic se koi awaaz nahi aayi. Dekho mic band ya dhaka toh nahi hai, phir dobara bolo.'],
      ['too-short', 'Recording bahut chhoti thi. Bolo dabao, poori baat bolo, phir Ruko dabao.'],
      ['noisy', 'Peeche shor bahut hai. Thoda shaant jagah se dobara bolo.'],
      ['ok', 'Awaaz aayi, par shabd saaf samajh nahi aaye. Dobara bolo, ya likh do.'],
      [undefined, 'Koi shabd nahi mila. Dobara bolo, ya likh do.'],
    ])('no words, measured as %s', (audio, line) => {
      expect(said(spoken(seed(), '', audio))).toBe(line);
    });

    it('words that name no machine or fault are shown back, with no advice about the phone', () => {
      const db = spoken(seed(), 'check the capacitor but first verify the power supply', 'ok');
      expect(said(db)).toBe(
        'Suna: "check the capacitor but first verify the power supply". Par machine ya dikkat samajh nahi aayi. Machine aur dikkat bolo, ya upar likha theek karo.',
      );
      expect(said(db)).not.toMatch(/paas|closer/i);
      // Spoken without repeating the misheard words.
      expect(last(db).say?.en).toBe('Suna, par machine ya dikkat samajh nahi aayi. Machine aur dikkat bolo.');
    });

    it('only a measured weak level brings up the phone, and a typed line never does', () => {
      expect(said(spoken(seed(), 'khrrr shhh', 'weak'))).toBe('Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.');
      expect(said(spoken(seed(), 'khrrr shhh'))).not.toMatch(/paas/);
      expect(said(tech(seed(), 'khrrr shhh'))).not.toMatch(/paas/);
    });

    it('the raw transcript is stored on the message beside what was sent', () => {
      const db = technicianTurn(seed(), {
        userId: IDS.rohan,
        text: 'LG microwave garam nahi ho raha',
        source: 'mic',
        heard: { engine: 'sarvam', raw: 'L G micro wave garam nahi ho raha', shown: 'LG microwave garam nahi ho raha', audio: 'ok' },
        now: tick(),
      });
      const mine = messages(db, IDS.rohan).filter((m) => m.from === 'user').at(-1) as Message;
      expect(mine.text).toBe('LG microwave garam nahi ho raha');
      expect(mine.heard?.raw).toBe('L G micro wave garam nahi ho raha');
    });

    it('in English and Hindi too', () => {
      let db = seed();
      db.users = db.users.map((u) => (u.id === IDS.rohan ? { ...u, lang: 'en' } : u));
      expect(said(spoken(db, '', 'no-speech'))).toBe("I couldn't detect speech. Please try speaking again.");
      db = seed();
      db.users = db.users.map((u) => (u.id === IDS.rohan ? { ...u, lang: 'hi' } : u));
      expect(said(spoken(db, '', 'noisy'))).toBe('पीछे शोर बहुत है। थोड़ी शांत जगह से दोबारा बोलें।');
    });
  });

  it('accents: built-in mispronunciations are understood', () => {
    let db = tech(seed(), 'LG microwave bilkul band hai, phuse ud gaya lagta hai');
    expect(said(db)).toContain('Microwave ke aise 4 mein se 3 mein fuse kharab nikla.');
    db = tech(seed(), 'LG microwave, heating issue, high woltage diode badla, 350 rupaye');
    expect(said(db)).toBe(JOB_CONFIRM);
  });

  it('accents: when unsure it asks, and after "yes" remembers the word', () => {
    let db = tech(seed(), 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye');
    expect(said(db)).toBe('Magnetron bola?');
    db = tech(db, 'haan');
    expect(said(db)).toBe('Yes ya no boliye.');
    expect(db.words).toHaveLength(0);
    db = tech(db, 'yes');
    expect(db.words).toHaveLength(1);
    expect(db.words[0]).toMatchObject({ phrase: 'megnetron', target: { kind: 'part', id: 'magnetron' }, origin: 'confirmed' });
    // It carries on with the line that was interrupted.
    expect(replies(db, IDS.rohan)).toEqual([
      'Yaad rakh liya: megnetron matlab magnetron.',
      'Samsung microwave, magnetron badla, bill ₹2,400. Yes ya no?',
    ]);
    // Next time there is no question.
    const next = tech(db, 'no');
    const later = tech(tech(next, 'machine', IDS.rohan, { kind: 'cancel' }), 'megnetron theek hai', IDS.imran);
    expect(said(later, IDS.imran)).not.toBe('Magnetron bola?');
  });

  it('anyone can teach the shop a word by voice', () => {
    let db = tech(seed(), 'Naya shabd: pankho matlab fan');
    expect(said(db)).toBe('Pankho matlab fan?');
    db = tech(db, 'hmm');
    expect(said(db)).toBe('Yes ya no boliye.');
    db = tech(db, 'yes');
    expect(said(db)).toBe('Yaad rakh liya: pankho matlab fan.');
    expect(db.words[0]).toMatchObject({ phrase: 'pankho', target: { kind: 'machine', id: 'fan' }, origin: 'taught', addedBy: IDS.rohan });
    // Another technician benefits straight away.
    const jignesh = tech(db, 'pankho dheere chal raha hai', IDS.jignesh);
    expect(said(jignesh, IDS.jignesh)).toBe('Fan, dheere chal raha hai. Main switch band karo. Fan ke aise 3 mein se 3 mein capacitor kharab nikla. Bill lagbhag ₹180.');
    // Words in any script can be taught, and by the Ustaad too.
    let u = ustaadEnter(db, IDS.ramesh, tick());
    u = ust(u, 'no');
    u = ust(u, 'नया शब्द: ओवनियो मतलब microwave');
    expect(said(u, IDS.ramesh)).toBe('ओवनियो matlab microwave?');
  });

  it('a word the list already knows cannot be given a new meaning', () => {
    let db = tech(seed(), 'Naya shabd: diode matlab magnetron');
    expect(said(db)).toBe('"diode" pehle se list mein hai. Iska matlab badla nahi ja sakta.');
    expect(db.convos[IDS.rohan].pending).toBeNull();
    db = tech(db, 'yes');
    expect(db.words).toHaveLength(0);
    expect(said(tech(seed(), 'Naya shabd: wala matlab fan'))).toBe('"wala" pehle se list mein hai. Iska matlab badla nahi ja sakta.');
  });

  it('a clarification answer is read for the machine under discussion', () => {
    let db = tech(seed(), 'Microwave nahi chal raha');
    db = tech(db, 'khana thanda hi rehta hai');
    expect(said(db)).toContain('Microwave ke aise 15 mein se 12 mein HV diode kharab nikla.');
  });

  it('mixed languages: three ways to say it, one symptom, one answer', () => {
    for (const line of ['LG microwave garam nathi thatu', 'LG microwave garam nahi ho raha', 'LG microwave not heating', 'एलजी माइक्रोवेव गरम नहीं हो रहा']) {
      expect(said(tech(seed(), line)), line).toBe(A1);
    }
  });

  it('a stray yes with nothing pending saves nothing', () => {
    const db = tech(seed(), 'yes');
    expect(said(db)).toBe('Abhi koi sawaal baaki nahi hai. Machine aur dikkat bolo.');
  });
});

describe('replies stay in the person’s language', () => {
  const inLang = (lang: 'hi' | 'en'): DB => {
    const db = seed();
    for (const u of db.users) u.lang = lang;
    return db;
  };

  it('Hindi', () => {
    let db = tech(inLang('hi'), Q1);
    expect(said(db)).toBe(
      'LG माइक्रोवेव, गरम नहीं हो रहा। प्लग निकालो, कैपेसिटर डिस्चार्ज करो। LG के ऐसे 11 में से 9 में HV डायोड ख़राब निकला। मैग्नेट्रॉन से पहले ₹40 का डायोड चेक करो। बिल लगभग ₹350।',
    );
    db = tech(db, 'डायोड ठीक है');
    expect(said(db)).toBe('तो मैग्नेट्रॉन चेक करो। 11 में से 2 बार वही निकला।');
    db = tech(db, JOB);
    expect(said(db)).toBe('Shah जी का LG माइक्रोवेव, HV डायोड बदला, बिल ₹350। Yes या no?');
    db = tech(db, 'हाँ');
    expect(said(db)).toBe('Yes या no बोलिए।');
    db = tech(db, 'यस');
    expect(said(db)).toBe('हो गया। बिल तैयार है।');
    const u = ustaadEnter(db, IDS.ramesh, tick());
    expect(said(u, IDS.ramesh)).toBe('Rohan का नया फ़िक्स: Samsung माइक्रोवेव, गरम नहीं हो रहा, HV कैपेसिटर बदला। Yes या no?');
  });

  it('English', () => {
    let db = tech(inLang('en'), 'LG solo microwave: the light is on, the plate is rotating, but it is not heating.');
    expect(said(db)).toBe(
      'LG microwave, not heating. Unplug it and discharge the capacitor. In 9 of 11 LG jobs like this, the HV diode was faulty. Check the ₹40 HV diode before replacing the magnetron. Bill is about ₹350.',
    );
    expect(last(db).say?.en).toContain('Check the H V diode. It was the cause nine times out of eleven.');
    // The likely bill is shown, not spoken, until the job is done.
    expect(last(db).say?.en).not.toContain('rupees');
    db = tech(db, 'The diode is fine.');
    expect(said(db)).toBe('Then check the magnetron. It was the cause 2 times out of 11.');
    db = tech(db, 'LG microwave, heating issue, replaced HV diode, ₹350.');
    expect(said(db)).toBe("Mrs Shah's LG microwave, replaced HV diode, bill ₹350. Yes or no?");
    db = tech(db, 'yes');
    expect(said(db)).toBe('Done. The bill is ready.');
    db = tech(db, 'IFB microwave is sparking');
    expect(said(db)).toBe('We have tried what we could. Shall I send it to Rameshbhai now?');
  });
});
