import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { technicianTurn } from './technician';

/** The safety warning is given the first time a machine comes up in a conversation, not on every reply. */

const NOW = Date.UTC(2026, 11, 1, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, userId: string = IDS.rohan, payload?: Payload): DB =>
  technicianTurn(db, { userId, text, source: payload ? 'tap' : 'typed', payload, now: (clock += 1000) });
const last = (db: DB, userId: string = IDS.rohan): Message => db.convos[userId].messages.at(-1) as Message;
const WARNING = 'Plug nikaalo, capacitor discharge karo.';

describe('the safety warning, once', () => {
  it('comes with the first answer about the machine, and not with the next', () => {
    let db = tech(createSeed(NOW), 'LG microwave garam nahi ho raha');
    expect(last(db).text).toContain(WARNING);
    expect(last(db).noSafety).toBeUndefined();
    db = tech(db, 'Nahi bana', IDS.rohan, { kind: 'web_failed' });
    expect(last(db).text).not.toContain(WARNING);
    db = tech(db, 'LG microwave garam nahi ho raha');
    expect(last(db).text).not.toContain(WARNING);
    expect(last(db).noSafety).toBe(true);
  });

  it('once is enough: after the first warning, another machine gets none either, and no "high voltage or gas" line', () => {
    let db = tech(createSeed(NOW), 'LG microwave garam nahi ho raha');
    db = tech(db, 'Samsung fridge se awaaz aa rahi hai');
    expect(last(db).text).not.toContain('Plug nikaalo.');
    expect(last(db).noSafety).toBe(true);
    db = tech(db, 'AC thanda nahi kar raha');
    expect(last(db).text).not.toMatch(/Plug nikaalo|High voltage|gas wala kaam/);
  });

  it('another technician is warned on his own first answer', () => {
    let db = tech(createSeed(NOW), 'LG microwave garam nahi ho raha');
    db = tech(db, 'LG microwave garam nahi ho raha', IDS.imran);
    expect(last(db, IDS.imran).text).toContain(WARNING);
  });
});
