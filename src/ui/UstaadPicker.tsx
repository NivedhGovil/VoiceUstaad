import type { DB } from '../domain/types';
import { capitalize, makeFmt } from '../i18n/format';
import { activeUstaads } from '../kb/kb';
import { getTrade } from '../lexicon';
import { useApp } from './context';

/**
 * One row per machine, each with the Ustaad who covers it. The Ustaad varies
 * by product, so a microwave may go to one person and a fridge to another.
 * Used at login (a technician's own choices) and on the owner's Setup page
 * (the shop's list).
 */
export function UstaadPicker({
  db,
  value,
  onChange,
  testPrefix,
  excludeId,
}: {
  db: DB;
  /** Machine → Ustaad, already filled in for every machine. */
  value: Record<string, string>;
  onChange(machine: string, ustaadId: string): void;
  testPrefix: string;
  /** Leave this person out of the choices (someone cannot be their own Ustaad). */
  excludeId?: string;
}) {
  const { lang } = useApp();
  const f = makeFmt(lang, 'show');
  const ustaads = activeUstaads(db).filter((u) => u.id !== excludeId);
  return (
    <div className="ustaadpick" data-testid={`${testPrefix}-list`}>
      {getTrade(db.shop.trade).machines.map((machine) => (
        <label key={machine.id} className="ustaadpick__row">
          <span className="ustaadpick__machine">{capitalize(f.machine(machine.id))}</span>
          <select
            value={value[machine.id] ?? ''}
            onChange={(event) => onChange(machine.id, event.target.value)}
            data-testid={`${testPrefix}-${machine.id}`}
          >
            {ustaads.map((ustaad) => (
              <option key={ustaad.id} value={ustaad.id}>
                {ustaad.name}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
