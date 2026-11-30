import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../../domain/types';
import { capitalize, labelText } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { ALL_BRANDS, ALL_MACHINES } from '../../lexicon';
import { MachineIcon } from '../machineIcons';

type T = (key: UiKey, vars?: Record<string, string | number>) => string;

/**
 * Every machine and brand the app already knows, laid out the way a household
 * thinks of them: the kitchen, cooling, water, laundry and cleaning, TV and
 * audio, phones and computers, power and wiring, and vehicles. All of it is
 * read from the built-in catalogue, so the counts are the app's own.
 */

interface Group {
  id: string;
  label: UiKey;
  color: string;
  /** Machine ids in this group. */
  machines: string[];
  /** Brand ids most people know this group by. */
  brands: string[];
}

const GROUPS: Group[] = [
  { id: 'kitchen', label: 'lp.field.kitchen', color: '#ef6c00', machines: ['microwave', 'mixer', 'fridge', 'deep_freezer', 'water_dispenser'], brands: ['lg', 'samsung', 'whirlpool', 'godrej', 'haier', 'ifb', 'panasonic', 'kelvinator', 'bajaj', 'prestige', 'morphy', 'philips', 'usha'] },
  { id: 'cooling', label: 'lp.field.cooling', color: '#1e7fd6', machines: ['ac', 'cooler', 'fan', 'visi_cooler', 'cold_room'], brands: ['voltas', 'daikin', 'bluestar', 'hitachi', 'lloyd', 'carrier', 'symphony', 'crompton', 'havells', 'orient'] },
  { id: 'water', label: 'lp.field.water', color: '#00897b', machines: ['ro', 'geyser', 'water_pump', 'water_tank', 'tap', 'shower', 'pipeline', 'wash_basin', 'toilet', 'drainage'], brands: ['kent', 'aquaguard', 'livpure', 'pureit', 'racold', 'aosmith', 'kirloskar', 'texmo', 'jaquar', 'cera', 'hindware', 'parryware', 'supreme', 'astral', 'ashirvad', 'sintex'] },
  { id: 'laundry', label: 'lp.field.laundry', color: '#6d4cc2', machines: ['washing_machine', 'vacuum_cleaner'], brands: ['bosch', 'onida', 'videocon'] },
  { id: 'audio', label: 'lp.field.audio', color: '#c2185b', machines: ['tv', 'sound_system', 'set_top_box'], brands: ['sony', 'tcl', 'boat'] },
  { id: 'devices', label: 'lp.field.devices', color: '#3949ab', machines: ['mobile', 'tablet', 'laptop', 'desktop', 'monitor', 'printer', 'router'], brands: ['apple', 'xiaomi', 'mi', 'oneplus', 'vivo', 'oppo', 'realme', 'motorola', 'nokia', 'dell', 'hp', 'lenovo', 'asus', 'acer', 'canon', 'epson', 'tplink'] },
  { id: 'power', label: 'lp.field.power', color: '#f9a825', machines: ['inverter_ups', 'stabilizer', 'power_supply', 'circuit_board', 'switchboard', 'wiring', 'distribution_board', 'electric_motor', 'lighting'], brands: ['microtek', 'luminous', 'exide', 'amaron', 'anchor', 'legrand', 'polycab', 'finolex', 'syska', 'schneider'] },
  { id: 'vehicles', label: 'lp.field.vehicles', color: '#455a64', machines: ['bike', 'scooter', 'ev_scooter', 'car', 'auto_rickshaw', 'truck'], brands: ['hero', 'honda', 'tvs', 'royal_enfield', 'yamaha', 'ather', 'ola', 'maruti', 'hyundai', 'tata', 'mahindra', 'toyota', 'kia', 'piaggio', 'ashok_leyland'] },
];

export function LibraryField({ t, lang }: { t: T; lang: Lang }) {
  // One group at a time, moving on by itself until someone taps; "All" shows the whole field.
  const [open, setOpen] = useState<string>(GROUPS[0].id);
  const [touched, setTouched] = useState(false);
  const pick = (id: string) => {
    setTouched(true);
    setOpen(id);
  };
  const field = useMemo(() => {
    const machines = new Map(ALL_MACHINES().map((m) => [m.id, m]));
    const brands = new Map(ALL_BRANDS().map((b) => [b.id, b]));
    const usedM = new Set<string>();
    const usedB = new Set<string>();
    const groups = GROUPS.map((g) => {
      const ms = g.machines.map((id) => machines.get(id)).filter((m) => m !== undefined);
      const bs = g.brands.map((id) => brands.get(id)).filter((b) => b !== undefined);
      ms.forEach((m) => usedM.add(m.id));
      bs.forEach((b) => usedB.add(b.id));
      return { ...g, ms, bs };
    });
    // Anything the catalogue has that no group named still shows, under "more".
    const restM = [...machines.values()].filter((m) => !usedM.has(m.id));
    const restB = [...brands.values()].filter((b) => !usedB.has(b.id));
    if (restM.length || restB.length) groups.push({ id: 'more', label: 'lp.field.more', color: '#5d4037', machines: [], brands: [], ms: restM, bs: restB });
    return { groups, machines: machines.size, brands: brands.size };
  }, []);
  const shown = open === 'all' ? field.groups : field.groups.filter((g) => g.id === open);
  useEffect(() => {
    if (touched || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)) return;
    const ids = field.groups.map((g) => g.id);
    const timer = window.setInterval(() => setOpen((current) => ids[(ids.indexOf(current) + 1) % ids.length]), 4500);
    return () => window.clearInterval(timer);
  }, [touched, field]);

  return (
    <div className="field" data-testid="lp-field">
      <div className="field__head">
        <h3>{t('lp.field.title')}</h3>
        <p>{t('lp.field.sub', { machines: field.machines, brands: field.brands })}</p>
      </div>
      <div className="field__tabs" role="tablist" aria-label={t('lp.field.title')}>
        <button type="button" role="tab" aria-selected={open === 'all'} className={open === 'all' ? 'on' : ''} onClick={() => pick('all')} data-testid="lp-field-tab-all">
          {t('lp.field.all')}
        </button>
        {field.groups.map((g) => (
          <button key={g.id} type="button" role="tab" aria-selected={open === g.id} className={open === g.id ? 'on' : ''} style={{ ['--c' as string]: g.color }} onClick={() => pick(g.id)} data-testid={`lp-field-tab-${g.id}`}>
            <i aria-hidden="true" />
            {t(g.label)}
          </button>
        ))}
      </div>
      <div className="field__groups" data-testid="lp-lib-chips">
        {shown.map((g) => (
          <section key={g.id} className="field__group" style={{ ['--c' as string]: g.color }} data-testid={`lp-field-${g.id}`}>
            <header>
              <strong>{t(g.label)}</strong>
              <span>{t('lp.field.count', { machines: g.ms.length, brands: g.bs.length })}</span>
            </header>
            <ul className="field__machines">
              {g.ms.map((m) => (
                <li key={m.id}>
                  <MachineIcon id={m.id} size={26} />
                  {capitalize(labelText(m.label, lang))}
                </li>
              ))}
            </ul>
            {g.bs.length > 0 && (
              <ul className="field__brands" aria-label={t('lp.lib.brands')}>
                {g.bs.map((b) => (
                  <li key={b.id} translate="no">
                    {b.name}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <p className="field__note">{t('lp.field.note')}</p>
    </div>
  );
}
