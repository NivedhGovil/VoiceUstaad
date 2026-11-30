import { describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { detectChat } from './chat';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string): DB => technicianTurn(db, { userId: IDS.rohan, text, source: 'typed', now: (clock += 1000) });
const said = (db: DB): string => (db.convos[IDS.rohan].messages.at(-1) as Message).text;

describe('talking like a person', () => {
  it.each([
    ['namaste', 'greet'], ['Hello', 'greet'], ['नमस्ते', 'greet'], ['ram ram', 'greet'], ['ನಮಸ್ಕಾರ', 'greet'],
    ['kaise ho', 'howAreYou'], ['kem cho', 'howAreYou'], ['thank you', 'thanks'], ['shukriya bhai', 'thanks'], ['ધન્યવાદ', 'thanks'],
    ['tum kya kar sakte ho', 'help'], ['madad chahiye', 'help'], ['aap kaun ho', 'who'], ['ab kya karun', 'whatNow'],
    ['ye bekar hai', 'frustrated'], ['chalo bye', 'bye'],
  ])('"%s" is %s', (line, intent) => {
    expect(detectChat(line)).toBe(intent);
  });

  it.each(['theek hai', 'ok', 'haan', 'yes', 'pata nahi', 'ek minute', 'kal aana', 'customer ka phone aaya tha', 'diode theek hai'])('"%s" is not small talk', (line) => {
    expect(detectChat(line)).toBeNull();
  });

  it('greets by name and says how to start', () => {
    expect(said(tech(createSeed(NOW), 'namaste'))).toBe('Namaste Rohan! Machine aur dikkat bolo, jaise "LG microwave garam nahi ho raha". Main shop ke record se jawab dunga.');
  });

  it('explains what it can do, naming his Ustaad', () => {
    const text = said(tech(createSeed(NOW), 'tum kya kar sakte ho'));
    // What it does, each with something to say: faults, a job in one line, the bill to a number, the Ustaad, shop questions, corrections.
    expect(text).toMatch(/^Main is shop ka repair madadgaar hoon\./);
    for (const part of ['garam nahi ho raha', 'HV diode badla, 350 rupaye', 'bill 98765 43210 par bhejo', 'Rameshbhai ko bhejta hoon', 'is hafte kitne job hue', 'LG nahi, Samsung hai']) expect(text).toContain(part);
  });

  it('"ab kya karun" after an answer says how to go on', () => {
    const db = tech(tech(createSeed(NOW), 'LG microwave garam nahi ho raha'), 'ab kya karun');
    expect(said(db)).toMatch(/^Jo abhi bataya woh karke dekho\. Kaam bane toh "kaam ban gaya" bolo/);
  });

  it('a greeting with a problem is the problem', () => {
    expect(said(tech(createSeed(NOW), 'namaste, LG microwave garam nahi ho raha'))).toContain('HV diode kharab nikla');
  });

  it('saves nothing', () => {
    const seed = createSeed(NOW);
    let db = seed;
    for (const line of ['hi', 'thank you', 'help', 'aap kaun ho', 'bye']) db = tech(db, line);
    expect(db.jobs).toEqual(seed.jobs);
    expect(db.questions).toEqual(seed.questions);
  });
});
