import { describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { recheckIfRepeated, ustaadIdFor, ustaadQueue, verificationOf } from '../kb/kb';
import { createSeed, IDS } from '../store/seed';
import { technicianEnter, technicianTurn } from './technician';
import { ustaadEnter, ustaadTurn } from './ustaad';
import { pastGuide } from './testkit';

/**
 * The Ustaad varies by product. Microwave questions go to Rameshbhai, fridge
 * questions to Mukeshbhai; a technician can choose differently at login, and
 * the owner can change the shop's list.
 */

const NOW = Date.UTC(2026, 10, 29, 9, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);

// Through the guided troubleshooting to the Ustaad offer, as before it existed (testkit.ts).
const tech = (db: DB, text: string, userId: string = IDS.rohan): DB => pastGuide(technicianTurn(db, { userId, text, source: 'typed', now: tick() }), userId, tick);
const as = (db: DB, ustaadId: string, text: string): DB =>
  ustaadTurn(ustaadEnter(db, ustaadId, tick()), { userId: ustaadId, text, source: 'typed', now: tick() });
const last = (db: DB, userId: string): Message => db.convos[userId].messages.at(-1) as Message;
const said = (db: DB, userId: string = IDS.rohan): string => last(db, userId).text;
const waiting = (db: DB, ustaadId: string): string[] =>
  ustaadQueue(db, ustaadId).map((item) => (item.kind === 'fix' ? `fix:${item.record.machine}:${item.record.fix}` : `question:${item.question.machine}`));

const seed = () => createSeed(NOW);
const FRIDGE_Q = 'Samsung fridge se awaaz aa rahi hai';

describe('the Ustaad varies by product', () => {
  it('a microwave question is offered to Rameshbhai, a fridge question to Mukeshbhai', () => {
    expect(said(tech(seed(), 'IFB microwave mein sparking'))).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
    expect(said(tech(seed(), FRIDGE_Q))).toBe('Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');
  });

  it('on "yes" the fridge question reaches Mukeshbhai only, and his answer comes back', () => {
    let db = tech(tech(seed(), FRIDGE_Q), 'yes');
    expect(said(db)).toBe('Bhej diya. Jawab aane tak part mat badlo.');
    expect(db.questions[0].ustaadId).toBe(IDS.mukesh);
    expect(waiting(db, IDS.mukesh)).toEqual(['question:fridge']);
    expect(waiting(db, IDS.ramesh)).toEqual(['fix:microwave:replace:hv_capacitor']);

    db = ustaadEnter(db, IDS.mukesh, tick());
    expect(said(db, IDS.mukesh)).toBe('Rohan ka sawaal: Samsung fridge mein awaaz aa rahi hai. fan motor, mounting aur screw, drip tray, stand aur paaye, defrost heater check ho chuka hai.');
    db = as(db, IDS.mukesh, 'Condenser fan check karo, blade ghis gayi hogi');
    db = as(db, IDS.mukesh, 'yes');
    db = technicianEnter(db, IDS.rohan, tick());
    expect(said(db)).toBe(
      // The safety line was given when he first asked about this fridge.
      'Jawab aa gaya. Samsung fridge, awaaz aa rahi hai. Mukeshbhai ka jawab: Condenser fan check karo, blade ghis gayi hogi.',
    );
    // Asking again says who already has it, by name.
    const again = tech(tech(tech(seed(), FRIDGE_Q), 'yes'), FRIDGE_Q, IDS.imran);
    expect(said(again, IDS.imran)).toBe('Ye sawaal pehle se Mukeshbhai ke paas hai. Jawab aane tak part mat badlo.');
  });

  it('a fix that worked waits for nobody: a trial until it works on a second job', () => {
    let db = tech(seed(), 'LG fridge, thanda nahi kar raha, compressor badla, 4500 rupaye', IDS.imran);
    db = tech(db, '4500', IDS.imran); // over three times the usual bill is checked first
    db = tech(db, 'yes', IDS.imran);
    expect(said(db, IDS.imran)).toBe('Ho gaya. Bill tayyar hai.');
    expect(verificationOf(db, db.jobs.at(-1)!)).toBe('pending');
    expect(db.fixes.at(-1)).toMatchObject({ trial: true });
    expect(waiting(db, IDS.mukesh)).toEqual([]);
    expect(waiting(db, IDS.ramesh)).toEqual(['fix:microwave:replace:hv_capacitor']);
  });

  it('a fix with no fault named goes to the Ustaad for its machine', () => {
    let db = tech(seed(), 'LG fridge, compressor badla, 4500 rupaye', IDS.imran);
    db = tech(db, 'pata nahi', IDS.imran);
    db = tech(db, 'yes', IDS.imran);
    expect(said(db, IDS.imran)).toBe('Ho gaya. Bill tayyar hai.');
    expect(waiting(db, IDS.mukesh)).toEqual(['fix:fridge:replace:compressor']);
    expect(waiting(db, IDS.ramesh)).toEqual(['fix:microwave:replace:hv_capacitor']);

    db = ustaadEnter(db, IDS.mukesh, tick());
    expect(said(db, IDS.mukesh)).toBe('Imran ka naya fix: LG fridge, compressor badla. Yes ya no?');
    db = as(db, IDS.mukesh, 'yes');
    expect(verificationOf(db, db.jobs.at(-1)!)).toBe('verified');
    expect(db.fixes.at(-1)).toMatchObject({ status: 'approved', decidedBy: IDS.mukesh });
    const imran = technicianEnter(db, IDS.imran, tick());
    expect(said(imran, IDS.imran)).toBe('Mukeshbhai ne aapka fix pakka kar diya: LG fridge, compressor badla.');
  });

  it("a technician's own choice at login wins over the shop's list", () => {
    const db = seed();
    db.users.find((u) => u.id === IDS.rohan)!.ustaadByMachine = { fridge: IDS.ramesh };
    expect(said(tech(db, FRIDGE_Q))).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
    // Everyone else still follows the shop's list.
    expect(said(tech(db, FRIDGE_Q, IDS.imran), IDS.imran)).toBe('Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');
  });

  it("the owner's change to the shop's list applies to everyone who has not chosen otherwise", () => {
    const db = seed();
    db.shop.ustaadByMachine = { ...db.shop.ustaadByMachine, ac: IDS.mukesh };
    expect(said(tech(db, 'Voltas AC se awaaz aa rahi hai'))).toBe('Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');
    expect(said(tech(db, 'IFB microwave mein sparking'))).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  });

  it('someone who has left the shop is never the one a question goes to', () => {
    const db = seed();
    db.users.find((u) => u.id === IDS.mukesh)!.active = false;
    expect(ustaadIdFor(db, IDS.rohan, 'fridge')).toBe(IDS.ramesh);
    expect(said(tech(db, FRIDGE_Q))).toBe('Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  });

  it('a fridge fix sent back for re-check goes to Mukeshbhai, and the answer names him', () => {
    const db = seed();
    const relay = db.jobs.filter((j) => j.machine === 'fridge' && j.fix === 'replace:relay');
    relay[0].repeatVisits = 2;
    expect(recheckIfRepeated(db, relay[0].fixRecordId, NOW)).toBe(true);
    expect(waiting(db, IDS.mukesh)).toEqual(['fix:fridge:replace:relay']);
    expect(said(tech(db, 'Godrej fridge thanda nahi kar raha'))).toBe(
      'Godrej fridge, thanda nahi kar raha. Plug nikaalo. Fridge ke aise 4 mein se 3 mein relay kharab nikla. Is fix ke baad 2 baar customer wapas aaya, Mukeshbhai dobara check kar rahe hain. Bill lagbhag ₹550.',
    );
    const decided = as(db, IDS.mukesh, 'yes');
    expect(waiting(decided, IDS.mukesh)).toEqual([]);
  });

  it('every machine in the trade has an Ustaad', () => {
    const db = seed();
    for (const machine of Object.keys(db.shop.ustaadByMachine ?? {})) {
      expect(ustaadIdFor(db, IDS.rohan, machine), machine).toBeTruthy();
    }
    // The original ten, plus the vacuum cleaner, the laptop and the mobile.
    expect(Object.keys(db.shop.ustaadByMachine ?? {})).toHaveLength(13);
  });
});
