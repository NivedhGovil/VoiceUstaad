import type { Lang, MachineId, PartId, SymptomId } from '../domain/types';
import { codeGuide } from './errorCodes';
import type { CheckKind, FixKind, NameKey, ProbeKind } from './guideText';

/**
 * The built-in troubleshooting guide: for a machine and a fault, the usual
 * causes in the order a technician checks them, and one question that tells
 * the likelier one apart.
 *
 * This is general repair practice, written for this app, not the shop's own
 * verified knowledge, and it is always shown as such ("General guidance, not
 * the shop's record"). It has no percentages or success rates: only an order,
 * cheapest and most common check first. A cause marked `expert` involves high
 * voltage, refrigerant gas or mains earthing and is shown with a warning to do
 * it with the Ustaad.
 */

export interface Cause {
  /** The part, when the step is about one (it is what a solved job records). */
  part?: PartId;
  check?: CheckKind;
  fix?: FixKind;
  /** High voltage, gas or mains: not for a junior on his own. */
  expert?: boolean;
  /** For a wire: the part it goes to ("wire to the plate motor"). */
  of?: PartId;
  /** A plainer name than the part's own ("power cord and plug" for a wire, "thermal cut-out" for a microwave's thermostat). */
  name?: NameKey;
  /** The step in its own words, in each language (an error-code chart's step); otherwise built from part, check and fix. */
  text?: Partial<Record<Lang, string>> & { en: string };
}

export interface Probe {
  kind: ProbeKind;
  /** The part the question is about, when it names one. */
  part?: PartId;
  /** Which cause a "yes" points to, and which a "no" does (indexes into `causes`). */
  yes: number;
  no: number;
}

export interface GuideEntry {
  causes: Cause[];
  /** One question that narrows it down. An error code's own steps need none: the code already says what it is. */
  probe?: Probe;
  /** For an error code: what the code means, said first, and where that comes from. */
  meaning?: Partial<Record<Lang, string>> & { en: string };
  source?: string;
  /** The brand the code belongs to, when it was worked out from the code alone. */
  brand?: string;
}

const c = (part: PartId, check: CheckKind, fix: FixKind, expert = false): Cause => ({ part, check, fix, ...(expert ? { expert } : {}) });
const q = (kind: ProbeKind, yes: number, no: number, part?: PartId): Probe => ({ kind, yes, no, ...(part ? { part } : {}) });

export const GUIDE: Record<string, GuideEntry> = {
  /* ---------- microwave ---------- */
  'microwave:plate_not_rotating': { causes: [c('coupler', 'visual', 'replace'), c('turntable_motor', 'continuity', 'replace'), c('roller_ring', 'seated', 'reseat'), c('cavity', 'blocked', 'clean'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair')], probe: q('moves', 2, 1, 'coupler') },
  'microwave:door_fault': { causes: [c('door_switch', 'continuity', 'replace'), c('hinge', 'visual', 'replace'), c('hinge', 'seated', 'tighten'), c('wire', 'seated', 'reseat')], probe: q('damage', 1, 0, 'hinge') },
  'microwave:not_heating': { causes: [c('hv_diode', 'continuity', 'replace', true), c('hv_fuse', 'continuity', 'replace', true), c('magnetron', 'continuity', 'replace', true), c('door_switch', 'continuity', 'replace'), c('hv_capacitor', 'capacitance', 'replace', true), c('hv_transformer', 'continuity', 'replace', true)], probe: q('hums', 0, 1, 'hv_transformer') },
  'microwave:display_off': { causes: [c('fuse', 'continuity', 'replace'), c('door_switch', 'continuity', 'replace'), c('pcb', 'supply', 'repair'), c('wire', 'seated', 'reseat'), c('thermostat', 'continuity', 'replace')], probe: q('power_ok', 0, 2) },
  'microwave:no_power': { causes: [c('fuse', 'continuity', 'replace'), c('door_switch', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('thermostat', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('power_ok', 0, 2) },
  'microwave:sparking': { causes: [c('mica_sheet', 'visual', 'replace'), c('cavity', 'blocked', 'clean'), c('cavity', 'visual', 'repair'), c('magnetron', 'visual', 'replace', true)], probe: q('damage', 0, 1, 'mica_sheet') },
  'microwave:noise': { causes: [c('turntable_motor', 'visual', 'replace'), c('fan_motor', 'free', 'replace'), c('magnetron', 'visual', 'replace', true), c('roller_ring', 'blocked', 'clean'), c('mounting', 'seated', 'tighten'), c('hv_diode', 'continuity', 'replace', true)], probe: q('from', 1, 0, 'fan_motor') },
  'microwave:light_off': { causes: [c('bulb', 'continuity', 'replace'), c('door_switch', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('fuse', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('others_work', 0, 1) },
  'microwave:buttons_not_working': { causes: [c('keypad', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair'), c('keypad', 'blocked', 'clean'), c('door_switch', 'continuity', 'replace')], probe: q('some', 0, 1) },
  'microwave:burning_smell': { causes: [c('mica_sheet', 'visual', 'replace'), c('cavity', 'blocked', 'clean'), c('wire', 'visual', 'repair'), c('fan_motor', 'free', 'replace'), c('hv_transformer', 'visual', 'replace', true), c('magnetron', 'visual', 'replace', true)], probe: q('damage', 2, 1, 'wire') },

  /* ---------- AC ---------- */
  'ac:not_cooling': { causes: [c('air_filter', 'blocked', 'clean'), c('gas', 'pressure', 'regas', true), c('capacitor', 'capacitance', 'replace'), c('condenser_coil', 'blocked', 'clean'), c('fan_motor', 'free', 'replace'), c('compressor', 'continuity', 'replace', true)], probe: q('moves', 1, 2, 'fan_motor') },
  'ac:water_leak': { causes: [c('drain_pipe', 'blocked', 'clean'), c('air_filter', 'blocked', 'clean'), c('drain_pipe', 'seated', 'reseat'), c('drip_tray', 'blocked', 'clean'), c('gas', 'pressure', 'regas', true)], probe: q('ice', 1, 0) },
  'ac:no_power': { causes: [c('stabilizer', 'supply', 'repair'), c('fuse', 'continuity', 'replace'), c('pcb', 'supply', 'repair'), c('wire', 'continuity', 'repair'), c('mcb', 'continuity', 'replace', true)], probe: q('power_ok', 1, 0) },
  'ac:noise': { causes: [c('fan_motor', 'free', 'replace'), c('mounting', 'seated', 'tighten'), c('blade', 'visual', 'replace'), c('blade', 'blocked', 'clean'), c('gas', 'pressure', 'regas', true), c('compressor', 'visual', 'replace', true)], probe: q('from', 0, 1, 'fan_motor') },
  'ac:ice_forming': { causes: [c('air_filter', 'blocked', 'clean'), c('gas', 'pressure', 'regas', true), c('fan_motor', 'free', 'replace'), c('blade', 'blocked', 'clean'), c('sensor', 'continuity', 'replace'), c('expansion_valve', 'blocked', 'replace', true)], probe: q('weak_air', 0, 1) },
  'ac:auto_off': { causes: [c('sensor', 'continuity', 'replace'), c('stabilizer', 'supply', 'repair'), c('air_filter', 'blocked', 'clean'), c('condenser_coil', 'blocked', 'clean'), c('capacitor', 'capacitance', 'replace'), c('fan_motor', 'free', 'replace')], probe: q('low_voltage', 1, 0) },
  'ac:remote_not_working': { causes: [c('battery', 'known_good', 'replace'), c('sensor', 'continuity', 'replace'), c('pcb', 'supply', 'repair'), c('keypad', 'blocked', 'clean'), c('wire', 'seated', 'reseat')], probe: q('ir_camera', 1, 0) },
  'ac:trips_mcb': { causes: [c('compressor', 'continuity', 'replace', true), c('wire', 'visual', 'repair'), c('capacitor', 'capacitance', 'replace'), c('mcb', 'continuity', 'replace', true), c('fan_motor', 'continuity', 'replace'), c('earthing', 'supply', 'repair', true)], probe: q('at_start', 0, 1) },
  'ac:burning_smell': { causes: [c('wire', 'visual', 'repair'), c('capacitor', 'visual', 'replace'), c('fan_motor', 'visual', 'replace'), c('contactor', 'visual', 'replace'), c('pcb', 'visual', 'repair')], probe: q('damage', 0, 2, 'wire') },

  // An error code: what it means depends on the brand and model (the manual, the sticker inside, or the internet answer says), so the guide gives the general checks an error code leads to.
  'ac:error_code': { causes: [c('stabilizer', 'supply', 'repair'), c('wire', 'seated', 'reseat'), c('sensor', 'continuity', 'replace'), c('fan_motor', 'free', 'replace'), c('pcb', 'supply', 'repair'), c('gas', 'pressure', 'regas', true)], probe: q('low_voltage', 0, 1) },

  /* ---------- fridge ---------- */
  'fridge:door_fault': { causes: [c('hinge', 'visual', 'replace'), c('gasket', 'visual', 'replace'), c('hinge', 'seated', 'tighten'), c('door_switch', 'continuity', 'replace')], probe: q('seal_ok', 0, 1) },
  'fridge:not_cooling': { causes: [c('relay', 'continuity', 'replace'), c('thermostat', 'continuity', 'replace'), c('gas', 'pressure', 'regas', true), c('condenser_coil', 'blocked', 'clean'), c('fan_motor', 'free', 'replace'), c('compressor', 'continuity', 'replace', true)], probe: q('hums', 2, 0, 'compressor') },
  'fridge:ice_forming': { causes: [c('defrost_heater', 'continuity', 'replace'), c('timer', 'continuity', 'replace'), c('gasket', 'visual', 'replace'), c('drain_pipe', 'blocked', 'clean'), c('thermostat', 'continuity', 'replace'), c('sensor', 'continuity', 'replace')], probe: q('seal_ok', 0, 2) },
  'fridge:water_leak': { causes: [c('drain_pipe', 'blocked', 'clean'), c('drip_tray', 'seated', 'reseat'), c('gasket', 'visual', 'replace'), c('stand', 'level', 'level'), c('drip_tray', 'visual', 'replace')], probe: q('seal_ok', 0, 2) },
  'fridge:noise': { causes: [c('fan_motor', 'free', 'replace'), c('mounting', 'seated', 'tighten'), c('drip_tray', 'seated', 'reseat'), c('stand', 'level', 'level'), c('defrost_heater', 'continuity', 'replace'), c('compressor', 'visual', 'replace', true)], probe: q('from', 0, 1, 'fan_motor') },
  'fridge:no_power': { causes: [c('wire', 'continuity', 'repair'), c('stabilizer', 'supply', 'repair'), c('relay', 'continuity', 'replace'), c('socket_part', 'visual', 'replace', true), c('pcb', 'supply', 'repair')], probe: q('power_ok', 2, 1) },
  'fridge:light_off': { causes: [c('bulb', 'continuity', 'replace'), c('door_switch', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair')], probe: q('others_work', 0, 2) },
  'fridge:auto_off': { causes: [c('stabilizer', 'supply', 'repair'), c('relay', 'continuity', 'replace'), c('thermostat', 'continuity', 'replace'), c('condenser_coil', 'blocked', 'clean'), c('capacitor', 'capacitance', 'replace'), c('compressor', 'continuity', 'replace', true)], probe: q('low_voltage', 0, 1) },

  'fridge:error_code': { causes: [c('sensor', 'continuity', 'replace'), c('defrost_heater', 'continuity', 'replace'), c('fan_motor', 'free', 'replace'), c('wire', 'seated', 'reseat'), c('relay', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('ice', 1, 0) },

  /* ---------- washing machine ---------- */
  'washing_machine:not_draining': { causes: [c('filter', 'blocked', 'clean'), c('drain_pipe', 'blocked', 'clean'), c('drain_pump', 'continuity', 'replace'), c('valve', 'blocked', 'clean'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair')], probe: q('hums', 0, 2, 'drain_pump') },
  'washing_machine:not_spinning': { causes: [c('belt', 'visual', 'replace'), c('capacitor', 'capacitance', 'replace'), c('door_switch', 'continuity', 'replace'), c('carbon_brush', 'visual', 'replace'), c('motor', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('moves', 0, 1, 'motor') },
  'washing_machine:water_leak': { causes: [c('pipe_fitting', 'leak', 'tighten'), c('drain_pipe', 'leak', 'replace'), c('gasket', 'visual', 'replace'), c('inlet_valve', 'leak', 'replace'), c('drain_pump', 'leak', 'replace'), c('tank', 'visual', 'repair')], probe: q('when_filling', 0, 1) },
  'washing_machine:noise': { causes: [c('bearing', 'free', 'replace'), c('shock_absorber', 'visual', 'replace'), c('belt', 'visual', 'replace'), c('stand', 'level', 'level'), c('drain_pump', 'blocked', 'clean'), c('mounting', 'seated', 'tighten')], probe: q('level_ok', 0, 1) },
  'washing_machine:vibration': { causes: [c('stand', 'level', 'level'), c('shock_absorber', 'visual', 'replace'), c('bearing', 'free', 'replace'), c('mounting', 'seated', 'tighten')], probe: q('level_ok', 1, 0) },
  'washing_machine:no_power': { causes: [c('wire', 'continuity', 'repair'), c('fuse', 'continuity', 'replace'), c('door_switch', 'continuity', 'replace'), c('switch', 'continuity', 'replace'), c('timer', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('power_ok', 1, 0) },
  'washing_machine:no_water': { causes: [c('filter', 'blocked', 'clean'), c('inlet_valve', 'continuity', 'replace'), c('inlet_valve', 'supply', 'repair'), c('hose', 'blocked', 'clean'), c('door_switch', 'continuity', 'replace'), c('sensor', 'continuity', 'replace')], probe: q('tap_ok', 1, 0) },

  'washing_machine:door_fault': { causes: [c('door_switch', 'continuity', 'replace'), c('hinge', 'visual', 'replace'), c('gasket', 'visual', 'replace'), c('hinge', 'seated', 'tighten'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair')], probe: q('damage', 1, 0, 'hinge') },
  'washing_machine:error_code': { causes: [c('door_switch', 'continuity', 'replace'), c('filter', 'blocked', 'clean'), c('inlet_valve', 'supply', 'repair'), c('drain_pipe', 'blocked', 'clean'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair')], probe: q('tap_ok', 3, 2) },

  /* ---------- RO ---------- */
  'ro:low_flow': { causes: [c('filter', 'blocked', 'replace'), c('membrane', 'blocked', 'replace'), c('pump', 'supply', 'replace'), c('pipe_fitting', 'blocked', 'clean'), c('tank', 'pressure', 'repair'), c('adapter', 'supply', 'replace')], probe: q('hums', 1, 2, 'pump') },
  'ro:no_water': { causes: [c('adapter', 'supply', 'replace'), c('pump', 'continuity', 'replace'), c('inlet_valve', 'continuity', 'replace'), c('filter', 'blocked', 'replace'), c('switch', 'continuity', 'replace'), c('membrane', 'blocked', 'replace')], probe: q('hums', 2, 0, 'pump') },
  'ro:water_leak': { causes: [c('pipe_fitting', 'leak', 'tighten'), c('filter', 'seated', 'reseat'), c('membrane', 'seated', 'reseat'), c('filter', 'visual', 'replace'), c('float_valve', 'seated', 'reseat'), c('inlet_valve', 'leak', 'replace')], probe: q('damage', 0, 1, 'pipe_fitting') },
  'ro:bad_taste': { causes: [c('filter', 'visual', 'replace'), c('membrane', 'visual', 'replace'), c('tank', 'blocked', 'clean'), c('pipe_fitting', 'blocked', 'clean')], probe: q('old', 0, 1, 'filter') },
  'ro:noise': { causes: [c('mounting', 'seated', 'tighten'), c('pump', 'visual', 'replace'), c('inlet_valve', 'continuity', 'replace'), c('filter', 'blocked', 'replace')], probe: q('from', 1, 0, 'pump') },
  'ro:no_power': { causes: [c('adapter', 'supply', 'replace'), c('wire', 'continuity', 'repair'), c('float_valve', 'seated', 'reseat'), c('fuse', 'continuity', 'replace'), c('switch', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('power_ok', 0, 1) },

  /* ---------- TV ---------- */
  'tv:no_picture': { causes: [c('backlight', 'visual', 'replace'), c('power_board', 'supply', 'repair'), c('tcon_board', 'seated', 'reseat'), c('flex_cable', 'seated', 'reseat'), c('motherboard', 'supply', 'repair'), c('display_panel', 'visual', 'replace')], probe: q('torch', 0, 1) },
  'tv:no_sound': { causes: [c('speaker', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('motherboard', 'supply', 'repair'), c('power_board', 'supply', 'repair'), c('ic_chip', 'visual', 'replace')], probe: q('external', 0, 2) },
  'tv:no_power': { causes: [c('power_board', 'supply', 'repair'), c('wire', 'continuity', 'repair'), c('motherboard', 'supply', 'repair'), c('fuse', 'continuity', 'replace'), c('capacitor', 'visual', 'replace')], probe: q('indicator', 2, 0) },
  'tv:remote_not_working': { causes: [c('battery', 'known_good', 'replace'), c('sensor', 'continuity', 'replace'), c('keypad', 'blocked', 'clean'), c('wire', 'seated', 'reseat'), c('motherboard', 'supply', 'repair')], probe: q('ir_camera', 1, 0) },
  'tv:auto_off': { causes: [c('capacitor', 'visual', 'replace'), c('power_board', 'supply', 'repair'), c('motherboard', 'supply', 'repair'), c('stabilizer', 'supply', 'repair'), c('backlight', 'visual', 'replace'), c('keypad', 'continuity', 'replace')], probe: q('damage', 0, 1, 'capacitor') },

  /* ---------- geyser ---------- */
  'geyser:not_heating': { causes: [c('heating_element', 'continuity', 'replace'), c('thermostat', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('switch', 'continuity', 'replace'), c('heating_element', 'visual', 'clean')], probe: q('indicator', 0, 1) },
  'geyser:water_leak': { causes: [c('safety_valve', 'leak', 'replace'), c('pipe_fitting', 'leak', 'tighten'), c('gasket', 'visual', 'replace'), c('heating_element', 'seated', 'tighten'), c('tank', 'leak', 'replace')], probe: q('damage', 0, 1, 'safety_valve') },
  'geyser:trips_mcb': { causes: [c('heating_element', 'continuity', 'replace', true), c('wire', 'visual', 'repair'), c('earthing', 'supply', 'repair', true), c('thermostat', 'continuity', 'replace', true), c('mcb', 'continuity', 'replace', true)], probe: q('at_start', 0, 1) },
  'geyser:shock': { causes: [c('earthing', 'supply', 'repair', true), c('heating_element', 'continuity', 'replace', true), c('wire', 'visual', 'repair', true), c('thermostat', 'visual', 'replace', true)], probe: q('damage', 2, 0, 'wire') },
  'geyser:no_power': { causes: [c('wire', 'continuity', 'repair'), c('thermostat', 'continuity', 'replace'), c('switch', 'continuity', 'replace'), c('fuse', 'continuity', 'replace'), c('socket_part', 'visual', 'replace', true)], probe: q('power_ok', 1, 0) },
  /* ---------- induction cooktop ---------- */
  'induction:not_heating': { causes: [c('igbt', 'continuity', 'replace', true), c('induction_coil', 'continuity', 'replace'), c('fuse', 'continuity', 'replace'), c('cooling_fan', 'visual', 'replace'), c('sensor', 'continuity', 'replace'), c('pcb', 'supply', 'repair')], probe: q('power_ok', 0, 2) },
  'induction:no_power': { causes: [c('fuse', 'continuity', 'replace'), c('igbt', 'continuity', 'replace', true), c('wire', 'continuity', 'repair'), c('pcb', 'supply', 'repair'), c('socket_part', 'visual', 'replace')], probe: q('power_ok', 1, 0) },
  /* ---------- house wiring (electrical shops) ---------- */
  'wiring:sparking': { causes: [c('wire', 'seated', 'reseat'), c('socket_part', 'visual', 'replace'), c('switch', 'visual', 'replace'), c('mcb', 'continuity', 'replace'), c('earthing', 'supply', 'repair')], probe: q('damage', 0, 1, 'wire') },
  'wiring:overheating': { causes: [c('wire', 'visual', 'replace'), c('socket_part', 'visual', 'replace'), c('mcb', 'continuity', 'replace'), c('switch', 'continuity', 'replace'), c('earthing', 'supply', 'repair')], probe: q('damage', 0, 1, 'wire') },
  'geyser:noise': { causes: [c('heating_element', 'visual', 'clean'), c('safety_valve', 'visual', 'replace'), c('pipe_fitting', 'seated', 'tighten'), c('tank', 'blocked', 'clean')], probe: q('old', 0, 1, 'heating_element') },

  /* ---------- fan ---------- */
  'fan:slow_speed': { causes: [c('capacitor', 'capacitance', 'replace'), c('bearing', 'free', 'replace'), c('regulator', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('winding', 'continuity', 'replace')], probe: q('hot', 1, 0, 'motor') },
  'fan:not_rotating': { causes: [c('capacitor', 'capacitance', 'replace'), c('regulator', 'continuity', 'replace'), c('winding', 'continuity', 'replace'), c('bearing', 'free', 'replace'), c('wire', 'seated', 'reseat'), c('switch', 'continuity', 'replace')], probe: q('hums', 0, 1, 'motor') },
  'fan:noise': { causes: [c('bearing', 'free', 'replace'), c('blade', 'visual', 'tighten'), c('mounting', 'seated', 'tighten'), c('capacitor', 'capacitance', 'replace'), c('regulator', 'visual', 'replace')], probe: q('damage', 1, 0, 'blade') },
  'fan:no_power': { causes: [c('regulator', 'continuity', 'replace'), c('switch', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('pcb', 'supply', 'repair')], probe: q('power_ok', 0, 2) },
  'fan:burning_smell': { causes: [c('winding', 'visual', 'replace'), c('capacitor', 'visual', 'replace'), c('regulator', 'visual', 'replace'), c('wire', 'visual', 'repair'), c('bearing', 'free', 'replace')], probe: q('hot', 0, 1, 'motor') },
  'fan:vibration': { causes: [c('blade', 'visual', 'tighten'), c('mounting', 'seated', 'tighten'), c('bearing', 'free', 'replace')], probe: q('damage', 0, 1, 'blade') },

  /* ---------- mixer ---------- */
  'mixer:no_power': { causes: [c('switch', 'continuity', 'replace'), c('fuse', 'continuity', 'replace'), c('wire', 'continuity', 'repair'), c('carbon_brush', 'visual', 'replace'), c('winding', 'continuity', 'replace')], probe: q('power_ok', 0, 2) },
  'mixer:noise': { causes: [c('bearing', 'free', 'replace'), c('coupler', 'visual', 'replace'), c('blade', 'visual', 'tighten'), c('mounting', 'seated', 'tighten'), c('carbon_brush', 'visual', 'replace')], probe: q('from', 0, 1, 'motor') },
  'mixer:burning_smell': { causes: [c('carbon_brush', 'visual', 'replace'), c('winding', 'visual', 'replace'), c('coupler', 'visual', 'replace'), c('bearing', 'free', 'replace'), c('switch', 'visual', 'replace')], probe: q('damage', 2, 0, 'coupler') },
  'mixer:not_rotating': { causes: [c('coupler', 'visual', 'replace'), c('carbon_brush', 'visual', 'replace'), c('switch', 'continuity', 'replace'), c('blade', 'free', 'replace'), c('fuse', 'continuity', 'replace'), c('winding', 'continuity', 'replace')], probe: q('moves', 0, 1, 'motor') },
  'mixer:water_leak': { causes: [c('gasket', 'visual', 'replace'), c('blade', 'seated', 'tighten'), c('tank', 'visual', 'replace'), c('blade', 'leak', 'replace')], probe: q('damage', 0, 1, 'gasket') },
  'mixer:auto_off': { causes: [c('fuse', 'continuity', 'replace'), c('carbon_brush', 'visual', 'replace'), c('winding', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('bearing', 'free', 'replace')], probe: q('hot', 0, 1, 'motor') },

  /* ---------- cooler ---------- */
  'cooler:not_cooling': { causes: [c('cooling_pad', 'visual', 'replace'), c('pump', 'continuity', 'replace'), c('pipe_fitting', 'blocked', 'clean'), c('float_valve', 'seated', 'reseat'), c('capacitor', 'capacitance', 'replace')], probe: q('wet', 0, 1, 'cooling_pad') },
  'cooler:no_water': { causes: [c('pump', 'continuity', 'replace'), c('pipe_fitting', 'blocked', 'clean'), c('float_valve', 'seated', 'reseat'), c('pump', 'blocked', 'clean'), c('wire', 'seated', 'reseat'), c('switch', 'continuity', 'replace')], probe: q('hums', 1, 0, 'pump') },
  'cooler:noise': { causes: [c('bearing', 'free', 'replace'), c('blade', 'visual', 'tighten'), c('pump', 'visual', 'replace'), c('mounting', 'seated', 'tighten'), c('capacitor', 'capacitance', 'replace')], probe: q('from', 2, 0, 'pump') },
  'cooler:no_power': { causes: [c('switch', 'continuity', 'replace'), c('wire', 'continuity', 'repair'), c('capacitor', 'capacitance', 'replace'), c('winding', 'continuity', 'replace'), c('bearing', 'free', 'replace')], probe: q('power_ok', 2, 1) },
  'cooler:slow_speed': { causes: [c('capacitor', 'capacitance', 'replace'), c('bearing', 'free', 'replace'), c('switch', 'continuity', 'replace'), c('wire', 'seated', 'reseat'), c('winding', 'continuity', 'replace')], probe: q('hot', 1, 0, 'motor') },
  'cooler:water_leak': { causes: [c('tank', 'visual', 'repair'), c('pipe_fitting', 'leak', 'tighten'), c('pump', 'seated', 'reseat'), c('float_valve', 'seated', 'reseat'), c('cooling_pad', 'seated', 'reseat')], probe: q('damage', 0, 1, 'tank') },

  /* ---------- vacuum cleaner ---------- */
  'vacuum_cleaner:weak_suction': { causes: [c('dust_bag', 'blocked', 'clean'), c('filter', 'blocked', 'clean'), c('hose', 'blocked', 'clean'), c('hose', 'leak', 'replace'), c('gasket', 'visual', 'replace'), c('carbon_brush', 'visual', 'replace')], probe: q('full', 0, 2, 'dust_bag') },
  'vacuum_cleaner:no_power': { causes: [c('wire', 'continuity', 'repair'), c('switch', 'continuity', 'replace'), c('fuse', 'continuity', 'replace'), c('carbon_brush', 'visual', 'replace'), c('thermostat', 'continuity', 'replace'), c('winding', 'continuity', 'replace')], probe: q('power_ok', 1, 0) },
  'vacuum_cleaner:noise': { causes: [c('hose', 'blocked', 'clean'), c('bearing', 'free', 'replace'), c('carbon_brush', 'visual', 'replace'), c('dust_bag', 'blocked', 'clean'), c('filter', 'seated', 'reseat'), c('impeller', 'visual', 'replace')], probe: q('from', 1, 0, 'motor') },
  'vacuum_cleaner:burning_smell': { causes: [c('carbon_brush', 'visual', 'replace'), c('filter', 'blocked', 'clean'), c('winding', 'visual', 'replace'), c('dust_bag', 'blocked', 'clean'), c('belt', 'visual', 'replace'), c('bearing', 'free', 'replace')], probe: q('full', 1, 0, 'filter') },
  'vacuum_cleaner:auto_off': { causes: [c('filter', 'blocked', 'clean'), c('hose', 'blocked', 'clean'), c('dust_bag', 'blocked', 'clean'), c('wire', 'seated', 'reseat'), c('carbon_brush', 'visual', 'replace'), c('thermostat', 'continuity', 'replace')], probe: q('full', 2, 1, 'dust_bag') },

  /* ---------- laptop ---------- */
  'laptop:no_power': { causes: [c('charger', 'known_good', 'replace'), c('battery', 'visual', 'replace'), c('motherboard', 'supply', 'repair'), c('charging_port', 'visual', 'repair'), c('switch', 'continuity', 'replace')], probe: q('other_charger', 0, 2) },
  'laptop:not_charging': { causes: [c('charger', 'known_good', 'replace'), c('charging_port', 'visual', 'repair'), c('battery', 'visual', 'replace'), c('ic_chip', 'visual', 'replace'), c('motherboard', 'supply', 'repair')], probe: q('other_charger', 0, 2) },
  'laptop:battery_drain': { causes: [c('battery', 'visual', 'replace'), c('cooling_fan', 'blocked', 'clean'), c('motherboard', 'supply', 'repair')], probe: q('hot', 1, 0, 'laptop') },
  'laptop:hanging': { causes: [c('cooling_fan', 'blocked', 'clean'), c('ram', 'seated', 'reseat'), c('hard_disk', 'known_good', 'replace'), c('ram', 'known_good', 'replace'), c('motherboard', 'supply', 'repair')], probe: q('hot', 0, 2, 'laptop') },
  'laptop:restarting': { causes: [c('cooling_fan', 'blocked', 'clean'), c('ram', 'seated', 'reseat'), c('charger', 'known_good', 'replace'), c('battery', 'visual', 'replace'), c('motherboard', 'supply', 'repair')], probe: q('hot', 0, 1, 'laptop') },
  'laptop:lines_on_screen': { causes: [c('flex_cable', 'seated', 'reseat'), c('display_panel', 'visual', 'replace'), c('motherboard', 'supply', 'repair'), c('flex_cable', 'visual', 'replace')], probe: q('external', 0, 2) },
  'laptop:screen_damaged': { causes: [c('display_panel', 'visual', 'replace'), c('flex_cable', 'seated', 'reseat'), c('hinge', 'visual', 'repair')], probe: q('external', 0, 1) },

  /* ---------- mobile ---------- */
  'mobile:not_charging': { causes: [c('charger', 'known_good', 'replace'), c('charging_port', 'blocked', 'clean'), c('battery', 'visual', 'replace'), c('charging_port', 'visual', 'repair'), c('flex_cable', 'seated', 'reseat'), c('ic_chip', 'visual', 'replace')], probe: q('other_charger', 0, 1) },
  'mobile:battery_drain': { causes: [c('battery', 'visual', 'replace'), c('motherboard', 'supply', 'repair')], probe: q('hot', 1, 0, 'mobile') },
  'mobile:screen_damaged': { causes: [c('touch_glass', 'visual', 'replace'), c('display_panel', 'visual', 'replace'), c('flex_cable', 'seated', 'reseat')], probe: q('some', 0, 1) },
  'mobile:touch_not_working': { causes: [c('touch_glass', 'visual', 'replace'), c('flex_cable', 'seated', 'reseat'), c('charger', 'known_good', 'replace'), c('display_panel', 'visual', 'replace'), c('ic_chip', 'visual', 'replace')], probe: q('damage', 0, 1, 'touch_glass') },
  'mobile:camera_problem': { causes: [c('camera_module', 'seated', 'reseat'), c('flex_cable', 'seated', 'reseat'), c('camera_module', 'visual', 'replace'), c('motherboard', 'supply', 'repair')], probe: q('damage', 0, 1, 'camera_module') },
  'mobile:mic_problem': { causes: [c('microphone', 'blocked', 'clean'), c('charging_port', 'visual', 'repair'), c('flex_cable', 'seated', 'reseat'), c('microphone', 'known_good', 'replace')], probe: q('damage', 1, 0, 'charging_port') },
};

/*
 * Never just "wire": each wire step says which wire. Faults where nothing comes on
 * point at the power cord and plug; error codes at the PCB's connectors; tripping
 * and shocks at the supply wiring; a burning smell at the wiring inside; the rest
 * at the wire to the part concerned.
 */
const WIRES: Record<string, { of?: PartId; name?: NameKey }> = {
  'microwave:plate_not_rotating': { of: 'turntable_motor' },
  'microwave:display_off': { name: 'power_cord' },
  'microwave:no_power': { name: 'power_cord' },
  'microwave:light_off': { of: 'bulb' },
  'microwave:buttons_not_working': { name: 'keypad_ribbon' },
  'microwave:burning_smell': { name: 'inside_wiring' },
  'ac:no_power': { name: 'power_cord' },
  'ac:remote_not_working': { of: 'sensor' },
  'ac:trips_mcb': { name: 'supply_wiring' },
  'ac:burning_smell': { name: 'inside_wiring' },
  'ac:error_code': { name: 'connectors' },
  'fridge:no_power': { name: 'power_cord' },
  'fridge:light_off': { of: 'bulb' },
  'fridge:error_code': { name: 'connectors' },
  'washing_machine:not_draining': { of: 'drain_pump' },
  'washing_machine:no_power': { name: 'power_cord' },
  'washing_machine:error_code': { name: 'connectors' },
  'ro:no_power': { name: 'power_cord' },
  'tv:no_sound': { of: 'speaker' },
  'tv:no_power': { name: 'power_cord' },
  'tv:remote_not_working': { of: 'sensor' },
  'geyser:not_heating': { of: 'heating_element' },
  'geyser:trips_mcb': { name: 'supply_wiring' },
  'geyser:shock': { name: 'supply_wiring' },
  'geyser:no_power': { name: 'power_cord' },
  'fan:slow_speed': { of: 'capacitor' },
  'fan:not_rotating': { of: 'capacitor' },
  'fan:no_power': { name: 'supply_wiring' },
  'fan:burning_smell': { name: 'inside_wiring' },
  'mixer:no_power': { name: 'power_cord' },
  'mixer:auto_off': { of: 'motor' },
  'cooler:no_water': { of: 'pump' },
  'cooler:no_power': { name: 'power_cord' },
  'cooler:slow_speed': { of: 'motor' },
  'vacuum_cleaner:no_power': { name: 'power_cord' },
  'vacuum_cleaner:auto_off': { name: 'power_cord' },
};
for (const [key, entry] of Object.entries(GUIDE)) {
  const how = WIRES[key] ?? { name: 'connectors' as const };
  for (const cause of entry.causes) {
    if (cause.part === 'wire' && !cause.text && !cause.of && !cause.name) Object.assign(cause, how);
    // A microwave's "thermostat" is its thermal cut-out.
    if (cause.part === 'thermostat' && key.startsWith('microwave:')) cause.name = 'mw_cutout';
  }
}

/** The guide's entry for this machine and these faults, if it has one. */
/**
 * An error code on any machine the guide has no entry for: the checks any
 * error code leads to, whatever the brand. What the code means is for the
 * manual, the internet answer or the Ustaad; the guide does not claim it.
 */
const ANY_ERROR_CODE: GuideEntry = {
  causes: [c('wire', 'seated', 'reseat'), c('fuse', 'continuity', 'replace'), c('sensor', 'continuity', 'replace'), c('pcb', 'supply', 'repair')],
  probe: q('power_ok', 1, 0),
};

export function guideFor(
  machine: MachineId | undefined,
  symptoms: SymptomId[],
  code?: { brand?: string; code?: string },
): { key: string; entry: GuideEntry } | undefined {
  if (!machine) return undefined;
  // A known error code for this brand and machine comes first: its meaning and its own checks.
  if (code?.code && symptoms.includes('error_code')) {
    const known = codeGuide(machine, code.brand, code.code);
    if (known) return known;
  }
  for (const symptom of symptoms) {
    const key = `${machine}:${symptom}`;
    if (GUIDE[key]) return { key, entry: GUIDE[key] };
  }
  if (symptoms.includes('error_code')) return { key: `${machine}:error_code`, entry: ANY_ERROR_CODE };
  return undefined;
}

/** How much the troubleshooting guide holds, counted from it: shown on the landing page. */
export function guideCounts(): { faults: number; machines: number; steps: number } {
  const entries = Object.entries(GUIDE);
  return {
    faults: entries.length,
    machines: new Set(entries.map(([key]) => key.split(':')[0])).size,
    // Every check-and-fix step, plus the one question that narrows each fault down.
    steps: entries.reduce((n, [, entry]) => n + entry.causes.length + 1, 0),
  };
}

/** The machines whose guide names this part as a cause ("magnetron" → microwave). */
export function machinesWithPart(part: string): string[] {
  const out = new Set<string>();
  for (const [key, entry] of Object.entries(GUIDE)) if (entry.causes.some((c) => c.part === part)) out.add(key.split(':')[0]);
  return [...out];
}
