import { equipment, SAFETY } from '../packs/equipment';
import { sharedConcepts, sharedSymptoms, SUCTION, WEAK_SUCTION } from '../packs/shared';
import type { MachineDef, Trade } from '../types';
import { actions } from './actions';
import { brands } from './brands';
import { concepts } from './concepts';
import { machines } from './machines';
import { parts } from './parts';
import { symptoms } from './symptoms';

/**
 * Built-in word list for the appliance repair trade.
 *
 * The original appliance list is kept exactly as it was written (the brief's
 * lines depend on it). Added to it, because appliance shops see them every
 * day: the vacuum cleaner, the laptop and the mobile, with the device faults
 * those need (not charging, hanging, screen damage…) and the concepts behind
 * those faults. Machines are listed with the commonest first, which is the
 * order of the machine buttons.
 */

const VACUUM: MachineDef = {
  id: 'vacuum_cleaner',
  label: { hinglish: 'vacuum cleaner', hi: 'वैक्यूम क्लीनर', en: 'vacuum cleaner' },
  gender: 'm',
  words: [
    'vacuum cleaner', 'vacuum', 'vaccum cleaner', 'vacum cleaner', 'vacuum clinar', 'vaccum', 'वैक्यूम क्लीनर', 'वैक्यूम',
    'वेक्यूम क्लीनर', 'વેક્યુમ ક્લીનર', 'વેક્યુમ', 'व्हॅक्यूम क्लीनर', 'ವ್ಯಾಕ್ಯೂಮ್ ಕ್ಲೀನರ್', 'ವ್ಯಾಕ್ಯೂಮ್',
  ],
  safety: SAFETY.unplug,
  symptoms: ['no_power', 'weak_suction', 'noise', 'burning_smell', 'auto_off'],
};

/** Machines shown first, in this order: what appliance shops are asked about most. */
export const TOP_MACHINES = ['ac', 'fridge', 'microwave', 'tv', 'ro', 'washing_machine', 'vacuum_cleaner', 'laptop', 'mobile'];

// A bare "phone" in an appliance shop is mostly a phone call ("Shah ji ka phone aaya tha"), not a mobile to repair.
const CALL = new Set(['phone', 'फोन', 'फ़ोन', 'ફોન']);
const devices = equipment
  .filter((m) => m.id === 'laptop' || m.id === 'mobile')
  .map((m) => ({ ...m, symptoms: [...m.symptoms], words: m.id === 'mobile' ? m.words.filter((w) => !CALL.has(w)) : m.words }));
const allMachines = [...machines, VACUUM, ...devices];
const ordered = [
  ...TOP_MACHINES.map((id) => allMachines.find((m) => m.id === id)).filter((m): m is MachineDef => !!m),
  ...allMachines.filter((m) => !TOP_MACHINES.includes(m.id)),
];

// The device faults the laptop and mobile need, and the concepts those faults are read from. Only
// faults that cannot be about an appliance: "start nahi hota" or "bahut garam" on a microwave must
// stay the microwave's own faults.
const DEVICE_ONLY = new Set([
  'not_charging', 'battery_drain', 'hanging', 'restarting', 'no_network', 'wifi_problem', 'lines_on_screen', 'screen_damaged',
  'touch_not_working', 'mic_problem', 'camera_problem',
]);
const known = new Set(symptoms.map((s) => s.id));
const deviceFaults = sharedSymptoms.filter((s) => !known.has(s.id) && DEVICE_ONLY.has(s.id));
const usedConcepts = new Set(deviceFaults.flatMap((s) => s.rules.flatMap((r) => [...(r.all ?? []), ...(r.none ?? [])])));
const knownConcepts = new Set(concepts.map((c) => c.id));
const deviceConcepts = sharedConcepts.filter((c) => usedConcepts.has(c.id) && !knownConcepts.has(c.id));

// A laptop or mobile here offers only the faults this list can read.
const available = new Set([...known, ...deviceFaults.map((f) => f.id)]);
for (const m of ordered) if (m.id === 'laptop' || m.id === 'mobile') m.symptoms = m.symptoms.filter((id) => available.has(id));

export const applianceTrade: Trade = {
  id: 'appliance',
  label: { hinglish: 'Appliance repair', hi: 'अप्लायंस रिपेयर', en: 'Appliance repair' },
  machines: ordered,
  brands,
  parts,
  symptoms: [...symptoms, WEAK_SUCTION, ...deviceFaults],
  concepts: [...concepts, SUCTION, ...deviceConcepts],
  actions,
};
