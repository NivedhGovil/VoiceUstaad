import { beforeEach, describe, expect, it } from 'vitest';
import { technicianTurn } from '../dialogue/technician';
import type { DB } from '../domain/types';
import { canSetUp, ustaadIdFor, ustaadQueue, verifiedJobs } from '../kb/kb';
import { getDB, upgrade } from '../store/db';
import { createSeed, IDS } from '../store/seed';
import { login, removePerson, resetEverything, savePerson, sendTurnAs, setMachineUstaad } from './actions';
import { pastGuide } from '../dialogue/testkit';

/**
 * People, and who answers what: the owner's changes on the Setup page, a
 * technician's own choices at login, and data saved by an earlier build.
 * Each block is something an independent review found could go wrong.
 */

const NOW = Date.UTC(2026, 10, 29, 9, 0, 0);
const FRIDGE_Q = 'Samsung fridge se awaaz aa rahi hai';
const waiting = (db: DB, ustaadId: string): string[] =>
  ustaadQueue(db, ustaadId).map((item) => (item.kind === 'fix' ? `fix:${item.record.machine}:${item.record.fix}` : `question:${item.question.machine}`));
const person = (id: string) => getDB().users.find((u) => u.id === id)!;
const edit = (id: string, change: Partial<Parameters<typeof savePerson>[0]>) =>
  savePerson({ id, name: person(id).name, role: person(id).role === 'ustaad' ? 'ustaad' : 'technician', lang: 'hinglish', ...change });

beforeEach(() => resetEverything());

describe('the shop always keeps an Ustaad and a technician', () => {
  it('the last Ustaad cannot be turned into a technician', () => {
    expect(removePerson(IDS.mukesh)).toBe('ok');
    expect(edit(IDS.ramesh, { role: 'technician' })).toBe('last-ustaad');
    expect(person(IDS.ramesh).role).toBe('ustaad');
    // Renaming him is still fine.
    expect(edit(IDS.ramesh, { name: 'Ramesh Patel' })).toBe('ok');
    expect(person(IDS.ramesh).name).toBe('Ramesh Patel');
  });

  it('the last technician cannot be turned into an Ustaad', () => {
    for (const id of [IDS.imran, IDS.jignesh, IDS.sunil]) expect(removePerson(id)).toBe('ok');
    expect(edit(IDS.rohan, { role: 'ustaad' })).toBe('last-technician');
    expect(person(IDS.rohan).role).toBe('technician');
  });

  it('an Ustaad who becomes a technician hands on his machines and his waiting questions', () => {
    sendTurnAs(IDS.rohan, FRIDGE_Q, 'typed');
    throughGuide(IDS.rohan);
    sendTurnAs(IDS.rohan, 'yes', 'typed');
    expect(waiting(getDB(), IDS.mukesh)).toEqual(['question:fridge']);
    expect(edit(IDS.mukesh, { role: 'technician' })).toBe('ok');
    expect(getDB().shop.ustaadByMachine?.fridge).toBe(IDS.ramesh);
    expect(waiting(getDB(), IDS.ramesh)).toContain('question:fridge');
  });
});

describe('unticking a machine on an Ustaad', () => {
  it('passes it to another Ustaad', () => {
    expect(edit(IDS.mukesh, { machines: [] })).toBe('ok');
    expect(getDB().shop.ustaadByMachine?.fridge).toBe(IDS.ramesh);
    // And the other way: Rameshbhai keeps only microwaves, the rest go to Mukeshbhai.
    expect(edit(IDS.ramesh, { machines: ['microwave'] })).toBe('ok');
    const list = getDB().shop.ustaadByMachine ?? {};
    expect(list.microwave).toBe(IDS.ramesh);
    expect(Object.entries(list).filter(([machine]) => machine !== 'microwave').every(([, id]) => id === IDS.mukesh)).toBe(true);
  });

  it('changes nothing when he is the only Ustaad: every machine must have someone', () => {
    removePerson(IDS.mukesh);
    expect(edit(IDS.ramesh, { machines: [] })).toBe('ok');
    expect(Object.values(getDB().shop.ustaadByMachine ?? {}).every((id) => id === IDS.ramesh)).toBe(true);
  });
});

describe('a waiting question is with the Ustaad who would be asked today', () => {
  it('moves when the owner changes who covers the machine, as waiting fixes do', () => {
    sendTurnAs(IDS.rohan, FRIDGE_Q, 'typed');
    throughGuide(IDS.rohan);
    sendTurnAs(IDS.rohan, 'yes', 'typed');
    // A fix with no fault named still waits for the Ustaad (one that worked on a known fault would not).
    sendTurnAs(IDS.imran, 'LG fridge, compressor badla, 4500 rupaye', 'typed');
    sendTurnAs(IDS.imran, 'pata nahi', 'typed');
    sendTurnAs(IDS.imran, 'yes', 'typed');
    expect(waiting(getDB(), IDS.mukesh).sort()).toEqual(['fix:fridge:replace:compressor', 'question:fridge']);
    setMachineUstaad('fridge', IDS.ramesh);
    expect(waiting(getDB(), IDS.mukesh)).toEqual([]);
    expect(waiting(getDB(), IDS.ramesh)).toEqual(expect.arrayContaining(['fix:fridge:replace:compressor', 'question:fridge']));
  });

  it('moves when the technician chooses another Ustaad for that machine at login', () => {
    sendTurnAs(IDS.rohan, FRIDGE_Q, 'typed');
    throughGuide(IDS.rohan);
    sendTurnAs(IDS.rohan, 'yes', 'typed');
    login(IDS.rohan, { ...getDB().shop.ustaadByMachine, fridge: IDS.ramesh });
    expect(waiting(getDB(), IDS.ramesh)).toContain('question:fridge');
    expect(waiting(getDB(), IDS.mukesh)).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Data saved by the first build: six people, one Ustaad each           */
/* ------------------------------------------------------------------ */

function firstBuildData(): DB {
  const db = createSeed(NOW);
  db.users = db.users.filter((u) => u.id !== IDS.mukesh);
  delete db.convos[IDS.mukesh];
  delete db.shop.ustaadByMachine;
  for (const job of db.jobs) if (job.technicianId === IDS.mukesh) job.technicianId = IDS.ramesh;
  for (const fix of db.fixes) {
    if (fix.decidedBy === IDS.mukesh) fix.decidedBy = IDS.ramesh;
    if (fix.submittedBy === IDS.mukesh) fix.submittedBy = IDS.ramesh;
  }
  return db;
}
let clock = NOW;
// Through the guided troubleshooting to the Ustaad offer, as before it existed (testkit.ts).
/** Through the guided troubleshooting, by the app's own actions: "Nahi bana", "No", "Nahi bana". */
function throughGuide(userId: string): void {
  for (let i = 0; i < 4; i++) {
    const pending = getDB().convos[userId]?.pending as { kind?: string; stage?: string } | null;
    if (pending?.kind !== 'guide') return;
    if (pending.stage === 'probe') sendTurnAs(userId, 'No', 'tap', { kind: 'no' });
    else sendTurnAs(userId, 'Nahi bana', 'tap', { kind: 'web_failed' });
  }
}

const say = (db: DB, userId: string, text: string): DB => pastGuide(technicianTurn(db, { userId, text, source: 'typed', now: (clock += 1000) }), userId, () => (clock += 1000));
/** Rohan has a fridge question waiting, and Imran a new fridge fix logged with no fault named (so it waits). */
function withWaitingFridgeWork(db: DB): DB {
  let next = say(say(db, IDS.rohan, FRIDGE_Q), IDS.rohan, 'yes');
  next = say(say(say(next, IDS.imran, 'LG fridge, compressor badla, 4500 rupaye'), IDS.imran, 'pata nahi'), IDS.imran, 'yes');
  return structuredClone(next);
}

describe('data saved by the first build', () => {
  it('the untouched demo shop gets the demo fridge Ustaad, and waiting fridge work goes to him together', () => {
    const old = withWaitingFridgeWork(firstBuildData());
    const verifiedBefore = verifiedJobs(old).length;
    expect(waiting(old, IDS.ramesh)).toEqual(expect.arrayContaining(['question:fridge', 'fix:fridge:replace:compressor']));
    const db = upgrade(old);
    expect(db.users.map((u) => u.name)).toContain('Mukeshbhai');
    expect(db.shop.ustaadByMachine).toMatchObject({ fridge: IDS.mukesh, microwave: IDS.ramesh, ac: IDS.ramesh });
    // The question and the fix move together: neither is left behind in the other queue.
    expect(waiting(db, IDS.mukesh).sort()).toEqual(['fix:fridge:replace:compressor', 'question:fridge']);
    expect(waiting(db, IDS.ramesh)).toEqual(['fix:microwave:replace:hv_capacitor']);
    // No approval is lost.
    expect(verifiedJobs(db)).toHaveLength(verifiedBefore);
    // Upgrading again changes nothing.
    expect(upgrade(structuredClone(db))).toEqual(db);
  });

  it('a shop that added its own second Ustaad keeps everyone with the Ustaad they had, and nobody is invented', () => {
    const old = firstBuildData();
    old.users.push({ id: 'u_07', name: 'Sureshbhai', role: 'ustaad', lang: 'hinglish' });
    old.convos.u_07 = structuredClone(old.convos[IDS.ramesh]);
    old.convos.u_07.messages = [];
    old.convos.u_07.pending = null;
    old.users.find((u) => u.id === IDS.imran)!.ustaadId = 'u_07';
    const waitingWork = withWaitingFridgeWork(old);
    expect(waiting(waitingWork, 'u_07')).toEqual(['fix:fridge:replace:compressor']);

    const db = upgrade(waitingWork);
    expect(db.users.some((u) => u.id === IDS.mukesh || u.name === 'Mukeshbhai')).toBe(false);
    expect(db.users).toHaveLength(7);
    // Imran's fix is still with Sureshbhai, and so is anything he asks, on any machine.
    expect(waiting(db, 'u_07')).toEqual(['fix:fridge:replace:compressor']);
    for (const machine of ['microwave', 'fridge', 'ac']) expect(ustaadIdFor(db, IDS.imran, machine)).toBe('u_07');
    expect(say(db, IDS.imran, 'IFB microwave mein sparking').convos[IDS.imran].messages.at(-1)?.text).toBe('Jo tareeke the, sab dekh liye. Ab Sureshbhai ko bhej doon?');
    // Rohan stays with Rameshbhai, question included.
    for (const machine of ['microwave', 'fridge']) expect(ustaadIdFor(db, IDS.rohan, machine)).toBe(IDS.ramesh);
    expect(waiting(db, IDS.ramesh)).toEqual(expect.arrayContaining(['question:fridge']));
  });

  it('a shop that renamed its people is not the demo: nobody is added', () => {
    const old = firstBuildData();
    old.users.find((u) => u.id === IDS.rohan)!.name = 'Raju';
    const db = upgrade(old);
    expect(db.users).toHaveLength(6);
    expect(Object.values(db.shop.ustaadByMachine ?? {}).every((id) => id === IDS.ramesh)).toBe(true);
  });

  it('a shop left without an owner gets its owner back, so someone has the Setup page', () => {
    const old = firstBuildData();
    old.users.find((u) => u.id === IDS.owner)!.role = 'technician';
    const db = upgrade(old);
    expect(db.users.find((u) => u.id === IDS.owner)?.role).toBe('owner');
    expect(canSetUp(db, db.users.find((u) => u.id === IDS.owner)!)).toBe(true);
    expect(canSetUp(db, db.users.find((u) => u.id === IDS.rohan)!)).toBe(false);
  });

  it('and where that would leave no Ustaad, Setup is open to whoever is there instead', () => {
    const old = firstBuildData();
    old.users.find((u) => u.id === IDS.ramesh)!.role = 'technician';
    old.users.find((u) => u.id === IDS.owner)!.role = 'ustaad';
    const db = upgrade(old);
    expect(db.users.find((u) => u.id === IDS.owner)?.role).toBe('ustaad');
    expect(canSetUp(db, db.users.find((u) => u.id === IDS.rohan)!)).toBe(true);
  });
});

describe('words for speech recognition', () => {
  it('the owner and Ustaads add and remove them; duplicates, long terms and a full list are refused', async () => {
    const { addSpeechTerm, removeSpeechTerm, MAX_SPEECH_TERMS } = await import('./actions');
    const { getDB } = await import('../store/db');
    login(IDS.owner);
    expect(addSpeechTerm('  thermistor ')).toBe('ok');
    expect(addSpeechTerm('Thermistor')).toBe('known');
    expect(addSpeechTerm('')).toBe('empty');
    expect(addSpeechTerm('x'.repeat(65))).toBe('long');
    expect(getDB().shop.speechTerms?.map((t) => t.term)).toEqual(['thermistor']);
    for (let i = 1; i < MAX_SPEECH_TERMS; i++) addSpeechTerm(`term ${i}`);
    expect(addSpeechTerm('one more')).toBe('full');

    login(IDS.rohan);
    expect(addSpeechTerm('relay')).toBe('not-allowed');
    removeSpeechTerm(getDB().shop.speechTerms![0].id);
    expect(getDB().shop.speechTerms).toHaveLength(MAX_SPEECH_TERMS);

    login(IDS.ramesh);
    removeSpeechTerm(getDB().shop.speechTerms![0].id);
    expect(getDB().shop.speechTerms).toHaveLength(MAX_SPEECH_TERMS - 1);
  });

  it('they come first in what the speech engine is offered, before the trade\'s own words', async () => {
    const { biasPhrases } = await import('../voice/phrases');
    const phrases = biasPhrases({ trade: 'appliance', speechTerms: [{ id: 's', term: 'thermistor', addedAt: 1 }] }, 'hi-IN');
    expect(phrases.slice(0, 3)).toEqual(['yes', 'no', 'thermistor']);
    // Parts, the hardest words, come before machines.
    expect(phrases.indexOf('HV diode')).toBeLessThan(phrases.indexOf('microwave'));
  });
});
