import type { Conversation, DB, Lang, TechPending, User, UstaadPending } from '../domain/types';
import { ustaadQueue } from '../kb/kb';

/**
 * Sample lines: one button per spoken line in the brief.
 *
 * They exist so a first-time visitor can run every scripted step in a minute
 * without a microphone. A sample is sent with source "sample" and is always
 * labelled as one, so it can never be mistaken for a real transcription.
 */

type Lines = Record<Lang, string>;

export const LINES = {
  ask: {
    hinglish: 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.',
    hi: 'LG सोलो माइक्रोवेव में लाइट चालू है, प्लेट घूम रही है, लेकिन गरम नहीं हो रहा।',
    en: 'LG solo microwave: the light is on, the plate is rotating, but it is not heating.',
    gu: 'LG સોલો માઇક્રોવેવમાં લાઇટ ચાલુ છે, પ્લેટ ફરે છે, પણ ગરમ નથી થતું.',
    mr: 'LG सोलो मायक्रोवेव्हमध्ये लाईट चालू आहे, प्लेट फिरत आहे, पण गरम होत नाही.',
    kn: 'LG ಸೋಲೋ ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ ಲೈಟ್ ಆನ್ ಆಗಿದೆ, ಪ್ಲೇಟ್ ತಿರುಗುತ್ತಿದೆ, ಆದರೆ ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ.',
  },
  diodeOk: { hinglish: 'Diode theek hai.', hi: 'डायोड ठीक है।', en: 'The diode is fine.', gu: 'ડાયોડ બરાબર છે.', mr: 'डायोड ठीक आहे.', kn: 'ಡಯೋಡ್ ಸರಿ ಇದೆ.' },
  vague: {
    hinglish: 'Microwave nahi chal raha',
    hi: 'माइक्रोवेव नहीं चल रहा',
    en: 'The microwave is not working',
    gu: 'માઇક્રોવેવ ચાલતું નથી',
    mr: 'मायक्रोवेव्ह चालत नाही',
    kn: 'ಮೈಕ್ರೋವೇವ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ',
  },
  sparking: {
    hinglish: 'IFB microwave mein sparking',
    hi: 'IFB माइक्रोवेव में स्पार्किंग',
    en: 'IFB microwave is sparking',
    gu: 'IFB માઇક્રોવેવમાં સ્પાર્કિંગ થાય છે',
    mr: 'IFB मायक्रोवेव्हमध्ये स्पार्किंग होत आहे',
    kn: 'IFB ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ ಸ್ಪಾರ್ಕಿಂಗ್ ಆಗುತ್ತಿದೆ',
  },
  job: {
    hinglish: 'LG microwave, heating issue, HV diode badla, 350 rupaye.',
    hi: 'LG माइक्रोवेव, हीटिंग इशू, HV डायोड बदला, 350 रुपये।',
    en: 'LG microwave, heating issue, replaced HV diode, ₹350.',
    gu: 'LG માઇક્રોવેવ, હીટિંગ પ્રોબ્લેમ, HV ડાયોડ બદલ્યો, 350 રૂપિયા.',
    mr: 'LG मायक्रोवेव्ह, हीटिंगचा प्रॉब्लेम, HV डायोड बदलला, 350 रुपये.',
    kn: 'LG ಮೈಕ್ರೋವೇವ್, ಹೀಟಿಂಗ್ ಸಮಸ್ಯೆ, HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, 350 ರೂಪಾಯಿ.',
  },
  jobBig: {
    hinglish: 'LG microwave, heating issue, HV diode badla, 3500 rupaye.',
    hi: 'LG माइक्रोवेव, हीटिंग इशू, HV डायोड बदला, 3500 रुपये।',
    en: 'LG microwave, heating issue, replaced HV diode, ₹3500.',
    gu: 'LG માઇક્રોવેવ, હીટિંગ પ્રોબ્લેમ, HV ડાયોડ બદલ્યો, 3500 રૂપિયા.',
    mr: 'LG मायक्रोवेव्ह, हीटिंगचा प्रॉब्लेम, HV डायोड बदलला, 3500 रुपये.',
    kn: 'LG ಮೈಕ್ರೋವೇವ್, ಹೀಟಿಂಗ್ ಸಮಸ್ಯೆ, HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, 3500 ರೂಪಾಯಿ.',
  },
  newWord: {
    hinglish: 'Naya shabd: pankho matlab fan',
    hi: 'नया शब्द: pankho मतलब fan',
    en: 'New word: pankho means fan',
    gu: 'નવો શબ્દ: pankho એટલે fan',
    mr: 'नवीन शब्द: pankho म्हणजे fan',
    kn: 'ಹೊಸ ಪದ: pankho ಅಂದರೆ fan',
  },
  unsure: {
    hinglish: 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye',
    hi: 'Samsung माइक्रोवेव, गरम नहीं हो रहा, megnetron बदला, 2400 रुपये',
    en: 'Samsung microwave, not heating, replaced megnetron, ₹2400',
    gu: 'Samsung માઇક્રોવેવ, ગરમ નથી થતું, megnetron બદલ્યો, 2400 રૂપિયા',
    mr: 'Samsung मायक्रोवेव्ह, गरम होत नाही, megnetron बदलला, 2400 रुपये',
    kn: 'Samsung ಮೈಕ್ರೋವೇವ್, ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ, megnetron ಬದಲಾಯಿಸಿದೆ, 2400 ರೂಪಾಯಿ',
  },
  // A Gujarati and an English line, to show that either works whatever the screen language.
  // A Gujarati speaker sees it in Gujarati script; everyone else sees it as typed.
  gujarati: {
    hinglish: 'LG microwave garam nathi thatu',
    hi: 'LG microwave garam nathi thatu',
    en: 'LG microwave garam nathi thatu',
    gu: 'LG માઇક્રોવેવ ગરમ નથી થતું',
    mr: 'LG microwave garam nathi thatu',
    kn: 'LG microwave garam nathi thatu',
  },
  english: {
    hinglish: 'LG microwave not heating',
    hi: 'LG microwave not heating',
    en: 'LG microwave not heating',
    gu: 'LG microwave not heating',
    mr: 'LG microwave not heating',
    kn: 'LG microwave not heating',
  },
  noise: { hinglish: 'khrrr… shhh…', hi: 'khrrr… shhh…', en: 'khrrr… shhh…', gu: 'khrrr… shhh…', mr: 'khrrr… shhh…', kn: 'khrrr… shhh…' },
  tip: {
    hinglish: 'HV fuse bhi check karna',
    hi: 'HV फ़्यूज़ भी चेक करना',
    en: 'Also check the HV fuse',
    gu: 'HV ફ્યુઝ પણ ચેક કરજો',
    mr: 'HV फ्यूज पण चेक करा',
    kn: 'HV ಫ್ಯೂಸ್ ಕೂಡ ಚೆಕ್ ಮಾಡಿ',
  },
  answer: {
    hinglish: 'Mica sheet jal gayi hogi, badal do',
    hi: 'माइका शीट जल गयी होगी, बदल दो',
    en: 'The mica sheet must have burnt, replace it',
    gu: 'માઇકા શીટ બળી ગઈ હશે, બદલી નાખો',
    mr: 'मायका शीट जळली असेल, बदलून टाका',
    kn: 'ಮೈಕಾ ಶೀಟ್ ಸುಟ್ಟು ಹೋಗಿರಬಹುದು, ಬದಲಾಯಿಸಿ',
  },
  displayOff: {
    hinglish: 'Display band hai',
    hi: 'डिस्प्ले बंद है',
    en: 'The display is off',
    gu: 'ડિસ્પ્લે બંધ છે',
    mr: 'डिस्प्ले बंद आहे',
    kn: 'ಡಿಸ್ಪ್ಲೇ ಆಫ್ ಆಗಿದೆ',
  },
  litNoHeat: {
    hinglish: 'Light chalu hai par garam nahi ho raha',
    hi: 'लाइट चालू है पर गरम नहीं हो रहा',
    en: 'The light is on but it is not heating',
    gu: 'લાઇટ ચાલુ છે પણ ગરમ નથી થતું',
    mr: 'लाईट चालू आहे पण गरम होत नाही',
    kn: 'ಲೈಟ್ ಆನ್ ಆಗಿದೆ ಆದರೆ ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ',
  },
  haan: { hinglish: 'Haan', hi: 'हाँ', en: 'Haan', gu: 'હા', mr: 'होय', kn: 'ಹೌದು' },
  hmm: { hinglish: 'Hmm', hi: 'हम्म', en: 'Hmm', gu: 'હમ્મ', mr: 'हं', kn: 'ಹ್ಮ್' },
  paisa: { hinglish: 'Paisa', hi: 'पैसा', en: 'Amount', gu: 'પૈસા', mr: 'पैसे', kn: 'ಹಣ' },
  part: { hinglish: 'Part', hi: 'पार्ट', en: 'Part', gu: 'પાર્ટ', mr: 'पार्ट', kn: 'ಪಾರ್ಟ್' },
  machine: { hinglish: 'Machine', hi: 'मशीन', en: 'Machine', gu: 'મશીન', mr: 'मशीन', kn: 'ಮೆಷಿನ್' },
  next: { hinglish: 'Next', hi: 'अगला', en: 'Next', gu: 'આગળ', mr: 'पुढे', kn: 'ಮುಂದೆ' },
  // The guided story's later acts.
  plate: {
    hinglish: 'LG microwave mein light jal rahi hai par plate nahi ghoom rahi',
    hi: 'LG माइक्रोवेव में लाइट जल रही है पर प्लेट नहीं घूम रही',
    en: 'LG microwave: the light is on but the plate is not turning',
    gu: 'LG માઇક્રોવેવમાં લાઇટ ચાલુ છે પણ પ્લેટ ફરતી નથી',
    mr: 'LG मायक्रोवेव्हमध्ये लाईट चालू आहे पण प्लेट फिरत नाही',
    kn: 'LG ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ ಲೈಟ್ ಆನ್ ಆಗಿದೆ ಆದರೆ ಪ್ಲೇಟ್ ತಿರುಗುತ್ತಿಲ್ಲ',
  },
  worked: { hinglish: 'Kaam ban gaya', hi: 'काम बन गया', en: 'It worked', gu: 'કામ થઈ ગયું', mr: 'काम झाले', kn: 'ಕೆಲಸ ಆಯಿತು' },
  coupler: { hinglish: 'Coupler badla', hi: 'कपलर बदला', en: 'Replaced the coupler', gu: 'કપલર બદલ્યું', mr: 'कपलर बदलला', kn: 'ಕಪ್ಲರ್ ಬದಲಿಸಿದೆ' },
  amount: { hinglish: '150', hi: '150', en: '150', gu: '150', mr: '150', kn: '150' },
  smell: {
    hinglish: 'Whirlpool fridge se smell aa rahi hai',
    hi: 'व्हर्लपूल फ्रिज से बदबू आ रही है',
    en: 'The Whirlpool fridge has a burning smell',
    gu: 'વ્હર્લપૂલ ફ્રિજમાંથી વાસ આવે છે',
    mr: 'व्हर्लपूल फ्रीजमधून वास येत आहे',
    kn: 'ವರ್ಲ್‌ಪೂಲ್ ಫ್ರಿಜ್‌ನಿಂದ ವಾಸನೆ ಬರುತ್ತಿದೆ',
  },
} as const satisfies Record<string, Lines>;

export type LineKey = keyof typeof LINES;

/**
 * A sample line in the person's language: what a technician says at the
 * bench, in that language's own script, with the English technical words
 * ("HV diode", "LG") technicians keep. Every line means the same in all six
 * languages; samples.test.ts checks that the parser reads them alike.
 */
export const line = (key: LineKey, lang: Lang): string => (LINES[key] as Lines)[lang];

const pickAll = (keys: LineKey[], lang: Lang): string[] => keys.map((key) => line(key, lang));

/** Samples that fit what the app is waiting for right now. */
export function samplesFor(db: DB, user: User, convo: Conversation | undefined): string[] {
  const lang = user.lang;
  const pending = (convo?.pending ?? null) as TechPending | UstaadPending | null;

  if (user.role === 'ustaad') {
    switch (pending?.kind) {
      case 'review_fix':
        return ['Yes', 'No', line('haan', lang)];
      case 'tip_window':
        return [line('tip', lang), line('next', lang)];
      case 'tip_confirm':
      case 'answer_confirm':
      case 'confirm_word':
        return ['Yes', 'No', line('hmm', lang)];
      case 'answer_question':
        return [line('answer', lang)];
      default:
        return ustaadQueue(db, user.id).length ? [] : pickAll(['newWord'], lang);
    }
  }

  switch (pending?.kind) {
    case 'confirm_job':
    case 'confirm_escalate':
    case 'confirm_word':
    case 'confirm_duplicate':
      return ['Yes', 'No', line('haan', lang), line('hmm', lang)];
    case 'fix_what':
      return pickAll(['paisa', 'part', 'machine'], lang);
    case 'confirm_amount':
      return ['350', '3500'];
    case 'fix_field':
    case 'job_missing':
      if (pending.field === 'amount') return ['400'];
      if (pending.field === 'machine') return ['Samsung microwave'];
      if (pending.field === 'symptom') return [line('litNoHeat', lang)];
      return ['magnetron'];
    case 'clarify_symptom':
      return pickAll(['displayOff', 'litNoHeat'], lang);
    case 'ask_machine':
      return ['Microwave'];
    case 'web_lookup':
    case 'web_followup':
      // The buttons under an internet answer say what can be said next.
      return [];
    default:
      break;
  }

  const starters: LineKey[] = ['ask', 'vague', 'sparking', 'job', 'newWord', 'gujarati', 'english', 'jobBig', 'unsure', 'noise'];
  if (convo?.lastDiagnosis && !convo.lastDiagnosis.fromWeb) return pickAll(['diodeOk', 'job', ...starters.filter((k) => k !== 'job')], lang);
  return pickAll(starters, lang);
}
