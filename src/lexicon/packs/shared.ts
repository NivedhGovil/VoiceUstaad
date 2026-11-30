import { actions as applianceActions } from '../appliance/actions';
import { concepts as applianceConcepts } from '../appliance/concepts';
import { symptoms as applianceSymptoms } from '../appliance/symptoms';
import type { ConceptDef, Label, SymptomDef } from '../types';

/** A vacuum cleaner (or a pump) that does not pull. */
export const SUCTION: ConceptDef = {
  id: 'SUCTION',
  words: ['suction', 'sakshan', 'khinchav', 'khichav', 'सक्शन', 'खिंचाव', 'ખેંચાણ', 'સક્શન', 'ಸಕ್ಷನ್'],
};
export const WEAK_SUCTION: SymptomDef = {
  id: 'weak_suction',
  kind: 'fault',
  label: { hinglish: 'suction kam hai', hi: 'सक्शन कम है', en: 'weak suction' },
  short: { hinglish: 'Suction kam', hi: 'सक्शन कम', en: 'Weak suction' },
  rules: [{ all: ['SUCTION'], neg: true, none: ['WATER'] }, { all: ['SUCTION', 'LOW'] }, { all: ['SUCTION', 'PROBLEM'] }],
  words: ['kachra nahi kheench', 'kachra nahi kheench raha', 'kachra nahi khinch raha', 'dhool nahi kheench raha', 'dhool nahi khinch raha'],
};


/**
 * Words and faults shared by every trade other than the original appliance
 * list (which is kept exactly as it was, so the brief's lines read the same).
 *
 * The appliance concepts ("garam", "band", "awaaz", "leak"...) are not about
 * appliances at all; they are how people describe any fault. Other trades
 * add their own: battery, brake, network, flush.
 */

export const L = (hinglish: string, hi: string, en: string, extra: Partial<Label> = {}): Label => ({ hinglish, hi, en, ...extra });

/** Phrases that already name a burnt smell. In other trades they are the burning-smell fault itself. */
const BURNING_SMELL = ['jalne ki smell', 'jalne ki boo', 'jalne ki badbu', 'burning smell', 'जलने की स्मेल', 'जलने की बदबू'];
const TOUCH = /touch|टच|ટચ/;

const EXTRA_CONCEPTS: ConceptDef[] = [
  { id: 'CHARGE', words: ['charge', 'charging', 'charj', 'charjing', 'चार्ज', 'चार्जिंग', 'ચાર્જ', 'ચાર્જિંગ'] },
  { id: 'BATTERY', words: ['battery', 'betri', 'battri', 'batri', 'battary', 'बैटरी', 'बेटरी', 'બેટરી'] },
  { id: 'BACKUP', words: ['backup', 'back up', 'बैकअप', 'બેકઅપ'] },
  { id: 'HANG', words: ['hang', 'hanging', 'hangs', 'hang ho', 'हैंग', 'હેંગ'] },
  { id: 'RESTART', words: ['restart', 'reboot', 'restarting', 'rebooting', 'रीस्टार्ट', 'રીસ્ટાર્ટ'] },
  { id: 'NETWORK', words: ['network', 'netwark', 'signal', 'signals', 'range', 'tower', 'नेटवर्क', 'सिग्नल', 'नेटवर्क', 'નેટવર્ક'] },
  { id: 'WIFI', words: ['wifi', 'wi fi', 'internet', 'वाईफाई', 'वाई फाई', 'इंटरनेट', 'વાઇફાઇ'] },
  { id: 'LINES', words: ['line', 'lines', 'dhaari', 'dhari', 'patti', 'लाइन', 'लाइनें', 'धारी', 'લાઇન'] },
  { id: 'TOUCH', words: ['touch', 'touchpad', 'touch screen', 'टच', 'ટચ'] },
  { id: 'MIC', words: ['mic', 'mike', 'microphone', 'माइक', 'માઇક'] },
  { id: 'CAMERA', words: ['camera', 'kemra', 'कैमरा', 'કેમેરા'] },
  { id: 'OVERHEAT', words: ['overheat', 'overheating', 'over heat', 'zyada garam', 'jyada garam', 'bahut garam', 'ज़्यादा गरम', 'बहुत गरम', 'ओवरहीट', 'બહુ ગરમ'] },
  { id: 'PICKUP', words: ['pickup', 'pick up', 'pikap', 'पिकअप', 'પિકઅપ'] },
  { id: 'MILEAGE', words: ['mileage', 'milage', 'average', 'avrage', 'एवरेज', 'माइलेज', 'એવરેજ'] },
  { id: 'BRAKE', words: ['brake', 'brakes', 'brek', 'break', 'ब्रेक', 'બ્રેક'] },
  { id: 'CLUTCH', words: ['clutch', 'cluch', 'klach', 'क्लच', 'ક્લચ'] },
  { id: 'GEAR', words: ['gear', 'gears', 'gare', 'gier', 'गियर', 'ગિયર'] },
  { id: 'ENGINE', words: ['engine', 'injan', 'enjin', 'इंजन', 'એન્જિન'] },
  { id: 'SMOKE', words: ['smoke', 'dhuan', 'dhuaan', 'dhua', 'dhuva', 'धुआं', 'धुआँ', 'धुंआ', 'ધુમાડો'] },
  { id: 'OIL', words: ['oil', 'mobil', 'engine oil', 'ऑयल', 'ઓઇલ'] },
  { id: 'HORN', words: ['horn', 'haarn', 'हॉर्न', 'હોર્ન'] },
  { id: 'SELF', words: ['self', 'self start', 'selfstart', 'सेल्फ', 'सेल्फ स्टार्ट', 'સેલ્ફ'] },
  { id: 'PUNCTURE', words: ['puncture', 'panchar', 'pancher', 'punchar', 'पंक्चर', 'પંચર'] },
  { id: 'FLICKER', words: ['flicker', 'flickering', 'blink', 'blinking', 'jhapak', 'tim tim', 'टिमटिमा', 'झपक', 'ઝબક'] },
  { id: 'FLUSH', words: ['flush', 'फ्लश', 'ફ્લશ'] },
  { id: 'BLOCK', words: ['block', 'blocked', 'blockage', 'choke', 'choked', 'chok', 'ब्लॉक', 'चोक', 'ચોક'] },
  { id: 'OVERFLOW', words: ['overflow', 'over flow', 'ओवरफ्लो', 'ઓવરફ્લો'] },
  { id: 'LIFT', words: ['lift', 'utha', 'uthata', 'uthaata', 'khinch', 'khinchta', 'उठा', 'उठाता', 'खींच', 'ઉપાડ'] },
  // A pump's or a vacuum cleaner's pull.
  SUCTION,
];

/** Every concept, for any trade but appliances. */
export const sharedConcepts: ConceptDef[] = [
  ...applianceConcepts.map((concept) => {
    // "Touch" is its own thing on a phone; "jalne ki smell" is the burning-smell fault itself.
    if (concept.id === 'BUTTON') return { ...concept, words: concept.words.filter((w) => !TOUCH.test(w)) };
    if (concept.id === 'SMELL') return { ...concept, words: concept.words.filter((w) => !BURNING_SMELL.includes(w)) };
    return concept;
  }),
  ...EXTRA_CONCEPTS,
];

export const sharedActions = applianceActions;

const symptom = (
  id: string,
  label: Label,
  short: Label,
  rules: SymptomDef['rules'],
  words?: string[],
  kind: SymptomDef['kind'] = 'fault',
): SymptomDef => ({ id, kind, label, short, rules, ...(words ? { words } : {}) });

/** Equipment that can run hot in normal use; "garam ho raha" on these is a fault. */
const RUNS_HOT = [
  'laptop', 'mobile', 'tablet', 'desktop', 'tv', 'monitor', 'inverter_ups', 'power_supply', 'set_top_box', 'router',
  'bike', 'scooter', 'car', 'auto_rickshaw', 'ev_scooter', 'truck', 'electric_motor', 'wiring', 'switchboard', 'water_pump',
  'stabilizer', 'fan', 'deep_freezer', 'visi_cooler', 'water_dispenser', 'cold_room', 'ac', 'fridge',
];

const EXTRA_SYMPTOMS: SymptomDef[] = [
  symptom('not_starting', L('start nahi ho raha', 'स्टार्ट नहीं हो रहा', 'not starting'), L('Start nahi ho raha', 'स्टार्ट नहीं हो रहा', 'Not starting'),
    [{ all: ['START'], neg: true }, { all: ['START', 'PROBLEM'] }], ['not starting', 'no start']),
  symptom('not_charging', L('charge nahi ho raha', 'चार्ज नहीं हो रहा', 'not charging'), L('Charge nahi ho raha', 'चार्ज नहीं हो रहा', 'Not charging'),
    [{ all: ['CHARGE'], neg: true }, { all: ['CHARGE', 'PROBLEM'] }, { all: ['CHARGE', 'SLOW'] }], ['not charging', 'no charging']),
  symptom('battery_drain', L('battery jaldi khatam ho rahi hai', 'बैटरी जल्दी ख़त्म हो रही है', 'battery drains fast'), L('Battery jaldi khatam', 'बैटरी जल्दी ख़त्म', 'Battery drains'),
    [{ all: ['BATTERY', 'LOW'] }, { all: ['BACKUP', 'LOW'] }, { all: ['BACKUP'], neg: true }], ['battery drain', 'battery draining', 'battery jaldi khatam']),
  symptom('battery_down', L('battery down hai', 'बैटरी डाउन है', 'battery is down'), L('Battery down', 'बैटरी डाउन', 'Battery down'),
    [{ all: ['BATTERY', 'DEAD'] }, { all: ['BATTERY', 'OFF'] }, { all: ['BATTERY', 'FAULTY'] }], ['battery down', 'battery dead', 'battery discharge', 'battery baith gayi', 'battery bait gayi']),
  symptom('hanging', L('hang ho raha hai', 'हैंग हो रहा है', 'hanging'), L('Hang ho raha', 'हैंग हो रहा', 'Hanging'), [{ all: ['HANG'] }]),
  symptom('restarting', L('baar baar restart ho raha hai', 'बार-बार रीस्टार्ट हो रहा है', 'keeps restarting'), L('Restart ho raha', 'रीस्टार्ट हो रहा', 'Restarting'), [{ all: ['RESTART'] }]),
  symptom('no_network', L('network nahi aa raha', 'नेटवर्क नहीं आ रहा', 'no network'), L('Network nahi', 'नेटवर्क नहीं', 'No network'),
    [{ all: ['NETWORK'], neg: true }, { all: ['NETWORK', 'PROBLEM'] }, { all: ['NETWORK', 'LOW'] }], ['no network', 'no signal']),
  symptom('wifi_problem', L('wifi nahi chal raha', 'वाई-फ़ाई नहीं चल रहा', 'Wi-Fi not working'), L('Wifi nahi chal raha', 'वाई-फ़ाई नहीं', 'Wi-Fi not working'),
    [{ all: ['WIFI'], neg: true }, { all: ['WIFI', 'PROBLEM'] }]),
  symptom('lines_on_screen', L('screen par lines aa rahi hain', 'स्क्रीन पर लाइनें आ रही हैं', 'lines on the screen'), L('Screen par lines', 'स्क्रीन पर लाइनें', 'Lines on screen'),
    [{ all: ['LINES', 'SCREEN'] }, { all: ['LINES', 'DISPLAY'] }, { all: ['LINES', 'PICTURE'] }],
    ['lines on screen', 'lines aa rahi', 'line aa rahi', 'lines aa rahe', 'screen par lines', 'screen pe lines', 'स्क्रीन पर लाइन']),
  symptom('screen_damaged', L('screen toot gayi hai', 'स्क्रीन टूट गई है', 'screen is broken'), L('Screen tooti', 'स्क्रीन टूटी', 'Screen broken'),
    [{ all: ['SCREEN', 'FAULTY'] }, { all: ['DISPLAY', 'FAULTY'] }], ['screen broken', 'broken screen', 'cracked screen']),
  symptom('touch_not_working', L('touch kaam nahi kar raha', 'टच काम नहीं कर रहा', 'touch not working'), L('Touch nahi chal raha', 'टच नहीं चल रहा', 'Touch not working'),
    [{ all: ['TOUCH'], neg: true }, { all: ['TOUCH', 'PROBLEM'] }, { all: ['TOUCH', 'FAULTY'] }]),
  symptom('mic_problem', L('mic kaam nahi kar raha', 'माइक काम नहीं कर रहा', 'mic not working'), L('Mic nahi chal raha', 'माइक नहीं चल रहा', 'Mic not working'),
    [{ all: ['MIC'], neg: true }, { all: ['MIC', 'PROBLEM'] }, { all: ['MIC', 'FAULTY'] }]),
  symptom('camera_problem', L('camera kaam nahi kar raha', 'कैमरा काम नहीं कर रहा', 'camera not working'), L('Camera nahi chal raha', 'कैमरा नहीं चल रहा', 'Camera not working'),
    [{ all: ['CAMERA'], neg: true }, { all: ['CAMERA', 'PROBLEM'] }, { all: ['CAMERA', 'FAULTY'] }]),
  symptom('water_damage', L('andar paani chala gaya hai', 'अंदर पानी चला गया है', 'water damage'), L('Paani chala gaya', 'पानी चला गया', 'Water damage'), [],
    ['water damage', 'paani gir gaya', 'pani gir gaya', 'paani chala gaya', 'pani chala gaya', 'paani mein gir gaya', 'pani me gir gaya', 'पानी गिर गया', 'पानी में गिर गया', 'पानी चला गया']),
  symptom('overheating', L('bahut garam ho raha hai', 'बहुत गरम हो रहा है', 'overheating'), L('Bahut garam', 'बहुत गरम', 'Overheating'),
    [{ all: ['OVERHEAT'] }, { all: ['HEAT'], none: ['COOL', 'LOW'], machines: RUNS_HOT }], ['overheating', 'over heating']),
  symptom('low_pickup', L('pickup nahi hai', 'पिकअप नहीं है', 'poor pickup'), L('Pickup kam', 'पिकअप कम', 'Poor pickup'),
    [{ all: ['PICKUP'], neg: true }, { all: ['PICKUP', 'LOW'] }, { all: ['PICKUP', 'PROBLEM'] }]),
  symptom('low_mileage', L('average kam de raha hai', 'एवरेज कम दे रहा है', 'poor mileage'), L('Average kam', 'एवरेज कम', 'Poor mileage'),
    [{ all: ['MILEAGE', 'LOW'] }, { all: ['MILEAGE', 'PROBLEM'] }, { all: ['MILEAGE'], neg: true }]),
  symptom('brake_problem', L('brake theek se nahi lag raha', 'ब्रेक ठीक से नहीं लग रहा', 'brake problem'), L('Brake ki dikkat', 'ब्रेक की दिक्कत', 'Brake problem'),
    [{ all: ['BRAKE'], neg: true }, { all: ['BRAKE', 'PROBLEM'] }, { all: ['BRAKE', 'FAULTY'] }, { all: ['BRAKE', 'LOW'] }, { all: ['BRAKE', 'NOISE'] }]),
  symptom('clutch_problem', L('clutch mein dikkat hai', 'क्लच में दिक्कत है', 'clutch problem'), L('Clutch ki dikkat', 'क्लच की दिक्कत', 'Clutch problem'),
    [{ all: ['CLUTCH'], neg: true }, { all: ['CLUTCH', 'PROBLEM'] }, { all: ['CLUTCH', 'FAULTY'] }, { all: ['CLUTCH', 'STUCK'] }]),
  symptom('gear_problem', L('gear nahi lag raha', 'गियर नहीं लग रहा', 'gear problem'), L('Gear ki dikkat', 'गियर की दिक्कत', 'Gear problem'),
    [{ all: ['GEAR'], neg: true }, { all: ['GEAR', 'PROBLEM'] }, { all: ['GEAR', 'FAULTY'] }, { all: ['GEAR', 'STUCK'] }]),
  symptom('engine_problem', L('engine mein dikkat hai', 'इंजन में दिक्कत है', 'engine problem'), L('Engine ki dikkat', 'इंजन की दिक्कत', 'Engine problem'),
    [{ all: ['ENGINE', 'PROBLEM'] }, { all: ['ENGINE', 'FAULTY'] }, { all: ['ENGINE', 'NOISE'] }]),
  symptom('smoke', L('dhuan nikal raha hai', 'धुआँ निकल रहा है', 'smoke coming out'), L('Dhuan', 'धुआँ', 'Smoke'), [{ all: ['SMOKE'] }]),
  symptom('oil_leak', L('oil leak ho raha hai', 'ऑयल लीक हो रहा है', 'oil leak'), L('Oil leak', 'ऑयल लीक', 'Oil leak'),
    [{ all: ['OIL', 'LEAK'] }, { all: ['OIL', 'DRIP'] }], ['oil leak', 'oil leakage']),
  symptom('horn_not_working', L('horn nahi baj raha', 'हॉर्न नहीं बज रहा', 'horn not working'), L('Horn nahi baj raha', 'हॉर्न नहीं बज रहा', 'Horn dead'),
    [{ all: ['HORN'], neg: true }, { all: ['HORN', 'PROBLEM'] }, { all: ['HORN', 'FAULTY'] }]),
  symptom('self_not_working', L('self start nahi ho raha', 'सेल्फ़ स्टार्ट नहीं हो रहा', 'self-start not working'), L('Self nahi lag raha', 'सेल्फ़ नहीं लग रहा', 'Self-start dead'),
    [{ all: ['SELF'], neg: true }, { all: ['SELF', 'PROBLEM'] }, { all: ['SELF', 'FAULTY'] }]),
  symptom('puncture', L('puncture hai', 'पंक्चर है', 'puncture'), L('Puncture', 'पंक्चर', 'Puncture'), [{ all: ['PUNCTURE'] }], ['flat tyre', 'tyre flat', 'hawa nikal gayi']),
  symptom('light_flickering', L('light jhapak rahi hai', 'लाइट टिमटिमा रही है', 'light flickering'), L('Light jhapak rahi', 'लाइट टिमटिमा रही', 'Flickering'), [{ all: ['FLICKER'] }]),
  symptom('flush_not_working', L('flush kaam nahi kar raha', 'फ्लश काम नहीं कर रहा', 'flush not working'), L('Flush nahi chal raha', 'फ्लश नहीं चल रहा', 'Flush not working'),
    [{ all: ['FLUSH'], neg: true }, { all: ['FLUSH', 'PROBLEM'] }, { all: ['FLUSH', 'FAULTY'] }]),
  symptom('blocked', L('jam ho gaya hai', 'जाम हो गया है', 'blocked'), L('Jam / block', 'जाम', 'Blocked'), [{ all: ['BLOCK'] }, { all: ['DRAIN', 'STUCK'] }], ['nali jam', 'gutter jam', 'drain block']),
  symptom('overflow', L('overflow ho raha hai', 'ओवरफ्लो हो रहा है', 'overflowing'), L('Overflow', 'ओवरफ्लो', 'Overflowing'), [{ all: ['OVERFLOW'] }]),
  symptom('not_lifting', L('paani nahi utha raha', 'पानी नहीं उठा रहा', 'not lifting water'), L('Paani nahi utha raha', 'पानी नहीं उठा रहा', 'Not lifting water'),
    [{ all: ['LIFT'], neg: true }, { all: ['WATER', 'LIFT'], neg: true }, { all: ['LIFT', 'PROBLEM'] }, { all: ['WATER', 'SUCTION'], neg: true }]),
  WEAK_SUCTION,
  symptom('bad_smell', L('badboo aa rahi hai', 'बदबू आ रही है', 'bad smell'), L('Badboo', 'बदबू', 'Bad smell'), [{ all: ['SMELL'], none: ['BURNT'] }]),
];

/** Every fault, for any trade but appliances. */
export const sharedSymptoms: SymptomDef[] = [
  ...applianceSymptoms.map((def) => {
    // An oil leak is not a water leak, and a bad smell is not always something burning.
    if (def.id === 'water_leak') return { ...def, rules: def.rules.map((rule) => ({ ...rule, none: [...(rule.none ?? []), 'OIL'] })) };
    // "Paani nahi utha raha" is a pump that cannot lift, not a house with no water.
    if (def.id === 'no_water') return { ...def, rules: def.rules.map((rule) => ({ ...rule, none: [...(rule.none ?? []), 'LIFT'] })) };
    if (def.id === 'burning_smell') return { ...def, rules: [{ all: ['SMELL', 'BURNT'] }, { all: ['SMOKE', 'BURNT'] }], words: [...(def.words ?? []), ...BURNING_SMELL] };
    return def;
  }),
  ...EXTRA_SYMPTOMS,
];
