import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 11, 1, 6, 0, 0);
const said = (db: DB): string => (db.convos[IDS.rohan].messages.at(-1) as Message).text;
const ask = (db: DB) => technicianTurn(db, { userId: IDS.rohan, text: 'LG microwave garam nahi ho raha', source: 'typed', now: NOW + 1000 });

describe('the answer language is separate from the app language', () => {
  afterEach(() => setDeviceLang(undefined));

  it('an English app, Gujarati answers', () => {
    setDeviceLang('en');
    const db = createSeed(NOW);
    db.users.find((u) => u.id === IDS.rohan)!.answerLang = 'gu';
    expect(said(ask(db))).toMatch(/[઀-૿]/);
  });

  it('no answer language chosen: answers follow the app', () => {
    setDeviceLang('en');
    expect(said(ask(createSeed(NOW)))).toMatch(/^LG microwave, not heating\./);
  });
});
