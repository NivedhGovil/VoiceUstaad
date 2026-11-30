import type { DB, TechPending } from '../domain/types';
import { technicianTurn } from './technician';

/**
 * For tests written before guided troubleshooting: take a conversation that
 * has just started the guide through both rounds ("Nahi bana", "No",
 * "Nahi bana") to where it used to be, the offer to ask the Ustaad. A
 * conversation that is not in the guide is returned as it is.
 *
 * With `web` on, the internet search made beside the guide is taken as not
 * having come back: past the guide, the internet is then asked on its own.
 */
export function pastGuide(db: DB, userId: string, now: () => number, web = false): DB {
  let current = db;
  for (let i = 0; i < 6; i++) {
    const pending = current.convos[userId]?.pending as TechPending | null | undefined;
    if (pending?.kind !== 'guide') break;
    current =
      pending.stage === 'probe'
        ? technicianTurn(current, { userId, text: 'No', source: 'tap', payload: { kind: 'no' }, now: now(), web })
        : technicianTurn(current, { userId, text: 'Nahi bana', source: 'tap', payload: { kind: 'web_failed' }, now: now(), web });
  }
  return current;
}
