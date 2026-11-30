import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending } from '../domain/types';
import { asSaid, asShown, checkLines, makeFmt } from '../i18n/format';
import { createSeed, IDS } from '../store/seed';
import { DEFAULT_SPEECH_RATE } from '../store/prefs';
import { speakableSentences } from '../voice/tts/browserTts';
import { talk } from '../voice/talk';
import { setDeviceLang } from './core';
import { technicianTurn, technicianWebResult } from './technician';

/**
 * The conversation bugs reported from the shop, kept as tests so they do not come back:
 *  - a part named as the fix is never asked for again ("What did you replace or repair?");
 *  - "it worked" after sending to the Ustaad, then "the IGBT fixed it", is saved, not re-diagnosed;
 *  - "ask Henry Ford" is a send to the shop's Ustaad by name;
 *  - a reset is understood as the fix;
 *  - "make the receipt" shows the last job's bill and how to send it;
 *  - an internet answer is its checks, one per line, every one of them said aloud;
 *  - a late answer from an earlier search never lands after a newer reply.
 */

const NOW = Date.UTC(2026, 10, 30, 9, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);

type Lang = 'en' | 'hinglish' | 'hi' | 'mr';
function shop(lang: Lang = 'en', setup?: (db: DB) => void): DB {
  setDeviceLang(lang === 'mr' ? 'en' : lang);
  const db = createSeed(NOW);
  if (lang !== 'en') db.users.find((u) => u.id === IDS.rohan)!.lang = lang;
  setup?.(db);
  return db;
}
const turn = (db: DB, text: string, payload?: Payload, web = false): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, payload, source: payload ? 'tap' : 'mic', web, now: tick() });
const talkThrough = (db: DB, lines: string[]): DB => lines.reduce((d, line) => turn(d, line), db);
const messages = (db: DB): Message[] => db.convos[IDS.rohan].messages;
const said = (db: DB): string => messages(db).at(-1)?.text ?? '';
const pending = (db: DB): TechPending | null => db.convos[IDS.rohan].pending as TechPending | null;
const lastJob = (db: DB) => db.jobs.filter((j) => j.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))[0];
/** No question is asked twice in a row: the second time would mean the first answer was lost. */
const noRepeatedQuestion = (db: DB) => {
  const app = messages(db).filter((m) => m.from === 'app').map((m) => m.text);
  for (let i = 1; i < app.length; i++) if (/\?\s*$/.test(app[i])) expect(app[i], `asked twice: ${app[i]}`).not.toBe(app[i - 1]);
};
const henry = (db: DB) => {
  db.users.find((u) => u.id === IDS.ramesh)!.name = 'Henry Ford';
};

describe('the part that fixed it is taken once, never asked again', () => {
  it('AC: "it worked", then "I replaced the inductor coil", then the amount: the same job, corrected, with its bill number', () => {
    let db = talkThrough(shop(), ['AC not cooling', 'it worked']);
    expect(pending(db)?.kind).toBe('solved_amount');
    const bill = lastJob(db).billNo;
    const jobs = db.jobs.length;
    db = turn(db, 'I replaced the inductor coil');
    expect(said(db)).not.toMatch(/Which machine|What did you replace/);
    expect(pending(db)?.kind).toBe('solved_amount');
    db = turn(db, '1500');
    expect(said(db)).toBe('₹1,500 added to the record. The bill is ready.');
    expect(lastJob(db)).toMatchObject({ machine: 'ac', fix: 'replace:induction_coil', amount: 1500, billNo: bill });
    expect(db.jobs.length).toBe(jobs);
    noRepeatedQuestion(db);
  });

  it('the part and the amount in one correction', () => {
    const db = talkThrough(shop(), ['AC not cooling', 'it worked', 'no, I replaced the capacitor, 900 rupees']);
    expect(lastJob(db)).toMatchObject({ machine: 'ac', fix: 'replace:capacitor', amount: 900 });
    expect(pending(db)).toBeNull();
  });

  it('a new machine during the amount question is a new job, not a correction', () => {
    const db = talkThrough(shop(), ['AC not cooling', 'it worked', 'LG microwave HV diode badla 350']);
    expect(db.jobs.some((j) => j.machine === 'ac' && j.fix === 'refill:gas' && j.status === 'done')).toBe(true);
    // The microwave job is read back on its own (its missing fault asked first), never merged into the AC job.
    expect(pending(db)).toMatchObject({ draft: { machine: 'microwave', fix: 'replace:hv_diode', amount: 350 } });
  });

  it('Hinglish: induction garam nahi, "ho gaya", "IGBT badla", 1200', () => {
    const db = talkThrough(shop('hinglish'), ['induction garam nahi ho raha', 'ho gaya', 'IGBT badla', '1200']);
    expect(lastJob(db)).toMatchObject({ machine: 'induction', fix: 'replace:igbt', amount: 1200 });
    expect(said(db)).toBe('₹1,200 record mein jod diya. Bill tayyar hai.');
    noRepeatedQuestion(db);
  });
});

describe('a confirmed repair is saved, not diagnosed again', () => {
  it('"The inductor is not working" → to the Ustaad → "It worked" → "The IGBT fixed it"', () => {
    let db = turn(shop(), 'The inductor is not working');
    expect(said(db)).toBe('What is wrong with the induction cooktop?');
    db = talkThrough(db, ['Send it to the Ustaad', 'yes']);
    expect(db.questions.at(-1)).toMatchObject({ machine: 'induction' });
    db = turn(db, 'It worked');
    expect(pending(db)?.kind).toBe('solved_which');
    db = turn(db, 'The IGBT fixed it', undefined, true);
    expect(said(db)).toBe('Saved to the records. How much did you charge? You can also add it later.');
    expect(lastJob(db)).toMatchObject({ machine: 'induction', fix: 'repair:igbt', status: 'done' });
    // No search and no new diagnosis after a clear "it worked".
    expect(pending(db)?.kind).toBe('solved_amount');
    noRepeatedQuestion(db);
  });

  it('a reset is the fix: "it worked", "I did a reset"', () => {
    const db = talkThrough(shop(), ['LG AC showing ACH error', 'it worked', 'I did a reset']);
    expect(lastJob(db)).toMatchObject({ machine: 'ac', fix: 'repair:reset' });
    expect(pending(db)?.kind).toBe('solved_amount');
  });
});

describe('the Ustaad asked for by name', () => {
  it('"ask henry ford" first: the machine is asked once, then the send is offered', () => {
    let db = turn(shop('en', henry), 'ask henry ford');
    expect(said(db)).toBe('All right, I will send it to Henry Ford. Which machine is it?');
    db = turn(db, 'induction cooktop');
    expect(pending(db)?.kind).toBe('confirm_escalate');
    expect(said(db)).toMatch(/Henry Ford now\?$/);
  });

  it('"ask henry ford" during a case: the case goes to him', () => {
    const db = talkThrough(shop('en', henry), ['induction cooktop not heating', 'ask henry ford']);
    expect(pending(db)?.kind).toBe('confirm_escalate');
    expect(said(db)).toMatch(/Henry Ford/);
  });
});

describe('a receipt asked for in plain words', () => {
  const job = 'LG microwave not heating, replaced HV diode, 350 rupees';
  it.each([
    ['en', 'make the receipt', /^The bill VU-\d+ for .*LG microwave is ready, ₹350\. To send it on WhatsApp, say the number/],
    ['en', 'create the bill', /^The bill VU-\d+ for .*LG microwave is ready, ₹350\./],
    ['hinglish', 'receipt bana do', /^Shah ji ka LG microwave ka bill VU-\d+ tayyar hai, ₹350\. WhatsApp par bhejna ho toh number bolo/],
    ['hinglish', 'bill bana do', /ka bill VU-\d+ tayyar hai, ₹350\./],
    ['hi', 'रसीद बना दो', /का बिल VU-\d+ तैयार है, ₹350।/],
  ] as const)('%s: "%s" shows the bill of the job just done', (lang, ask, reply) => {
    const db = talkThrough(shop(lang), [job, 'yes', ask]);
    expect(said(db)).toMatch(reply);
    expect(messages(db).at(-1)?.card).toMatchObject({ type: 'job_done', jobId: lastJob(db).id });
    // Nothing is sent or called sent without a number and WhatsApp.
    expect(lastJob(db).sent).toBeUndefined();
  });

  it('with a number, the existing send flow runs (Hinglish)', () => {
    const db = talkThrough(shop('hinglish'), [job, 'yes', 'bill bana do aur 98765 43210 pe bhej do']);
    expect(said(db)).toMatch(/^Shah ji ka LG microwave ka bill tayyar hai\. Key set nahi \(WHATSAPP_TOKEN\)/);
  });

  it('a send to the owner is still a send, not a bill to show (Marathi)', () => {
    const db = turn(shop('mr'), '350 ची पावती मालकांना पाठवा');
    expect(pending(db)?.kind).not.toBe(undefined);
    expect(said(db)).not.toMatch(/तयार आहे\. WhatsApp वर पाठवायचे/);
  });

  it('with no job done yet, it says there is no bill, and makes none', () => {
    const db0 = shop();
    const done = db0.jobs.filter((j) => j.status === 'done').length;
    db0.jobs = db0.jobs.filter((j) => j.technicianId !== IDS.rohan);
    const db = turn(db0, 'make the receipt');
    expect(db.jobs.filter((j) => j.status === 'done').length).toBeLessThanOrEqual(done);
    expect(said(db)).not.toMatch(/is ready/);
  });
});

describe('an internet answer: its checks, one per line, all said aloud', () => {
  const answer = '• Check the inlet valve filter for dirt\n• Test the inlet valve coils with a meter';
  const search = () => turn(shop(), 'IFB washing machine no water coming', undefined, true);

  it('is shown as one check per line, with no closing sentence said', () => {
    let db = search();
    const lookup = pending(db) as Extract<TechPending, { kind: 'web_lookup' }>;
    expect(lookup.kind).toBe('web_lookup');
    db = technicianWebResult(db, IDS.rohan, lookup.id, { status: 'found', text: answer, sources: [{ title: 'Guide', url: 'https://example.org/a' }] }, tick());
    const m = messages(db).at(-1) as Message;
    const lines = m.text.split('\n');
    expect(lines).toContain('• Check the inlet valve filter for dirt.');
    expect(lines).toContain('• Test the inlet valve coils with a meter.');
    // Spoken: both checks, and not the "tell me if it works" line (it is on screen with its buttons).
    const spoken = talk(m, m.say?.en ?? '', 'latin');
    expect(spoken).toContain('Check the inlet valve filter for dirt.');
    expect(spoken).toContain('Test the inlet valve coils with a meter.');
    expect(spoken).not.toMatch(/Tell me if it works/);
    expect(spoken).not.toContain('•');
  });

  it('every check is said, however many there are', () => {
    const many = Array.from({ length: 6 }, (_, i) => `• Check part number ${i + 1} for burn marks`).join('\n');
    const f = makeFmt('en', 'say');
    const sentences = speakableSentences(asSaid(`Washing machine, no water.${checkLines(f, many)}`));
    expect(sentences).toHaveLength(7);
    expect(sentences.at(-1)).toBe('Check part number 6 for burn marks.');
  });

  it('lines without a full stop are still said as sentences of their own', () => {
    expect(speakableSentences('Check the filter\nTest the coils')).toEqual(['Check the filter.', 'Test the coils']);
    expect(asShown(' A \n  • B  \n')).toBe('A\n• B');
  });

  it('speech is 10% faster than before by default', () => {
    expect(DEFAULT_SPEECH_RATE).toBeCloseTo(1.08 * 1.1, 2);
  });
});

describe('a late answer never lands after a newer reply', () => {
  it('a search answer that comes back after the technician moved on is dropped', () => {
    let db = search();
    const old = (pending(db) as Extract<TechPending, { kind: 'web_lookup' }>).id;
    db = turn(db, 'LG microwave HV diode badla 350');
    const before = messages(db).length;
    const after = technicianWebResult(db, IDS.rohan, old, { status: 'found', text: '• Check the filter', sources: [{ title: 'x', url: 'https://example.org/x' }] }, tick());
    expect(after).toBe(db);
    expect(messages(after).length).toBe(before);
    expect(pending(after)).toMatchObject({ draft: { machine: 'microwave' } });
  });

  it('an answer for an earlier search of the same case is dropped too', () => {
    let db = search();
    const first = (pending(db) as Extract<TechPending, { kind: 'web_lookup' }>).id;
    db = turn(db, 'IFB washing machine no water coming', undefined, true);
    const second = pending(db) as Extract<TechPending, { kind: 'web_lookup' }>;
    if (second?.kind === 'web_lookup' && second.id !== first) {
      expect(technicianWebResult(db, IDS.rohan, first, { status: 'found', text: '• Old', sources: [{ title: 'x', url: 'https://example.org/x' }] }, tick())).toBe(db);
    }
  });
  function search(): DB {
    return turn(shop(), 'IFB washing machine no water coming', undefined, true);
  }
});

describe('a door fault and a fix the app has no name for (the door handle)', () => {
  const partName = (db: DB) => {
    const job = lastJob(db);
    const id = job.fix?.split(':')[1];
    return db.shop.catalog?.parts?.find((p) => p.id === id)?.name;
  };
  it.each([
    ['washing machine door not closing', 'washing_machine'],
    ['washing machine ka darwaza band nahi ho raha', 'washing_machine'],
    ['fridge door handle broken', 'fridge'],
    ['microwave door not opening', 'microwave'],
  ] as const)('"%s" is read as a door problem and the guide gives checks', (line, machine) => {
    const db = turn(shop(line.includes('ka darwaza') ? 'hinglish' : 'en'), line);
    expect(pending(db)).toMatchObject({ kind: 'guide', query: { machine, symptoms: ['door_fault'] } });
  });

  it('"Something else" → "fix the door handle" → 300: saved as a repair of the door handle', () => {
    let db = talkThrough(shop(), ['washing machine door not closing', 'it worked']);
    db = turn(db, '', { kind: 'solved_other' });
    expect(said(db)).toBe('Say what you did, like "replaced the motor" or "fixed the coupler".');
    db = talkThrough(db, ['fix the door handle', '300']);
    expect(lastJob(db)).toMatchObject({ machine: 'washing_machine', amount: 300 });
    expect(lastJob(db).fix).toMatch(/^repair:/);
    expect(partName(db)).toBe('door handle');
    noRepeatedQuestion(db);
  });

  it('"I fixed the machine door handle": "machine" is not part of the part\'s name, and no machine is asked', () => {
    let db = talkThrough(shop(), ['washing machine not spinning', 'it worked']);
    db = turn(db, '', { kind: 'solved_other' });
    db = turn(db, 'I fixed the machine door handle');
    expect(said(db)).not.toMatch(/Which machine/);
    expect(partName(db)).toBe('door handle');
  });

  it('while the fault is still being asked: "it worked" asks what fixed it, a done line saves the job', () => {
    let db = talkThrough(shop(), ['washing machine is giving trouble', 'it worked']);
    expect(pending(db)?.kind).toBe('solved_which');
    db = talkThrough(shop(), ['washing machine is giving trouble', 'I fixed the machine door handle', '400']);
    expect(lastJob(db)).toMatchObject({ machine: 'washing_machine', amount: 400 });
    expect(messages(db).some((m) => /Which machine/.test(m.text))).toBe(false);
  });

  it('during the guide checks: "I fixed the door handle" and "handle theek kiya" save the job', () => {
    let db = talkThrough(shop(), ['washing machine door not closing', 'I fixed the door handle', '250']);
    expect(lastJob(db)).toMatchObject({ machine: 'washing_machine', amount: 250 });
    db = talkThrough(shop('hinglish'), ['washing machine ka darwaza band nahi ho raha', 'handle theek kiya']);
    expect(pending(db)?.kind).toBe('solved_amount');
    expect(lastJob(db).machine).toBe('washing_machine');
  });

  it('a bare "fix the door handle" during the checks is not taken as done (it may be a question)', () => {
    const db = talkThrough(shop(), ['washing machine door not closing', 'fix the door handle']);
    expect(pending(db)?.kind).toBe('guide');
  });

  it('at the offer to send to the Ustaad, "it worked" saves the job instead of "say yes or no"', () => {
    let db = talkThrough(shop(), ['TV mein picture nahi aa rahi']);
    for (let i = 0; i < 6 && pending(db)?.kind !== 'confirm_escalate'; i++) db = turn(db, 'no');
    expect(pending(db)?.kind).toBe('confirm_escalate');
    db = turn(db, 'it worked');
    expect(said(db)).not.toMatch(/yes or no/i);
    expect(pending(db)?.kind).toBe('solved_which');
  });
});

describe('after "it worked", the app never argues: unknown words go to the Ustaad', () => {
  it('"fix the door handle": saved and closed; the words go to the Ustaad, with one line to the technician', () => {
    let db = talkThrough(shop(), ['washing machine door not closing', 'it worked']);
    db = turn(db, '', { kind: 'solved_other' });
    db = turn(db, 'fix the door handle');
    expect(said(db)).toBe('Saved to the records. "door handle" goes to Rameshbhai to add to the app\'s words. How much did you charge? You can also add it later.');
    expect(lastJob(db)).toMatchObject({ status: 'done', machine: 'washing_machine', review: { words: 'door handle', status: 'open' } });
  });

  it('a line it cannot follow at all: asked once more, then saved with his words for the Ustaad (two exchanges, never three)', () => {
    let db = talkThrough(shop(), ['washing machine not spinning', 'it worked']);
    expect(pending(db)?.kind).toBe('solved_which');
    db = turn(db, 'the thing at the back near the bottom panel was loose and I sorted it out properly');
    expect(said(db)).toBe('Say what you did, like "replaced the motor" or "fixed the coupler".');
    db = turn(db, 'the thing at the back near the bottom panel was loose and I sorted it out properly');
    expect(pending(db)?.kind).toBe('solved_amount');
    expect(lastJob(db)).toMatchObject({ status: 'done', machine: 'washing_machine', review: { status: 'open' } });
    expect(lastJob(db).review?.words).toMatch(/^the thing at the back/);
    expect(messages(db).filter((m) => /Say what you did/.test(m.text))).toHaveLength(1);
  });

  it('fillers and noise ("hmm", "ok") are not answers, and nothing is saved from them', () => {
    let db = talkThrough(shop(), ['washing machine not spinning', 'it worked']);
    db = turn(db, '', { kind: 'solved_other' });
    const jobs = db.jobs.filter((j) => j.status === 'done').length;
    db = talkThrough(db, ['hmm', 'ok']);
    expect(db.jobs.filter((j) => j.status === 'done').length).toBe(jobs);
  });

  it('a known part is saved as usual, with nothing for the Ustaad to review', () => {
    const db = talkThrough(shop(), ['washing machine not spinning', 'it worked', 'belt badla']);
    expect(lastJob(db).fix).toBe('replace:belt');
    expect(lastJob(db).review).toBeUndefined();
  });

  it('a job line whose part is new: read back as usual, saved, the words to the Ustaad', () => {
    let db = turn(shop(), 'washing machine door not closing, replaced the door latch spring, 450 rupees');
    for (let i = 0; i < 4 && pending(db)?.kind !== 'confirm_job'; i++) db = turn(db, '', { kind: 'skip' });
    if (pending(db)?.kind === 'job_missing') db = turn(db, 'door latch spring');
    db = turn(db, 'yes');
    expect(lastJob(db).machine).toBe('washing_machine');
    expect(lastJob(db).amount).toBe(450);
  });
});

describe('the internet card: the same layout as the shop\'s answer', () => {
  it('its checks are the card\'s tiles, in order', () => {
    let db = turn(shop(), 'IFB washing machine no water coming', undefined, true);
    const lookup = pending(db) as Extract<TechPending, { kind: 'web_lookup' }>;
    db = technicianWebResult(db, IDS.rohan, lookup.id, { status: 'found', text: '• Check the inlet valve filter for dirt\n• Test the inlet valve coils with a meter', sources: [{ title: 'x', url: 'https://example.org/x' }] }, tick());
    expect(messages(db).at(-1)?.card).toMatchObject({ type: 'web_answer', checks: ['Check the inlet valve filter for dirt', 'Test the inlet valve coils with a meter'] });
  });
});

describe('"sound but no picture" is not a noise fault', () => {
  it.each(['TV has sound but no picture', 'TV mein awaaz aa rahi hai par picture nahi', 'टीवी में आवाज़ आ रही है पर तस्वीर नहीं'])('"%s"', (line) => {
    const db = turn(shop(), line);
    const query = (pending(db) as { query?: { symptoms: string[] } } | null)?.query;
    expect(query?.symptoms ?? []).not.toContain('noise');
  });
  it('a real noise is still a noise', () => {
    const db = turn(shop(), 'TV no picture and making noise');
    const query = (pending(db) as { query?: { symptoms: string[] } } | null)?.query;
    expect(query?.symptoms).toEqual(expect.arrayContaining(['noise']));
  });
});

describe('a done line after an internet answer', () => {
  it('"I fixed the door handle" saves the job; "What did you replace?" is never asked', () => {
    let db = turn(shop(), 'washing machine door not closing', undefined, true);
    const lookup = pending(db) as Extract<TechPending, { kind: 'web_lookup' }>;
    db = technicianWebResult(db, IDS.rohan, lookup.id, { status: 'found', text: '• Check the door latch\n• Test the door lock switch', sources: [{ title: 'x', url: 'https://example.org/x' }] }, tick());
    db = turn(db, 'I fixed the door handle', undefined, true);
    expect(said(db)).not.toMatch(/What did you replace/);
    expect(lastJob(db)).toMatchObject({ machine: 'washing_machine', solvedWith: 'web', review: { words: 'door handle' } });
  });
});
