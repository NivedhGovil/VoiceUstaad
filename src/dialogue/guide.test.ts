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
      'LG microwave, plate nahi ghoom rahi. Plug nikaalo, capacitor discharge karo. Iska pakka record shop mein nahi hai, isliye pehle ye do cheezein dekho (aam wajah, shop ka record nahi): 1) Coupler: coupler ko dhyaan se dekho: toota, jala ya ghisa to nahi; kharab ho toh coupler badlo. 2) Plate motor: plate motor ki continuity multimeter se check karo; kharab ho toh plate motor badlo. Kaam bane toh batao; na bane toh bolo.',
    );
    expect(last(db).card).toMatchObject({ type: 'guide', round: 1, steps: [{ source: 'guide' }, { source: 'guide' }] });
    expect(last(db).choices?.map((c) => c.payload.kind)).toEqual(['web_worked', 'web_failed', 'escalate']);
    expect(db.questions).toHaveLength(0);
  });

  it('worked: done, and the job is logged as usual', () => {
    const db = tech(tech(createSeed(NOW), PLATE), 'Kaam ban gaya', { kind: 'web_worked' });
    expect(said(db)).toBe('Badhiya! Ab job likhwao: kya badla aur kitna paisa.');
    expect(pending(db)).toBeNull();
    // The machine and fault carry over into the job.
    const job = tech(db, 'coupler badla, 150 rupaye');
    expect(said(job)).toMatch(/^Shah ji ka LG microwave, coupler badla, bill ₹150\. Yes ya no\?$/);
  });

  it('not fixed: one targeted question, then round 2 from the answer, then the Ustaad', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Nahi bana', FAILED);
    expect(said(db)).toBe('Theek hai, ek sawaal se wajah chhoti karte hain: Chalu karne par coupler ghoomta hai?');
    db = tech(db, 'No');
    expect(said(db)).toBe(
      'Aapke jawab se ab ye dekho: 1) Plate motor: plate motor ki continuity multimeter se check karo; kharab ho toh plate motor badlo. 2) Roller ring: roller ring apni jagah theek se baitha aur juda hai, dekho; roller ring theek se lagao. Kaam bane toh batao; na bane toh bolo.',
    );
    expect(pending(db)).toMatchObject({ kind: 'guide', round: 2 });
    db = tech(db, 'Nahi bana', FAILED);
    expect(db.convos[IDS.rohan].messages.at(-2)?.text).toBe('Do round dekh liye, wajah nahi mili. Ab Ustaad ki madad lete hain.');
    expect(said(db)).toBe('Iska pakka record nahi hai. Rameshbhai ko bhejoon?');
    db = tech(db, 'yes');
    // The Ustaad sees what was already checked.
    expect(db.questions[0].ruledOut).toEqual(['replace:coupler', 'replace:turntable_motor', 'replace:roller_ring']);
  });

  it('"yes" points at the other cause: a coupler that turns means the plate or its ring', () => {
    let db = tech(tech(createSeed(NOW), PLATE), 'Nahi bana', FAILED);
    db = tech(db, 'Yes');
    expect(said(db)).toMatch(/^Aapke jawab se ab ye dekho: 1\) Roller ring/);
  });

  it('the Ustaad can be asked at any point', () => {
    const db = tech(tech(createSeed(NOW), PLATE), 'Rameshbhai ko bhejo', { kind: 'escalate' });
    expect(said(db)).toBe('Iska pakka record nahi hai. Rameshbhai ko bhejoon?');
  });

  it('a part already checked and found fine is not suggested again', () => {
    // The shop's recorded fixes for "not heating" are the HV diode and the magnetron: both ruled out.
    let db = tech(createSeed(NOW), 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    db = tech(db, 'diode aur magnetron dono theek hain');
    expect(last(db).card).toMatchObject({ type: 'guide' });
    expect(said(db)).toContain('HV fuse');
    expect(said(db)).not.toMatch(/1\) HV diode/);
  });

  it('with the internet on, the internet is the guidance instead (two answers, then the Ustaad)', () => {
    const db = tech(createSeed(NOW), PLATE, undefined, true);
    expect(pending(db)?.kind).toBe('web_lookup');
  });

  it('in English and Marathi too', () => {
    const base = createSeed(NOW);
    base.users.find((u) => u.id === IDS.rohan)!.lang = 'en';
    expect(said(tech(base, 'LG microwave light is on but the plate is not rotating'))).toMatch(/so check these two first \(common causes, not the shop's record\): 1\) Coupler: look closely at the coupler/);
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
      expect(entry.probe.yes, key).toBeLessThan(entry.causes.length);
      expect(entry.probe.no, key).toBeLessThan(entry.causes.length);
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
