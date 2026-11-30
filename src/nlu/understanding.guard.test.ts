import { describe, expect, it } from 'vitest';
import type { TechPending } from '../domain/types';
import { setDeviceLang } from '../dialogue/core';
import { technicianTurn } from '../dialogue/technician';
import { createSeed, IDS } from '../store/seed';
import { CASES } from '../../eval/understanding.cases';

/* The main evaluation set (eval/understanding.cases.ts) stays fully understood: a change that breaks a line fails here. */
describe('the understanding evaluation set', () => {
  for (const c of CASES) {
    it(`[${c.lang}] ${c.text}`, () => {
      setDeviceLang(c.lang);
      const db = createSeed(Date.UTC(2026, 10, 30, 10));
      db.users.find((u) => u.id === IDS.rohan)!.lang = c.lang;
      const after = technicianTurn(db, { userId: IDS.rohan, text: c.text, source: 'mic', now: Date.UTC(2026, 10, 30, 10, 0, 1) });
      const p = after.convos[IDS.rohan].pending as (TechPending & { draft?: { fix?: string; amount?: number; machine?: string; sendAfter?: { toNumber?: string } } }) | null;
      if (c.intent === 'job' || c.intent === 'sale' || c.intent === 'send') {
        expect(p?.draft).toBeDefined();
        if (c.fix) expect(p?.draft?.fix).toBe(c.fix);
        if (c.amount !== undefined) expect(p?.draft?.amount).toBe(c.amount);
        if (c.intent === 'send') expect(p?.draft?.sendAfter?.toNumber).toBeTruthy();
      } else if (c.intent === 'past') {
        expect(after.convos[IDS.rohan].messages.some((m) => m.about === 'past_cases')).toBe(true);
      } else {
        expect(p && 'draft' in p).toBeFalsy();
      }
      setDeviceLang(undefined);
    });
  }
});
