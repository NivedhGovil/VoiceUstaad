import type { Gender, Label, MachineDef } from '../types';
import { L } from './shared';

/**
 * Equipment for trades beyond appliance repair. Ids are unique across every
 * trade, so a record always names the same thing. Safety lines are short
 * reminders, never procedures.
 */

export const SAFETY = {
  unplug: L('Pehle plug nikaalo.', 'पहले प्लग निकालो।', 'Unplug it first.'),
  device: L('Pehle power band karo. Phooli hui battery ko mat dabao.', 'पहले पावर बंद करो। फूली हुई बैटरी को मत दबाओ।', 'Power it off first. Never press on a swollen battery.'),
  smps: L('Plug nikaalo, bade capacitor discharge karo.', 'प्लग निकालो, बड़े कैपेसिटर डिस्चार्ज करो।', 'Unplug it and discharge the large capacitors.'),
  inverter: L('Mains aur battery dono alag karo.', 'मेन्स और बैटरी दोनों अलग करो।', 'Disconnect both the mains and the battery.'),
  cooling: L('Main switch band karo, capacitor discharge karo.', 'मेन स्विच बंद करो, कैपेसिटर डिस्चार्ज करो।', 'Switch off the mains and discharge the capacitor.'),
  engine: L('Engine band karo, chaabi nikaalo.', 'इंजन बंद करो, चाबी निकालो।', 'Switch off the engine and take out the key.'),
  car: L('Engine band karo, chaabi nikaalo. Garam radiator mat kholo.', 'इंजन बंद करो, चाबी निकालो। गरम रेडिएटर मत खोलो।', 'Switch off the engine and take out the key. Never open a hot radiator.'),
  ev: L('Chaabi nikaalo, battery connector alag karo.', 'चाबी निकालो, बैटरी कनेक्टर अलग करो।', 'Take out the key and disconnect the battery.'),
  mains: L('Main switch band karo, tester se check karo.', 'मेन स्विच बंद करो, टेस्टर से चेक करो।', 'Switch off the mains and check with a tester.'),
  water: L('Pehle paani ka main valve band karo.', 'पहले पानी का मेन वाल्व बंद करो।', 'Close the main water valve first.'),
  pump: L('Pump ki bijli band karo, phir kholo.', 'पंप की बिजली बंद करो, फिर खोलो।', 'Switch off the pump before you open it.'),
  general: L('Kaam se pehle bijli band karo.', 'काम से पहले बिजली बंद करो।', 'Switch off the power before you start.'),
};

const m = (
  id: string,
  label: Label,
  gender: Gender,
  words: string[],
  safety: Label,
  symptoms: string[],
  trainedOnly = false,
): MachineDef => ({ id, label, gender, words, safety, symptoms, ...(trainedOnly ? { trainedOnly } : {}) });

const DEVICE = ['no_power', 'not_charging', 'battery_drain', 'hanging', 'restarting', 'screen_damaged', 'touch_not_working', 'no_sound', 'water_damage', 'overheating'];

export const equipment: MachineDef[] = [
  /* ---------- electronics, mobile and computer ---------- */
  m('mobile', L('mobile', 'मोबाइल', 'mobile phone'), 'm',
    ['mobile', 'mobile phone', 'phone', 'smartphone', 'smart phone', 'cell phone', 'iphone', 'मोबाइल', 'फोन', 'फ़ोन', 'स्मार्टफोन', 'મોબાઇલ', 'ફોન'],
    SAFETY.device, [...DEVICE, 'no_network', 'mic_problem', 'camera_problem']),
  m('tablet', L('tablet', 'टैबलेट', 'tablet'), 'm', ['tablet', 'tab', 'ipad', 'टैबलेट', 'टैब', 'ટેબલેટ'], SAFETY.device, DEVICE),
  m('laptop', L('laptop', 'लैपटॉप', 'laptop'), 'm', ['laptop', 'leptop', 'notebook', 'macbook', 'लैपटॉप', 'लेपटॉप', 'લેપટોપ'],
    SAFETY.device, ['no_power', 'not_starting', 'not_charging', 'battery_drain', 'hanging', 'restarting', 'lines_on_screen', 'screen_damaged', 'buttons_not_working', 'wifi_problem', 'overheating', 'noise', 'water_damage']),
  m('desktop', L('computer', 'कंप्यूटर', 'desktop computer'), 'm',
    ['computer', 'desktop', 'pc', 'cpu', 'कंप्यूटर', 'कम्प्यूटर', 'डेस्कटॉप', 'કમ્પ્યુટર'],
    SAFETY.unplug, ['no_power', 'not_starting', 'hanging', 'restarting', 'no_picture', 'noise', 'overheating', 'auto_off']),
  m('monitor', L('monitor', 'मॉनिटर', 'monitor'), 'm', ['monitor', 'monitar', 'मॉनिटर', 'मोनिटर', 'મોનિટર'],
    SAFETY.unplug, ['no_power', 'no_picture', 'lines_on_screen', 'screen_damaged', 'light_flickering']),
  m('printer', L('printer', 'प्रिंटर', 'printer'), 'm', ['printer', 'printar', 'प्रिंटर', 'પ્રિન્ટર'],
    SAFETY.unplug, ['no_power', 'blocked', 'noise', 'buttons_not_working', 'wifi_problem']),
  m('router', L('router', 'राउटर', 'router'), 'm', ['router', 'wifi router', 'modem', 'raoter', 'राउटर', 'मॉडेम', 'રાઉટર'],
    SAFETY.unplug, ['no_power', 'wifi_problem', 'restarting', 'overheating']),
  m('sound_system', L('sound system', 'साउंड सिस्टम', 'sound system'), 'm',
    ['sound system', 'music system', 'home theatre', 'home theater', 'speaker box', 'bluetooth speaker', 'amplifier', 'amp', 'साउंड सिस्टम', 'होम थिएटर', 'म्यूजिक सिस्टम', 'એમ્પ્લીફાયર'],
    SAFETY.unplug, ['no_power', 'no_sound', 'noise', 'remote_not_working', 'buttons_not_working']),
  m('set_top_box', L('set-top box', 'सेट-टॉप बॉक्स', 'set-top box'), 'm',
    ['set top box', 'settop box', 'setup box', 'dish box', 'dth box', 'सेट टॉप बॉक्स', 'सेटअप बॉक्स', 'डिश बॉक्स'],
    SAFETY.unplug, ['no_power', 'no_picture', 'no_network', 'remote_not_working', 'restarting']),
  m('inverter_ups', L('inverter', 'इन्वर्टर', 'inverter / UPS'), 'm',
    ['inverter', 'invertor', 'ups', 'u p s', 'इन्वर्टर', 'इनवर्टर', 'यूपीएस', 'ઇન્વર્ટર'],
    SAFETY.inverter, ['no_power', 'not_charging', 'battery_drain', 'battery_down', 'noise', 'overheating', 'trips_mcb', 'burning_smell'], true),
  m('power_supply', L('power supply', 'पावर सप्लाई', 'power supply'), 'f',
    ['power supply', 'smps', 's m p s', 'adapter', 'charger', 'adaptor', 'पावर सप्लाई', 'एसएमपीएस', 'अडैप्टर', 'चार्जर', 'ચાર્જર'],
    SAFETY.smps, ['no_power', 'overheating', 'burning_smell', 'noise', 'not_charging'], true),
  m('circuit_board', L('circuit board', 'सर्किट बोर्ड', 'circuit board'), 'm',
    ['circuit board', 'pcb board', 'main board', 'mother board', 'kit', 'सर्किट बोर्ड', 'पीसीबी बोर्ड', 'मदरबोर्ड', 'સર્કિટ બોર્ડ'],
    SAFETY.smps, ['no_power', 'burning_smell', 'sparking', 'water_damage', 'overheating']),

  /* ---------- AC and refrigeration ---------- */
  m('deep_freezer', L('deep freezer', 'डीप फ्रीज़र', 'deep freezer'), 'm', ['deep freezer', 'deep fridge', 'freezer', 'chest freezer', 'डीप फ्रीजर', 'फ्रीजर', 'ડીપ ફ્રીઝર'],
    SAFETY.cooling, ['not_cooling', 'no_power', 'ice_forming', 'noise', 'water_leak', 'trips_mcb', 'overheating'], true),
  m('water_dispenser', L('water dispenser', 'वाटर डिस्पेंसर', 'water dispenser'), 'm',
    ['water dispenser', 'water cooler', 'dispenser', 'paani ki machine', 'वाटर डिस्पेंसर', 'वॉटर कूलर', 'ડિસ્પેન્સર'],
    SAFETY.cooling, ['not_cooling', 'not_heating', 'water_leak', 'no_power', 'noise']),
  m('visi_cooler', L('visi cooler', 'विज़ी कूलर', 'display cooler'), 'm', ['visi cooler', 'visicooler', 'display fridge', 'bottle cooler', 'विज़ी कूलर', 'विसी कूलर'],
    SAFETY.cooling, ['not_cooling', 'no_power', 'light_off', 'noise', 'ice_forming', 'water_leak'], true),
  m('cold_room', L('cold room', 'कोल्ड रूम', 'cold room'), 'm', ['cold room', 'cold storage', 'कोल्ड रूम', 'कोल्ड स्टोरेज'],
    SAFETY.cooling, ['not_cooling', 'ice_forming', 'noise', 'trips_mcb', 'water_leak'], true),

  /* ---------- vehicles ---------- */
  m('bike', L('bike', 'बाइक', 'motorcycle'), 'f',
    ['bike', 'motorcycle', 'motor cycle', 'motorbike', 'gaadi', 'splendor', 'pulsar', 'bullet', 'बाइक', 'मोटरसाइकिल', 'ગાડી', 'બાઇક'],
    SAFETY.engine, ['not_starting', 'self_not_working', 'low_pickup', 'low_mileage', 'brake_problem', 'clutch_problem', 'gear_problem', 'engine_problem', 'noise', 'smoke', 'oil_leak', 'battery_down', 'puncture', 'light_off', 'horn_not_working', 'overheating']),
  m('scooter', L('scooter', 'स्कूटर', 'scooter'), 'm',
    ['scooter', 'scooty', 'activa', 'jupiter', 'skooty', 'स्कूटर', 'स्कूटी', 'એક્ટિવા', 'સ્કૂટર'],
    SAFETY.engine, ['not_starting', 'self_not_working', 'low_pickup', 'low_mileage', 'brake_problem', 'engine_problem', 'noise', 'smoke', 'oil_leak', 'battery_down', 'puncture', 'light_off', 'horn_not_working']),
  m('car', L('car', 'कार', 'car'), 'f', ['car', 'four wheeler', 'motor car', 'kaar', 'कार', 'गाड़ी', 'કાર'],
    SAFETY.car, ['not_starting', 'self_not_working', 'low_pickup', 'low_mileage', 'brake_problem', 'clutch_problem', 'gear_problem', 'engine_problem', 'overheating', 'noise', 'smoke', 'oil_leak', 'battery_down', 'not_cooling', 'puncture', 'vibration', 'light_off', 'horn_not_working']),
  m('auto_rickshaw', L('auto rickshaw', 'ऑटो रिक्शा', 'auto rickshaw'), 'm',
    ['auto', 'auto rickshaw', 'rickshaw', 'tempo', 'chhakda', 'ऑटो', 'ऑटो रिक्शा', 'रिक्शा', 'રીક્ષા', 'છકડો'],
    SAFETY.engine, ['not_starting', 'low_pickup', 'low_mileage', 'brake_problem', 'clutch_problem', 'gear_problem', 'engine_problem', 'smoke', 'oil_leak', 'battery_down', 'puncture', 'overheating']),
  m('ev_scooter', L('electric scooter', 'इलेक्ट्रिक स्कूटर', 'electric scooter'), 'm',
    ['electric scooter', 'ev', 'e scooter', 'ev scooter', 'electric bike', 'e rickshaw', 'इलेक्ट्रिक स्कूटर', 'ई रिक्शा'],
    SAFETY.ev, ['not_starting', 'not_charging', 'battery_drain', 'low_pickup', 'brake_problem', 'noise', 'puncture', 'overheating'], true),
  m('truck', L('truck', 'ट्रक', 'truck'), 'm', ['truck', 'tractor', 'tempo traveller', 'bus', 'ट्रक', 'ट्रैक्टर', 'ટ્રક'],
    SAFETY.car, ['not_starting', 'low_pickup', 'brake_problem', 'clutch_problem', 'gear_problem', 'engine_problem', 'overheating', 'smoke', 'oil_leak', 'battery_down', 'puncture']),

  /* ---------- electrical ---------- */
  m('switchboard', L('switchboard', 'स्विचबोर्ड', 'switchboard'), 'm',
    ['switchboard', 'switch board', 'board', 'socket', 'plug point', 'स्विचबोर्ड', 'स्विच बोर्ड', 'सॉकेट', 'સ્વિચ બોર્ડ'],
    SAFETY.mains, ['no_power', 'sparking', 'shock', 'burning_smell', 'overheating', 'buttons_not_working']),
  m('wiring', L('wiring', 'वायरिंग', 'wiring'), 'f', ['wiring', 'house wiring', 'fitting', 'wairing', 'वायरिंग', 'फिटिंग', 'વાયરિંગ'],
    SAFETY.mains, ['no_power', 'sparking', 'shock', 'trips_mcb', 'burning_smell', 'overheating', 'voltage_problem']),
  m('distribution_board', L('MCB box', 'एमसीबी बॉक्स', 'distribution board', { sayHi: 'एम सी बी बॉक्स', sayEn: 'M C B box' }), 'm',
    ['mcb box', 'db box', 'distribution board', 'meter board', 'एमसीबी बॉक्स', 'डीबी बॉक्स'],
    SAFETY.mains, ['trips_mcb', 'no_power', 'sparking', 'burning_smell', 'shock'], true),
  m('electric_motor', L('motor', 'मोटर', 'electric motor'), 'f', ['electric motor', 'induction motor', 'motor', 'मोटर', 'मोटार', 'મોટર'],
    SAFETY.mains, ['not_starting', 'not_rotating', 'slow_speed', 'noise', 'overheating', 'burning_smell', 'trips_mcb', 'vibration', 'shock']),
  m('induction', L('induction', 'इंडक्शन', 'induction cooktop'), 'm',
    ['induction', 'induction cooktop', 'induction cooker', 'induction stove', 'induction chulha', 'induction chula', 'inductor', 'induction plate', 'इंडक्शन', 'इंडक्शन चूल्हा', 'ઇન્ડક્શન', 'इंडक्शन शेगडी', 'ಇಂಡಕ್ಷನ್'],
    SAFETY.unplug, ['no_power', 'not_heating', 'error_code', 'noise', 'auto_off', 'buttons_not_working', 'burning_smell']),
  m('lighting', L('light fitting', 'लाइट फिटिंग', 'light fitting'), 'f',
    ['tube light', 'tubelight', 'led light', 'led bulb', 'light fitting', 'lighting', 'panel light', 'street light', 'ट्यूबलाइट', 'ट्यूब लाइट', 'एलईडी लाइट', 'ટ્યુબલાઇટ'],
    SAFETY.mains, ['no_power', 'light_flickering', 'light_off', 'noise', 'burning_smell']),
  m('stabilizer', L('stabilizer', 'स्टेबलाइज़र', 'voltage stabilizer'), 'm', ['stabilizer', 'stabiliser', 'stablizer', 'स्टेबलाइजर', 'સ્ટેબિલાઇઝર'],
    SAFETY.mains, ['no_power', 'voltage_problem', 'noise', 'burning_smell', 'trips_mcb']),

  /* ---------- plumbing ---------- */
  m('tap', L('nal', 'नल', 'tap'), 'm', ['tap', 'nal', 'nall', 'faucet', 'mixer tap', 'tonti', 'टोंटी', 'नल', 'नळ', 'નળ'],
    SAFETY.water, ['water_leak', 'no_water', 'low_flow', 'blocked']),
  m('pipeline', L('pipeline', 'पाइपलाइन', 'pipeline'), 'f', ['pipeline', 'pipe line', 'pipe', 'paip', 'पाइपलाइन', 'पाइप', 'પાઇપ'],
    SAFETY.water, ['water_leak', 'no_water', 'low_flow', 'blocked']),
  m('water_tank', L('tanki', 'टंकी', 'water tank'), 'f', ['water tank', 'tank', 'tanki', 'overhead tank', 'sintex', 'टंकी', 'टैंक', 'ટાંકી'],
    SAFETY.water, ['water_leak', 'overflow', 'no_water', 'bad_smell']),
  m('water_pump', L('pump', 'पंप', 'water pump'), 'm',
    ['water pump', 'pump', 'monoblock', 'submersible', 'motor pump', 'booster pump', 'पंप', 'पानी की मोटर', 'सबमर्सिबल', 'પંપ'],
    SAFETY.pump, ['not_starting', 'not_lifting', 'no_water', 'low_flow', 'noise', 'water_leak', 'overheating', 'trips_mcb', 'shock']),
  m('toilet', L('toilet', 'टॉयलेट', 'toilet'), 'm', ['toilet', 'commode', 'western toilet', 'indian toilet', 'latrine', 'टॉयलेट', 'कमोड', 'ટોઇલેટ'],
    SAFETY.water, ['flush_not_working', 'blocked', 'water_leak', 'bad_smell', 'overflow']),
  m('wash_basin', L('wash basin', 'वॉश बेसिन', 'wash basin'), 'm', ['wash basin', 'basin', 'sink', 'kitchen sink', 'washbasin', 'वॉश बेसिन', 'सिंक', 'બેસિન'],
    SAFETY.water, ['blocked', 'water_leak', 'bad_smell', 'low_flow']),
  m('drainage', L('drainage', 'ड्रेनेज', 'drainage'), 'm', ['drainage', 'gutter', 'nali', 'naali', 'sewer', 'chamber', 'ड्रेनेज', 'नाली', 'गटर', 'ગટર'],
    SAFETY.water, ['blocked', 'overflow', 'bad_smell', 'water_leak']),
  m('shower', L('shower', 'शावर', 'shower'), 'm', ['shower', 'shawar', 'शावर', 'શાવર'], SAFETY.water, ['low_flow', 'water_leak', 'no_water', 'blocked']),
];
