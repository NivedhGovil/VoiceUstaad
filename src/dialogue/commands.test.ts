import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload } from '../domain/types';
import { jobStats, leaderboard, pendingPayments, periodStart, topFaults } from '../kb/stats';
import { createSeed, IDS } from '../store/seed';
import { technicianTurn } from './technician';
import { ustaadEnter, ustaadTurn } from './ustaad';

const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);
const tech = (db: DB, text: string, userId: string = IDS.rohan, payload?: Payload): DB =>
  technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', payload, now: tick() });
const last = (db: DB, userId: string = IDS.rohan): Message => db.convos[userId].messages.at(-1) as Message;
const said = (db: DB, userId: string = IDS.rohan): string => last(db, userId).text;
/** The count, said first; under five jobs a list of them follows. */
const counted = (db: DB, userId: string): string => {
  const msgs = db.convos[userId].messages.filter((m) => m.from === 'app');
  const lastOne = msgs.at(-1) as Message;
  return lastOne.card?.type === 'results' && lastOne.card.rows.every((r) => r.kind === 'job') && msgs.length > 1 ? (msgs.at(-2) as Message).text : lastOne.text;
};
const seed = () => createSeed(NOW);

describe('a technician asks by voice', () => {
  it('"mere khule job dikhao" lists their open jobs', () => {
    const db = tech(seed(), 'mere khule job dikhao');
    const open = db.jobs.filter((j) => j.status === 'open' && j.technicianId === IDS.rohan);
    expect(said(db)).toBe(`Aapke ${open.length} khule job. Sabse naya: Shah ji ka LG microwave.`);
    expect(last(db).card).toMatchObject({ type: 'results', rows: open.map((j) => ({ kind: 'job', jobId: j.id })) });
  });

  it('"pichhla LG microwave repair dikhao" counts the shop\'s own done jobs', () => {
    const db = tech(seed(), 'pichhla LG microwave repair dikhao');
    const lg = db.jobs.filter((j) => j.status === 'done' && j.machine === 'microwave' && j.brand === 'lg');
    expect(said(db)).toMatch(new RegExp(`^LG microwave: ${lg.length} poore job\\. Sabse naya `));
  });

  it('"LG microwave mein sabse common dikkat kya hai" names the commonest fault from the records', () => {
    const db = tech(seed(), 'LG microwave mein sabse common dikkat kya hai');
    expect(said(db)).toMatch(/^LG microwave mein sabse aam dikkat: garam nahi ho raha, 11 job mein\. Unmein \d+ verified\.$/);
  });

  it('a fault described with "pichhle hafte" is still a question about the fault, not a command', () => {
    const db = tech(seed(), 'LG microwave pichhle hafte se garam nahi ho raha');
    expect(said(db)).toMatch(/LG ke aise 11 mein se 9 mein HV diode kharab nikla/);
  });

  it('a technician may not ask about another person\'s work', () => {
    const db = tech(seed(), 'Imran ne is mahine kitne job kiye');
    expect(said(db)).toBe('Ye jaankari malik aur Ustaad ke liye hai. Apne job ke baare mein poochho.');
  });

  it('"mark this job as completed": read back, nothing on "haan", then the usual job flow on "yes"', () => {
    let db = tech(seed(), 'is job ko complete mark karo');
    expect(said(db)).toBe('Shah ji ka LG microwave ka kaam poora mark karun? Yes ya no?');
    const before = jobStats(db).done;
    db = tech(db, 'haan');
    expect(said(db)).toBe('Yes ya no boliye.');
    db = tech(db, 'yes');
    // Completing needs what was done; nothing is saved until the whole job is read back.
    expect(jobStats(db).done).toBe(before);
    db = tech(db, 'HV diode badla');
    db = tech(db, '350 rupaye');
    // The open job has no fault recorded, so the usual optional question comes.
    expect(said(db)).toBe('Dikkat kya thi?');
    db = tech(db, 'garam nahi ho raha');
    expect(said(db)).toBe('Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
    db = tech(db, 'yes');
    expect(jobStats(db).done).toBe(before + 1);
    expect(db.jobs.find((j) => j.customer?.name === 'Shah')?.status).toBe('done');
  });

  it('"no" to a change changes nothing', () => {
    let db = tech(seed(), 'mark this job as completed');
    db = tech(db, 'no');
    expect(said(db)).toBe('Theek hai, kuch nahi badla.');
    expect(db.jobs.filter((j) => j.status === 'open')).toHaveLength(seed().jobs.filter((j) => j.status === 'open').length);
  });

  it('"Shah ji ne UPI se pay kiya" records the payment on the latest bill after "yes"', () => {
    let db = tech(seed(), 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
    db = tech(db, 'yes');
    db = tech(db, 'Shah ji ne UPI se pay kiya');
    expect(said(db)).toBe('Shah ji ka LG microwave, ₹350: UPI se mila, likh doon? Yes ya no?');
    db = tech(db, 'yes');
    expect(said(db)).toBe('Likh diya: Shah ji ka LG microwave, ₹350, UPI.');
    expect(db.jobs.find((j) => j.customer?.name === 'Shah')?.payment).toBe('upi');
  });

  it('"mera fix approve hua?" gives the true state of the last fix they logged', () => {
    let db = tech(seed(), 'Samsung microwave, garam nahi ho raha, HV capacitor badla, 650 rupaye');
    db = tech(db, 'yes');
    db = tech(db, 'mera fix approve hua kya');
    // It worked on the job, so it is trusted at once.
    expect(said(db)).toMatch(/pakka hai\.$/);
    // One with no fault named is still with the Ustaad.
    db = tech(db, 'LG fridge, relay badla, 600 rupaye');
    db = tech(db, 'pata nahi');
    db = tech(db, 'yes');
    db = tech(db, 'mera fix approve hua kya');
    expect(said(db)).toMatch(/abhi Rameshbhai ke paas hai\. Manzoori baaki\.$/);
  });
});

describe('the owner and the Ustaad ask about the shop', () => {
  it('"is hafte kitne job poore hue" counts this week\'s done jobs', () => {
    const db = tech(seed(), 'is hafte kitne job poore hue', IDS.owner);
    const week = db.jobs.filter((j) => (j.doneAt ?? j.openedAt) >= periodStart('week', clock));
    const s = jobStats(db, week);
    expect(counted(db, IDS.owner)).toBe(`Is hafte ${s.done} job poore hue, ${s.verified} verified. ${jobStats(db).open} khule hain.`);
    // Under five jobs, each is listed: who, what was done, for whom, and the amount.
    if (s.done > 0 && s.done < 5) expect(said(db, IDS.owner)).toMatch(/^(Wo job|Ye rahe): .*₹/);
  });

  it('"sabse zyada job kis technician ne kiye" names the leader from the records', () => {
    const db = tech(seed(), 'sabse zyada job kis technician ne kiye', IDS.owner);
    const top = leaderboard(db)[0];
    expect(said(db, IDS.owner)).toBe(`Ab tak sabse zyada job: ${top.user.name}, ${top.done} poore, ${top.verified} verified.`);
  });

  it('"baaki payment dikhao" sums what is due', () => {
    const db = tech(seed(), 'baaki payment dikhao', IDS.owner);
    const due = pendingPayments(db);
    expect(said(db, IDS.owner)).toMatch(due.length ? new RegExp(`^${due.length} bill ka paisa baaki hai`) : /^Koi paisa baaki nahi/);
  });

  it('the Ustaad asks how many jobs a technician did this month', () => {
    let db = ustaadEnter(seed(), IDS.mukesh, tick());
    db = ustaadTurn(db, { userId: IDS.mukesh, text: 'Rohan ne is mahine kitne job kiye', source: 'typed', now: tick() });
    expect(counted(db, IDS.mukesh)).toMatch(/^Rohan ne is mahine \d+ job poore kiye, \d+ verified\.$/);
  });

  it('the Ustaad asks what is waiting for them', () => {
    let db = ustaadEnter(seed(), IDS.mukesh, tick());
    db = ustaadTurn(db, { userId: IDS.mukesh, text: 'approval ke liye kya baaki hai dikhao', source: 'typed', now: tick() });
    expect(said(db, IDS.mukesh)).toBe('Abhi kuch baaki nahi.');
  });

  it('the most common faults match the records', () => {
    const db = tech(seed(), 'shop mein sabse common dikkat kya hai', IDS.owner);
    const [top] = topFaults(db, 1);
    expect(said(db, IDS.owner)).toContain(`${top.count} job mein`);
  });
});

describe('in English', () => {
  const english = () => {
    const db = seed();
    db.users = db.users.map((u) => (u.id === IDS.rohan || u.id === IDS.owner ? { ...u, lang: 'en' } : u));
    return db;
  };
  it('"show my pending jobs" and "mark this job as completed"', () => {
    let db = tech(english(), 'show my pending jobs');
    expect(said(db)).toBe("You have 1 open job. Newest: Mrs Shah's LG microwave.");
    db = tech(db, 'mark this job as completed');
    expect(said(db)).toBe("Mark Mrs Shah's LG microwave as completed? Yes or no?");
  });
  it('"how many jobs were completed this week" for the owner', () => {
    const db = tech(english(), 'how many jobs were completed this week', IDS.owner);
    expect(counted(db, IDS.owner)).toMatch(/^This week, \d+ jobs? (was|were) completed, \d+ verified\. \d+ still open\.$/);
    expect(said(db, IDS.owner)).toMatch(/^(That one|Here they are): /);
  });
});

describe('the Ustaad asks for more information before deciding', () => {
  it('asks, the technician replies, and the fix comes back still pending; nothing is approved on the way', async () => {
    const { technicianEnter } = await import('./technician');
    let db = ustaadEnter(seed(), IDS.ramesh, tick());
    expect(said(db, IDS.ramesh)).toBe('Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
    const fixId = (db.convos[IDS.ramesh].pending as { fixRecordId: string }).fixRecordId;
    db = ustaadTurn(db, { userId: IDS.ramesh, text: 'Aur jaankari maango', source: 'tap', payload: { kind: 'ask_info' }, now: tick() });
    expect(said(db, IDS.ramesh)).toBe('Rohan se kya poochhna hai? Bolo.');
    db = ustaadTurn(db, { userId: IDS.ramesh, text: 'HV diode bhi check kiya tha?', source: 'typed', now: tick() });
    expect(said(db, IDS.ramesh)).toBe('Rohan se poochhun: "HV diode bhi check kiya tha"? Yes ya no?');
    db = ustaadTurn(db, { userId: IDS.ramesh, text: 'yes', source: 'typed', now: tick() });
    expect(db.convos[IDS.ramesh].messages.some((m) => m.text.startsWith('Poochh liya.'))).toBe(true);
    const record = () => db.fixes.find((f) => f.id === fixId)!;
    expect(record().status).toBe('pending');
    // Out of the Ustaad's queue until the reply comes.
    expect(db.convos[IDS.ramesh].pending).not.toMatchObject({ fixRecordId: fixId });

    db = technicianEnter(db, IDS.rohan, tick());
    expect(said(db)).toMatch(/^Rameshbhai ne aapke fix ke baare mein poochha \(Samsung microwave, HV capacitor badla\): "HV diode bhi check kiya tha"\. Jawab bolo\.$/);
    db = tech(db, 'haan diode theek tha, capacitor short tha');
    expect(said(db)).toBe('Rameshbhai ko ye jawab bhejun: "haan diode theek tha, capacitor short tha"? Yes ya no?');
    db = tech(db, 'yes');
    expect(said(db)).toBe('Bhej diya. Ab Rameshbhai is fix par faisla karenge. Tab tak ye pakka nahi hai.');
    expect(record().infoRequest?.reply?.text).toBe('haan diode theek tha, capacitor short tha');
    expect(record().status).toBe('pending');

    db = ustaadEnter(db, IDS.ramesh, tick());
    expect(db.convos[IDS.ramesh].pending).toMatchObject({ kind: 'review_fix', fixRecordId: fixId });
    // Asked once, answered: the button is not offered again.
    expect(last(db, IDS.ramesh).choices?.map((c) => c.label)).toEqual(['Yes', 'No']);
  });
});
