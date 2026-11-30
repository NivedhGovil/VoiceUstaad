import { labelText } from '../../i18n/format';
import type { Lang } from '../../domain/types';
import { applianceTrade } from '../appliance';
import type { Label } from '../types';
import { SAFETY } from './equipment';
import { L } from './shared';

/**
 * Shop types. Each picks, from the one shared catalogue, the equipment,
 * parts and brands a shop of that kind usually sees. A shop can then remove
 * what it does not repair and add its own. Nothing here is shop knowledge:
 * there are no fixes, prices or counts, only words.
 */
export interface Pack {
  id: string;
  label: Label;
  /** One line under the choice in onboarding. */
  hint: Label;
  machines: string[];
  parts: string[];
  brands: string[];
  /** Built from the original appliance list only (kept exactly as it was), or the shared one. */
  words: 'appliance' | 'shared';
  defaultSafety: Label;
  defaultSymptoms: string[];
}

const ids = (list: Array<{ id: string }>) => list.map((item) => item.id);
const APPLIANCE_MACHINES = ids(applianceTrade.machines);
const APPLIANCE_PARTS = ids(applianceTrade.parts);
const APPLIANCE_BRANDS = ids(applianceTrade.brands);

const ELECTRONIC_PARTS = [
  'display_panel', 'battery', 'charging_port', 'motherboard', 'power_board', 'tcon_board', 'speaker', 'microphone', 'keyboard',
  'hard_disk', 'ram', 'charger', 'hinge', 'camera_module', 'touch_glass', 'ic_chip', 'flex_cable', 'cooling_fan', 'backlight',
  'capacitor', 'fuse', 'switch', 'wire', 'service', 'reset', 'igbt', 'induction_coil'];
const VEHICLE_PARTS = [
  'battery', 'spark_plug', 'clutch_plate', 'clutch_cable', 'brake_pad', 'brake_oil', 'chain_sprocket', 'tyre', 'engine_oil',
  'air_filter', 'carburettor', 'self_motor', 'clutch_bearing', 'radiator', 'fan_belt', 'headlight', 'horn_part', 'shock_absorber',
  'cdi', 'rectifier', 'silencer', 'gearbox', 'injector', 'fuel_pump', 'fuse', 'wire', 'switch', 'service', 'reset'];
const ELECTRICAL_PARTS = [
  'capacitor', 'winding', 'bearing', 'switch', 'wire', 'fuse', 'regulator', 'mcb', 'socket_part', 'choke', 'led_driver', 'contactor',
  'earthing', 'relay', 'carbon_brush', 'pcb', 'battery', 'service', 'reset', 'igbt', 'induction_coil'];
const PLUMBING_PARTS = [
  'washer', 'valve', 'cartridge', 'flush_valve', 'float_valve', 'foot_valve', 'impeller', 'pipe_fitting', 'trap', 'health_faucet',
  'heating_element', 'thermostat', 'membrane', 'filter', 'capacitor', 'winding', 'bearing', 'service', 'reset'];
const ELECTRICAL_BRANDS = [
  'havells', 'crompton', 'bajaj', 'usha', 'orient', 'anchor', 'legrand', 'polycab', 'finolex', 'philips', 'syska', 'schneider',
  'kirloskar', 'microtek', 'luminous', 'exide',
];
const PLUMBING_BRANDS = ['jaquar', 'cera', 'hindware', 'parryware', 'supreme', 'astral', 'ashirvad', 'kirloskar', 'crompton', 'texmo', 'sintex', 'kent', 'aquaguard', 'racold', 'aosmith'];

const GENERIC_FAULTS = ['no_power', 'not_starting', 'noise', 'water_leak', 'sparking', 'burning_smell', 'overheating', 'vibration'];

export const PACKS: Pack[] = [
  {
    id: 'appliance',
    label: { hinglish: 'Appliance repair', hi: 'अप्लायंस रिपेयर', en: 'Appliance repair' },
    hint: { hinglish: 'Microwave, washing machine, fridge, AC, RO…', hi: 'माइक्रोवेव, वॉशिंग मशीन, फ्रिज, AC, RO…', en: 'Microwave, washing machine, fridge, AC, RO…' },
    machines: APPLIANCE_MACHINES,
    parts: APPLIANCE_PARTS,
    brands: APPLIANCE_BRANDS,
    words: 'appliance',
    defaultSafety: SAFETY.general,
    defaultSymptoms: ['no_power', 'noise', 'water_leak', 'sparking', 'burning_smell', 'vibration'],
  },
  {
    id: 'electronics',
    label: { hinglish: 'Electronics repair', hi: 'इलेक्ट्रॉनिक्स रिपेयर', en: 'Electronics repair' },
    hint: { hinglish: 'TV, laptop, mobile, circuit board, power supply…', hi: 'टीवी, लैपटॉप, मोबाइल, सर्किट बोर्ड, पावर सप्लाई…', en: 'TVs, laptops, mobiles, circuit boards, power supplies…' },
    machines: ['tv', 'mobile', 'tablet', 'laptop', 'desktop', 'monitor', 'printer', 'sound_system', 'set_top_box', 'inverter_ups', 'power_supply', 'circuit_board', 'router'],
    parts: ELECTRONIC_PARTS,
    brands: [
      'samsung', 'lg', 'sony', 'mi', 'oneplus', 'apple', 'vivo', 'oppo', 'realme', 'motorola', 'nokia', 'dell', 'hp', 'lenovo', 'asus', 'acer',
      'tcl', 'panasonic', 'onida', 'videocon', 'microtek', 'luminous', 'exide', 'amaron', 'canon', 'epson', 'tplink', 'boat', 'philips',
    ],
    words: 'shared',
    defaultSafety: SAFETY.unplug,
    defaultSymptoms: ['no_power', 'not_starting', 'not_charging', 'overheating', 'no_sound', 'water_damage', 'burning_smell'],
  },
  {
    id: 'mobile_computer',
    label: { hinglish: 'Mobile aur computer repair', hi: 'मोबाइल और कंप्यूटर रिपेयर', en: 'Mobile & computer repair' },
    hint: { hinglish: 'Mobile, tablet, laptop, computer, printer…', hi: 'मोबाइल, टैबलेट, लैपटॉप, कंप्यूटर, प्रिंटर…', en: 'Mobiles, tablets, laptops, computers, printers…' },
    machines: ['mobile', 'tablet', 'laptop', 'desktop', 'monitor', 'printer', 'router'],
    parts: ELECTRONIC_PARTS.filter((id) => !['tcon_board', 'power_board'].includes(id)),
    brands: ['samsung', 'apple', 'mi', 'oneplus', 'vivo', 'oppo', 'realme', 'motorola', 'nokia', 'dell', 'hp', 'lenovo', 'asus', 'acer', 'canon', 'epson', 'tplink', 'lg'],
    words: 'shared',
    defaultSafety: SAFETY.device,
    defaultSymptoms: ['no_power', 'not_starting', 'not_charging', 'hanging', 'screen_damaged', 'water_damage'],
  },
  {
    id: 'ac_refrigeration',
    label: { hinglish: 'AC aur refrigeration', hi: 'AC और रेफ़्रिजरेशन', en: 'AC & refrigeration' },
    hint: { hinglish: 'AC, fridge, deep freezer, water cooler, cold room…', hi: 'AC, फ्रिज, डीप फ्रीज़र, वाटर कूलर, कोल्ड रूम…', en: 'ACs, fridges, deep freezers, water coolers, cold rooms…' },
    machines: ['ac', 'fridge', 'deep_freezer', 'water_dispenser', 'visi_cooler', 'cold_room'],
    parts: [
      'compressor', 'gas', 'capacitor', 'relay', 'thermostat', 'fan_motor', 'pcb', 'filter', 'sensor', 'timer', 'gasket', 'condenser_coil',
      'expansion_valve', 'defrost_heater', 'wire', 'switch', 'fuse', 'service',
    ],
    brands: ['lg', 'samsung', 'whirlpool', 'godrej', 'voltas', 'daikin', 'bluestar', 'hitachi', 'haier', 'lloyd', 'carrier', 'panasonic', 'kelvinator', 'videocon', 'bosch'],
    words: 'shared',
    defaultSafety: SAFETY.cooling,
    defaultSymptoms: ['not_cooling', 'no_power', 'noise', 'water_leak', 'trips_mcb'],
  },
  {
    id: 'automobile',
    label: { hinglish: 'Automobile aur two-wheeler', hi: 'ऑटोमोबाइल और टू-व्हीलर', en: 'Automobile & two-wheeler' },
    hint: { hinglish: 'Bike, scooter, car, auto rickshaw…', hi: 'बाइक, स्कूटर, कार, ऑटो रिक्शा…', en: 'Bikes, scooters, cars, auto rickshaws…' },
    machines: ['bike', 'scooter', 'car', 'auto_rickshaw', 'ev_scooter', 'truck'],
    parts: VEHICLE_PARTS,
    brands: [
      'maruti', 'hyundai', 'tata', 'mahindra', 'honda', 'hero', 'tvs', 'bajaj', 'royal_enfield', 'yamaha', 'toyota', 'kia', 'ather', 'ola',
      'piaggio', 'ashok_leyland', 'exide', 'amaron',
    ],
    words: 'shared',
    defaultSafety: SAFETY.engine,
    defaultSymptoms: ['not_starting', 'low_pickup', 'brake_problem', 'engine_problem', 'noise', 'smoke', 'oil_leak', 'battery_down'],
  },
  {
    id: 'electrical',
    label: { hinglish: 'Electrical repair', hi: 'इलेक्ट्रिकल रिपेयर', en: 'Electrical repair' },
    hint: { hinglish: 'Fan, switchboard, wiring, motor, light…', hi: 'पंखा, स्विचबोर्ड, वायरिंग, मोटर, लाइट…', en: 'Fans, switchboards, wiring, motors, lighting…' },
    machines: ['fan', 'switchboard', 'wiring', 'distribution_board', 'electric_motor', 'lighting', 'stabilizer', 'inverter_ups', 'cooler', 'geyser', 'induction'],
    parts: ELECTRICAL_PARTS,
    brands: ELECTRICAL_BRANDS,
    words: 'shared',
    defaultSafety: SAFETY.mains,
    defaultSymptoms: ['no_power', 'sparking', 'shock', 'trips_mcb', 'burning_smell', 'overheating', 'noise'],
  },
  {
    id: 'plumbing',
    label: { hinglish: 'Plumbing', hi: 'प्लंबिंग', en: 'Plumbing' },
    hint: { hinglish: 'Nal, pipeline, tanki, pump, toilet, drainage…', hi: 'नल, पाइपलाइन, टंकी, पंप, टॉयलेट, ड्रेनेज…', en: 'Taps, pipes, tanks, pumps, toilets, drainage…' },
    machines: ['tap', 'pipeline', 'water_tank', 'water_pump', 'toilet', 'wash_basin', 'drainage', 'shower', 'geyser', 'ro'],
    parts: PLUMBING_PARTS,
    brands: PLUMBING_BRANDS,
    words: 'shared',
    defaultSafety: SAFETY.water,
    defaultSymptoms: ['water_leak', 'no_water', 'low_flow', 'blocked', 'bad_smell'],
  },
  {
    id: 'general',
    label: { hinglish: 'General maintenance', hi: 'जनरल मेंटेनेंस', en: 'General maintenance' },
    hint: { hinglish: 'Ghar aur dukaan: appliance, bijli, plumbing…', hi: 'घर और दुकान: अप्लायंस, बिजली, प्लंबिंग…', en: 'Homes and shops: appliances, electrical, plumbing…' },
    machines: [...APPLIANCE_MACHINES, 'induction', 'switchboard', 'wiring', 'lighting', 'electric_motor', 'tap', 'pipeline', 'water_tank', 'water_pump', 'toilet', 'wash_basin', 'drainage'],
    parts: [...APPLIANCE_PARTS, ...ELECTRICAL_PARTS, ...PLUMBING_PARTS],
    brands: [...APPLIANCE_BRANDS, ...ELECTRICAL_BRANDS, ...PLUMBING_BRANDS],
    words: 'shared',
    defaultSafety: SAFETY.general,
    defaultSymptoms: GENERIC_FAULTS,
  },
  {
    id: 'other',
    label: { hinglish: 'Kuch aur', hi: 'कुछ और', en: 'Other' },
    hint: { hinglish: 'Apna kaam khud likho, aur apni machines jodo', hi: 'अपना काम ख़ुद लिखो, और अपनी मशीनें जोड़ो', en: 'Name your own trade and add the equipment you repair' },
    machines: [],
    parts: ['capacitor', 'fuse', 'switch', 'wire', 'pcb', 'bearing', 'motor', 'battery', 'valve', 'washer', 'belt', 'filter', 'sensor', 'service', 'reset'],
    brands: [],
    words: 'shared',
    defaultSafety: SAFETY.general,
    defaultSymptoms: GENERIC_FAULTS,
  },
];

export const PACK_BY_ID = new Map(PACKS.map((pack) => [pack.id, pack]));
export const DEFAULT_PACK = 'appliance';
export const packOf = (id: string | undefined): Pack => PACK_BY_ID.get(id ?? '') ?? (PACK_BY_ID.get('other') as Pack);

/** "Other" with the shop's own name for its trade. */
export const tradeName = (trade: string, custom: string | undefined, lang: Lang): string =>
  trade === 'other' && custom?.trim() ? custom.trim() : labelText(packOf(trade).label, lang);

export { L };
