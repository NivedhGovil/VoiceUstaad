import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { allLangs, dbIn, messageIn, setDeviceLang } from './core';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 11, 1, 6, 0, 0);
const turn = allLangs(technicianTurn);
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;

describe('a language change shows at once: every reply is kept in all six', () => {
  afterEach(() => setDeviceLang(undefined));

  it('a guide reply, its card and its buttons exist in every language', () => {
    setDeviceLang('hinglish');
    const db = turn(createSeed(NOW), { userId: IDS.rohan, text: 'IFB microwave mein sparking ho rahi hai', source: 'typed', now: NOW + 1000 });
    const m = last(db);
    expect(Object.keys(m.alt ?? {}).sort()).toEqual(['en', 'gu', 'hi', 'hinglish', 'kn', 'mr']);
    const en = messageIn(m, 'en');
    const gu = messageIn(m, 'gu');
    expect(en.text).not.toBe(gu.text);
    expect(gu.text).toMatch(/[઀-૿]/);
    // The card's steps and the buttons change too.
    expect(JSON.stringify(gu.card)).toMatch(/[઀-૿]/);
    expect(en.choices?.map((c) => c.label)).toContain('It worked');
    expect(gu.choices?.map((c) => c.label)).toContain('કામ થઈ ગયું');
    // What was stored is the language in use when it was said.
    expect(m.text).toBe(messageIn(m, 'hinglish').text);
  });

  it('the whole conversation shows in the newly chosen language, without a new turn', () => {
    setDeviceLang('en');
    const db = turn(createSeed(NOW), { userId: IDS.rohan, text: 'LG microwave garam nahi ho raha', source: 'typed', now: NOW + 1000 });
    expect(last(db).text).toMatch(/^LG microwave, not heating\./);
    const hindi = dbIn(db, 'hi');
    expect((hindi.convos[IDS.rohan].messages.at(-1) as Message).text).toMatch(/[ऀ-ॿ]/);
    // A person who chose their own answer language keeps it.
    const own = structuredClone(db);
    own.users.find((u) => u.id === IDS.rohan)!.answerLang = 'mr';
    expect((dbIn(own, 'en').convos[IDS.rohan].messages.at(-1) as Message).text).toMatch(/[ऀ-ॿ]/);
  });
});
