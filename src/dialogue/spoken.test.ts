import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Lang, Message, Payload } from '../domain/types';
import { GUIDE } from '../kb/guide';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { causeStep } from './guide';
import { technicianTurn } from './technician';

/*
 * What is said is the point and nothing else: the machine and fault the
 * technician just said, lead-ins ("Check these two first:"), a step's label
 * ("Inlet valve: …") and the likely bill stay on the screen and are not spoken.
 * And every step says exactly what to check: never just "wire".
 */
const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
function talk(lang: Lang, lines: Array<string | Payload>): Message[] {
  setDeviceLang(lang);
  let db: DB = createSeed(NOW);
  const out: Message[] = [];
  for (const line of lines) {
    const payload = typeof line === 'string' ? undefined : line;
    db = technicianTurn(db, { userId: IDS.rohan, text: typeof line === 'string' ? line : '', source: payload ? 'tap' : 'typed', payload, now: (clock += 1000) });
    out.push(db.convos[IDS.rohan].messages.at(-1) as Message);
  }
  return out;
}
const spoken = (m: Message) => `${m.say?.hi ?? ''} ${m.say?.en ?? ''}`;

describe('spoken replies get straight to the point', () => {
  afterEach(() => setDeviceLang(undefined));

  it('a guide reply: shown in full, but the headline, the lead-in, the labels and "tell me if it works" are not said', () => {
    const [m] = talk('en', ['washing machine not taking water']);
    expect(m.text).toMatch(/^Washing machine, /);
    expect(m.text).toContain('Check these two first:');
    expect(m.text).toContain('Inlet valve: ');
    const said = m.say?.en ?? '';
    expect(said).not.toMatch(/^Washing machine/i);
    expect(said).not.toContain('Check these two first');
    expect(said).not.toContain('Tell me if it works');
    // The part is said once, in its step, not as a label and then again.
    expect(said).not.toMatch(/Inlet valve:\s/i);
    expect(said).toMatch(/check the inlet valve/i);
  });

  it('the first answer from the records: the likely bill and a part price are shown, not said', () => {
    const [m] = talk('en', ['LG microwave not heating']);
    expect(m.text).toContain('Bill is about ₹350.');
    expect(m.text).toContain('₹40');
    expect(spoken(m)).not.toMatch(/rupee|₹|bill/i);
    expect(m.say?.en).not.toMatch(/^L ?G microwave/i);
  });

  for (const lang of LANGS) {
    it(`${lang}: no reply's spoken words keep a screen-only mark`, () => {
      for (const m of talk(lang, ['washing machine paani nahi le rahi', { kind: 'web_failed' }, { kind: 'yes' } as Payload])) {
        expect(spoken(m)).not.toMatch(/[]/);
        expect(m.text).not.toMatch(/[]/);
      }
    });
  }
});

describe('every step says exactly what to check', () => {
  it('never just "wire": each wire step names which wire, in every language', () => {
    for (const [key, entry] of Object.entries(GUIDE)) {
      for (const cause of entry.causes.filter((c) => c.part === 'wire' && !c.text)) {
        for (const lang of LANGS) {
          const step = causeStep(cause, lang);
          expect(step.label, `${key} ${lang}`).not.toMatch(/^(wire|वायर|વાયર|ವೈರ್)$/i);
        }
      }
    }
    expect(causeStep(GUIDE['microwave:no_power'].causes.find((c) => c.part === 'wire')!, 'en').label).toBe('Power cord and plug');
    expect(causeStep(GUIDE['microwave:plate_not_rotating'].causes.find((c) => c.part === 'wire')!, 'en').label).toMatch(/^Wire to the /);
  });

  it('a microwave has a thermal cut-out, not a "thermostat" step', () => {
    for (const key of Object.keys(GUIDE).filter((k) => k.startsWith('microwave:'))) {
      for (const cause of GUIDE[key].causes.filter((c) => c.part === 'thermostat')) {
        expect(causeStep(cause, 'en').label).toMatch(/^Thermal cut-out/);
        expect(causeStep(cause, 'en').text).toContain('check the thermal cut-out for continuity');
      }
    }
  });
});

describe('error-code steps say what to do, not only who to call', () => {
  it('no step is just "the indoor or outdoor PCB: with the Ustaad"', async () => {
    const { CODES } = await import('../kb/errorCodes');
    for (const entry of CODES) {
      for (const step of entry.steps) {
        const en = (step.text?.en ?? '') as string;
        expect(en, en).not.toMatch(/^If it still comes back, (the|check) [^:;]*PCBs?: with the Ustaad$/i);
      }
    }
  });
});
