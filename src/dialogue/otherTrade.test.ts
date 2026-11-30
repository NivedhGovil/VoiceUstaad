import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { newShop } from '../store/newShop';
import { setDeviceLang } from './core';
import { technicianTurn } from './technician';

/*
 * An electronics shop (its list: TV, mobile, laptop…) whose technician also
 * repairs a microwave, and says "HV diode", which speech often writes "HP diode".
 * The app must understand, not ask "Which machine?" or "What did you replace?"
 * again and again (as reported from a real electronics shop).
 */
const NOW = Date.UTC(2026, 11, 1, 6);
function shop(): { db: DB; tech: string } {
  const db = newShop(
    { name: 'AAj Tak', ownerName: 'Owner', city: 'Vadodara', trade: 'electronics', lang: 'en', currency: 'INR' },
    { name: 'Jivesh Govil', lang: 'en' } as never,
    [{ name: 'Poopo1', lang: 'en', role: 'senior' } as never],
    NOW,
  );
  const tech = db.users.find((u) => u.role === 'technician')!.id;
  return { db, tech };
}
const turn = (db: DB, userId: string, text: string, payload?: { kind: string; id?: string }) =>
  technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', now: NOW + 1000, ...(payload ? { payload: payload as never } : {}) });
const last = (db: DB, userId: string): Message => db.convos[userId].messages.at(-1) as Message;

describe('a machine or part from outside the shop type', () => {
  afterEach(() => setDeviceLang(undefined));

  it("\"…microwave… HP diode… 350 rupees\": the microwave and the HV diode are understood, and microwave joins the shop's list", () => {
    setDeviceLang('en');
    const { db: start, tech } = shop();
    const db = turn(start, tech, 'i fixed a microwave by replacing the HP diode the total bill was 350 rupees');
    const m = last(db, tech);
    expect(m.text).not.toMatch(/Which machine was it\?|What did you replace/);
    const pending = db.convos[tech].pending as { draft?: { machine?: string; fix?: string; amount?: number; brand?: string } } | null;
    expect(pending?.draft).toMatchObject({ machine: 'microwave', fix: expect.stringContaining('hv_diode'), amount: 350 });
    expect(pending?.draft?.brand).not.toBe('hp');
    expect(db.shop.equipment).toContain('microwave');
  });

  it('answering "Which machine was it?" with "microwave" is taken, not asked again', () => {
    setDeviceLang('en');
    const { db: start, tech } = shop();
    let db = turn(start, tech, 'replaced the diode, 350 rupees');
    db = turn(db, tech, 'microwave');
    expect(last(db, tech).text).not.toMatch(/Which machine was it\?/);
  });

  it('"What did you replace?" answered "hv diode replace" or "I replace the HP diode" is taken, not asked again', () => {
    setDeviceLang('en');
    for (const answer of ['hv diode replace', 'I replace the HP diode']) {
      const { db: start, tech } = shop();
      let db = turn(start, tech, 'Desktop computer, 300 rupees');
      if (/Which machine/.test(last(db, tech).text)) db = turn(db, tech, 'Desktop computer', { kind: 'machine', id: 'desktop' });
      if (/What did you replace/.test(last(db, tech).text)) db = turn(db, tech, answer);
      expect(last(db, tech).text, answer).not.toMatch(/What did you replace or repair\?/);
    }
  });
  it('"microwave by replacing the HP diode, create a bill and send it to the owner. 350 inr": the job is understood, then sent', () => {
    setDeviceLang('en');
    const { db: start, tech } = shop();
    const db = turn(start, tech, 'microwave by replacing the HP diode create a bill and send it to the owner. 350 inr');
    expect(last(db, tech).text).not.toMatch(/Which machine was it\?|What did you replace/);
    const pending = db.convos[tech].pending as { draft?: { machine?: string; fix?: string; amount?: number }; send?: unknown } | null;
    expect(pending?.draft).toMatchObject({ machine: 'microwave', fix: 'replace:hv_diode', amount: 350 });
  });

  it('"Which machine was it?" while sending a record, answered "microwave", is taken, not asked again', () => {
    setDeviceLang('en');
    const { db: start, tech } = shop();
    let db = turn(start, tech, 'send the 350 rupees bill to the owner');
    expect(last(db, tech).text).toMatch(/Which machine was it\?/);
    db = turn(db, tech, 'microwave');
    expect(last(db, tech).text).not.toMatch(/Which machine was it\?/);
    expect(db.convos[tech].pending?.kind).not.toBe('send_which_job');
  });
});
