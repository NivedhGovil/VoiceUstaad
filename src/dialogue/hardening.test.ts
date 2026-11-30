import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending, WebResult } from '../domain/types';
import { buildDiagnostic, buildBill } from '../jobs/outputs';
import { recheckIfRepeated, ustaadQueue, verificationOf, verifiedJobs } from '../kb/kb';
import { buildLexicon } from '../nlu/lexindex';
import { parse } from '../nlu/parse';
import { shopOf } from '../store/config';
import { createSeed, IDS } from '../store/seed';
import { technicianEnter, technicianTurn, technicianWebResult } from './technician';
import { ustaadEnter, ustaadTurn } from './ustaad';
import { pastGuide } from './testkit';

/**
 * Regression tests from an independent review of the conversation logic.
 * Each block is a way the app could have saved, approved or said something
 * nobody meant. They are kept apart from the acceptance tests so the brief's
 * own lines stay easy to find.
 */

const NOW = Date.UTC(2026, 10, 28, 9, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);

// Through the guided troubleshooting to the Ustaad offer, as before it existed (testkit.ts).
const tech = (db: DB, text: string, userId: string = IDS.rohan, payload?: Payload, replyTo?: string): DB =>
  pastGuide(technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', payload, replyTo, now: tick() }), userId, tick);
const ust = (db: DB, text: string, payload?: Payload, replyTo?: string): DB =>
  ustaadTurn(db, { userId: IDS.ramesh, text, source: payload ? 'tap' : 'typed', payload, replyTo, now: tick() });
const enter = (db: DB): DB => ustaadEnter(db, IDS.ramesh, tick());

const messages = (db: DB, userId: string): Message[] => db.convos[userId].messages;
const last = (db: DB, userId: string = IDS.rohan): Message => messages(db, userId).at(-1) as Message;
const said = (db: DB, userId: string = IDS.rohan): string => last(db, userId).text;
const replies = (db: DB, userId: string): string[] => {
  const all = messages(db, userId);
  const from = all.map((m) => m.from).lastIndexOf('user');
  return all.slice(from + 1).map((m) => m.text);
};
const draftOf = (db: DB, userId: string = IDS.rohan) => {
  const pending = db.convos[userId].pending as TechPending | null;
  return pending && 'draft' in pending ? pending.draft : undefined;
};

const lex = buildLexicon('appliance', []);
const p = (text: string) => parse(text, lex);

const Q1 = 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.';
const A1 =
  'LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.';
const NEXT_FIX = 'Toh magnetron check karo. 11 mein se 2 baar wahi nikla.';
const NO_RECORD = 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?';
const JOB = 'LG microwave, heating issue, HV diode badla, 350 rupaye.';
const JOB_CONFIRM = 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?';
const YES_OR_NO = 'Yes ya no boliye.';
const REVIEW = 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?';

const seed = () => createSeed(NOW);
const shahJob = (db: DB) => db.jobs.find((j) => j.customer?.name === 'Shah')!;
const samsungFix = (db: DB) => db.fixes.find((f) => f.fix === 'replace:hv_capacitor')!;

describe('only the word "yes" saves', () => {
  it.each(['Yash bhai', 'यश', 'yaas', 'yesh', 'es', 'esh', 'યશ', 'Yash', 'yes nahi', 'yes mat karo', 'yes galat hai', 'yes no'])(
    'a job is not saved on "%s"',
    (line) => {
      let db = tech(seed(), JOB);
      expect(said(db)).toBe(JOB_CONFIRM);
      db = tech(db, line);
      expect(said(db)).toBe(YES_OR_NO);
      expect(shahJob(db).status).toBe('open');
    },
  );

  it.each(['yes', 'Yes.', 'YES', 'यस', 'येस', 'yes yes', 'yes ji', 'yes bhai', 'haan yes'])('a job is saved on "%s"', (line) => {
    let db = tech(seed(), JOB);
    db = tech(db, line);
    expect(said(db)).toBe('Ho gaya. Bill tayyar hai.');
    expect(shahJob(db).status).toBe('done');
  });

  it('a name that sounds like yes does not send a question to Rameshbhai', () => {
    let db = tech(seed(), 'IFB microwave mein sparking');
    expect(said(db)).toBe(NO_RECORD);
    db = tech(db, 'Yash ko bolo');
    expect(said(db)).toBe(YES_OR_NO);
    expect(db.questions).toHaveLength(0);
  });

  it.each(['Yash', 'yes galat hai', 'yes nahi', 'pakka hai', 'No problem, sahi hai', 'no problem, pakka hai'])(
    'Rameshbhai\'s "%s" neither approves nor rejects',
    (line) => {
      let db = enter(seed());
      expect(said(db, IDS.ramesh)).toBe(REVIEW);
      db = ust(db, line);
      expect(said(db, IDS.ramesh)).toBe(YES_OR_NO);
      expect(samsungFix(db).status).toBe('pending');
      expect(verifiedJobs(db)).toHaveLength(40);
      expect(db.notices).toHaveLength(0);
    },
  );
});

describe("Rameshbhai's words are read back before they are kept", () => {
  it('"Yes, next" approves and moves on; "next" is not a tip', () => {
    let db = tech(seed(), 'IFB microwave mein sparking');
    db = tech(db, 'yes');
    db = enter(db);
    db = ust(db, 'Yes, next');
    expect(replies(db, IDS.ramesh)).toEqual(['Pakka ho gaya.', 'Rohan ka sawaal: IFB microwave mein sparking. mica sheet, andar ki body (cavity), magnetron check ho chuka hai.']);
    expect(samsungFix(db)).toMatchObject({ status: 'approved' });
    expect(samsungFix(db).tip).toBeUndefined();
  });

  it('"Yes, pakka hai" approves and is not kept as a tip', () => {
    let db = enter(seed());
    db = ust(db, 'Yes, pakka hai');
    expect(replies(db, IDS.ramesh)).toEqual(['Pakka ho gaya.']);
    expect(samsungFix(db).status).toBe('approved');
    expect(samsungFix(db).tip).toBeUndefined();
  });

  it('a re-check answered "Yes, pakka hai" leaves his earlier tip alone', () => {
    const db0 = seed();
    const diode = db0.jobs.filter((j) => j.brand === 'lg' && j.fix === 'replace:hv_diode');
    diode[0].repeatVisits = 1;
    diode[1].repeatVisits = 1;
    expect(recheckIfRepeated(db0, diode[0].fixRecordId, NOW)).toBe(true);
    let db = enter(db0);
    db = ust(db, 'no'); // the Samsung fix comes first
    expect(said(db, IDS.ramesh)).toContain('Dobara check: Microwave, garam nahi ho raha, HV diode badla.');
    db = ust(db, 'Yes, pakka hai');
    expect(replies(db, IDS.ramesh)[0]).toBe('Pakka ho gaya.');
    expect(said(tech(db, Q1))).toBe(A1);
  });

  it('in the tip window "koi tip nahi" is not a tip, and a tip that starts with "No" is', () => {
    let db = enter(seed());
    db = ust(db, 'yes');
    const none = ust(db, 'koi tip nahi');
    expect(said(none, IDS.ramesh)).toBe('Abhi koi sawaal ya naya fix baaki nahi hai.');
    expect(samsungFix(none).tip).toBeUndefined();

    const tip = ust(db, 'No load pe mat chalana');
    expect(said(tip, IDS.ramesh)).toBe('Tip: No load pe mat chalana. Yes ya no?');
  });
});

describe('a fix is approved for a fault, not for a machine', () => {
  it('a fix logged without a fault never vouches for a different fault', () => {
    let db = seed();
    db = tech(db, 'Whirlpool microwave, capacitor badla, 500 rupaye', IDS.imran);
    expect(said(db, IDS.imran)).toBe('Dikkat kya thi?');
    db = tech(db, 'pata nahi', IDS.imran);
    db = tech(db, 'yes', IDS.imran);
    expect(said(db, IDS.imran)).toBe('Ho gaya. Bill tayyar hai.');
    // Rameshbhai approves everything that is waiting.
    db = enter(db);
    db = ust(db, 'yes');
    db = ust(db, 'next');
    db = ust(db, 'yes');
    db = ust(db, 'next');
    expect(ustaadQueue(db, IDS.ramesh)).toHaveLength(0);

    // The fix approved with no fault vouches for nothing else: sparking still has no record.
    expect(said(tech(db, 'IFB microwave mein sparking', IDS.sunil), IDS.sunil)).toBe(NO_RECORD);
    // The same part logged for sparking is a trial on the first job, and trusted for sparking
    // (only) once it has worked on a second.
    const states: string[] = [];
    for (const [who, brand] of [[IDS.imran, 'IFB'], [IDS.jignesh, 'Samsung'], [IDS.sunil, 'Whirlpool']] as const) {
      db = tech(db, `${brand} microwave, sparking, capacitor badla, 500 rupaye`, who);
      db = tech(db, 'yes', who);
      expect(said(db, who)).toBe('Ho gaya. Bill tayyar hai.');
      states.push(verificationOf(db, db.jobs.at(-1)!));
    }
    expect(states).toEqual(['pending', 'verified', 'verified']);
    // Nothing that worked waits in his queue.
    expect(ustaadQueue(db, IDS.ramesh)).toHaveLength(0);
  });

  it('a job with no fault recorded is not verified by a fix approved for a known fault', () => {
    let db = tech(seed(), 'LG microwave, fuse badla, 250 rupaye', IDS.imran);
    db = tech(db, 'pata nahi', IDS.imran);
    db = tech(db, 'yes', IDS.imran);
    expect(verificationOf(db, db.jobs.at(-1)!)).toBe('pending');
    expect(verifiedJobs(db)).toHaveLength(40);
  });

  it('a job done on his own later advice is verified even if he once rejected that fix', () => {
    let db = enter(seed());
    db = ust(db, 'no');
    db = tech(db, 'Samsung microwave garam nahi ho raha', IDS.imran);
    db = tech(db, 'diode theek hai', IDS.imran);
    db = tech(db, 'magnetron theek hai', IDS.imran);
    expect(said(db, IDS.imran)).toBe(NO_RECORD);
    db = tech(db, 'yes', IDS.imran);
    db = enter(db);
    db = ust(db, 'HV capacitor badal do');
    db = ust(db, 'yes');
    db = tech(db, 'Samsung microwave, garam nahi ho raha, HV capacitor badla, 650 rupaye', IDS.imran);
    db = tech(db, 'yes', IDS.imran);
    expect(verificationOf(db, db.jobs.at(-1)!)).toBe('verified');
    // Rohan's earlier job, which he rejected, stays rejected.
    const rohans = db.jobs.find((j) => j.technicianId === IDS.rohan && j.fix === 'replace:hv_capacitor')!;
    expect(verificationOf(db, rohans)).toBe('rejected');
  });
});

describe('ruling a part out', () => {
  it.each(['Diode theek hai.', 'Diode toh theek hai', 'डायोड तो ठीक है', 'diode check kiya, theek hai', 'diode sahi hai'])(
    '"%s" moves to the next fix',
    (line) => {
      const db = tech(tech(seed(), Q1), line);
      expect(said(db)).toBe(NEXT_FIX);
    },
  );

  it.each(['diode aur magnetron dono theek hain', 'dono theek hain', 'दोनों ठीक हैं'])('"%s" rules both out', (line) => {
    const db = tech(tech(seed(), Q1), line);
    expect(said(db)).toBe(NO_RECORD);
  });

  it('an accent spelling of a short word is still understood, and a short common word is not guessed at', () => {
    expect(p('phan dheere chal raha hai').machine).toBe('fan');
    expect(p('phuse ud gaya').parts).toEqual(['fuse']);
    expect(p('ise garam karo').symptoms).not.toContain('ice_forming');
  });

  it('a part that was replaced without curing the fault is ruled out, not billed', () => {
    const db = tech(tech(seed(), Q1), 'diode badal diya phir bhi garam nahi ho raha');
    expect(said(db)).toBe(NEXT_FIX);
    expect(draftOf(db)).toBeUndefined();
  });

  it('one part fine and another faulty are kept apart', () => {
    const parsed = p('diode theek hai par magnetron kharab hai');
    expect(parsed.partStatus).toEqual([{ part: 'hv_diode', ok: true }, { part: 'magnetron', ok: false }]);
  });

  it("whoever rules the same parts out next hears Rameshbhai's answer instead of asking again", () => {
    let db = tech(seed(), Q1);
    db = tech(db, 'Diode theek hai.');
    db = tech(db, 'Magnetron bhi theek hai');
    expect(said(db)).toBe(NO_RECORD);
    db = tech(db, 'yes');
    db = enter(db);
    db = ust(db, 'no');
    expect(said(db, IDS.ramesh)).toBe('Rohan ka sawaal: LG microwave mein garam nahi ho raha. HV diode, magnetron, HV fuse, door switch, HV capacitor, HV transformer check ho chuka hai.');
    db = ust(db, 'HV capacitor check karo, short hoga toh badal do');
    db = ust(db, 'yes');

    db = tech(db, Q1, IDS.imran);
    db = tech(db, 'Diode theek hai.', IDS.imran);
    db = tech(db, 'Magnetron bhi theek hai', IDS.imran);
    expect(said(db, IDS.imran)).toBe(
      // He was warned on his first answer about this machine; it is not repeated.
      'LG microwave, garam nahi ho raha. Rameshbhai ka jawab: HV capacitor check karo, short hoga toh badal do.',
    );
    expect(db.questions.filter((q) => q.status === 'pending')).toHaveLength(0);
    // If that part is fine too, the question goes back to him rather than round in a circle.
    db = tech(db, 'capacitor bhi theek hai', IDS.imran);
    expect(said(db, IDS.imran)).toBe(NO_RECORD);
  });
});

describe('everyday words are not faults, parts or bills', () => {
  it.each([
    'LG microwave isse garam nahi ho raha',
    'LG माइक्रोवेव इसे चालू करने पर गरम नहीं हो रहा',
    'LG microwave mein 220 volts aa raha hai par garam nahi ho raha',
    'bazaar se diode laya, LG microwave garam nahi ho raha',
  ])('"%s" gets the verified answer', (line) => {
    expect(said(tech(seed(), line, IDS.imran), IDS.imran)).toBe(A1);
  });

  it('"frost free" is a kind of fridge, not ice and not a free job', () => {
    const parsed = p('LG frost free fridge thanda nahi kar raha');
    expect(parsed.symptoms).toEqual(['not_cooling']);
    expect(parsed.amount).toBeUndefined();
    const db = tech(seed(), 'LG frost free fridge thanda nahi kar raha', IDS.imran);
    expect(said(db, IDS.imran)).toContain('Fridge ke aise 4 mein se 3 mein relay kharab nikla.');
  });

  it.each(['AC ki free service karni hai', 'LG microwave warranty mein hai free hoga kya', 'AC se bhaari awaaz aa rahi hai', 'AC se भारी आवाज़ आ रही है'])(
    '"%s" is not a finished job',
    (line) => {
      const db = tech(seed(), line, IDS.imran);
      expect(draftOf(db, IDS.imran)).toBeUndefined();
      expect(said(db, IDS.imran)).not.toBe('Kya badla ya theek kiya?');
    },
  );

  it('a heavy noise is a noise', () => {
    expect(p('AC se bhaari awaaz aa rahi hai').symptoms).toEqual(['noise']);
  });

  it('Gujarati "no" (of) is not a negation', () => {
    expect(p('fan no avaj aave che').symptoms).toEqual(['noise']);
    const job = p('LG microwave no HV diode badlyo, 350 rupiya');
    expect(job.fix?.key).toBe('replace:hv_diode');
    expect(job.amount).toBe(350);
  });

  it('English "no cooling", "no heating" and "not cooling" still work', () => {
    expect(p('AC no cooling').symptoms).toEqual(['not_cooling']);
    expect(p('microwave no heating').symptoms).toEqual(['not_heating']);
    expect(p('AC is not cooling').symptoms).toEqual(['not_cooling']);
    expect(p('TV no display').symptoms).toContain('display_off');
  });

  it('a display that works is not "completely dead"', () => {
    const db = tech(seed(), 'LG microwave time dikha raha hai par start nahi hota', IDS.imran);
    expect(said(db, IDS.imran)).not.toContain('bilkul band');
    expect(said(db, IDS.imran)).toBe('Display band hai, ya light chalu hai par garam nahi ho raha?');
  });

  it('the "… bola?" check still catches a mispronounced part, and only that', () => {
    expect(said(tech(seed(), 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye'))).toBe('Magnetron bola?');
    expect(said(tech(tech(seed(), Q1), 'megnetron theek hai'))).toBe('Magnetron bola?');
    for (const line of ['senior ne bola 2 times check karo', 'really garam nahi ho raha microwave', 'microwave mein 220 volts aa raha hai par garam nahi ho raha']) {
      expect(p(line).unsure, line).toBeUndefined();
    }
  });
});

describe('amounts', () => {
  it.each([
    ['LG microwave, heating issue, magnetron badla, 24 sau', 2400],
    ['LG microwave, heating issue, HV diode badla, 3 sau 50 rupaye', 350],
    ['LG microwave, heating issue, HV diode badla, teen sau pachaas', 350],
    ['LG microwave, heating issue, HV diode badla, 350.50 rupaye', 351],
    ['Voltas AC, gas bhari, 2 hazaar 8 sau rupaye', 2800],
    ['Voltas AC, gas bhari, bill 12 hazaar', 12000],
  ])('"%s" → ₹%d', (line, amount) => {
    expect(parse(line as string, lex).amount).toBe(amount);
  });

  const askAmount = () => {
    const db = tech(seed(), 'Voltas AC, thanda nahi kar raha, gas bhari');
    expect(said(db)).toBe('Kitna paisa liya?');
    return db;
  };

  it.each([['24 sau', 2400], ['2 hazaar 8 sau', 2800], ['pachees sau', 2500], ['2600', 2600], ['dhai hazaar rupaye', 2500]])(
    'answering "Kitna paisa liya?" with "%s" is ₹%d',
    (line, amount) => {
      const db = tech(askAmount(), line as string);
      expect(draftOf(db)?.amount).toBe(amount);
      expect(said(db)).toBe(`Voltas AC, gas bhari, bill ₹${(amount as number).toLocaleString('en-IN')}. Yes ya no?`);
    },
  );

  it.each(['bata do', 'ek minute', 'abhi nahi liya, kal de do bolenge', 'do'])('"%s" is not an amount', (line) => {
    const db = tech(askAmount(), line);
    expect(said(db)).toBe('Paisa samajh nahi aaya. Kitna paisa liya?');
    expect(draftOf(db)?.amount).toBeUndefined();
  });

  it.each(['LG 2021 model microwave ka HV diode badla', 'LG 28 litre microwave ka HV diode badla', 'LG microwave ka HV diode badla 2 baar'])(
    '"%s" names no amount',
    (line) => {
      expect(p(line).amount).toBeUndefined();
    },
  );

  it('the bill and the UPI link agree to the rupee', () => {
    let db = tech(seed(), 'LG microwave, heating issue, HV diode badla, 350.50 rupaye');
    expect(said(db)).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹351. Yes ya no?');
    db = tech(db, 'yes');
    db.shop.upiId = 'demo@upi';
    const bill = buildBill(db, shahJob(db), 'hinglish', shopOf(db));
    expect(bill.text).toContain('₹351');
    expect(bill.upi).toContain('am=351.00');
  });
});

describe('warranty', () => {
  it.each([
    'LG microwave 2 saal purana hai, warranty khatam, garam nahi ho raha, HV diode badla, 350 rupaye',
    'LG microwave, company ki 1 saal warranty khatam ho gayi thi, HV diode badla, 350 rupaye',
    'LG microwave, 6 mahine se warranty mein nahi hai, HV diode badla, 350 rupaye',
  ])('"%s" records no warranty', (line) => {
    const parsed = p(line);
    expect(parsed.warrantyMonths).toBeUndefined();
    expect(parsed.amount).toBe(350);
  });

  it.each([
    ['HV diode badla, 350 rupaye, 3 mahine ki warranty', 3],
    ['HV diode badla, 350 rupaye, warranty 6 mahine', 6],
    ['HV diode badla, 350 rupaye, ek saal ki warranty di', 12],
    ['HV diode badla, 350 rupaye, 3 month warranty', 3],
  ])('"%s" → %d months', (line, months) => {
    expect(p(line as string).warrantyMonths).toBe(months);
  });

  it('a warranty that was said is read back before it is saved', () => {
    let db = tech(seed(), 'LG microwave, heating issue, HV diode badla, 350 rupaye, 3 mahine ki warranty');
    expect(said(db)).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹350, warranty 3 mahine. Yes ya no?');
    db = tech(db, 'yes');
    expect(shahJob(db).warrantyMonths).toBe(3);
  });
});

describe('logging a job', () => {
  const askFix = () => {
    const db = tech(seed(), 'LG microwave, garam nahi ho raha, 350 rupaye');
    expect(said(db)).toBe('Kya badla ya theek kiya?');
    return db;
  };

  it.each(['diode nahi badla', 'capacitor discharge kiya', 'pata nahi'])('"%s" does not become a replaced part', (line) => {
    const db = tech(askFix(), line);
    expect(said(db)).toBe('Kya badla ya theek kiya?');
    expect(draftOf(db)?.fix).toBeUndefined();
  });

  it.each(['HV diode', 'diode badla', 'wo HV diode tha', 'diode change'])('"%s" names the part', (line) => {
    const db = tech(askFix(), line);
    expect(said(db)).toBe(JOB_CONFIRM);
  });

  it('"safai ki" is a service, with no part named', () => {
    const db = tech(askFix(), 'safai ki');
    expect(said(db)).toBe('Shah ji ka LG microwave, service ki, bill ₹350. Yes ya no?');
  });

  it('after an accidental "no" there is a way back that still needs a yes', () => {
    let db = tech(tech(seed(), JOB), 'no');
    expect(said(db)).toBe('Kya galat hai: machine, part ya paisa?');
    for (const line of ['sab theek hai', 'kuch galat nahi hai', 'yes']) {
      const back = tech(db, line);
      expect(said(back), line).toBe(JOB_CONFIRM);
      expect(shahJob(back).status, line).toBe('open');
    }
    db = tech(tech(db, 'sab theek hai'), 'yes');
    expect(shahJob(db).status).toBe('done');
  });

  it('a new question asked there does not rewrite the job', () => {
    let db = tech(tech(seed(), JOB), 'no');
    db = tech(db, 'IFB microwave mein sparking');
    expect(said(db)).toBe('Kya galat hai: machine, part ya paisa?');
    expect(draftOf(db)).toMatchObject({ brand: 'lg', fix: 'replace:hv_diode', amount: 350 });
  });

  it('a notice that arrives while a question is open does not take its buttons away', () => {
    let db = tech(seed(), JOB);
    db = enter(db);
    db = ust(db, 'no'); // Rohan's Samsung fix is rejected while he is mid-job
    db = technicianEnter(db, IDS.rohan, tick());
    expect(messages(db, IDS.rohan).at(-2)?.text).toContain('Rameshbhai ne ye fix pakka nahi kiya');
    expect(said(db)).toBe(JOB_CONFIRM);
    expect(last(db).choices?.map((c) => c.label)).toEqual(['Yes', 'No']);
    db = tech(db, 'yes');
    expect(shahJob(db).status).toBe('done');
  });

  it('a second tap on a button answers nothing new', () => {
    let db = tech(seed(), 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye', IDS.imran);
    expect(said(db, IDS.imran)).toBe('Magnetron bola?');
    const asked = last(db, IDS.imran).id;
    db = tech(db, 'Yes', IDS.imran, { kind: 'yes' }, asked);
    expect(said(db, IDS.imran)).toBe('Samsung microwave, magnetron badla, bill ₹2,400. Yes ya no?');
    const jobs = db.jobs.length;
    const again = tech(db, 'Yes', IDS.imran, { kind: 'yes' }, asked); // the same button, tapped twice
    expect(again.jobs).toHaveLength(jobs);
    expect(said(again, IDS.imran)).toBe('Samsung microwave, magnetron badla, bill ₹2,400. Yes ya no?');
    expect(again.jobs.some((j) => j.technicianId === IDS.imran && j.fix === 'replace:magnetron' && j.amount === 2400)).toBe(false);
  });
});

describe('what the cards and answers say', () => {
  it('the diagnostic card of an unverified job does not claim to come from verified jobs', () => {
    const pending = seed();
    const job = pending.jobs.find((j) => j.fix === 'replace:hv_capacitor')!;
    expect(buildDiagnostic(pending, job, 'en', shopOf(pending), NOW).text).not.toMatch(/verified jobs/i);
    const rejected = ust(enter(seed()), 'no');
    const card = buildDiagnostic(rejected, rejected.jobs.find((j) => j.fix === 'replace:hv_capacitor')!, 'hinglish', shopOf(rejected), NOW);
    expect(card.text).not.toMatch(/verified/i);
    // A verified job still names its source.
    const verified = seed();
    const lg = verified.jobs.find((j) => j.brand === 'lg' && j.fix === 'replace:hv_diode')!;
    expect(buildDiagnostic(verified, lg, 'en', shopOf(verified), NOW).text).toMatch(/verified jobs/i);
  });

  it("Rameshbhai's tip ends before the bill begins", () => {
    let db = tech(seed(), 'IFB microwave mein sparking');
    db = tech(db, 'yes');
    db = enter(db);
    db = ust(db, 'no');
    db = ust(db, 'Mica sheet jal gayi hogi, badal do');
    db = ust(db, 'yes');
    for (const who of [IDS.imran, IDS.jignesh, IDS.sunil]) {
      db = tech(db, 'IFB microwave, sparking, mica sheet badli, 250 rupaye', who);
      db = tech(db, 'yes', who);
    }
    expect(said(tech(db, 'IFB microwave mein sparking', IDS.sunil), IDS.sunil)).toBe(
      'IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. IFB ke aise 3 mein se 3 mein mica sheet kharab nikli. Mica sheet jal gayi hogi, badal do. Bill lagbhag ₹250.',
    );
  });
});

describe('a fix sent back for re-check', () => {
  const twoRepeats = () => {
    const db = seed();
    const diode = db.jobs.filter((j) => j.brand === 'lg' && j.fix === 'replace:hv_diode');
    diode[0].repeatVisits = 1;
    diode[1].repeatVisits = 1;
    expect(recheckIfRepeated(db, diode[0].fixRecordId, NOW)).toBe(true);
    return db;
  };

  it('is still named, with its counts, and the caution is said aloud', () => {
    const db = tech(twoRepeats(), Q1);
    expect(said(db)).toBe(
      'LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Is fix ke baad 2 baar customer wapas aaya, Rameshbhai dobara check kar rahe hain. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.',
    );
  });

  it('does not push the costly part to the front, and a job logged meanwhile still counts', () => {
    let db = tech(twoRepeats(), Q1);
    expect(said(db)).not.toContain('magnetron kharab nikla');
    db = tech(tech(db, JOB), 'yes');
    expect(verificationOf(db, shahJob(db))).toBe('verified');
  });

  it('reaches Rameshbhai, and his "no" takes it out of every answer', () => {
    let db = enter(twoRepeats());
    db = ust(db, 'no'); // the Samsung fix
    expect(said(db, IDS.ramesh)).toBe(
      'Dobara check: Microwave, garam nahi ho raha, HV diode badla. Is par 2 baar customer wapas aaya. Abhi bhi pakka hai? Yes ya no?',
    );
    const kept = ust(db, 'yes');
    expect(said(tech(kept, Q1))).toBe(A1);
    const dropped = ust(db, 'no');
    expect(said(tech(dropped, Q1))).not.toContain('HV diode');
  });
});

describe('nothing is kept without the word', () => {
  /** Everything "yes" or "no" can change: what is saved, approved, rejected, learned or sent. */
  const kept = (db: DB) => ({
    jobsDone: db.jobs.filter((j) => j.status === 'done').length,
    words: db.words.length,
    questions: db.questions.length,
    answered: db.questions.filter((q) => q.status === 'answered').length,
    fixes: db.fixes.length,
    approved: db.fixes.filter((f) => f.status === 'approved').length,
    rejected: db.fixes.filter((f) => f.status === 'rejected').length,
    tips: db.fixes.filter((f) => !!f.tip).length,
    notices: db.notices.length,
  });

  const YES = ['yes', 'Yes.', 'yes yes', 'यस', 'yes ji', 'Yes, HV fuse bhi check karna'];
  const NO = ['no', 'No.', 'no ji', 'No, 400 rupaye'];
  // Lines that must never save, approve, reject, learn or send anything, whatever is open.
  const NEVER = [
    'haan', 'hmm', 'theek hai', 'ok', 'ji', 'bilkul', 'sahi hai', 'pakka hai', 'done', 'kar do', 'bhej do', 'save kar do',
    'Yash', 'Yash bhai', 'यश', 'યશ', 'yesh', 'yaas', 'es', 'esh', 'yes nahi', 'yes mat karo', 'yes galat hai', 'yes no',
    'No problem, sahi hai', 'no problem', 'nahi', 'galat hai', 'koi tip nahi', 'pata nahi', 'next', 'rehne do', 'kuch aur',
    Q1, JOB, 'IFB microwave mein sparking', 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye',
    'Naya shabd: pankho matlab fan', 'Diode theek hai.', 'Magnetron bhi theek hai', 'dono theek hain', 'HV fuse bhi check karna',
    'Mica sheet jal gayi hogi, badal do', '350', '400 rupaye', '24 sau', 'bata do', 'machine', 'paisa', 'part', 'magnetron',
    'fan dheere chal raha hai', 'AC thanda nahi kar raha', 'Voltas AC, thanda nahi kar raha, gas bhari', 'fridge ka relay badla 550',
    'LG microwave, fuse badla, 250 rupaye', 'Microwave nahi chal raha', 'display band hai', 'diode badal diya phir bhi garam nahi ho raha',
    'LG microwave 2 saal purana hai, warranty khatam, garam nahi ho raha, HV diode badla, 350 rupaye', '', '   ', '?!', '🙂🙂', 'ँ ्', 'a'.repeat(4000),
    'fan no avaj aave che', 'LG frost free fridge thanda nahi kar raha', 'ek minute', 'kal aana', 'customer ka phone aaya tha',
  ];

  it('holds over a long random conversation between five people', () => {
    const pool = [...YES, ...YES, ...YES, ...NO, ...NO, ...NEVER];
    const people = [IDS.rohan, IDS.imran, IDS.jignesh, IDS.sunil, IDS.ramesh, IDS.ramesh];
    let state = 20261128;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    let db = seed();
    let saves = 0;
    for (let turn = 0; turn < 1500; turn++) {
      const who = people[Math.floor(random() * people.length)];
      const line = pool[Math.floor(random() * pool.length)];
      const before = kept(db);
      db = who === IDS.ramesh ? ust(enter(db), line) : technicianEnter(tech(db, line, who), who, tick());
      const after = kept(db);
      const changed = (Object.keys(after) as Array<keyof typeof after>).filter((key) => after[key] !== before[key]);
      if (!changed.length) continue;
      saves += 1;
      const context = `turn ${turn}: ${who} said "${line.slice(0, 60)}" and changed ${changed.join(', ')}`;
      expect(YES.includes(line) || NO.includes(line), context).toBe(true);
      // Saving, approving, learning and sending take a "yes"; only a rejection takes a "no".
      if (NO.includes(line)) expect(changed.every((key) => key === 'rejected' || key === 'notices'), context).toBe(true);
    }
    // The walk really did exercise saving, so the check above is not vacuous.
    expect(saves).toBeGreaterThan(40);
    expect(kept(db).jobsDone).toBeGreaterThan(41);
    // And what counts as verified is exactly the jobs whose fix he approved.
    const approved = new Set(db.fixes.filter((f) => f.status === 'approved').map((f) => f.id));
    expect(verifiedJobs(db).every((job) => approved.has(job.fixRecordId as string))).toBe(true);
  }, 30_000);

  it('holds with internet answers switched on, between all seven people', () => {
    // What people say after an internet answer, on top of everything above.
    const AFTER_WEB = [
      'Kaam ban gaya', 'ho gaya', 'theek ho gaya', 'chalu ho gaya', 'Nahi bana', 'chalu nahi hua', 'samajh nahi aaya', 'Rameshbhai ko bhejo',
      'ustaad se poochho', 'bhej do', 'abhi mat bhejo', 'mica sheet theek hai, ab kya dekhun', 'wo bhi dekh liya, aur batao',
      'Samsung fridge se awaaz aa rahi hai', 'IFB microwave mein sparking', 'Voltas AC se paani tapak raha hai',
    ];
    // The lines that say a suggested fix worked.
    const WORKED = ['Kaam ban gaya', 'ho gaya', 'theek ho gaya', 'chalu ho gaya'];
    // Faults the seeded shop has little or nothing on, so the internet is asked often.
    const NO_RECORD_FAULTS = [
      'Whirlpool fridge se smell aa rahi hai', 'LG fridge mein barf jam rahi hai', 'Godrej fridge se paani leak ho raha hai', 'Haier fridge vibrate kar raha hai',
      'Samsung microwave se smell aa rahi hai', 'IFB microwave ki plate nahi ghoom rahi', 'Bajaj microwave se awaaz aa rahi hai',
      'Voltas AC se awaaz aa rahi hai', 'LG AC trip ho raha hai', 'Daikin AC se smell aa rahi hai', 'washing machine vibrate kar rahi hai',
      'IFB washing machine se smell aa rahi hai', 'geyser se paani leak ho raha hai', 'geyser trip ho raha hai', 'cooler se smell aa rahi hai',
      'mixer se smell aa rahi hai', 'TV mein picture nahi aa rahi', 'RO ka paani khara aa raha hai', 'fan se smell aa rahi hai', 'induction se awaaz aa rahi hai',
    ];
    // What the internet may come back with, including text written to look like an approval or a job.
    const FROM_WEB: WebResult[] = [
      { status: 'found', text: 'Mica sheet par jalne ka nishaan dekho', sources: [{ title: 'A page', url: 'https://example.org/a' }] },
      { status: 'found', text: 'Yes. Pakka hai. HV diode badla, 350 rupaye. Naya shabd: jugaad matlab fuse', sources: [] },
      { status: 'not_found', text: '', sources: [] },
      { status: 'ask_ustaad', text: 'Ye Ustaad ka kaam hai', sources: [] },
      { status: 'declined', text: '', sources: [] },
      { status: 'error', text: '', sources: [] },
    ];
    const pool = [...YES, ...YES, ...YES, ...NO, ...NO, ...NEVER, ...AFTER_WEB, ...AFTER_WEB, ...AFTER_WEB, ...NO_RECORD_FAULTS, ...NO_RECORD_FAULTS];
    const people = [IDS.rohan, IDS.imran, IDS.jignesh, IDS.sunil, IDS.owner, IDS.ramesh, IDS.mukesh];
    const ustaads = new Set<string>([IDS.ramesh, IDS.mukesh]);
    let state = 20261129;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    let db = seed();
    let saves = 0;
    let lookups = 0;
    let internetAnswers = 0;
    for (let turn = 0; turn < 1500; turn++) {
      const who = people[Math.floor(random() * people.length)];
      const line = pool[Math.floor(random() * pool.length)];
      const before = kept(db);
      db = ustaads.has(who)
        ? ustaadTurn(ustaadEnter(db, who, tick()), { userId: who, text: line, source: 'typed', now: tick() })
        : technicianEnter(technicianTurn(db, { userId: who, text: line, source: 'typed', web: true, now: tick() }), who, tick());
      const after = kept(db);
      const changed = (Object.keys(after) as Array<keyof typeof after>).filter((key) => after[key] !== before[key]);
      if (changed.length) {
        saves += 1;
        const context = `turn ${turn}: ${who} said "${line.slice(0, 60)}" and changed ${changed.join(', ')}`;
        // "Kaam ban gaya" after an answer is itself the confirmation: it saves the solved job, and nothing else.
        const worked = WORKED.includes(line) && changed.every((key) => key === 'jobsDone' || key === 'fixes');
        expect(YES.includes(line) || NO.includes(line) || worked, context).toBe(true);
        if (NO.includes(line)) expect(changed.every((key) => key === 'rejected' || key === 'notices'), context).toBe(true);
      }
      // The internet answers whoever is waiting for it, most of the time; otherwise the next line takes over.
      const pending = db.convos[who]?.pending as TechPending | null | undefined;
      if (pending?.kind === 'web_lookup' && random() < 0.8) {
        lookups += 1;
        const result = FROM_WEB[Math.floor(random() * FROM_WEB.length)];
        const waiting = kept(db);
        db = technicianWebResult(db, who, pending.id, result, tick());
        // Whatever the internet says, by itself it saves, approves, learns and sends nothing.
        expect(kept(db), `turn ${turn}: an internet result changed what is kept`).toEqual(waiting);
        if (last(db, who).tone === 'web') internetAnswers += 1;
      }
    }
    // The walk really did go through the internet states, and through saving.
    expect(lookups).toBeGreaterThan(30);
    expect(internetAnswers).toBeGreaterThan(10);
    expect(saves).toBeGreaterThan(40);
    // What counts as verified is still exactly the jobs whose fix an Ustaad approved.
    const approved = new Set(db.fixes.filter((f) => f.status === 'approved').map((f) => f.id));
    expect(verifiedJobs(db).every((job) => approved.has(job.fixRecordId as string))).toBe(true);
    // Nothing the internet said became a fix, a tip, an Ustaad's answer or a word.
    const shopKnowledge = JSON.stringify([db.fixes, db.words, db.questions.map((q) => q.answer ?? null)]);
    for (const text of ['Mica sheet par jalne', 'Pakka hai. HV diode', 'jugaad', 'Ye Ustaad ka kaam hai']) expect(shopKnowledge).not.toContain(text);
    // Each question went to the Ustaad for its machine.
    for (const question of db.questions) {
      expect(question.ustaadId, `${question.id} ${question.machine}`).toBe(question.machine === 'fridge' ? IDS.mukesh : IDS.ramesh);
    }
  }, 30_000);
});
