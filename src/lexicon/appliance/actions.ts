import type { ActionDef } from '../types';

/**
 * What was done to a part. `done: true` forms ("badla", "replaced") mark a
 * finished job; `done: false` forms ("badal do", "check karo") are advice,
 * as in the Ustaad's "Mica sheet jal gayi hogi, badal do".
 */
export const actions: ActionDef[] = [
  {
    action: 'replace',
    done: true,
    words: [
      'badla', 'badli', 'badle', 'badal diya', 'badal di', 'badal diye', 'badal dala',
      'change kiya', 'change kar diya', 'change kari', 'change kar di', 'replace kiya',
      'replace kar diya', 'replace kar di', 'replaced', 'changed', 'naya lagaya', 'nayi lagayi',
      'naya dala', 'nayi dali', 'naya daal diya', 'lagaya', 'lagayi', 'laga diya', 'laga di',
      'daal diya', 'daal di', 'badlyu', 'badlyo', 'badli nakhyu', 'badli nakhi', 'बदला', 'बदली',
      'बदले', 'बदल दिया', 'बदल दी', 'बदल दिए', 'लगाया', 'लगाई', 'लगा दिया', 'लगा दी',
      'चेंज किया', 'चेंज कर दिया', 'रिप्लेस किया', 'रिप्लेस कर दिया', 'બદલ્યું', 'બદલ્યો',
      'બદલી',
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
    ],
  },
  {
    action: 'repair',
    done: true,
    words: [
      'repair kiya', 'repair kar diya', 'repair ki', 'repair kar di', 'repaired', 'theek kiya',
      'thik kiya', 'theek kar diya', 'thik kar diya', 'theek kar di', 'sahi kiya', 'sudhara',
      'solder kiya', 'soldering ki', 'joda', 'jod diya', 'fixed', 'tight kiya', 'kas diya',
      'रिपेयर किया', 'रिपेयर कर दिया', 'ठीक किया', 'ठीक कर दिया', 'ठीक कर दी', 'जोड़ा',
      'जोड़ दिया', 'રિપેર કર્યું',
    ],
  },
  {
    action: 'repair',
    done: false,
    words: [
      'repair karo', 'repair kar do', 'theek karo', 'thik karo', 'theek kar do', 'solder karo',
      'jod do', 'tight karo', 'kas do', 'रिपेयर करो', 'ठीक करो', 'ठीक कर दो', 'जोड़ दो',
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
    ],
  },
  {
    action: 'clean',
    done: false,
    words: [
      'saaf karo', 'saaf kar do', 'saf karo', 'clean karo', 'clean kar do', 'service karo',
      'dho do', 'साफ करो', 'साफ़ करो', 'साफ कर दो', 'क्लीन करो', 'સાફ કરો',
    ],
  },
  {
    action: 'refill',
    done: true,
    words: [
      'bhari', 'bhar di', 'bhar diya', 'bhar di hai', 'refill kiya', 'refill ki', 'refilled',
      'charge ki', 'charge kiya', 'charging ki', 'top up kiya', 'gas dali', 'भरी', 'भर दी',
      'भर दिया', 'रिफिल किया', 'रिफिल की', 'ભરી',
    ],
  },
  {
    action: 'refill',
    done: false,
    words: ['bharo', 'bhar do', 'refill karo', 'refill kar do', 'top up karo', 'भरो', 'भर दो', 'रिफिल करो'],
  },
  {
    action: 'check',
    done: false,
    words: [
      'check karo', 'check karna', 'check kar lo', 'check kar lena', 'check kijiye', 'check',
      'dekho', 'dekh lo', 'dekhna', 'dekh lena', 'jaancho', 'test karo', 'चेक करो', 'चेक करना',
      'चेक कर लो', 'देखो', 'देख लो', 'देखना', 'જુઓ', 'ચેક કરો',
    ],
  },
];
