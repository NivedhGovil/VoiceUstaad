import type { ReactNode } from 'react';

/**
 * A coloured tile for each machine, so a technician finds "his" machine at a
 * glance: the AC is always blue, the microwave always orange. The main
 * appliances have their own drawing; other equipment uses its family's
 * (screens, power, cooling, vehicles, plumbing), and anything else a wrench.
 */

type Look = { color: string; ink?: string; glyph: ReactNode };

const g = {
  ac: (
    <>
      <rect x="3" y="6" width="18" height="7" rx="2" />
      <path d="M6 10.5h12M7 16l-1 3M12 16v3M17 16l1 3" />
    </>
  ),
  fridge: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <path d="M6 10h12M9 6v2M9 13v3" />
    </>
  ),
  microwave: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <rect x="5" y="7.5" width="10" height="9" rx="1" />
      <path d="M18 8.5v.01M18 12v.01M18 15.5v.01" />
    </>
  ),
  tv: (
    <>
      <rect x="2.5" y="4" width="19" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </>
  ),
  ro: (
    <>
      <path d="M12 3c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0C6.5 10 9 7 12 3z" />
      <path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5" />
    </>
  ),
  washing_machine: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <circle cx="12" cy="13.5" r="4.5" />
      <path d="M7 6h3M16 6v.01" />
    </>
  ),
  vacuum_cleaner: (
    <>
      <path d="M6 3v12" />
      <rect x="3" y="15" width="7" height="4" rx="1.5" />
      <circle cx="16.5" cy="15.5" r="4" />
      <path d="M6 7c5 0 10 2 10.5 4.5" />
    </>
  ),
  laptop: (
    <>
      <rect x="4.5" y="5" width="15" height="10" rx="1.5" />
      <path d="M2 19h20l-2-4H4z" />
    </>
  ),
  mobile: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M11 18.5h2" />
    </>
  ),
  geyser: (
    <>
      <rect x="6.5" y="2.5" width="11" height="15" rx="5" />
      <path d="M9.5 21v-3.5M14.5 21v-3.5M12 7.5c1 1.2 1.5 2 1.5 3a1.5 1.5 0 0 1-3 0c0-1 .5-1.8 1.5-3z" />
    </>
  ),
  fan: (
    <>
      <circle cx="12" cy="11" r="1.6" />
      <path d="M12 9.4c0-3 1-5.4 3-5.4s2.4 3-.8 5.2M13.4 12c2.6 1.5 4.2 3.5 3.2 5.2s-3.8.2-4.6-3.6M10.6 11.6c-2.6 1.5-5.2 1.9-6.2.2s1.9-3.4 4.9-.8M12 15v6" />
    </>
  ),
  mixer: (
    <>
      <path d="M7 3h10l-1.5 9h-7z" />
      <rect x="6" y="14" width="12" height="7" rx="2" />
      <path d="M12 17v.01" />
    </>
  ),
  cooler: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M8 6h8M8 9h8M8 12h8M8 15h8" />
    </>
  ),
  screen: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  power: <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" />,
  cold: <path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 3.5 12 6l3-2.5M9 20.5 12 18l3 2.5" />,
  vehicle: (
    <>
      <circle cx="6" cy="16.5" r="3.5" />
      <circle cx="18" cy="16.5" r="3.5" />
      <path d="M6 16.5 9.5 9h5l3.5 7.5M12 9 9.5 4.5h-3" />
    </>
  ),
  plumbing: (
    <>
      <path d="M3 8h9a3 3 0 0 1 3 3v2" />
      <path d="M3 5v6M15 13.5c1.5 2 2.5 3.3 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.2 1-2.5 2.5-4.5z" />
    </>
  ),
  wrench: <path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3.5-3.5 8-8-1.3-1.3a4 4 0 0 1-5-5l2.6 2.6 2.1-.6.6-2.1zM3 21l6.5-6.5" />,
};

const FAMILY: Record<string, keyof typeof g> = {
  tablet: 'mobile',
  desktop: 'screen',
  monitor: 'screen',
  printer: 'screen',
  router: 'screen',
  sound_system: 'screen',
  set_top_box: 'screen',
  inverter_ups: 'power',
  power_supply: 'power',
  circuit_board: 'power',
  stabilizer: 'power',
  switchboard: 'power',
  wiring: 'power',
  distribution_board: 'power',
  electric_motor: 'power',
  lighting: 'power',
  deep_freezer: 'cold',
  water_dispenser: 'cold',
  visi_cooler: 'cold',
  cold_room: 'cold',
  bike: 'vehicle',
  scooter: 'vehicle',
  car: 'vehicle',
  auto_rickshaw: 'vehicle',
  ev_scooter: 'vehicle',
  truck: 'vehicle',
  tap: 'plumbing',
  pipeline: 'plumbing',
  water_tank: 'plumbing',
  water_pump: 'plumbing',
  toilet: 'plumbing',
  wash_basin: 'plumbing',
  drainage: 'plumbing',
  shower: 'plumbing',
};

const COLOR: Record<string, string> = {
  ac: '#1e7fd6',
  fridge: '#00897b',
  microwave: '#ef6c00',
  tv: '#6d4cc2',
  ro: '#0794b8',
  washing_machine: '#3949ab',
  vacuum_cleaner: '#8d5b3e',
  laptop: '#455a64',
  mobile: '#2f3a44',
  geyser: '#d84315',
  fan: '#2e7d32',
  mixer: '#c2185b',
  cooler: '#0277bd',
  screen: '#546e7a',
  power: '#f9a825',
  cold: '#00838f',
  vehicle: '#6d4c41',
  plumbing: '#1565c0',
  wrench: '#424242',
};

function lookFor(id?: string): Look {
  const key = (id && id in g ? id : id ? FAMILY[id] : undefined) ?? 'wrench';
  const glyph = g[key as keyof typeof g];
  // The power family is yellow, like a warning sign: its drawing is dark.
  return { color: COLOR[id ?? ''] ?? COLOR[key] ?? COLOR.wrench, ink: key === 'power' ? '#221600' : '#fff', glyph };
}

export function MachineIcon({ id, size = 28 }: { id?: string; size?: number }) {
  const look = lookFor(id);
  return (
    <span className="micon" style={{ width: size, height: size, background: look.color, color: look.ink }} aria-hidden="true" data-machine={id}>
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {look.glyph}
      </svg>
    </span>
  );
}
