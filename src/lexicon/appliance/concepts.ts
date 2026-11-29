import type { ConceptDef } from '../types';

/**
 * Concepts are the building blocks of symptoms. Each lists the words for one
 * idea in Hinglish, Hindi (Devanagari), Gujarati (Roman and script) and
 * English, so mixed-language speech lands on the same tag.
 */
export const concepts: ConceptDef[] = [
  {
    id: 'HEAT',
    words: [
      'garam', 'garm', 'garmi', 'garma', 'heat', 'heating', 'heats', 'heated', 'hot', 'tapta',
      'tapti', 'tapatu', 'गरम', 'गर्म', 'गर्मी', 'हीट', 'हीटिंग', 'ગરમ',
    ],
  },
  {
    id: 'COOL',
    words: [
      'thanda', 'thandi', 'thande', 'thandak', 'thandu', 'cool', 'cooling', 'cools', 'cold',
      'chilled', 'chilling', 'ठंडा', 'ठंडी', 'ठंडे', 'ठंडक', 'कूलिंग', 'कूल', 'ઠંડુ', 'ઠંડું',
      'ઠંડક', 'ઠંડી',
    ],
  },
  { id: 'LIGHT', words: ['light', 'lite', 'lights', 'batti', 'bulb', 'lamp', 'लाइट', 'बत्ती', 'बल्ब', 'લાઇટ', 'લાઈટ', 'બત્તી'] },
  { id: 'PLATE', words: ['plate', 'turntable', 'thali', 'tray', 'glass plate', 'प्लेट', 'थाली', 'પ્લેટ', 'થાળી'] },
  {
    id: 'ROTATE',
    words: [
      'ghoom', 'ghum', 'ghoomti', 'ghoomta', 'ghoomte', 'ghumti', 'ghumta', 'ghumte', 'ghoomna',
      'ghumna', 'rotate', 'rotating', 'rotates', 'rotation', 'turning', 'turns', 'fare', 'farti',
      'fartu', 'farto', 'घूम', 'घूमती', 'घूमता', 'घूमते', 'घूमना', 'रोटेट', 'ફરે', 'ફરતી', 'ફરતું',
      'ફરતો',
    ],
  },
  { id: 'DISPLAY', words: ['display', 'displey', 'disple', 'डिस्प्ले', 'ડિસ્પ્લે'] },
  { id: 'SCREEN', words: ['screen', 'skrin', 'parda', 'स्क्रीन', 'सक्रीन', 'સ્ક્રીન'] },
  {
    id: 'ON',
    words: [
      'chalu', 'on', 'jal rahi', 'jal raha', 'jal rahe', 'jalti', 'jalta',
      'jalte', 'switch on', 'चालू', 'ऑन', 'ओन', 'जल रही', 'जल रहा', 'जलती',
      'जलता', 'ચાલુ',
    ],
  },
  {
    // "Start nahi hota" is not the same as dead: the display may be showing the time.
    // No symptom is built on it, so the app asks its either-or question instead of assuming.
    id: 'START',
    words: ['start', 'starts', 'starting', 'started', 'shuru', 'स्टार्ट', 'शुरू', 'શરૂ'],
  },
  {
    id: 'COMING',
    aux: true,
    words: [
      'aa', 'aati', 'aata', 'aate', 'aaya', 'aayi', 'aave', 'aavtu', 'aavti', 'aavto', 'coming',
      'comes', 'आ', 'आती', 'आता', 'आते', 'आया', 'आई', 'આવે', 'આવતું', 'આવતી', 'આવતો',
    ],
  },
  { id: 'OFF', words: ['band', 'bandh', 'off', 'switched off', 'बंद', 'ऑफ', 'ओफ', 'બંધ'] },
  {
    id: 'DEAD',
    words: [
      'dead', 'ded', 'bilkul band', 'bilkul bandh', 'ekdum band', 'ekdam band', 'poora band',
      'pura band', 'bilkul dead', 'ekdum dead', 'totally dead', 'completely dead', 'no power',
      'power nahi', 'saav bandh', 'डेड', 'बिल्कुल बंद', 'बिलकुल बंद', 'एकदम बंद', 'पूरा बंद',
      'સાવ બંધ',
    ],
  },
  { id: 'BLANK', words: ['blank', 'kaala', 'kala', 'black', 'ब्लैंक', 'काला', 'काली'] },
  {
    id: 'SPARK',
    words: [
      'spark', 'sparking', 'sparks', 'spaark', 'sparkling', 'chingari', 'chingaari', 'tadtad',
      'tankha', 'tanakha', 'स्पार्क', 'स्पार्किंग', 'चिंगारी', 'તણખા', 'તણખો', 'સ્પાર્ક',
      'સ્પાર્કિંગ',
    ],
  },
  {
    id: 'NOISE',
    words: [
      'awaaz', 'awaz', 'awaj', 'aawaz', 'aawaj', 'avaj', 'avaaj', 'noise', 'noisy', 'shor',
      'khatkhat', 'sound', 'saund', 'bhaari awaaz', 'bhari awaaz', 'bhaari awaz', 'bhari awaz', 'bhari avaj',
      'आवाज़', 'आवाज', 'शोर', 'साउंड', 'भारी आवाज़', 'भारी आवाज', 'અવાજ', 'નોઇઝ',
    ],
  },
  { id: 'WATER', words: ['paani', 'pani', 'water', 'पानी', 'પાણી'] },
  {
    id: 'LEAK',
    words: [
      'leak', 'leakage', 'leaking', 'leaks', 'leek', 'lik', 'likej', 'tapak', 'tapakta',
      'tapakti', 'tapakna', 'tapke', 'risav', 'लीक', 'लीकेज', 'टपक', 'टपकता', 'टपकती', 'રિસાવ',
      'લીક', 'લીકેજ', 'ટપકે',
    ],
  },
  { id: 'DRIP', words: ['gir', 'girta', 'girti', 'beh', 'behta', 'behti', 'dripping', 'drip', 'drips', 'गिर', 'गिरता', 'बह', 'बहता'] },
  {
    id: 'EXIT',
    words: [
      'nikal', 'nikalta', 'nikalti', 'nikalna', 'nikle', 'nikaltu', 'nikalto', 'निकल', 'निकलता',
      'निकलती', 'નીકળતું', 'નીકળે',
    ],
  },
  { id: 'DRAIN', words: ['drain', 'draining', 'drainage', 'drains', 'ड्रेन', 'ડ્રેન'] },
  {
    id: 'STUCK',
    words: [
      'bhara', 'ruka', 'ruk', 'stuck', 'atka', 'atak', 'jama', 'khada', 'standing', 'भरा', 'रुका',
      'रुक', 'अटका', 'जमा', 'ભરાયેલું',
    ],
  },
  { id: 'SPIN', words: ['spin', 'spinning', 'spins', 'nichod', 'nichodta', 'dryer', 'drier', 'स्पिन', 'निचोड़', 'ड्रायर', 'સ્પિન'] },
  { id: 'DRUM', words: ['drum', 'dram', 'tub', 'ड्रम', 'टब', 'ડ્રમ'] },
  {
    id: 'LOW',
    words: ['kam', 'less', 'low', 'thoda', 'thodi', 'ochhu', 'ochu', 'ochhi', 'halka', 'halki', 'weak', 'कम', 'थोड़ा', 'थोड़ी', 'हल्का', 'ઓછું', 'ઓછી'],
  },
  {
    id: 'SLOW',
    words: [
      'slow', 'slowly', 'dheere', 'dhire', 'dheema', 'dhima', 'dhimi', 'dheemi', 'dhimu', 'dhime',
      'aaste', 'ahista', 'aahista', 'स्लो', 'धीरे', 'धीमा', 'धीमी', 'आहिस्ता', 'ધીમું', 'ધીમે',
      'ધીમો',
    ],
  },
  { id: 'SPEED', words: ['speed', 'spid', 'raftaar', 'raftar', 'स्पीड', 'रफ़्तार', 'સ્પીડ'] },
  { id: 'FLOW', words: ['flow', 'pressure', 'dhaar', 'dhar', 'फ्लो', 'प्रेशर', 'धार', 'ફ્લો', 'પ્રેશર'] },
  {
    id: 'SMELL',
    words: [
      'smell', 'badbu', 'badboo', 'boo', 'gandh', 'vaas', 'jalne ki smell', 'jalne ki boo',
      'jalne ki badbu', 'burning smell', 'बदबू', 'स्मेल', 'गंध', 'बू', 'जलने की स्मेल',
      'जलने की बदबू', 'વાસ', 'ગંધ',
    ],
  },
  { id: 'ICE', words: ['baraf', 'barf', 'ice', 'icing', 'frost', 'frosting', 'बर्फ', 'बर्फ़', 'बरफ', 'બરફ'] },
  {
    id: 'VIBRATE',
    words: [
      'vibration', 'vibrate', 'vibrating', 'vibrates', 'hil', 'hilta', 'hilti', 'hilna', 'kaanp',
      'kaanpta', 'kaampta', 'jhatke', 'वाइब्रेशन', 'हिल', 'हिलता', 'हिलती', 'कांप', 'હલે', 'ધ્રૂજે',
    ],
  },
  { id: 'TRIP', words: ['trip', 'tripping', 'trips', 'mcb', 'm c b', 'ट्रिप', 'एमसीबी', 'ટ્રિપ'] },
  { id: 'SHOCK', words: ['shock', 'shok', 'current', 'karant', 'karent', 'jhatka', 'करंट', 'शॉक', 'झटका', 'કરંટ', 'શોક'] },
  { id: 'POWER', words: ['power', 'bijli', 'supply', 'पावर', 'बिजली', 'सप्लाई', 'વીજળી', 'પાવર'] },
  { id: 'PICTURE', words: ['picture', 'pikchar', 'tasveer', 'tasvir', 'video', 'chitra', 'पिक्चर', 'तस्वीर', 'પિક્ચર', 'ચિત્ર'] },
  {
    id: 'AUTO_OFF',
    words: [
      'apne aap band', 'apne aap bandh', 'khud band', 'band ho jata', 'band ho jati',
      'band ho jaata', 'band ho jaati', 'band ho jate', 'cut ho jata', 'cut ho jati',
      'automatically off', 'auto off', 'turns off by itself', 'switches off by itself',
      'shuts off', 'switches off', 'bandh thai jay', 'bandh thai jaay', 'अपने आप बंद',
      'बंद हो जाता', 'बंद हो जाती', 'खुद बंद', 'બંધ થઈ જાય',
    ],
  },
  { id: 'BUTTON', words: ['button', 'buttons', 'batan', 'keypad', 'touch', 'touchpad', 'key', 'keys', 'बटन', 'कीपैड', 'टच', 'બટન', 'ટચ'] },
  { id: 'REMOTE', words: ['remote', 'rimot', 'रिमोट', 'રિમોટ'] },
  {
    id: 'WORK',
    aux: true,
    words: [
      'kaam', 'work', 'working', 'works', 'worked', 'chal', 'chalta', 'chalti', 'chalte', 'chale', 'chala', 'chali',
      'chaltu', 'chalto', 'run', 'running', 'runs', 'काम', 'चल', 'चला', 'चली', 'चलता', 'चलती', 'चलते', 'ચાલે',
      'ચાલતું', 'ચાલતો', 'કામ',
    ],
  },
  {
    id: 'PROBLEM',
    words: [
      'issue', 'issues', 'problem', 'problems', 'dikkat', 'pareshani', 'takleef', 'taklif',
      'gadbad', 'garbad', 'fault', 'kharabi', 'complaint', 'shikayat', 'samasya', 'इशू', 'इश्यू',
      'प्रॉब्लम', 'प्रोब्लम', 'दिक्कत', 'तकलीफ़', 'तकलीफ', 'गड़बड़', 'समस्या', 'ગરબડ', 'તકલીફ',
      'પ્રોબ્લેમ',
    ],
  },
  { id: 'TASTE', words: ['taste', 'test kharab', 'swad', 'swaad', 'khara', 'khaara', 'kadwa', 'स्वाद', 'खारा', 'कड़वा', 'સ્વાદ', 'ખારું'] },
  { id: 'VOLTAGE', words: ['voltage', 'woltage', 'voltej', 'woltej', 'volt', 'वोल्टेज', 'वोल्ट', 'વોલ્ટેજ'] },
  { id: 'FLUCT', words: ['up down', 'upar neeche', 'upar niche', 'fluctuation', 'fluctuate', 'fluctuating', 'kam zyada', 'kam jyada', 'ऊपर नीचे', 'कम ज़्यादा', 'कम ज्यादा'] },
  /* --- state of a part: "diode theek hai", "fuse ud gaya" --- */
  {
    id: 'OK',
    words: [
      'theek', 'thik', 'tik', 'teek', 'sahi', 'ok', 'okay', 'fine', 'good', 'badhiya', 'barabar',
      'saaru', 'saru', 'saras', 'ठीक', 'सही', 'बराबर', 'बढ़िया', 'ओके', 'સારું', 'બરાબર',
    ],
  },
  {
    id: 'FAULTY',
    words: [
      'kharab', 'faulty', 'defective', 'bad', 'short', 'shorted', 'ud gaya', 'ud gayi', 'uda',
      'udi', 'phuk gaya', 'phunk gaya', 'phuka', 'bagdi', 'bagad', 'bigad', 'bigda', 'bigdi',
      'damaged', 'damage', 'toota', 'tooti', 'tuta', 'tuti', 'toot', 'toot gaya', 'toot gayi', 'toot gai', 'tut gaya',
      'tut gayi', 'broken', 'crack', 'cracked', 'टूट', 'टूट गया', 'टूट गई', 'टूट गयी',
      'ख़राब', 'खराब', 'बिगड़', 'बिगड़ा', 'बिगड़ी', 'टूटा', 'टूटी', 'उड़ गया', 'ખરાબ', 'બગડી',
      'બગડ્યું',
    ],
  },
  {
    id: 'BURNT',
    words: [
      'jal gaya', 'jal gayi', 'jal gai', 'jal gaye', 'jala hua', 'jali hui', 'jal chuka',
      'jal chuki', 'burnt', 'burned', 'burn', 'jali', 'jala', 'जल गया', 'जल गयी', 'जल गई', 'जला',
      'जली', 'બળી ગયું', 'bali gayu',
    ],
  },
];
