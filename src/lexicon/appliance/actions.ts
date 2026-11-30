import type { ActionDef } from '../types';

/**
 * What was done to a part. `done: true` forms ("badla", "replaced", Marathi
 * "बदलला", Kannada "ಬದಲಾಯಿಸಿದೆ") mark a finished job; `done: false` forms
 * ("badal do", "check karo", "बदलून टाका", "ಬದಲಾಯಿಸಿ") are advice, as in the
 * Ustaad's "Mica sheet jal gayi hogi, badal do".
 */
export const actions: ActionDef[] = [
  {
    action: 'replace',
    done: true,
    words: [
      'badla', 'badli', 'badle', 'badal diya', 'badal di', 'badal diye', 'badal dala',
      'change kiya', 'change kar diya', 'change kari', 'change kar di', 'replace kiya',
      'replace kar diya', 'replace kar di', 'replaced', 'changed', 'have replaced', 'has been replaced', 'got replaced',
      // "Fixed it by replacing the diode": said of work already done.
      'by replacing', 'by changing', 'after replacing', 'after changing', 'replacing', 'swapped', 'put a new', 'fitted a new', 'installed a new',
      'naya lagaya', 'nayi lagayi',
      'naya dala', 'nayi dali', 'naya daal diya', 'lagaya', 'lagayi', 'laga diya', 'laga di',
      'daal diya', 'daal di', 'badlyu', 'badlyo', 'badli nakhyu', 'badli nakhi', 'बदला', 'बदली',
      'बदले', 'बदल दिया', 'बदल दी', 'बदल दिए', 'लगाया', 'लगाई', 'लगा दिया', 'लगा दी',
      'चेंज किया', 'चेंज कर दिया', 'रिप्लेस किया', 'रिप्लेस कर दिया', 'બદલ્યું', 'બદલ્યો',
      'બદલી',
      'बदलला', 'बदलली', 'बदलले', 'बदललं', 'बदलून टाकला', 'बदलून टाकली', 'बदलून टाकले', 'बदलून टाकलं', 'टाकला',
      'टाकली', 'टाकले', 'टाकलं', 'नवीन टाकला', 'नवीन टाकली', 'बसवला', 'बसवली', 'बसवले', 'लावला', 'लावली',
      'लावले', 'चेंज केला', 'चेंज केली', 'चेंज केले', 'रिप्लेस केला', 'रिप्लेस केली', 'रिप्लेस केले',
      'badalla', 'badalli', 'badalle', 'takla', 'takli', 'basavla', 'change kela', 'replace kela',
      'ಬದಲಾಯಿಸಿದೆ', 'ಬದಲಾಯಿಸಿದ್ದೇನೆ', 'ಬದಲಾಯಿಸಿದೀನಿ', 'ಬದಲಾಯಿಸಿದ್ವಿ', 'ಬದಲಿಸಿದೆ', 'ಬದಲಿಸಿದ್ದೇನೆ', 'ಹಾಕಿದೆ',
      'ಹಾಕಿದ್ದೇನೆ', 'ಹಾಕಿದೀನಿ', 'ಹೊಸದು ಹಾಕಿದೆ', 'ಚೇಂಜ್ ಮಾಡಿದೆ', 'ಚೇಂಜ್ ಮಾಡಿದ್ದೇನೆ', 'ರಿಪ್ಲೇಸ್ ಮಾಡಿದೆ',
      'ರಿಪ್ಲೇಸ್ ಮಾಡಿದ್ದೇನೆ', 'ಫಿಟ್ ಮಾಡಿದೆ', 'badalaayiside', 'badalayiside', 'badaliside', 'haakide',
      'change maadide', 'replace maadide',
    ],
  },
  {
    action: 'replace',
    done: false,
    words: [
      'badal do', 'badlo', 'badal dena', 'badal dijiye', 'badalna', 'badalna padega',
      'badal lo', 'change karo', 'change kar do', 'change karna', 'replace karo',
      'replace kar do', 'replace karna', 'replace', 'change', 'naya lagao', 'laga do', 'lagao',
      'badli nakho', 'badlo nakho', 'बदल दो', 'बदलो', 'बदल देना', 'बदलना', 'बदल लो',
      'चेंज करो', 'चेंज कर दो', 'रिप्लेस करो', 'लगा दो', 'લગાવો', 'બદલી નાખો', 'બદલો',
      'बदलून टाका', 'बदलून घ्या', 'बदलावा लागेल', 'बदलावी लागेल', 'बदलावे लागेल', 'बदलायला लागेल', 'नवीन टाका',
      'चेंज करा', 'रिप्लेस करा', 'badlun taka', 'ಬದಲಾಯಿಸಿ', 'ಬದಲಿಸಿ', 'ಬದಲಾಯಿಸು', 'ಬದಲಾಯಿಸಬೇಕು',
      'ಬದಲಾಯಿಸಬೇಕಾಗುತ್ತೆ', 'ಬದಲಿಸಬೇಕು', 'ಚೇಂಜ್ ಮಾಡಿ', 'ರಿಪ್ಲೇಸ್ ಮಾಡಿ', 'ಹೊಸದು ಹಾಕಿ', 'badalaayisi', 'badlaisi',
    ],
  },
  {
    action: 'repair',
    done: true,
    words: [
      'repair kiya', 'repair kar diya', 'repair ki', 'repair kar di', 'repaired', 'theek kiya',
      'thik kiya', 'theek kar diya', 'thik kar diya', 'theek kar di', 'sahi kiya', 'sudhara', 'by repairing', 'after repairing',
      'solder kiya', 'soldering ki', 'joda', 'jod diya', 'fixed', 'tight kiya', 'kas diya',
      'रिपेयर किया', 'रिपेयर कर दिया', 'ठीक किया', 'ठीक कर दिया', 'ठीक कर दी', 'जोड़ा',
      'जोड़ दिया', 'રિપેર કર્યું',
      'दुरुस्त केला', 'दुरुस्त केली', 'दुरुस्त केले', 'रिपेअर केला', 'रिपेअर केली', 'रिपेअर केले', 'ठीक केला',
      'ठीक केली', 'ठीक केले', 'जोडला', 'जोडली', 'सोल्डर केला', 'durust kela', 'repair kela', 'ರಿಪೇರಿ ಮಾಡಿದೆ',
      'ರಿಪೇರಿ ಮಾಡಿದ್ದೇನೆ', 'ರಿಪೇರ್ ಮಾಡಿದೆ', 'ಸರಿ ಮಾಡಿದೆ', 'ಸರಿಪಡಿಸಿದೆ', 'ಸೋಲ್ಡರ್ ಮಾಡಿದೆ', 'ripeeri maadide',
      'repair maadide', 'sari maadide',
    ],
  },
  {
    action: 'repair',
    done: false,
    words: [
      'repair karo', 'repair kar do', 'theek karo', 'thik karo', 'theek kar do', 'solder karo',
      'jod do', 'tight karo', 'kas do', 'रिपेयर करो', 'ठीक करो', 'ठीक कर दो', 'जोड़ दो',
      'दुरुस्त करा', 'रिपेअर करा', 'ठीक करा', 'ರಿಪೇರಿ ಮಾಡಿ', 'ರಿಪೇರ್ ಮಾಡಿ', 'ಸರಿ ಮಾಡಿ', 'ಸರಿಪಡಿಸಿ',
    ],
  },
  {
    action: 'clean',
    done: true,
    words: [
      'saaf kiya', 'saaf kar diya', 'saaf ki', 'saaf kar di', 'saf kiya', 'clean kiya',
      'clean kar diya', 'clean ki', 'cleaned', 'service ki', 'service kar di', 'service kiya',
      'serviced', 'dhoya', 'dho diya', 'safai ki', 'safai kar di', 'safai kari', 'साफ किया', 'साफ़ किया', 'साफ कर दिया', 'साफ़ कर दिया',
      'साफ की', 'क्लीन किया', 'सर्विस की', 'સાફ કર્યું',
      'साफ केला', 'साफ केली', 'साफ केले', 'स्वच्छ केला', 'स्वच्छ केली', 'स्वच्छ केले', 'क्लीन केला',
      'क्लीन केले', 'सर्व्हिस केली', 'सर्व्हिसिंग केली', 'ಕ್ಲೀನ್ ಮಾಡಿದೆ', 'ಸ್ವಚ್ಛ ಮಾಡಿದೆ', 'ಸರ್ವೀಸ್ ಮಾಡಿದೆ',
      'ಸರ್ವಿಸ್ ಮಾಡಿದೆ', 'ಕ್ಲೀನ್ ಮಾಡಿದ್ದೇನೆ', 'clean maadide', 'service maadide',
    ],
  },
  {
    action: 'clean',
    done: false,
    words: [
      'saaf karo', 'saaf kar do', 'saf karo', 'clean karo', 'clean kar do', 'service karo',
      'dho do', 'साफ करो', 'साफ़ करो', 'साफ कर दो', 'क्लीन करो', 'સાફ કરો',
      'साफ करा', 'स्वच्छ करा', 'क्लीन करा', 'ಕ್ಲೀನ್ ಮಾಡಿ', 'ಸ್ವಚ್ಛ ಮಾಡಿ',
    ],
  },
  {
    action: 'refill',
    done: true,
    words: [
      'bhari', 'bhar di', 'bhar diya', 'bhar di hai', 'refill kiya', 'refill ki', 'refilled',
      'charge ki', 'charge kiya', 'charging ki', 'top up kiya', 'gas dali', 'भरी', 'भर दी',
      'भर दिया', 'रिफिल किया', 'रिफिल की', 'ભરી', 'ભર્યો', 'ભર્યું', 'ભરાવ્યો', 'ભરાવ્યું', 'રિફિલ કર્યો', 'રિફિલ કર્યું',
      'भरला', 'भरली', 'भरले', 'रिफिल केला', 'रिफिल केली', 'ತುಂಬಿಸಿದೆ', 'ತುಂಬಿಸಿದ್ದೇನೆ', 'ರೀಫಿಲ್ ಮಾಡಿದೆ',
      'ರಿಫಿಲ್ ಮಾಡಿದೆ', 'ಚಾರ್ಜ್ ಮಾಡಿದೆ',
    ],
  },
  {
    action: 'refill',
    done: false,
    words: [
      'bharo', 'bhar do', 'refill karo', 'refill kar do', 'top up karo', 'भरो', 'भर दो', 'रिफिल करो',
      'रिफिल करा', 'ರೀಫಿಲ್ ಮಾಡಿ', 'ರಿಫಿಲ್ ಮಾಡಿ', 'ತುಂಬಿಸಿ',
    ],
  },
  {
    action: 'check',
    done: false,
    words: [
      'check karo', 'check karna', 'check kar lo', 'check kar lena', 'check kijiye', 'check',
      'dekho', 'dekh lo', 'dekhna', 'dekh lena', 'jaancho', 'test karo', 'चेक करो', 'चेक करना',
      'चेक कर लो', 'देखो', 'देख लो', 'देखना', 'જુઓ', 'ચેક કરો',
      'चेक करा', 'चेक करून बघा', 'तपासा', 'बघा', 'ಚೆಕ್ ಮಾಡಿ', 'ಚೆಕ್ ಮಾಡು', 'ನೋಡಿ', 'ಪರೀಕ್ಷಿಸಿ', 'check maadi',
    ],
  },
  {
    // A part sold over the counter: a transaction, not a repair.
    action: 'sell',
    done: true,
    words: [
      'sold', 'have sold', 'sold a', 'sold the', 'sold one', 'counter sale', 'over the counter',
      'becha', 'bechi', 'beche', 'bech diya', 'bech di', 'bech diye', 'bechaa', 'sale kiya', 'sale kar diya', 'sell kiya', 'sell kar diya',
      'बेचा', 'बेची', 'बेचे', 'बेच दिया', 'बेच दी', 'सेल किया',
      'વેચ્યો', 'વેચી', 'વેચ્યું', 'વેચી દીધો', 'વેચી દીધું', 'vechyo', 'vechi', 'vechyu',
      'विकला', 'विकली', 'विकले', 'विकलं', 'विकून टाकला', 'vikla', 'vikli',
      'ಮಾರಿದೆ', 'ಮಾರಿದ್ದೇನೆ', 'ಮಾರಾಟ ಮಾಡಿದೆ', 'maaride', 'maaraata maadide',
    ],
  },
];
