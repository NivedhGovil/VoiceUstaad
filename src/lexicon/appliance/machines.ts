import type { MachineDef } from '../types';

/**
 * Machines an appliance repair shop sees, with every way they are said.
 * Safety warnings are short reminders, never step-by-step procedures.
 */
export const machines: MachineDef[] = [
  {
    id: 'microwave',
    label: { hinglish: 'microwave', hi: 'माइक्रोवेव', en: 'microwave' },
    gender: 'm',
    words: [
      'microwave', 'micro wave', 'microwave oven', 'solo microwave', 'convection microwave',
      'grill microwave', 'oven', 'microwev', 'maikrowev', 'mikrovev', 'micro oven',
      'माइक्रोवेव', 'माइक्रोवेव ओवन', 'सोलो माइक्रोवेव', 'माइक्रो वेव', 'ओवन',
      'માઇક્રોવેવ', 'માઈક્રોવેવ', 'ઓવન',
      'मायक्रोवेव्ह', 'मायक्रोवेव', 'माइक्रोवेव्ह', 'मायक्रोव्हेव', 'मायक्रोवेव्ह ओव्हन', 'ओव्हन',
      'ಮೈಕ್ರೋವೇವ್', 'ಮೈಕ್ರೋವೇವ್ ಓವನ್', 'ಮೈಕ್ರೋ ವೇವ್', 'ಮೈಕ್ರೊವೇವ್', 'ಓವನ್',
    ],
    safety: {
      hinglish: 'Plug nikaalo, capacitor discharge karo.',
      hi: 'प्लग निकालो, कैपेसिटर डिस्चार्ज करो।',
      en: 'Unplug it and discharge the capacitor.',
    },
    trainedOnly: true,
    symptoms: [
      'not_heating', 'display_off', 'no_power', 'sparking', 'plate_not_rotating', 'noise',
      'light_off', 'buttons_not_working', 'burning_smell', 'door_fault',
    ],
    clarify: {
      question: {
        hinglish: 'Display band hai, ya light chalu hai par garam nahi ho raha?',
        hi: 'डिस्प्ले बंद है, या लाइट चालू है पर गरम नहीं हो रहा?',
        en: "Is the display off, or is the light on but it's not heating?",
      },
      options: [
        {
          label: { hinglish: 'Display band hai', hi: 'डिस्प्ले बंद है', en: 'Display is off' },
          symptoms: ['display_off'],
        },
        {
          label: {
            hinglish: 'Light chalu, garam nahi',
            hi: 'लाइट चालू, गरम नहीं',
            en: 'Light on, not heating',
          },
          symptoms: ['light_on', 'not_heating'],
        },
      ],
    },
  },
  {
    id: 'ac',
    label: { hinglish: 'AC', hi: 'AC', en: 'AC', sayHi: 'ए सी', sayEn: 'A C' },
    gender: 'm',
    words: [
      'ac', 'a c', 'a.c', 'air conditioner', 'aircon', 'split ac', 'window ac', 'inverter ac',
      // As different accents say the letters: "e si", "eyesee", "ae see".
      'e si', 'esi', 'eyesee', 'aysee', 'ae see',
      'air condition', 'एसी', 'ए सी', 'एयर कंडीशनर', 'स्प्लिट एसी', 'विंडो एसी', 'એસી', 'એ સી',
      'एअर कंडिशनर', 'एसी मशीन', 'ಎಸಿ', 'ಏಸಿ', 'ಎ ಸಿ', 'ಏರ್ ಕಂಡಿಷನರ್', 'ಸ್ಪ್ಲಿಟ್ ಎಸಿ',
    ],
    safety: {
      hinglish: 'Main switch band karo, capacitor discharge karo.',
      hi: 'मेन स्विच बंद करो, कैपेसिटर डिस्चार्ज करो।',
      en: 'Switch off the mains and discharge the capacitor.',
    },
    trainedOnly: true,
    symptoms: [
      'not_cooling', 'water_leak', 'no_power', 'noise', 'ice_forming', 'auto_off',
      'remote_not_working', 'trips_mcb', 'burning_smell', 'error_code',
    ],
    clarify: {
      question: {
        hinglish: 'Bilkul band hai, ya chal raha hai par thanda nahi kar raha?',
        hi: 'बिल्कुल बंद है, या चल रहा है पर ठंडा नहीं कर रहा?',
        en: "Is it completely dead, or running but not cooling?",
      },
      options: [
        { label: { hinglish: 'Bilkul band hai', hi: 'बिल्कुल बंद है', en: 'Completely dead' }, symptoms: ['no_power'] },
        { label: { hinglish: 'Thanda nahi kar raha', hi: 'ठंडा नहीं कर रहा', en: 'Not cooling' }, symptoms: ['not_cooling'] },
      ],
    },
  },
  {
    id: 'fridge',
    label: { hinglish: 'fridge', hi: 'फ़्रिज', en: 'fridge' },
    gender: 'm',
    words: [
      'fridge', 'refrigerator', 'frij', 'freez', 'freeze', 'freezer', 'double door fridge',
      'single door fridge', 'फ्रिज', 'फ़्रिज', 'रेफ्रिजरेटर', 'फ्रीज', 'फ्रीज़र', 'ફ્રિજ', 'ફ્રીજ',
      'फ्रीझ', 'ಫ್ರಿಜ್', 'ಫ್ರಿಡ್ಜ್', 'ಫ್ರಿಜ್ಜು', 'ರೆಫ್ರಿಜರೇಟರ್', 'ಫ್ರೀಜರ್',
    ],
    safety: {
      hinglish: 'Plug nikaalo.',
      hi: 'प्लग निकालो।',
      en: 'Unplug it first.',
    },
    symptoms: ['not_cooling', 'ice_forming', 'water_leak', 'noise', 'no_power', 'light_off', 'auto_off', 'error_code', 'door_fault'],
    clarify: {
      question: {
        hinglish: 'Bilkul band hai, ya chal raha hai par thanda nahi kar raha?',
        hi: 'बिल्कुल बंद है, या चल रहा है पर ठंडा नहीं कर रहा?',
        en: 'Is it completely dead, or running but not cooling?',
      },
      options: [
        { label: { hinglish: 'Bilkul band hai', hi: 'बिल्कुल बंद है', en: 'Completely dead' }, symptoms: ['no_power'] },
        { label: { hinglish: 'Thanda nahi kar raha', hi: 'ठंडा नहीं कर रहा', en: 'Not cooling' }, symptoms: ['not_cooling'] },
      ],
    },
  },
  {
    id: 'washing_machine',
    label: { hinglish: 'washing machine', hi: 'वॉशिंग मशीन', en: 'washing machine' },
    gender: 'f',
    words: [
      'washing machine', 'washing', 'washer', 'kapde dhone ki machine', 'wosing masin',
      'washing masin', 'vasing masin', 'washing mashin', 'front load', 'top load',
      'semi automatic', 'fully automatic', 'वॉशिंग मशीन', 'वाशिंग मशीन', 'वॉशिंग', 'वाशिंग',
      'વોશિંગ મશીન', 'વૉશિંગ મશીન',
      'वॉशिंग मशिन', 'ವಾಷಿಂಗ್ ಮೆಷಿನ್', 'ವಾಷಿಂಗ್ ಮಷೀನ್', 'ವಾಷಿಂಗ್ ಮಷಿನ್', 'ವಾಶಿಂಗ್ ಮೆಷಿನ್', 'ವಾಷಿಂಗ್',
      'washing mashin', 'vashing meshin',
    ],
    safety: {
      hinglish: 'Plug nikaalo, paani ka nal band karo.',
      hi: 'प्लग निकालो, पानी का नल बंद करो।',
      en: 'Unplug it and close the water tap.',
    },
    symptoms: ['not_draining', 'not_spinning', 'water_leak', 'noise', 'vibration', 'no_power', 'no_water', 'error_code', 'door_fault'],
    clarify: {
      question: {
        hinglish: 'Paani nahi nikal raha, ya drum nahi ghoom raha?',
        hi: 'पानी नहीं निकल रहा, या ड्रम नहीं घूम रहा?',
        en: 'Is it not draining, or is the drum not spinning?',
      },
      options: [
        { label: { hinglish: 'Paani nahi nikal raha', hi: 'पानी नहीं निकल रहा', en: 'Not draining' }, symptoms: ['not_draining'] },
        { label: { hinglish: 'Drum nahi ghoom raha', hi: 'ड्रम नहीं घूम रहा', en: 'Not spinning' }, symptoms: ['not_spinning'] },
      ],
    },
  },
  {
    id: 'ro',
    label: { hinglish: 'RO', hi: 'RO', en: 'RO purifier', sayHi: 'आर ओ', sayEn: 'R O' },
    gender: 'm',
    words: [
      'ro', 'r o', 'r.o', 'water purifier', 'purifier', 'ro purifier', 'water filter machine',
      'आरओ', 'आर ओ', 'वाटर प्यूरीफायर', 'प्यूरीफायर', 'આરઓ', 'આર ઓ',
      'वॉटर प्युरिफायर', 'प्युरिफायर', 'ಆರ್‌ಓ', 'ಆರ್ ಓ', 'ಆರ್ಒ', 'ವಾಟರ್ ಪ್ಯೂರಿಫೈಯರ್', 'ಪ್ಯೂರಿಫೈಯರ್',
    ],
    safety: {
      hinglish: 'Plug nikaalo, paani ki supply band karo.',
      hi: 'प्लग निकालो, पानी की सप्लाई बंद करो।',
      en: 'Unplug it and shut the water supply.',
    },
    symptoms: ['low_flow', 'no_water', 'water_leak', 'bad_taste', 'noise', 'no_power'],
    clarify: {
      question: {
        hinglish: 'Paani bilkul nahi aa raha, ya kam aa raha hai?',
        hi: 'पानी बिल्कुल नहीं आ रहा, या कम आ रहा है?',
        en: 'Is no water coming at all, or is the flow low?',
      },
      options: [
        { label: { hinglish: 'Paani nahi aa raha', hi: 'पानी नहीं आ रहा', en: 'No water' }, symptoms: ['no_water'] },
        { label: { hinglish: 'Paani kam aa raha hai', hi: 'पानी कम आ रहा है', en: 'Low flow' }, symptoms: ['low_flow'] },
      ],
    },
  },
  {
    id: 'tv',
    label: { hinglish: 'TV', hi: 'TV', en: 'TV', sayHi: 'टी वी', sayEn: 'T V' },
    gender: 'm',
    words: [
      'tv', 't v', 't.v', 'television', 'led tv', 'lcd tv', 'smart tv', 'टीवी', 'टी वी',
      // As different accents say the letters: "teevee", "tivi", "tibi" (b for v, as in Bengali and Odia).
      'teevee', 'tee vee', 'tivi', 'tibi', 'tebhi',
      'टेलीविजन', 'टेलीविज़न', 'ટીવી', 'ટી વી',
      'टीव्ही', 'टी व्ही', 'टिव्ही', 'ಟಿವಿ', 'ಟೀವಿ', 'ಟಿ ವಿ', 'ಟೆಲಿವಿಷನ್',
    ],
    safety: {
      hinglish: 'Plug nikaalo, panel ke andar high voltage hota hai.',
      hi: 'प्लग निकालो, पैनल के अंदर हाई वोल्टेज होता है।',
      en: 'Unplug it. There is high voltage inside the panel.',
    },
    trainedOnly: true,
    symptoms: ['no_picture', 'no_sound', 'no_power', 'remote_not_working', 'auto_off'],
    clarify: {
      question: {
        hinglish: 'Bilkul band hai, ya awaaz hai par picture nahi?',
        hi: 'बिल्कुल बंद है, या आवाज़ है पर पिक्चर नहीं?',
        en: 'Is it completely dead, or is there sound but no picture?',
      },
      options: [
        { label: { hinglish: 'Bilkul band hai', hi: 'बिल्कुल बंद है', en: 'Completely dead' }, symptoms: ['no_power'] },
        { label: { hinglish: 'Picture nahi aa rahi', hi: 'पिक्चर नहीं आ रही', en: 'No picture' }, symptoms: ['no_picture'] },
      ],
    },
  },
  {
    id: 'geyser',
    label: { hinglish: 'geyser', hi: 'गीज़र', en: 'geyser' },
    gender: 'm',
    words: [
      'geyser', 'geezer', 'gijar', 'gizer', 'geaser', 'water heater', 'गीजर', 'गीज़र',
      'वाटर हीटर', 'ગીઝર', 'ગીજર',
      'गिझर', 'गीझर', 'ಗೀಸರ್', 'ಗೀಜರ್', 'ವಾಟರ್ ಹೀಟರ್',
    ],
    safety: {
      hinglish: 'Main switch band karo, paani thanda hone do.',
      hi: 'मेन स्विच बंद करो, पानी ठंडा होने दो।',
      en: 'Switch off the mains and let the water cool.',
    },
    trainedOnly: true,
    symptoms: ['not_heating', 'water_leak', 'trips_mcb', 'shock', 'no_power', 'noise'],
    clarify: {
      question: {
        hinglish: 'Paani garam nahi ho raha, ya paani leak ho raha hai?',
        hi: 'पानी गरम नहीं हो रहा, या पानी लीक हो रहा है?',
        en: 'Is the water not heating, or is it leaking?',
      },
      options: [
        { label: { hinglish: 'Garam nahi ho raha', hi: 'गरम नहीं हो रहा', en: 'Not heating' }, symptoms: ['not_heating'] },
        { label: { hinglish: 'Paani leak ho raha hai', hi: 'पानी लीक हो रहा है', en: 'Leaking' }, symptoms: ['water_leak'] },
      ],
    },
  },
  {
    id: 'fan',
    label: { hinglish: 'fan', hi: 'पंखा', en: 'fan' },
    gender: 'm',
    // The Gujarati "pankho" is deliberately not built in: the shop teaches it
    // with "Naya shabd: pankho matlab fan".
    words: [
      'fan', 'ceiling fan', 'table fan', 'pankha', 'exhaust fan', 'pedestal fan',
      'फैन', 'फ़ैन', 'पंखा', 'सीलिंग फैन',
      'फॅन', 'सिलिंग फॅन', 'ಫ್ಯಾನ್', 'ಫ್ಯಾನು', 'ಸೀಲಿಂಗ್ ಫ್ಯಾನ್', 'ಟೇಬಲ್ ಫ್ಯಾನ್',
    ],
    safety: {
      hinglish: 'Main switch band karo.',
      hi: 'मेन स्विच बंद करो।',
      en: 'Switch off the mains first.',
    },
    symptoms: ['slow_speed', 'not_rotating', 'noise', 'no_power', 'burning_smell', 'vibration'],
    clarify: {
      question: {
        hinglish: 'Bilkul nahi ghoom raha, ya dheere chal raha hai?',
        hi: 'बिल्कुल नहीं घूम रहा, या धीरे चल रहा है?',
        en: 'Is it not turning at all, or running slow?',
      },
      options: [
        { label: { hinglish: 'Nahi ghoom raha', hi: 'नहीं घूम रहा', en: 'Not turning' }, symptoms: ['not_rotating'] },
        { label: { hinglish: 'Dheere chal raha hai', hi: 'धीरे चल रहा है', en: 'Running slow' }, symptoms: ['slow_speed'] },
      ],
    },
  },
  {
    id: 'mixer',
    label: { hinglish: 'mixer', hi: 'मिक्सर', en: 'mixer grinder' },
    gender: 'm',
    words: [
      'mixer', 'mixer grinder', 'mixie', 'mixi', 'mixy', 'grinder', 'juicer', 'मिक्सर',
      'मिक्सी', 'मिक्सर ग्राइंडर', 'મિક્સર',
      'ಮಿಕ್ಸರ್', 'ಮಿಕ್ಸಿ', 'ಮಿಕ್ಸರ್ ಗ್ರೈಂಡರ್', 'ಗ್ರೈಂಡರ್',
    ],
    safety: {
      hinglish: 'Plug nikaalo.',
      hi: 'प्लग निकालो।',
      en: 'Unplug it first.',
    },
    symptoms: ['no_power', 'noise', 'burning_smell', 'not_rotating', 'water_leak', 'auto_off'],
    clarify: {
      question: {
        hinglish: 'Bilkul band hai, ya chal raha hai par awaaz kar raha hai?',
        hi: 'बिल्कुल बंद है, या चल रहा है पर आवाज़ कर रहा है?',
        en: 'Is it completely dead, or running but noisy?',
      },
      options: [
        { label: { hinglish: 'Bilkul band hai', hi: 'बिल्कुल बंद है', en: 'Completely dead' }, symptoms: ['no_power'] },
        { label: { hinglish: 'Awaaz kar raha hai', hi: 'आवाज़ कर रहा है', en: 'Making noise' }, symptoms: ['noise'] },
      ],
    },
  },
  {
    id: 'cooler',
    label: { hinglish: 'cooler', hi: 'कूलर', en: 'air cooler' },
    gender: 'm',
    words: [
      'cooler', 'air cooler', 'desert cooler', 'कूलर', 'एयर कूलर', 'કૂલર',
      'ಕೂಲರ್', 'ಏರ್ ಕೂಲರ್',
    ],
    safety: {
      hinglish: 'Plug nikaalo.',
      hi: 'प्लग निकालो।',
      en: 'Unplug it first.',
    },
    symptoms: ['not_cooling', 'no_water', 'noise', 'no_power', 'slow_speed', 'water_leak'],
    clarify: {
      question: {
        hinglish: 'Hawa thandi nahi aa rahi, ya paani nahi chadh raha?',
        hi: 'हवा ठंडी नहीं आ रही, या पानी नहीं चढ़ रहा?',
        en: 'Is the air not cool, or is the water not pumping up?',
      },
      options: [
        { label: { hinglish: 'Hawa thandi nahi', hi: 'हवा ठंडी नहीं', en: 'Air not cool' }, symptoms: ['not_cooling'] },
        { label: { hinglish: 'Paani nahi chadh raha', hi: 'पानी नहीं चढ़ रहा', en: 'Water not pumping' }, symptoms: ['no_water'] },
      ],
    },
  },
];
