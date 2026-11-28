import type { PartDef } from '../types';

/**
 * Parts, with the spellings and mispronunciations technicians really use
 * ("phuse", "kapasitor", "kampressor", "high woltage diode").
 *
 * "megnetron" is deliberately NOT listed: the first time someone says it the
 * app asks "Magnetron bola?" and, after "yes", the shop's own list remembers it.
 */
export const parts: PartDef[] = [
  {
    id: 'hv_diode',
    label: { hinglish: 'HV diode', hi: 'HV डायोड', en: 'HV diode', sayHi: 'एच वी डायोड', sayEn: 'H V diode' },
    gender: 'm',
    words: [
      'hv diode', 'h v diode', 'h.v diode', 'high voltage diode', 'high woltage diode', 'diode',
      'dayod', 'daiod', 'diod', 'hv dayod', 'डायोड', 'एचवी डायोड', 'एच वी डायोड',
      'हाई वोल्टेज डायोड', 'ડાયોડ', 'એચવી ડાયોડ',
    ],
  },
  {
    id: 'magnetron',
    label: { hinglish: 'magnetron', hi: 'मैग्नेट्रॉन', en: 'magnetron' },
    gender: 'm',
    words: ['magnetron', 'मैग्नेट्रॉन', 'मैग्नेट्रोन', 'मैगनेट्रॉन'],
  },
  {
    id: 'hv_capacitor',
    label: { hinglish: 'HV capacitor', hi: 'HV कैपेसिटर', en: 'HV capacitor', sayHi: 'एच वी कैपेसिटर', sayEn: 'H V capacitor' },
    gender: 'm',
    words: [
      'hv capacitor', 'h v capacitor', 'h.v capacitor', 'high voltage capacitor',
      'high woltage capacitor', 'hv kapasitor', 'hv condenser', 'एचवी कैपेसिटर',
      'एच वी कैपेसिटर', 'हाई वोल्टेज कैपेसिटर', 'એચવી કેપેસિટર',
    ],
  },
  {
    id: 'capacitor',
    label: { hinglish: 'capacitor', hi: 'कैपेसिटर', en: 'capacitor' },
    gender: 'm',
    words: [
      'capacitor', 'kapasitor', 'kapeciter', 'kepesitor', 'capaciter', 'condenser', 'kandensar',
      'run capacitor', 'कैपेसिटर', 'कपैसिटर', 'कंडेंसर', 'કેપેસિટર', 'કન્ડેન્સર',
    ],
  },
  {
    id: 'hv_fuse',
    label: { hinglish: 'HV fuse', hi: 'HV फ़्यूज़', en: 'HV fuse', sayHi: 'एच वी फ़्यूज़', sayEn: 'H V fuse' },
    gender: 'm',
    words: [
      'hv fuse', 'h v fuse', 'h.v fuse', 'high voltage fuse', 'high woltage fuse', 'hv phuse',
      'एचवी फ्यूज', 'एच वी फ्यूज', 'हाई वोल्टेज फ्यूज',
    ],
  },
  {
    id: 'fuse',
    label: { hinglish: 'fuse', hi: 'फ़्यूज़', en: 'fuse' },
    gender: 'm',
    words: ['fuse', 'phuse', 'fyuj', 'fuj', 'fyuz', 'fuze', 'main fuse', 'फ्यूज', 'फ़्यूज़', 'फ्यूज़', 'ફ્યુઝ'],
  },
  {
    id: 'hv_transformer',
    label: { hinglish: 'HV transformer', hi: 'HV ट्रांसफ़ॉर्मर', en: 'HV transformer', sayHi: 'एच वी ट्रांसफ़ॉर्मर', sayEn: 'H V transformer' },
    gender: 'm',
    words: [
      'hv transformer', 'h v transformer', 'high voltage transformer', 'transformer',
      'transfarmar', 'ट्रांसफार्मर', 'ट्रांसफॉर्मर', 'ટ્રાન્સફોર્મર',
    ],
  },
  {
    id: 'mica_sheet',
    label: { hinglish: 'mica sheet', hi: 'माइका शीट', en: 'mica sheet' },
    gender: 'f',
    words: [
      'mica sheet', 'mica', 'maika sheet', 'mika sheet', 'mica plate', 'waveguide cover',
      'waveguide', 'abrak', 'माइका शीट', 'माइका', 'अभ्रक', 'માઇકા શીટ',
    ],
  },
  {
    id: 'door_switch',
    label: { hinglish: 'door switch', hi: 'डोर स्विच', en: 'door switch' },
    gender: 'm',
    words: ['door switch', 'micro switch', 'interlock switch', 'interlock', 'डोर स्विच', 'माइक्रो स्विच'],
  },
  {
    id: 'turntable_motor',
    label: { hinglish: 'plate motor', hi: 'प्लेट मोटर', en: 'turntable motor' },
    gender: 'f',
    words: ['turntable motor', 'plate motor', 'plate ki motor', 'synchronous motor', 'प्लेट मोटर', 'प्लेट की मोटर'],
  },
  {
    id: 'pcb',
    label: { hinglish: 'PCB', hi: 'PCB', en: 'PCB', sayHi: 'पी सी बी', sayEn: 'P C B' },
    gender: 'm',
    words: ['pcb', 'p c b', 'p.c.b', 'circuit board', 'control board', 'main board', 'board', 'card', 'पीसीबी', 'पी सी बी', 'बोर्ड', 'પીસીબી'],
  },
  {
    id: 'thermostat',
    label: { hinglish: 'thermostat', hi: 'थर्मोस्टेट', en: 'thermostat' },
    gender: 'm',
    words: ['thermostat', 'tharmostat', 'thermostate', 'tharmostate', 'थर्मोस्टेट', 'थर्मोस्टैट', 'થર્મોસ્ટેટ'],
  },
  {
    id: 'compressor',
    label: { hinglish: 'compressor', hi: 'कंप्रेसर', en: 'compressor' },
    gender: 'm',
    words: ['compressor', 'kampressor', 'kompressor', 'compresser', 'कंप्रेसर', 'कम्प्रेसर', 'કમ્પ્રેસર'],
  },
  {
    id: 'relay',
    label: { hinglish: 'relay', hi: 'रिले', en: 'relay' },
    gender: 'm',
    words: ['relay', 'rile', 'riley', 'compressor relay', 'olp', 'overload', 'रिले', 'रीले', 'રિલે'],
  },
  {
    id: 'gas',
    label: { hinglish: 'gas', hi: 'गैस', en: 'gas' },
    gender: 'f',
    words: ['gas', 'gais', 'refrigerant', 'गैस', 'ગેસ'],
  },
  {
    id: 'fan_motor',
    label: { hinglish: 'fan motor', hi: 'फ़ैन मोटर', en: 'fan motor' },
    gender: 'f',
    words: ['fan motor', 'fan ki motor', 'blower motor', 'blower', 'फैन मोटर', 'फैन की मोटर'],
  },
  {
    id: 'motor',
    label: { hinglish: 'motor', hi: 'मोटर', en: 'motor' },
    gender: 'f',
    words: ['motor', 'motar', 'मोटर', 'મોટર'],
  },
  {
    id: 'drain_pump',
    label: { hinglish: 'drain pump', hi: 'ड्रेन पंप', en: 'drain pump' },
    gender: 'm',
    words: ['drain pump', 'drain motor', 'drain pamp', 'ड्रेन पंप', 'ड्रेन मोटर', 'ડ્રેન પંપ'],
  },
  {
    id: 'pump',
    label: { hinglish: 'pump', hi: 'पंप', en: 'pump' },
    gender: 'm',
    words: ['pump', 'pamp', 'booster pump', 'water pump', 'पंप', 'पम्प', 'પંપ'],
  },
  {
    id: 'drain_pipe',
    label: { hinglish: 'drain pipe', hi: 'ड्रेन पाइप', en: 'drain pipe' },
    gender: 'm',
    words: ['drain pipe', 'drain line', 'pipe', 'paip', 'nali', 'ड्रेन पाइप', 'पाइप', 'नाली', 'ડ્રેન પાઇપ', 'પાઇપ'],
  },
  {
    id: 'belt',
    label: { hinglish: 'belt', hi: 'बेल्ट', en: 'belt' },
    gender: 'f',
    words: ['belt', 'v belt', 'बेल्ट', 'બેલ્ટ'],
  },
  {
    id: 'inlet_valve',
    label: { hinglish: 'inlet valve', hi: 'इनलेट वाल्व', en: 'inlet valve' },
    gender: 'm',
    words: ['inlet valve', 'valve', 'solenoid valve', 'solenoid', 'वाल्व', 'इनलेट वाल्व', 'વાલ્વ'],
  },
  {
    id: 'filter',
    label: { hinglish: 'filter', hi: 'फ़िल्टर', en: 'filter' },
    gender: 'm',
    words: ['filter', 'filtar', 'sediment filter', 'carbon filter', 'air filter', 'फिल्टर', 'फ़िल्टर', 'ફિલ્ટર'],
  },
  {
    id: 'membrane',
    label: { hinglish: 'membrane', hi: 'मेम्ब्रेन', en: 'membrane' },
    gender: 'f',
    words: ['membrane', 'ro membrane', 'membren', 'membrain', 'मेम्ब्रेन', 'मेंब्रेन', 'મેમ્બ્રેન'],
  },
  {
    id: 'adapter',
    label: { hinglish: 'adapter', hi: 'एडाप्टर', en: 'adapter' },
    gender: 'm',
    words: ['adapter', 'adaptor', 'smps', 'power supply', 'एडाप्टर', 'अडैप्टर', 'એડેપ્ટર'],
  },
  {
    id: 'heating_element',
    label: { hinglish: 'heating element', hi: 'हीटिंग एलिमेंट', en: 'heating element' },
    gender: 'm',
    words: ['heating element', 'element', 'heating coil', 'heating rod', 'हीटिंग एलिमेंट', 'एलिमेंट', 'એલિમેન્ટ'],
  },
  {
    id: 'bearing',
    label: { hinglish: 'bearing', hi: 'बेयरिंग', en: 'bearing' },
    gender: 'f',
    words: ['bearing', 'bering', 'बेयरिंग', 'बैरिंग', 'બેરિંગ'],
  },
  {
    id: 'carbon_brush',
    label: { hinglish: 'carbon brush', hi: 'कार्बन ब्रश', en: 'carbon brush' },
    gender: 'm',
    words: ['carbon brush', 'carbon', 'कार्बन ब्रश', 'कार्बन'],
  },
  {
    id: 'regulator',
    label: { hinglish: 'regulator', hi: 'रेगुलेटर', en: 'regulator' },
    gender: 'm',
    words: ['regulator', 'regulater', 'रेगुलेटर', 'રેગ્યુલેટર'],
  },
  {
    id: 'winding',
    label: { hinglish: 'winding', hi: 'वाइंडिंग', en: 'winding' },
    gender: 'f',
    words: ['winding', 'rewinding', 'वाइंडिंग', 'वाइन्डिंग', 'વાઇન્ડિંગ'],
  },
  {
    id: 'gasket',
    label: { hinglish: 'gasket', hi: 'गैस्केट', en: 'door gasket' },
    gender: 'f',
    words: ['gasket', 'door gasket', 'door rubber', 'gaskit', 'गैस्केट', 'गास्केट'],
  },
  {
    id: 'timer',
    label: { hinglish: 'timer', hi: 'टाइमर', en: 'timer' },
    gender: 'm',
    words: ['timer', 'टाइमर', 'ટાઇમર'],
  },
  {
    id: 'sensor',
    label: { hinglish: 'sensor', hi: 'सेंसर', en: 'sensor' },
    gender: 'm',
    words: ['sensor', 'sensar', 'सेंसर', 'સેન્સર'],
  },
  {
    id: 'backlight',
    label: { hinglish: 'backlight', hi: 'बैकलाइट', en: 'backlight' },
    gender: 'f',
    words: ['backlight', 'back light', 'led strip', 'बैकलाइट', 'बैक लाइट'],
  },
  {
    id: 'stabilizer',
    label: { hinglish: 'stabilizer', hi: 'स्टेबलाइज़र', en: 'stabilizer' },
    gender: 'm',
    words: ['stabilizer', 'stabiliser', 'stablizer', 'स्टेबलाइजर', 'स्टेबलाइज़र', 'સ્ટેબિલાઇઝર'],
  },
  {
    id: 'wire',
    label: { hinglish: 'wire', hi: 'तार', en: 'wire' },
    gender: 'm',
    words: ['wire', 'wiring', 'taar', 'cable', 'power cord', 'वायर', 'तार', 'केबल', 'વાયર'],
  },
  {
    id: 'switch',
    label: { hinglish: 'switch', hi: 'स्विच', en: 'switch' },
    gender: 'm',
    words: ['switch', 'swich', 'स्विच', 'સ્વિચ'],
  },
  {
    id: 'cooling_pad',
    label: { hinglish: 'cooling pad', hi: 'कूलिंग पैड', en: 'cooling pad' },
    gender: 'm',
    words: ['cooling pad', 'honeycomb pad', 'pad', 'ghaas', 'कूलिंग पैड', 'पैड'],
  },
  {
    id: 'coupler',
    label: { hinglish: 'coupler', hi: 'कपलर', en: 'coupler' },
    gender: 'm',
    words: ['coupler', 'jar coupler', 'cuplar', 'कपलर'],
  },
  {
    id: 'service',
    label: { hinglish: 'service', hi: 'सर्विस', en: 'service' },
    gender: 'f',
    words: ['service', 'servicing', 'general service', 'सर्विस', 'सर्विसिंग', 'સર્વિસ'],
  },
];
