import type { PartDef } from '../types';

/**
 * Parts, with the spellings and mispronunciations technicians really use
 * ("phuse", "kapasitor", "kampressor", "high woltage diode"), in every script
 * the app hears: Devanagari (Hindi, Marathi), Gujarati and Kannada.
 *
 * "megnetron" is deliberately NOT listed: the first time someone says it the
 * app asks "Magnetron bola?" and, after "yes", the shop's own list remembers it.
 */
/** "HV", "h v", "high woltage", "एचवी"… in front of a part name, in any script mix (and "HP", as speech mishears it). */
const HV = [
  'hv', 'h v', 'h.v', 'high voltage', 'high woltage', 'hi voltage', 'एचवी', 'एच वी', 'हाई वोल्टेज', 'એચવી',
  // Speech engines often hear "HV" as "HP", "HB" or "HD"; before a high-voltage part it can only be HV.
  'hp', 'h p', 'hb', 'hd', 'h d', 'एचपी', 'एच पी', 'एचडी',
  'एचव्ही', 'एच व्ही', 'हाय व्होल्टेज', 'ಎಚ್‌ವಿ', 'ಎಚ್ ವಿ', 'ಹೆಚ್‌ವಿ', 'ಹೆಚ್ ವಿ', 'ಹೈ ವೋಲ್ಟೇಜ್',
];
const hv = (names: string[]): string[] => HV.flatMap((prefix) => names.map((name) => `${prefix} ${name}`));

const DIODE = ['diode', 'dayod', 'daiod', 'diod', 'डायोड', 'ડાયોડ', 'ಡಯೋಡ್', 'ಡೈಯೋಡ್', 'ಡಯೋಡು'];
const CAPACITOR = [
  'capacitor', 'kapasitor', 'kapeciter', 'kepesitor', 'capaciter', 'condenser', 'kandensar', 'कैपेसिटर',
  'कपैसिटर', 'कंडेंसर', 'કેપેસિટર', 'કન્ડેન્સર', 'कॅपॅसिटर', 'कपॅसिटर', 'ಕೆಪಾಸಿಟರ್', 'ಕ್ಯಾಪಾಸಿಟರ್', 'ಕಂಡೆನ್ಸರ್',
];
const FUSE = ['fuse', 'phuse', 'fyuj', 'fuj', 'fyuz', 'fuze', 'फ्यूज', 'फ़्यूज़', 'फ्यूज़', 'ફ્યુઝ', 'फ्युज', 'फ्यूझ', 'ಫ್ಯೂಸ್', 'ಫ್ಯೂಜ್'];
const TRANSFORMER = ['transformer', 'transfarmar', 'ट्रांसफार्मर', 'ट्रांसफॉर्मर', 'ટ્રાન્સફોર્મર', 'ट्रान्सफॉर्मर', 'ಟ್ರಾನ್ಸ್‌ಫಾರ್ಮರ್', 'ಟ್ರಾನ್ಸ್ಫಾರ್ಮರ್'];

export const parts: PartDef[] = [
  {
    id: 'hv_diode',
    label: { hinglish: 'HV diode', hi: 'HV डायोड', en: 'HV diode', sayHi: 'एच वी डायोड', sayEn: 'H V diode' },
    gender: 'm',
    // With "HV" in front, what a recogniser hears as "diet" or "died" can only be the diode.
    words: [...DIODE, ...hv(DIODE), ...hv(['diet', 'died', 'dyed'])],
  },
  {
    id: 'magnetron',
    label: { hinglish: 'magnetron', hi: 'मैग्नेट्रॉन', en: 'magnetron' },
    gender: 'm',
    words: [
      'magnetron', 'मैग्नेट्रॉन', 'मैग्नेट्रोन', 'मैगनेट्रॉन',
      // Not the Marathi "मॅग्नेट्रॉन": it reads "megnetron", the word the app asks about once.
      'ಮ್ಯಾಗ್ನೆಟ್ರಾನ್', 'ಮ್ಯಾಗ್ನೆಟ್ರೋನ್',
    ],
  },
  {
    id: 'hv_capacitor',
    label: { hinglish: 'HV capacitor', hi: 'HV कैपेसिटर', en: 'HV capacitor', sayHi: 'एच वी कैपेसिटर', sayEn: 'H V capacitor' },
    gender: 'm',
    words: hv(CAPACITOR),
  },
  {
    id: 'capacitor',
    label: { hinglish: 'capacitor', hi: 'कैपेसिटर', en: 'capacitor' },
    gender: 'm',
    words: [...CAPACITOR, 'run capacitor'],
  },
  {
    id: 'hv_fuse',
    label: { hinglish: 'HV fuse', hi: 'HV फ़्यूज़', en: 'HV fuse', sayHi: 'एच वी फ़्यूज़', sayEn: 'H V fuse' },
    gender: 'm',
    words: hv(FUSE),
  },
  {
    id: 'fuse',
    label: { hinglish: 'fuse', hi: 'फ़्यूज़', en: 'fuse' },
    gender: 'm',
    words: [...FUSE, 'main fuse'],
  },
  {
    id: 'hv_transformer',
    label: { hinglish: 'HV transformer', hi: 'HV ट्रांसफ़ॉर्मर', en: 'HV transformer', sayHi: 'एच वी ट्रांसफ़ॉर्मर', sayEn: 'H V transformer' },
    gender: 'm',
    words: [...TRANSFORMER, ...hv(TRANSFORMER)],
  },
  {
    id: 'mica_sheet',
    label: { hinglish: 'mica sheet', hi: 'माइका शीट', en: 'mica sheet' },
    gender: 'f',
    words: [
      'mica sheet', 'mica', 'maika sheet', 'mika sheet', 'mica plate', 'waveguide cover',
      'waveguide', 'abrak', 'माइका शीट', 'माइका', 'अभ्रक', 'માઇકા શીટ',
      'मायका शीट', 'मायका', 'ಮೈಕಾ ಶೀಟ್', 'ಮೈಕಾ',
    ],
  },
  {
    id: 'door_switch',
    label: { hinglish: 'door switch', hi: 'डोर स्विच', en: 'door switch' },
    gender: 'm',
    words: [
      'door switch', 'micro switch', 'interlock switch', 'interlock', 'डोर स्विच', 'माइक्रो स्विच',
      'डोअर स्विच', 'ಡೋರ್ ಸ್ವಿಚ್',
    ],
  },
  {
    id: 'turntable_motor',
    label: { hinglish: 'plate motor', hi: 'प्लेट मोटर', en: 'turntable motor' },
    gender: 'f',
    words: [
      'turntable motor', 'plate motor', 'plate ki motor', 'synchronous motor', 'प्लेट मोटर', 'प्लेट की मोटर',
      'प्लेट मोटार', 'प्लेटची मोटर', 'ಪ್ಲೇಟ್ ಮೋಟರ್', 'ಪ್ಲೇಟ್ ಮೋಟಾರ್',
    ],
  },
  {
    id: 'pcb',
    label: { hinglish: 'PCB', hi: 'PCB', en: 'PCB', sayHi: 'पी सी बी', sayEn: 'P C B' },
    gender: 'm',
    words: [
      'pcb', 'p c b', 'p.c.b', 'circuit board', 'control board', 'main board', 'board', 'card', 'पीसीबी', 'पी सी बी', 'बोर्ड', 'પીસીબી',
      'ಪಿಸಿಬಿ', 'ಬೋರ್ಡ್',
    ],
  },
  {
    id: 'thermostat',
    label: { hinglish: 'thermostat', hi: 'थर्मोस्टेट', en: 'thermostat' },
    gender: 'm',
    words: [
      'thermostat', 'tharmostat', 'thermostate', 'tharmostate', 'थर्मोस्टेट', 'थर्मोस्टैट', 'થર્મોસ્ટેટ',
      'थर्मोस्टॅट', 'ಥರ್ಮೋಸ್ಟಾಟ್',
    ],
  },
  {
    id: 'compressor',
    label: { hinglish: 'compressor', hi: 'कंप्रेसर', en: 'compressor' },
    gender: 'm',
    words: [
      'compressor', 'kampressor', 'kompressor', 'compresser', 'कंप्रेसर', 'कम्प्रेसर', 'કમ્પ્રેસર',
      'कॉम्प्रेसर', 'ಕಂಪ್ರೆಸರ್', 'ಕಂಪ್ರೆಸ್ಸರ್',
    ],
  },
  {
    id: 'relay',
    label: { hinglish: 'relay', hi: 'रिले', en: 'relay' },
    gender: 'm',
    words: [
      'relay', 'rile', 'riley', 'compressor relay', 'olp', 'overload', 'रिले', 'रीले', 'રિલે',
      'ರಿಲೇ',
    ],
  },
  {
    id: 'gas',
    label: { hinglish: 'gas', hi: 'गैस', en: 'gas' },
    gender: 'f',
    words: [
      'gas', 'gais', 'refrigerant', 'गैस', 'ગેસ',
      'गॅस', 'ಗ್ಯಾಸ್',
    ],
  },
  {
    id: 'fan_motor',
    label: { hinglish: 'fan motor', hi: 'फ़ैन मोटर', en: 'fan motor' },
    gender: 'f',
    words: [
      'fan motor', 'fan ki motor', 'blower motor', 'blower', 'फैन मोटर', 'फैन की मोटर',
      'फॅन मोटर', 'ಫ್ಯಾನ್ ಮೋಟರ್', 'ಫ್ಯಾನ್ ಮೋಟಾರ್',
    ],
  },
  {
    id: 'motor',
    label: { hinglish: 'motor', hi: 'मोटर', en: 'motor' },
    gender: 'f',
    words: [
      'motor', 'motar', 'मोटर', 'મોટર',
      'मोटार', 'ಮೋಟರ್', 'ಮೋಟಾರ್',
    ],
  },
  {
    id: 'drain_pump',
    label: { hinglish: 'drain pump', hi: 'ड्रेन पंप', en: 'drain pump' },
    gender: 'm',
    words: [
      'drain pump', 'drain motor', 'drain pamp', 'ड्रेन पंप', 'ड्रेन मोटर', 'ડ્રેન પંપ',
      'ಡ್ರೈನ್ ಪಂಪ್', 'ಡ್ರೈನ್ ಮೋಟರ್',
    ],
  },
  {
    id: 'pump',
    label: { hinglish: 'pump', hi: 'पंप', en: 'pump' },
    gender: 'm',
    words: [
      'pump', 'pamp', 'booster pump', 'water pump', 'पंप', 'पम्प', 'પંપ',
      'ಪಂಪ್',
    ],
  },
  {
    id: 'drain_pipe',
    label: { hinglish: 'drain pipe', hi: 'ड्रेन पाइप', en: 'drain pipe' },
    gender: 'm',
    words: [
      'drain pipe', 'drain line', 'pipe', 'paip', 'nali', 'ड्रेन पाइप', 'पाइप', 'नाली', 'ડ્રેન પાઇપ', 'પાઇપ',
      'पाईप', 'ड्रेन पाईप', 'ಡ್ರೈನ್ ಪೈಪ್', 'ಪೈಪ್',
    ],
  },
  {
    id: 'belt',
    label: { hinglish: 'belt', hi: 'बेल्ट', en: 'belt' },
    gender: 'f',
    words: [
      'belt', 'v belt', 'बेल्ट', 'બેલ્ટ',
      'ಬೆಲ್ಟ್',
    ],
  },
  {
    id: 'inlet_valve',
    label: { hinglish: 'inlet valve', hi: 'इनलेट वाल्व', en: 'inlet valve' },
    gender: 'm',
    words: [
      'inlet valve', 'valve', 'solenoid valve', 'solenoid', 'वाल्व', 'इनलेट वाल्व', 'વાલ્વ',
      'व्हॉल्व्ह', 'व्हाल्व', 'इनलेट व्हॉल्व्ह', 'ವಾಲ್ವ್', 'ಇನ್ಲೆಟ್ ವಾಲ್ವ್',
    ],
  },
  {
    id: 'filter',
    label: { hinglish: 'filter', hi: 'फ़िल्टर', en: 'filter' },
    gender: 'm',
    words: [
      'filter', 'filtar', 'sediment filter', 'carbon filter', 'air filter', 'फिल्टर', 'फ़िल्टर', 'ફિલ્ટર',
      'ಫಿಲ್ಟರ್',
    ],
  },
  {
    id: 'membrane',
    label: { hinglish: 'membrane', hi: 'मेम्ब्रेन', en: 'membrane' },
    gender: 'f',
    words: [
      'membrane', 'ro membrane', 'membren', 'membrain', 'मेम्ब्रेन', 'मेंब्रेन', 'મેમ્બ્રેન',
      'ಮೆಂಬ್ರೇನ್',
    ],
  },
  {
    id: 'adapter',
    label: { hinglish: 'adapter', hi: 'एडाप्टर', en: 'adapter' },
    gender: 'm',
    words: [
      'adapter', 'adaptor', 'smps', 'power supply', 'एडाप्टर', 'अडैप्टर', 'એડેપ્ટર',
      'ॲडॉप्टर', 'ಅಡಾಪ್ಟರ್',
    ],
  },
  {
    id: 'heating_element',
    label: { hinglish: 'heating element', hi: 'हीटिंग एलिमेंट', en: 'heating element' },
    gender: 'm',
    words: [
      'heating element', 'element', 'heating coil', 'heating rod', 'हीटिंग एलिमेंट', 'एलिमेंट', 'એલિમેન્ટ',
      'हिटिंग एलिमेंट', 'ಹೀಟಿಂಗ್ ಎಲಿಮೆಂಟ್', 'ಎಲಿಮೆಂಟ್',
    ],
  },
  {
    id: 'bearing',
    label: { hinglish: 'bearing', hi: 'बेयरिंग', en: 'bearing' },
    gender: 'f',
    words: [
      'bearing', 'bering', 'बेयरिंग', 'बैरिंग', 'બેરિંગ',
      'बेअरिंग', 'ಬೇರಿಂಗ್',
    ],
  },
  {
    id: 'carbon_brush',
    label: { hinglish: 'carbon brush', hi: 'कार्बन ब्रश', en: 'carbon brush' },
    gender: 'm',
    words: [
      'carbon brush', 'carbon', 'कार्बन ब्रश', 'कार्बन',
      'ಕಾರ್ಬನ್ ಬ್ರಷ್',
    ],
  },
  {
    id: 'regulator',
    label: { hinglish: 'regulator', hi: 'रेगुलेटर', en: 'regulator' },
    gender: 'm',
    words: [
      'regulator', 'regulater', 'रेगुलेटर', 'રેગ્યુલેટર',
      'रेग्युलेटर', 'ರೆಗ್ಯುಲೇಟರ್',
    ],
  },
  {
    id: 'winding',
    label: { hinglish: 'winding', hi: 'वाइंडिंग', en: 'winding' },
    gender: 'f',
    words: [
      'winding', 'rewinding', 'वाइंडिंग', 'वाइन्डिंग', 'વાઇન્ડિંગ',
      'वायंडिंग', 'ವೈಂಡಿಂಗ್',
    ],
  },
  {
    id: 'gasket',
    label: { hinglish: 'gasket', hi: 'गैस्केट', en: 'door gasket' },
    gender: 'f',
    words: [
      'gasket', 'door gasket', 'door rubber', 'gaskit', 'गैस्केट', 'गास्केट',
      'गॅस्केट', 'ಗ್ಯಾಸ್ಕೆಟ್',
    ],
  },
  {
    id: 'timer',
    label: { hinglish: 'timer', hi: 'टाइमर', en: 'timer' },
    gender: 'm',
    words: [
      'timer', 'टाइमर', 'ટાઇમર',
      'टायमर', 'ಟೈಮರ್',
    ],
  },
  {
    id: 'sensor',
    label: { hinglish: 'sensor', hi: 'सेंसर', en: 'sensor' },
    gender: 'm',
    words: [
      'sensor', 'sensar', 'सेंसर', 'સેન્સર',
      'सेन्सर', 'ಸೆನ್ಸರ್',
    ],
  },
  {
    id: 'backlight',
    label: { hinglish: 'backlight', hi: 'बैकलाइट', en: 'backlight' },
    gender: 'f',
    words: [
      'backlight', 'back light', 'led strip', 'बैकलाइट', 'बैक लाइट',
      'बॅकलाइट', 'ಬ್ಯಾಕ್‌ಲೈಟ್',
    ],
  },
  {
    id: 'stabilizer',
    label: { hinglish: 'stabilizer', hi: 'स्टेबलाइज़र', en: 'stabilizer' },
    gender: 'm',
    words: [
      'stabilizer', 'stabiliser', 'stablizer', 'स्टेबलाइजर', 'स्टेबलाइज़र', 'સ્ટેબિલાઇઝર',
      'स्टॅबिलायझर', 'ಸ್ಟೆಬಿಲೈಸರ್', 'ಸ್ಟೆಬಿಲೈಜರ್',
    ],
  },
  {
    id: 'wire',
    label: { hinglish: 'wire', hi: 'तार', en: 'wire' },
    gender: 'm',
    words: [
      'wire', 'wiring', 'taar', 'cable', 'power cord', 'वायर', 'तार', 'केबल', 'વાયર',
      'ವೈರ್',
    ],
  },
  {
    id: 'switch',
    label: { hinglish: 'switch', hi: 'स्विच', en: 'switch' },
    gender: 'm',
    words: [
      'switch', 'swich', 'स्विच', 'સ્વિચ',
      'ಸ್ವಿಚ್',
    ],
  },
  {
    id: 'cooling_pad',
    label: { hinglish: 'cooling pad', hi: 'कूलिंग पैड', en: 'cooling pad' },
    gender: 'm',
    words: [
      'cooling pad', 'honeycomb pad', 'pad', 'ghaas', 'कूलिंग पैड', 'पैड',
      'ಕೂಲಿಂಗ್ ಪ್ಯಾಡ್',
    ],
  },
  {
    id: 'coupler',
    label: { hinglish: 'coupler', hi: 'कपलर', en: 'coupler' },
    gender: 'm',
    words: [
      'coupler', 'jar coupler', 'cuplar', 'कपलर',
      'ಕಪ್ಲರ್',
    ],
  },
  {
    id: 'service',
    label: { hinglish: 'service', hi: 'सर्विस', en: 'service' },
    gender: 'f',
    words: [
      'service', 'servicing', 'general service', 'सर्विस', 'सर्विसिंग', 'સર્વિસ',
      'सर्व्हिस', 'सर्व्हिसिंग', 'ಸರ್ವೀಸ್', 'ಸರ್ವಿಸ್', 'ಸರ್ವೀಸಿಂಗ್',
    ],
  },
];
