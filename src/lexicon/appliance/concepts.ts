import type { ConceptDef } from '../types';

/**
 * Concepts are the building blocks of symptoms. Each lists the words for one
 * idea in Hinglish, Hindi (Devanagari), Gujarati (Roman and script), Marathi
 * (Devanagari), Kannada (script and Roman) and English, so mixed-language
 * speech lands on the same tag.
 *
 * Kannada fuses the negation into the verb ("ತಿರುಗುತ್ತಿಲ್ಲ", not turning).
 * Such words are listed as `negWords` of their concept; verbs that only say
 * "not happening" or "not coming" ("ಆಗುತ್ತಿಲ್ಲ", "ಬರ್ತಿಲ್ಲ") are plain negations
 * in the shared list, so they attach to the concept next to them.
 */
export const concepts: ConceptDef[] = [
  {
    id: 'HEAT',
    words: [
      'garam', 'garm', 'garmi', 'garma', 'heat', 'heating', 'heats', 'heated', 'hot', 'tapta',
      'tapti', 'tapatu', 'गरम', 'गर्म', 'गर्मी', 'हीट', 'हीटिंग', 'ગરમ',
      'तापत', 'तापतो', 'तापते', 'ಬಿಸಿ', 'ಬಿಸಿಯಾಗುತ್ತಿದೆ', 'ಬಿಸಿಯಾಗಿದೆ', 'ಹೀಟ್', 'ಹೀಟಿಂಗ್', 'bisi',
    ],
    negWords: [
      'ಬಿಸಿಯಾಗುತ್ತಿಲ್ಲ', 'ಬಿಸಿಯಾಗ್ತಿಲ್ಲ', 'ಬಿಸಿಯಾಗಲ್ಲ', 'bisiyagtilla', 'bisiyaguttilla',
    ],
  },
  {
    id: 'COOL',
    words: [
      'thanda', 'thandi', 'thande', 'thandak', 'thandu', 'cool', 'cooling', 'cools', 'cold',
      'chilled', 'chilling', 'ठंडा', 'ठंडी', 'ठंडे', 'ठंडक', 'कूलिंग', 'कूल', 'ઠંડુ', 'ઠંડું',
      'ઠંડક', 'ઠંડી',
      'थंड', 'थंडगार', 'थंडी', 'thand', 'ತಣ್ಣಗೆ', 'ತಣ್ಣಗಿದೆ', 'ತಂಪು', 'ತಂಪಾಗಿದೆ', 'ಕೂಲಿಂಗ್', 'ಕೂಲ್',
      // "ತಣ್ಣಗ" without the final vowel, as North Karnataka says it; and in Roman letters.
      'ತಣ್ಣಗ', 'tannaga', 'tannage', 'tannagide', 'tannage',
    ],
    negWords: [
      'ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ', 'ತಣ್ಣಗಾಗ್ತಿಲ್ಲ', 'ತಂಪಾಗುತ್ತಿಲ್ಲ', 'ತಂಪಾಗ್ತಿಲ್ಲ', 'tannagagtilla',
    ],
  },
  {
    id: 'LIGHT',
    words: [
      'light', 'lite', 'lights', 'batti', 'bulb', 'lamp', 'लाइट', 'बत्ती', 'बल्ब', 'લાઇટ', 'લાઈટ', 'બત્તી',
      'लाईट', 'ಲೈಟ್', 'ಬಲ್ಬ್',
    ],
  },
  {
    id: 'PLATE',
    words: [
      'plate', 'turntable', 'thali', 'tray', 'glass plate', 'प्लेट', 'थाली', 'પ્લેટ', 'થાળી',
      'ಪ್ಲೇಟ್', 'ತಟ್ಟೆ', 'ಟರ್ನ್‌ಟೇಬಲ್',
    ],
  },
  {
    id: 'ROTATE',
    words: [
      'ghoom', 'ghum', 'ghoomti', 'ghoomta', 'ghoomte', 'ghumti', 'ghumta', 'ghumte', 'ghoomna',
      'ghumna', 'rotate', 'rotating', 'rotates', 'rotation', 'turning', 'turns', 'fare', 'farti',
      'fartu', 'farto', 'घूम', 'घूमती', 'घूमता', 'घूमते', 'घूमना', 'रोटेट', 'ફરે', 'ફરતી', 'ફરતું',
      'ફરતો',
      'फिरत', 'फिरते', 'फिरतो', 'फिरतोय', 'फिरतेय', 'phirat', 'firat', 'ತಿರುಗುತ್ತಿದೆ', 'ತಿರುಗ್ತಿದೆ',
      'ತಿರುಗುತ್ತೆ', 'ತಿರುಗುತ್ತಾ', 'ತಿರುಗ್ತಾ', 'ರೊಟೇಟ್', 'tiruguttide', 'tirugtide',
    ],
    negWords: [
      'ತಿರುಗುತ್ತಿಲ್ಲ', 'ತಿರುಗ್ತಿಲ್ಲ', 'ತಿರುಗಲ್ಲ', 'ತಿರುಗೋದಿಲ್ಲ', 'ತಿರುಗುವುದಿಲ್ಲ', 'tiruguttilla', 'tirugtilla',
    ],
  },
  {
    id: 'DISPLAY',
    words: [
      'display', 'displey', 'disple', 'डिस्प्ले', 'ડિસ્પ્લે',
      'ಡಿಸ್ಪ್ಲೇ', 'ಡಿಸ್‌ಪ್ಲೇ',
    ],
  },
  {
    id: 'SCREEN',
    words: [
      'screen', 'skrin', 'parda', 'स्क्रीन', 'सक्रीन', 'સ્ક્રીન',
      'ಸ್ಕ್ರೀನ್',
    ],
  },
  {
    id: 'ON',
    words: [
      'chalu', 'on', 'jal rahi', 'jal raha', 'jal rahe', 'jalti', 'jalta',
      'jalte', 'switch on', 'चालू', 'ऑन', 'ओन', 'जल रही', 'जल रहा', 'जलती',
      'जलता', 'ચાલુ',
      'ಆನ್', 'ಉರಿಯುತ್ತಿದೆ',
    ],
    negWords: [
      'ಉರಿಯುತ್ತಿಲ್ಲ', 'ಉರಿಯಲ್ಲ',
    ],
  },
  {
    // "Start nahi hota" is not the same as dead: the display may be showing the time.
    // No symptom is built on it, so the app asks its either-or question instead of assuming.
    id: 'START',
    words: [
      'start', 'starts', 'starting', 'started', 'shuru', 'स्टार्ट', 'शुरू', 'શરૂ',
      'सुरू', 'सुरु', 'ಸ್ಟಾರ್ಟ್', 'ಶುರು',
    ],
  },
  {
    id: 'COMING',
    aux: true,
    words: [
      'aa', 'aati', 'aata', 'aate', 'aaya', 'aayi', 'aave', 'aavtu', 'aavti', 'aavto', 'coming',
      'comes', 'आ', 'आती', 'आता', 'आते', 'आया', 'आई', 'આવે', 'આવતું', 'આવતી', 'આવતો',
      'येत', 'येते', 'येतो', 'येतोय', 'येतेय', 'आला', 'आली', 'आलं', 'ಬರುತ್ತಿದೆ', 'ಬರ್ತಿದೆ', 'ಬರುತ್ತೆ', 'ಬರ್ತಾ',
      'ಬರುತ್ತಾ', 'ಬಂತು',
    ],
  },
  {
    id: 'OFF',
    words: [
      'band', 'bandh', 'off', 'switched off', 'बंद', 'ऑफ', 'ओफ', 'બંધ',
      'ಬಂದ್', 'ಆಫ್',
    ],
  },
  {
    id: 'DEAD',
    words: [
      'dead', 'ded', 'bilkul band', 'bilkul bandh', 'ekdum band', 'ekdam band', 'poora band',
      'pura band', 'bilkul dead', 'ekdum dead', 'totally dead', 'completely dead', 'no power',
      'power nahi', 'saav bandh', 'डेड', 'बिल्कुल बंद', 'बिलकुल बंद', 'एकदम बंद', 'पूरा बंद',
      'સાવ બંધ',
      'पूर्ण बंद', 'पूर्णपणे बंद', 'ಪೂರ್ತಿ ಬಂದ್', 'ಸಂಪೂರ್ಣ ಬಂದ್', 'ಡೆಡ್', 'ಪೂರ್ತಿ ಡೆಡ್',
    ],
  },
  {
    id: 'BLANK',
    words: [
      'blank', 'kaala', 'kala', 'black', 'ब्लैंक', 'काला', 'काली',
      'काळा', 'ಬ್ಲ್ಯಾಂಕ್', 'ಕಪ್ಪು',
    ],
  },
  {
    id: 'SPARK',
    words: [
      'spark', 'sparking', 'sparks', 'spaark', 'sparkling', 'chingari', 'chingaari', 'tadtad',
      'tankha', 'tanakha', 'स्पार्क', 'स्पार्किंग', 'चिंगारी', 'તણખા', 'તણખો', 'સ્પાર્ક',
      'સ્પાર્કિંગ',
      'ठिणगी', 'ठिणग्या', 'ಸ್ಪಾರ್ಕ್', 'ಸ್ಪಾರ್ಕಿಂಗ್', 'ಕಿಡಿ',
    ],
  },
  {
    id: 'NOISE',
    words: [
      'awaaz', 'awaz', 'awaj', 'aawaz', 'aawaj', 'avaj', 'avaaj', 'noise', 'noisy', 'shor',
      'khatkhat', 'sound', 'saund', 'bhaari awaaz', 'bhari awaaz', 'bhaari awaz', 'bhari awaz', 'bhari avaj',
      'आवाज़', 'आवाज', 'शोर', 'साउंड', 'भारी आवाज़', 'भारी आवाज', 'અવાજ', 'નોઇઝ',
      'ಶಬ್ದ', 'ಸೌಂಡ್', 'ಸದ್ದು', 'saddu',
    ],
  },
  {
    id: 'WATER',
    words: [
      'paani', 'pani', 'water', 'पानी', 'પાણી',
      'पाण्याची', 'पाण्याचा', 'पाण्याचे', 'ನೀರು', 'ನೀರಿನ', 'neeru',
    ],
  },
  {
    id: 'LEAK',
    words: [
      'leak', 'leakage', 'leaking', 'leaks', 'leek', 'lik', 'likej', 'tapak', 'tapakta',
      'tapakti', 'tapakna', 'tapke', 'risav', 'लीक', 'लीकेज', 'टपक', 'टपकता', 'टपकती', 'રિસાવ',
      'લીક', 'લીકેજ', 'ટપકે',
      // Not "गळती" (leakage): it is spelt like the Hindi "गलती" (mistake). Nor a bare "गळत", which reads "galat".
      'गळत आहे', 'गळत आहेत', 'गळत होतं', 'गळतोय', 'गळतेय', 'गळतंय', 'टपकत', 'ಲೀಕ್', 'ಲೀಕೇಜ್', 'ಸೋರುತ್ತಿದೆ', 'ಸೋರ್ತಿದೆ', 'ಸೋರುತ್ತೆ',
      'ಸೋರಿಕೆ',
    ],
  },
  { id: 'DRIP', words: ['gir', 'girta', 'girti', 'beh', 'behta', 'behti', 'dripping', 'drip', 'drips', 'गिर', 'गिरता', 'बह', 'बहता'] },
  {
    id: 'EXIT',
    words: [
      'nikal', 'nikalta', 'nikalti', 'nikalna', 'nikle', 'nikaltu', 'nikalto', 'निकल', 'निकलता',
      'निकलती', 'નીકળતું', 'નીકળે',
      'निघत', 'निघतं', 'जात',
    ],
    negWords: [
      'ಹೋಗುತ್ತಿಲ್ಲ', 'ಹೋಗ್ತಿಲ್ಲ',
    ],
  },
  {
    id: 'DRAIN',
    words: [
      'drain', 'draining', 'drainage', 'drains', 'ड्रेन', 'ડ્રેન',
      'ಡ್ರೈನ್',
    ],
  },
  {
    id: 'STUCK',
    words: [
      'bhara', 'ruka', 'ruk', 'stuck', 'atka', 'atak', 'jama', 'khada', 'standing', 'भरा', 'रुका',
      'रुक', 'अटका', 'जमा', 'ભરાયેલું',
      'अडकलं', 'अडकला', 'अडकली', 'साचलं', 'साचलंय', 'ನಿಂತಿದೆ', 'ಸಿಕ್ಕಿಕೊಂಡಿದೆ',
    ],
  },
  {
    id: 'SPIN',
    words: [
      'spin', 'spinning', 'spins', 'nichod', 'nichodta', 'dryer', 'drier', 'स्पिन', 'निचोड़', 'ड्रायर', 'સ્પિન',
      'स्पिनिंग', 'ಸ್ಪಿನ್', 'ಸ್ಪಿನ್ನಿಂಗ್',
    ],
  },
  {
    id: 'DRUM',
    words: [
      'drum', 'dram', 'tub', 'ड्रम', 'टब', 'ડ્રમ',
      'ಡ್ರಮ್',
    ],
  },
  {
    id: 'LOW',
    words: [
      'kam', 'less', 'low', 'thoda', 'thodi', 'ochhu', 'ochu', 'ochhi', 'halka', 'halki', 'weak', 'कम', 'थोड़ा', 'थोड़ी', 'हल्का', 'ઓછું', 'ઓછી',
      'कमी', 'ಕಡಿಮೆ', 'kami', 'kadime',
    ],
  },
  {
    id: 'SLOW',
    words: [
      'slow', 'slowly', 'dheere', 'dhire', 'dheema', 'dhima', 'dhimi', 'dheemi', 'dhimu', 'dhime',
      'aaste', 'ahista', 'aahista', 'स्लो', 'धीरे', 'धीमा', 'धीमी', 'आहिस्ता', 'ધીમું', 'ધીમે',
      'ધીમો',
      'हळू', 'हळूहळू', 'ಸ್ಲೋ', 'ನಿಧಾನ', 'ನಿಧಾನವಾಗಿ', 'nidhana',
    ],
  },
  {
    id: 'SPEED',
    words: [
      'speed', 'spid', 'raftaar', 'raftar', 'स्पीड', 'रफ़्तार', 'સ્પીડ',
      'ಸ್ಪೀಡ್',
    ],
  },
  {
    id: 'FLOW',
    words: [
      'flow', 'pressure', 'dhaar', 'dhar', 'फ्लो', 'प्रेशर', 'धार', 'ફ્લો', 'પ્રેશર',
      'ಪ್ರೆಷರ್', 'ಫ್ಲೋ',
    ],
  },
  {
    id: 'SMELL',
    words: [
      'smell', 'badbu', 'badboo', 'boo', 'gandh', 'vaas', 'jalne ki smell', 'jalne ki boo',
      'jalne ki badbu', 'burning smell', 'बदबू', 'स्मेल', 'गंध', 'बू', 'जलने की स्मेल',
      'जलने की बदबू', 'વાસ', 'ગંધ',
      'जळण्याचा वास', 'ವಾಸನೆ', 'ಸುಟ್ಟ ವಾಸನೆ', 'ಸ್ಮೆಲ್', 'vasane',
    ],
  },
  {
    id: 'ICE',
    words: [
      'baraf', 'barf', 'ice', 'icing', 'frost', 'frosting', 'बर्फ', 'बर्फ़', 'बरफ', 'બરફ',
      'ಐಸ್', 'ಮಂಜುಗಡ್ಡೆ',
    ],
  },
  {
    id: 'VIBRATE',
    words: [
      'vibration', 'vibrate', 'vibrating', 'vibrates', 'hil', 'hilta', 'hilti', 'hilna', 'kaanp',
      'kaanpta', 'kaampta', 'jhatke', 'वाइब्रेशन', 'हिल', 'हिलता', 'हिलती', 'कांप', 'હલે', 'ધ્રૂજે',
      'व्हायब्रेशन', 'थरथरत', 'कंपन', 'ವೈಬ್ರೇಷನ್', 'ಕಂಪನ', 'ಅಲುಗಾಡುತ್ತಿದೆ', 'ಅಲ್ಲಾಡುತ್ತಿದೆ',
    ],
  },
  {
    // An error code on the display: "U4 error", "error code aa raha", "E1 dikha raha".
    id: 'ERRCODE',
    words: [
      'error', 'errors', 'eror', 'erorr', 'errer', 'code', 'codes', 'एरर', 'कोड', 'त्रुटि', 'એરર', 'કોડ', 'ભૂલ',
      'ಎರರ್', 'ಕೋಡ್', 'ದೋಷ',
    ],
  },
  {
    id: 'TRIP',
    words: [
      'trip', 'tripping', 'trips', 'mcb', 'm c b', 'ट्रिप', 'एमसीबी', 'ટ્રિપ',
      'ಟ್ರಿಪ್', 'ಎಂಸಿಬಿ',
    ],
  },
  {
    id: 'SHOCK',
    words: [
      'shock', 'shok', 'current', 'karant', 'karent', 'jhatka', 'करंट', 'शॉक', 'झटका', 'કરંટ', 'શોક',
      'ಕರೆಂಟ್', 'ಶಾಕ್ ಹೊಡೆಯುತ್ತಿದೆ', 'ಶಾಕ್ ಹೊಡೀತಿದೆ', 'ಶಾಕ್ ಬರುತ್ತಿದೆ',
    ],
  },
  {
    id: 'POWER',
    words: [
      'power', 'bijli', 'supply', 'पावर', 'बिजली', 'सप्लाई', 'વીજળી', 'પાવર',
      'पॉवर', 'वीज', 'ಪವರ್', 'ವಿದ್ಯುತ್',
    ],
  },
  {
    id: 'PICTURE',
    words: [
      'picture', 'pikchar', 'tasveer', 'tasvir', 'video', 'chitra', 'पिक्चर', 'तस्वीर', 'પિક્ચર', 'ચિત્ર',
      'चित्र', 'ಪಿಕ್ಚರ್', 'ಚಿತ್ರ',
    ],
  },
  {
    id: 'AUTO_OFF',
    words: [
      'apne aap band', 'apne aap bandh', 'khud band', 'band ho jata', 'band ho jati',
      'band ho jaata', 'band ho jaati', 'band ho jate', 'cut ho jata', 'cut ho jati',
      'automatically off', 'auto off', 'turns off by itself', 'switches off by itself',
      'shuts off', 'switches off', 'bandh thai jay', 'bandh thai jaay', 'अपने आप बंद',
      'बंद हो जाता', 'बंद हो जाती', 'खुद बंद', 'બંધ થઈ જાય',
      'आपोआप बंद', 'ಆಟೋ ಆಫ್', 'ತಾನಾಗಿಯೇ ಆಫ್', 'ತಾನೇ ಆಫ್', 'ತಾನೇ ಬಂದ್',
    ],
  },
  {
    id: 'BUTTON',
    words: [
      'button', 'buttons', 'batan', 'keypad', 'touch', 'touchpad', 'key', 'keys', 'बटन', 'कीपैड', 'टच', 'બટન', 'ટચ',
      'बटण', 'ಬಟನ್',
    ],
  },
  {
    id: 'REMOTE',
    words: [
      'remote', 'rimot', 'रिमोट', 'રિમોટ',
      'ರಿಮೋಟ್',
    ],
  },
  {
    id: 'WORK',
    aux: true,
    words: [
      'kaam', 'work', 'working', 'works', 'worked', 'chal', 'chalta', 'chalti', 'chalte', 'chale', 'chala', 'chali',
      'chaltu', 'chalto', 'run', 'running', 'runs', 'काम', 'चल', 'चला', 'चली', 'चलता', 'चलती', 'चलते', 'ચાલે',
      'ચાલતું', 'ચાલતો', 'કામ',
      'चालत', 'चालतो', 'चालते', 'चालतोय', 'ಕೆಲಸ', 'ವರ್ಕ್', 'kelasa',
    ],
  },
  {
    id: 'PROBLEM',
    words: [
      'issue', 'issues', 'problem', 'problems', 'dikkat', 'pareshani', 'takleef', 'taklif',
      'gadbad', 'garbad', 'fault', 'kharabi', 'complaint', 'shikayat', 'samasya', 'इशू', 'इश्यू',
      'प्रॉब्लम', 'प्रोब्लम', 'दिक्कत', 'तकलीफ़', 'तकलीफ', 'गड़बड़', 'समस्या', 'ગરબડ', 'તકલીફ',
      'પ્રોબ્લેમ',
      'त्रास', 'अडचण', 'ಸಮಸ್ಯೆ', 'ತೊಂದರೆ', 'ಪ್ರಾಬ್ಲಮ್', 'ಪ್ರಾಬ್ಲೆಮ್', 'ಇಶ್ಯೂ', 'samasye',
    ],
  },
  {
    id: 'DOOR',
    words: [
      'door', 'doors', 'darwaza', 'darwaja', 'darvaja', 'darvaza', 'dhakkan', 'lid', 'door handle', 'door latch', 'door lock',
      'door hinge', 'hinge', 'latch', 'दरवाज़ा', 'दरवाजा', 'ढक्कन', 'डोर', 'ડોર', 'દરવાજો', 'ઢાંકણ',
      'दार', 'झाकण', 'ಬಾಗಿಲು', 'ಡೋರ್', 'ಮುಚ್ಚಳ', 'bagilu',
    ],
  },
  {
    id: 'CLOSE',
    words: [
      'close', 'closing', 'closes', 'closed', 'shut', 'shutting', 'lock', 'locking', 'locks', 'open', 'opening', 'opens',
      'khul', 'khulta', 'khulti', 'khul raha', 'khul rahi', 'lagta', 'lag raha', 'lag rahi', 'खुल', 'खुलता', 'खुलती', 'लॉक',
      'ખૂલ', 'ખૂલતો', 'બંધ થતો', 'उघड', 'उघडत', 'लागत', 'ಮುಚ್ಚ', 'ತೆರೆ', 'ಲಾಕ್',
    ],
  },
  {
    id: 'TASTE',
    words: [
      'taste', 'test kharab', 'swad', 'swaad', 'khara', 'khaara', 'kadwa', 'स्वाद', 'खारा', 'कड़वा', 'સ્વાદ', 'ખારું',
      'चव',
    ],
  },
  {
    id: 'VOLTAGE',
    words: [
      'voltage', 'woltage', 'voltej', 'woltej', 'volt', 'वोल्टेज', 'वोल्ट', 'વોલ્ટેજ',
      'व्होल्टेज', 'ವೋಲ್ಟೇಜ್',
    ],
  },
  {
    id: 'FLUCT',
    words: [
      'up down', 'upar neeche', 'upar niche', 'fluctuation', 'fluctuate', 'fluctuating', 'kam zyada', 'kam jyada', 'ऊपर नीचे', 'कम ज़्यादा', 'कम ज्यादा',
      'कमी जास्त', 'ಕಡಿಮೆ ಜಾಸ್ತಿ', 'ಏರಿಳಿತ',
    ],
  },
  /* --- state of a part: "diode theek hai", "fuse ud gaya" --- */
  {
    id: 'OK',
    words: [
      'theek', 'thik', 'tik', 'teek', 'sahi', 'ok', 'okay', 'fine', 'good', 'badhiya', 'barabar',
      'saaru', 'saru', 'saras', 'ठीक', 'सही', 'बराबर', 'बढ़िया', 'ओके', 'સારું', 'બરાબર',
      'बरोबर', 'चांगला', 'चांगली', 'चांगलं', 'चांगले', 'व्यवस्थित', 'ಸರಿ', 'ಸರಿಯಾಗಿದೆ', 'ಚೆನ್ನಾಗಿದೆ',
      'ಚೆನ್ನಾಗಿ', 'ಓಕೆ', 'sari', 'barobar',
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
      'बिघडला', 'बिघडली', 'बिघडलं', 'बिघडले', 'तुटला', 'तुटली', 'तुटलं', 'तुटले', 'उडाला', 'उडाली', 'उडालं',
      'फुटला', 'शॉर्ट', 'ಕೆಟ್ಟಿದೆ', 'ಕೆಟ್ಟು ಹೋಗಿದೆ', 'ಹಾಳಾಗಿದೆ', 'ಒಡೆದಿದೆ', 'ಒಡೆದು ಹೋಗಿದೆ', 'ಹಾರಿದೆ', 'ಹಾರಿ ಹೋಗಿದೆ', 'ಶಾರ್ಟ್', 'ಫಾಲ್ಟಿ',
      'ಖರಾಬ್', 'kettide',
    ],
  },
  {
    id: 'BURNT',
    words: [
      'jal gaya', 'jal gayi', 'jal gai', 'jal gaye', 'jala hua', 'jali hui', 'jal chuka',
      'jal chuki', 'burnt', 'burned', 'burn', 'jali', 'jala', 'जल गया', 'जल गयी', 'जल गई', 'जला',
      'जली', 'બળી ગયું', 'bali gayu', 'બળી ગઈ', 'બળી ગયો', 'બળી ગયા',
      'जळला', 'जळली', 'जळलं', 'जळाला', 'जळाली', 'जळून गेला', 'जळून गेली', 'ಸುಟ್ಟಿದೆ', 'ಸುಟ್ಟು', 'ಸುಟ್ಟು ಹೋಗಿದೆ',
      'ಸುಟ್ಟುಹೋಗಿದೆ', 'ಬರ್ನ್', 'suttide',
    ],
  },
];
