import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending } from '../domain/types';
import { GUIDE } from '../kb/guide';
import { getMachine, getPart, getSymptom } from '../lexicon';
import { createSeed, IDS } from '../store/seed';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, payload?: Payload, web = false): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', payload, web, now: (clock += 1000) });
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;
const said = (db: DB): string => last(db).text;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const FAILED: Payload = { kind: 'web_failed' };
const PLATE = 'LG microwave mein light jal rahi hai par plate nahi ghoom rahi';

describe('cavity light on, turntable not turning: troubleshooting before the Ustaad', () => {
  it('round 1: the two commonest causes, marked as general guidance, with Worked / Did not work / Ustaad', () => {
    const db = tech(createSeed(NOW), PLATE);
    expect(said(db)).toBe(
      'LG microwave, plate nahi ghoom rahi. Plug nikaalo, capacitor discharge karo. Pehle ye do cheezein dekho: 1) Coupler: coupler ko dhyaan se dekho: toota, jala ya ghisa to nahi; kharab ho toh coupler badlo. 2) Plate motor: plate motor ki continuity multimeter se check karo; kharab ho toh plate motor badlo. Kaam bane toh batao; na bane toh bolo.',
    );
    expect(last(db).card).toMatchObject({ type: 'guide', round: 1, steps: [{ source: 'guide' }, { source: 'guide' }] });
    expect(last(db).choices?.map((c) => c.payload.kind)).toEqual(['web_worked', 'web_failed', 'escalate']);
    expect(db.questions).toHaveLength(0);
  });

  it('worked: it asks which of the two it was, saves the record at once, then asks the amount', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Kaam ban gaya', { kind: 'web_worked' });
    expect(said(db)).toBe('Badhiya! Kis cheez se kaam bana? Record mein wahi likhunga.');
    expect(pending(db)).toMatchObject({ kind: 'solved_which' });
    const before = db.jobs.filter((j) => j.status === 'done').length;
    db = tech(db, 'Coupler badla', { kind: 'fix', key: 'replace:coupler' });
    expect(said(db)).toBe('Record mein daal diya. Kitna paisa liya? Baad mein bhi daal sakte ho.');
    const job = db.jobs.find((j) => j.status === 'done' && j.fix === 'replace:coupler')!;
    expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(before + 1);
    // The machine, the fault and Shah ji's open job carry over; it is marked as solved with the guide.
    expect(job).toMatchObject({ machine: 'microwave', brand: 'lg', symptoms: expect.arrayContaining(['plate_not_rotating']), solvedWith: 'guide', customer: { name: 'Shah' } });
    expect(job.amount).toBeUndefined();
    db = tech(db, '150');
    expect(said(db)).toBe('₹150 record mein jod diya. Bill tayyar hai.');
    expect(db.jobs.find((j) => j.id === job.id)?.amount).toBe(150);
  });

  it('worked: the amount can wait', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Kaam ban gaya', { kind: 'web_worked' });
    db = tech(db, 'Coupler badla', { kind: 'fix', key: 'replace:coupler' });
    db = tech(db, 'Baad mein', { kind: 'later' });
    // The button keeps its own label: it is "Baad mein", not "Pata nahi".
    expect(db.convos[IDS.rohan].messages.at(-3)?.choices?.at(-1)?.payload.kind).toBe('later');
    expect(said(db)).toBe('Theek hai. Paisa baad mein Records mein daal sakte ho.');
    expect(pending(db)).toBeNull();
  });

  it('worked: the part and the amount said together are saved together', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Kaam ban gaya', { kind: 'web_worked' });
    db = tech(db, 'coupler badla, 150 rupaye');
    expect(said(db)).toBe('Record mein daal diya, ₹150 ke saath. Bill tayyar hai.');
    expect(db.jobs.find((j) => j.fix === 'replace:coupler')).toMatchObject({ amount: 150, status: 'done' });
  });

  it('not fixed: one targeted question, round 2 from the answer, round 3 with two more, then the Ustaad', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Nahi bana', FAILED);
    expect(said(db)).toBe('Theek hai, ek sawaal se wajah chhoti karte hain: Chalu karne par coupler ghoomta hai?');
    db = tech(db, 'No');
    expect(said(db)).toBe(
      'Aapke jawab se ab ye dekho: 1) Plate motor: plate motor ki continuity multimeter se check karo; kharab ho toh plate motor badlo. 2) Roller ring: roller ring apni jagah theek se baitha aur juda hai, dekho; roller ring theek se lagao. Kaam bane toh batao; na bane toh bolo.',
    );
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 2 });
    db = tech(db, 'Nahi bana', FAILED);
    // Round three: the next two causes. Two at a time, six at most.
    expect(said(db)).toMatch(/^Do aur cheezein dekho: 1\) Andar ki body \(cavity\).*2\) Plate motor ki wire/);
    expect(last(db).card).toMatchObject({ type: 'guide', round: 3 });
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 3 });
    db = tech(db, 'Nahi bana', FAILED);
    // No "record nahi", no count of rounds: just the question, once the options are used up.
    expect(said(db)).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
    expect(db.convos[IDS.rohan].messages.some((m) => /record nahi|do round/i.test(m.text))).toBe(false);
    db = tech(db, 'yes');
    // The Ustaad sees what was already checked.
    expect((db.questions[0].ruledOut ?? []).slice(0, 3)).toEqual(['replace:coupler', 'replace:turntable_motor', 'replace:roller_ring']);
    expect(db.questions[0].ruledOut).toHaveLength(5);
  });

  it('"yes" points at the other cause: a coupler that turns means the plate or its ring', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Nahi bana', FAILED);
    db = tech(db, 'Yes');
    expect(said(db)).toMatch(/^Aapke jawab se ab ye dekho: 1\) Roller ring/);
  });

  it('the Ustaad can be asked at any point', () => {
    const db = tech(tech(createSeed(NOW), PLATE), 'Rameshbhai ko bhejo', { kind: 'escalate' });
    expect(said(db)).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  });

  it('a part already checked and found fine is not suggested again', () => {
    // The shop's recorded fixes for "not heating" are the HV diode and the magnetron: both ruled out.
    let db = tech(createSeed(NOW), 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    db = tech(db, 'diode aur magnetron dono theek hain');
    expect(last(db).card).toMatchObject({ type: 'guide' });
    expect(said(db)).toContain('HV fuse');
    expect(said(db)).not.toMatch(/1\) HV diode/);
  });

  it('with the internet on, the guide comes first and the internet is searched beside it', () => {
    const db = tech(createSeed(NOW), PLATE, undefined, true);
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 1, research: { state: 'searching' } });
    expect(db.convos[IDS.rohan].messages.at(-2)?.card).toMatchObject({ type: 'guide' });
  });

  it('in English and Marathi too', () => {
    const base = createSeed(NOW);
    base.users.find((u) => u.id === IDS.rohan)!.lang = 'en';
    expect(said(tech(base, 'LG microwave light is on but the plate is not rotating'))).toMatch(/Check these two first: 1\) Coupler: look closely at the coupler/);
    const mr = createSeed(NOW);
    mr.users.find((u) => u.id === IDS.rohan)!.lang = 'mr';
    expect(said(tech(mr, PLATE))).toMatch(/आधी या दोन गोष्टी पाहा/);
  });
});

describe('the guide itself', () => {
  it('names only machines, faults and parts that exist, and its question points at real causes', () => {
    for (const [key, entry] of Object.entries(GUIDE)) {
      const [machine, symptom] = key.split(':');
      expect(getMachine(machine), key).toBeTruthy();
      expect(getSymptom(symptom), key).toBeTruthy();
      expect(entry.causes.length, key).toBeGreaterThanOrEqual(2);
      for (const cause of entry.causes) expect(getPart(cause.part), `${key} ${cause.part}`).toBeTruthy();
      expect(entry.probe!.yes, key).toBeLessThan(entry.causes.length);
      expect(entry.probe!.no, key).toBeLessThan(entry.causes.length);
    }
  });

  it('covers every fault of the main appliances', () => {
    for (const id of ['ac', 'fridge', 'microwave', 'tv', 'ro', 'washing_machine', 'vacuum_cleaner']) {
      for (const symptom of getMachine(id)!.symptoms.filter((s) => getSymptom(s)?.kind === 'fault')) {
        expect(GUIDE[`${id}:${symptom}`], `${id}:${symptom}`).toBeTruthy();
      }
    }
  });
});

describe('"changed it, but the problem is still there" is never taken as solved (reported from the RO guide)', () => {
  const RO = 'RO mein paani nahi aa raha';
  it('"एडेप्टर चेंज किया है लेकिन तभी इशू आ रहा है…" during the guide: no amount is asked; the guide goes on, and the adapter is ruled out', () => {
    let db = tech(createSeed(NOW), RO);
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 1 });
    db = tech(db, 'एडेप्टर चेंज किया है लेकिन तभी इशू आ रहा है एडेप्टर में प्रॉब्लम नहीं है');
    expect(said(db)).not.toMatch(/paisa/i);
    expect(pending(db)).toMatchObject({ kind: 'guide' });
    expect((pending(db) as { ruledOut: string[] }).ruledOut).toContain('replace:adapter');
    expect(db.jobs.filter((j) => j.status === 'done' && j.fix === 'replace:adapter' && j.machine === 'ro')).toHaveLength(0);
  });

  it('"still not working, what is the solution?" at the guide\'s question moves on to the next causes, not "Yes ya no"', () => {
    let db = tech(createSeed(NOW), RO);
    db = tech(db, 'एडेप्टर चेंज किया है लेकिन तभी इशू आ रहा है');
    db = tech(db, 'even after changing the adapter it is still not working, what is the solution');
    expect(said(db)).not.toBe('Yes ya no boliye.');
    expect(last(db).card).toMatchObject({ type: 'guide' });
  });

  for (const line of ['अभी इशू रिजल्ट तो हुआ ही नहीं', 'abhi issue resolve hua hi nahi', 'still not working', 'even after changing it the problem is not yet resolved']) {
    it(`at "Kitna paisa liya?", "${line}" stops the bill: nothing is saved, and the fault is looked at again`, () => {
      let db = tech(createSeed(NOW), 'LG microwave garam nahi ho raha, HV diode badla');
      expect(said(db)).toMatch(/Kitna paisa liya\?/);
      const done = db.jobs.filter((j) => j.status === 'done').length;
      db = tech(db, line);
      expect(said(db)).not.toMatch(/Paisa samajh nahi aaya|Kitna paisa liya/);
      expect(db.jobs.filter((j) => j.status === 'done')).toHaveLength(done);
      expect(pending(db)?.kind).not.toBe('job_missing');
    });
  }
});
