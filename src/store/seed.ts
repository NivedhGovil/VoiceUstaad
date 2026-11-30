import type { Conversation, Customer, DB, FixRecord, Job, LocalText, User } from '../domain/types';
import { getTrade } from '../lexicon';

export const DB_VERSION = 1;

/** The demonstration shop's storage slot. Its records are samples, never a real shop's. */
export const DEMO_SHOP_ID = 'demo';
export const DEMO_SHOP_NAME = 'Demo Appliance Repair';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const IDS = {
  rohan: 'u_rohan',
  imran: 'u_imran',
  jignesh: 'u_jignesh',
  sunil: 'u_sunil',
  ramesh: 'u_ramesh',
  mukesh: 'u_mukesh',
  owner: 'u_owner',
} as const;

export const emptyConversation = (): Conversation => ({
  messages: [],
  pending: null,
  lastDiagnosis: null,
  noiseTries: 0,
  tapMode: false,
});

/**
 * The people of the pilot shop: four juniors, two Ustaads and the owner.
 * The Ustaad varies by product: Mukeshbhai covers fridges, Rameshbhai the rest.
 */
const USERS: User[] = [
  { id: IDS.rohan, name: 'Rohan', role: 'technician', lang: 'hinglish', ustaadId: IDS.ramesh },
  { id: IDS.imran, name: 'Imran', role: 'technician', lang: 'hinglish', ustaadId: IDS.ramesh },
  { id: IDS.jignesh, name: 'Jignesh', role: 'technician', lang: 'hinglish', ustaadId: IDS.ramesh },
  { id: IDS.sunil, name: 'Sunil', role: 'technician', lang: 'hinglish', ustaadId: IDS.ramesh },
  { id: IDS.ramesh, name: 'Rameshbhai', role: 'ustaad', lang: 'hinglish' },
  { id: IDS.mukesh, name: 'Mukeshbhai', role: 'ustaad', lang: 'hinglish' },
  { id: IDS.owner, name: 'Hasmukhbhai', role: 'owner', lang: 'hinglish', ustaadId: IDS.ramesh },
];

/** Which Ustaad covers which machine in the demo shop. */
const USTAAD_BY_MACHINE: Record<string, string> = { fridge: IDS.mukesh };
const ustaadOf = (machine: string): string => USTAAD_BY_MACHINE[machine] ?? IDS.ramesh;

const LIT_NOT_HEATING = ['light_on', 'plate_rotating', 'not_heating'];
const DEAD = ['no_power', 'display_off'];

type Row = [
  daysAgo: number,
  tech: string,
  brand: string,
  machine: string,
  symptoms: string[],
  fix: string,
  amount: number,
  customer: string,
  area: string,
];

/**
 * 40 verified jobs. Fifteen are microwaves that light up but do not heat:
 * eleven LG (9 HV diode, 2 magnetron) and four other brands (3 diode,
 * 1 magnetron). None cover sparking. Every count the app speaks is computed
 * from these rows, never hard-coded.
 */
const VERIFIED: Row[] = [
  // --- LG microwave, light on but not heating: 9 HV diode, 2 magnetron ---
  [168, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Patel', 'Alkapuri'],
  [151, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 300, 'Desai', 'Manjalpur'],
  [139, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:magnetron', 2400, 'Trivedi', 'Akota'],
  [122, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Mehta', 'Gotri'],
  [104, IDS.imran, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 400, 'Parmar', 'Karelibaug'],
  [96, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Bhatt', 'Fatehgunj'],
  [81, IDS.jignesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 300, 'Solanki', 'Makarpura'],
  [66, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:magnetron', 2500, 'Pandya', 'Sama'],
  [47, IDS.ramesh, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Rana', 'Nizampura'],
  [29, IDS.sunil, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 400, 'Vyas', 'Subhanpura'],
  [12, IDS.imran, 'lg', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Chauhan', 'Tandalja'],
  // --- four other brands: 3 diode, 1 magnetron ---
  [143, IDS.ramesh, 'samsung', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Amin', 'Harni'],
  [110, IDS.ramesh, 'ifb', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 350, 'Thakkar', 'Waghodia Road'],
  [73, IDS.jignesh, 'whirlpool', 'microwave', LIT_NOT_HEATING, 'replace:hv_diode', 400, 'Gandhi', 'Alkapuri'],
  [38, IDS.ramesh, 'panasonic', 'microwave', LIT_NOT_HEATING, 'replace:magnetron', 2400, 'Raval', 'Gotri'],
  // --- microwave, completely dead ---
  [158, IDS.ramesh, 'samsung', 'microwave', DEAD, 'replace:fuse', 250, 'Dave', 'Akota'],
  [117, IDS.imran, 'ifb', 'microwave', DEAD, 'replace:fuse', 250, 'Jani', 'Manjalpur'],
  [61, IDS.ramesh, 'lg', 'microwave', DEAD, 'replace:fuse', 300, 'Kapadia', 'Sama'],
  [24, IDS.ramesh, 'lg', 'microwave', DEAD, 'replace:door_switch', 450, 'Modi', 'Karelibaug'],
  // --- AC, not cooling ---
  [163, IDS.ramesh, 'voltas', 'ac', ['not_cooling'], 'refill:gas', 2800, 'Shukla', 'Alkapuri'],
  [128, IDS.ramesh, 'voltas', 'ac', ['not_cooling'], 'refill:gas', 2600, 'Nair', 'Gotri'],
  [92, IDS.imran, 'lg', 'ac', ['not_cooling'], 'refill:gas', 3000, 'Upadhyay', 'Fatehgunj'],
  [57, IDS.ramesh, 'daikin', 'ac', ['not_cooling'], 'replace:capacitor', 650, 'Christian', 'Nizampura'],
  [19, IDS.sunil, 'bluestar', 'ac', ['not_cooling'], 'replace:capacitor', 700, 'Makwana', 'Makarpura'],
  // --- AC, water leak ---
  [134, IDS.jignesh, 'voltas', 'ac', ['water_leak'], 'clean:drain_pipe', 500, 'Joshi', 'Subhanpura'],
  [86, IDS.ramesh, 'daikin', 'ac', ['water_leak'], 'clean:drain_pipe', 500, 'Kothari', 'Tandalja'],
  [9, IDS.rohan, 'lg', 'ac', ['water_leak'], 'clean:drain_pipe', 600, 'Soni', 'Harni'],
  // --- fridge, not cooling ---
  [147, IDS.mukesh, 'whirlpool', 'fridge', ['not_cooling'], 'replace:relay', 550, 'Barot', 'Akota'],
  [101, IDS.mukesh, 'godrej', 'fridge', ['not_cooling'], 'replace:relay', 500, 'Gohil', 'Manjalpur'],
  [52, IDS.sunil, 'samsung', 'fridge', ['not_cooling'], 'replace:relay', 600, 'Panchal', 'Waghodia Road'],
  [33, IDS.mukesh, 'lg', 'fridge', ['not_cooling'], 'replace:thermostat', 750, 'Dalal', 'Sama'],
  // --- washing machine, not draining ---
  [125, IDS.ramesh, 'ifb', 'washing_machine', ['not_draining'], 'replace:drain_pump', 1200, 'Kansara', 'Gotri'],
  [77, IDS.imran, 'bosch', 'washing_machine', ['not_draining'], 'replace:drain_pump', 1300, 'Oza', 'Alkapuri'],
  [15, IDS.jignesh, 'lg', 'washing_machine', ['not_draining'], 'clean:drain_pipe', 400, 'Vaghela', 'Manjalpur'],
  // --- RO purifier, low flow ---
  [113, IDS.ramesh, 'kent', 'ro', ['low_flow'], 'replace:filter', 600, 'Sheth', 'Karelibaug'],
  [69, IDS.sunil, 'aquaguard', 'ro', ['low_flow'], 'replace:filter', 600, 'Majmudar', 'Fatehgunj'],
  [21, IDS.rohan, 'kent', 'ro', ['low_flow'], 'replace:membrane', 1900, 'Brahmbhatt', 'Nizampura'],
  // --- ceiling fan, running slow ---
  [89, IDS.ramesh, 'crompton', 'fan', ['slow_speed'], 'replace:capacitor', 180, 'Rathod', 'Makarpura'],
  [44, IDS.jignesh, 'usha', 'fan', ['slow_speed'], 'replace:capacitor', 150, 'Zala', 'Tandalja'],
  [6, IDS.rohan, 'bajaj', 'fan', ['slow_speed'], 'replace:capacitor', 180, 'Bhavsar', 'Subhanpura'],
];

/**
 * Rameshbhai's tip that ships with the demo. It is the one the brief quotes.
 * No other advice is put in his mouth: every further tip is one somebody
 * records in the app and confirms with "yes".
 */
const SEED_TIPS: Record<string, LocalText> = {
  'microwave|replace:hv_diode': {
    hinglish: 'Magnetron se pehle ₹40 ka diode check karo.',
    hi: 'मैग्नेट्रॉन से पहले ₹40 का डायोड चेक करो।',
    en: 'Check the ₹40 HV diode before replacing the magnetron.',
    gu: 'મેગ્નેટ્રોન બદલતા પહેલાં ₹40 નો HV ડાયોડ ચેક કરો.',
    mr: 'मॅग्नेट्रॉन बदलण्याआधी ₹40 चा HV डायोड तपासा.',
    kn: 'ಮ್ಯಾಗ್ನೆಟ್ರಾನ್ ಬದಲಿಸುವ ಮೊದಲು ₹40 ರ HV ಡಯೋಡ್ ಪರೀಕ್ಷಿಸಿ.',
  },
};

const pad = (n: number, width = 4) => String(n).padStart(width, '0');

/** A fresh copy of the demo shop. Dates are relative to `now` so the demo always looks current. */
export function createSeed(now: number = Date.now()): DB {
  const jobs: Job[] = [];
  const fixes: FixRecord[] = [];
  const fixIndex = new Map<string, FixRecord>();

  const sorted = [...VERIFIED].sort((a, b) => b[0] - a[0]);
  sorted.forEach((row, i) => {
    const [daysAgo, tech, brand, machine, symptoms, fix, amount, customer, area] = row;
    const doneAt = now - daysAgo * DAY - ((i * 37) % 300) * MINUTE;
    const key = `${machine}|${[...symptoms].sort().join('+')}|${fix}`;
    let record = fixIndex.get(key);
    if (!record) {
      record = {
        id: `F-${pad(fixes.length + 1, 3)}`,
        machine,
        brand,
        symptoms: [...symptoms],
        fix,
        status: 'approved',
        origin: 'seed',
        submittedBy: tech,
        submittedAt: doneAt,
        decidedBy: ustaadOf(machine),
        decidedAt: doneAt,
      };
      const tip = SEED_TIPS[`${machine}|${fix}`];
      if (tip) record.tip = { text: tip, by: IDS.ramesh, at: doneAt };
      fixIndex.set(key, record);
      fixes.push(record);
    }
    const n = jobs.length + 1;
    const cust: Customer = { name: customer, area };
    jobs.push({
      id: `J-${pad(n)}`,
      billNo: `VU-${pad(n)}`,
      status: 'done',
      technicianId: tech,
      customer: cust,
      machine,
      brand,
      symptoms: [...symptoms],
      fix,
      part: fix.slice(fix.indexOf(':') + 1),
      amount,
      source: 'seed',
      openedAt: doneAt - 90 * MINUTE,
      doneAt,
      fixRecordId: record.id,
    });
  });

  // Pending: Rohan's Samsung HV capacitor fix, waiting for Rameshbhai.
  const pendingAt = now - 1 * DAY - 95 * MINUTE;
  const pendingFix: FixRecord = {
    id: `F-${pad(fixes.length + 1, 3)}`,
    machine: 'microwave',
    brand: 'samsung',
    symptoms: ['not_heating'],
    fix: 'replace:hv_capacitor',
    status: 'pending',
    origin: 'job',
    submittedBy: IDS.rohan,
    submittedAt: pendingAt,
    statement: 'Samsung microwave, garam nahi ho raha, HV capacitor badla, 650 rupaye.',
  };
  fixes.push(pendingFix);
  jobs.push({
    id: `J-${pad(jobs.length + 1)}`,
    billNo: `VU-${pad(jobs.length + 1)}`,
    status: 'done',
    technicianId: IDS.rohan,
    customer: { name: 'Joshi', area: 'Gotri' },
    machine: 'microwave',
    brand: 'samsung',
    symptoms: ['not_heating'],
    fix: 'replace:hv_capacitor',
    part: 'hv_capacitor',
    amount: 650,
    statement: pendingFix.statement,
    source: 'seed',
    openedAt: pendingAt - 80 * MINUTE,
    doneAt: pendingAt,
    fixRecordId: pendingFix.id,
  });

  // Rohan's open job: Mrs Shah's LG microwave in Vasna Bhayli.
  jobs.push({
    id: `J-${pad(jobs.length + 1)}`,
    status: 'open',
    technicianId: IDS.rohan,
    customer: { name: 'Shah', title: 'Mrs', area: 'Vasna Bhayli' },
    machine: 'microwave',
    brand: 'lg',
    symptoms: [],
    source: 'seed',
    openedAt: now - 45 * MINUTE,
  });

  const convos: DB['convos'] = {};
  for (const user of USERS) convos[user.id] = emptyConversation();

  return {
    version: DB_VERSION,
    seededAt: now,
    // This is the demonstration shop: its name says so, and its UPI ID is never
    // invented. A real shop's details come from its own onboarding.
    shop: {
      id: DEMO_SHOP_ID,
      demo: true,
      name: DEMO_SHOP_NAME,
      city: 'Vadodara',
      trade: 'appliance',
      lang: 'hinglish',
      currency: 'INR',
      createdAt: now,
      ustaadByMachine: Object.fromEntries(getTrade('appliance').machines.map((m) => [m.id, ustaadOf(m.id)])),
    },
    users: USERS.map((u) => ({ ...u })),
    currentUserId: IDS.rohan,
    lastTechnicianId: IDS.rohan,
    jobs,
    fixes,
    questions: [],
    words: [],
    // Prices: diode ₹40, magnetron ₹1,800 (from the brief); the rest are the shop's list.
    prices: {
      hv_diode: 40,
      magnetron: 1800,
      fuse: 20,
      door_switch: 150,
      capacitor: 120,
      relay: 280,
      thermostat: 420,
      drain_pump: 850,
      filter: 350,
      membrane: 1400,
    },
    notices: [],
    convos,
    seq: {
      job: jobs.length,
      bill: jobs.filter((j) => j.billNo).length,
      fix: fixes.length,
      question: 0,
      word: 0,
      message: 0,
      notice: 0,
      user: USERS.length,
    },
  };
}
