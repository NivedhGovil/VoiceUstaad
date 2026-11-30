import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { errorCodeIn } from './guide';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 11, 1, 6, 0, 0);
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;
const tech = (db: DB, text: string, payload?: { kind: string }) =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', now: NOW + 1000, ...(payload ? { payload: payload as never } : {}) });

describe('fixes from the code review', () => {
  afterEach(() => setDeviceLang(undefined));

  it('a size, a voltage or a count is never taken for the error code', () => {
    expect(errorCodeIn('LG 7kg washing machine E21 error')).toBe('E21');
    expect(errorCodeIn('230v supply, AC error U4')).toBe('U4');
    expect(errorCodeIn('2nd baar U4 error')).toBe('U4');
    expect(errorCodeIn('1.5ton Daikin AC U4 error')).toBe('U4');
    expect(errorCodeIn('Samsung 4C error')).toBe('4C');
    expect(errorCodeIn('7kg machine, no code')).toBeUndefined();
  });

  it('a guide saved before an app update, with causes the new entry no longer has, does not crash the next line', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'Voltas AC Z9 error code');
    const pending = db.convos[IDS.rohan].pending as { kind: string; shown: number[] };
    expect(pending.kind).toBe('guide');
    // As if the chart had changed under a conversation in progress.
    pending.shown = [0, 1, 2, 7, 9];
    expect(() => (db = tech(db, 'did not work'))).not.toThrow();
    expect(last(db).from).toBe('app');
  });
});
