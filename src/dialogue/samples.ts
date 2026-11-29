import { isExtraLang, type BaseLang, type Conversation, type DB, type Lang, type TechPending, type User, type UstaadPending } from '../domain/types';
import { ustaadQueue } from '../kb/kb';

/**
 * Sample lines: one button per spoken line in the brief.
 *
 * They exist so a first-time visitor can run every scripted step in a minute
 * without a microphone. A sample is sent with source "sample" and is always
 * labelled as one, so it can never be mistaken for a real transcription.
 */

type Lines = Record<BaseLang, string>;

export const LINES = {
  ask: {
    hinglish: 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.',
    hi: 'LG सोलो माइक्रोवेव में लाइट चालू है, प्लेट घूम रही है, लेकिन गरम नहीं हो रहा।',
    en: 'LG solo microwave: the light is on, the plate is rotating, but it is not heating.',
  },
  diodeOk: { hinglish: 'Diode theek hai.', hi: 'डायोड ठीक है।', en: 'The diode is fine.' },
  vague: { hinglish: 'Microwave nahi chal raha', hi: 'माइक्रोवेव नहीं चल रहा', en: 'The microwave is not working' },
  sparking: { hinglish: 'IFB microwave mein sparking', hi: 'IFB माइक्रोवेव में स्पार्किंग', en: 'IFB microwave is sparking' },
  job: {
    hinglish: 'LG microwave, heating issue, HV diode badla, 350 rupaye.',
    hi: 'LG माइक्रोवेव, हीटिंग इशू, HV डायोड बदला, 350 रुपये।',
    en: 'LG microwave, heating issue, replaced HV diode, ₹350.',
  },
  jobBig: {
    hinglish: 'LG microwave, heating issue, HV diode badla, 3500 rupaye.',
    hi: 'LG माइक्रोवेव, हीटिंग इशू, HV डायोड बदला, 3500 रुपये।',
    en: 'LG microwave, heating issue, replaced HV diode, ₹3500.',
  },
  newWord: { hinglish: 'Naya shabd: pankho matlab fan', hi: 'नया शब्द: pankho मतलब fan', en: 'New word: pankho means fan' },
  unsure: {
    hinglish: 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye',
    hi: 'Samsung माइक्रोवेव, गरम नहीं हो रहा, megnetron बदला, 2400 रुपये',
    en: 'Samsung microwave, not heating, replaced megnetron, ₹2400',
  },
  gujarati: { hinglish: 'LG microwave garam nathi thatu', hi: 'LG microwave garam nathi thatu', en: 'LG microwave garam nathi thatu' },
  english: { hinglish: 'LG microwave not heating', hi: 'LG microwave not heating', en: 'LG microwave not heating' },
  noise: { hinglish: 'khrrr… shhh…', hi: 'khrrr… shhh…', en: 'khrrr… shhh…' },
  tip: { hinglish: 'HV fuse bhi check karna', hi: 'HV फ़्यूज़ भी चेक करना', en: 'Also check the HV fuse' },
  answer: {
    hinglish: 'Mica sheet jal gayi hogi, badal do',
    hi: 'माइका शीट जल गयी होगी, बदल दो',
    en: 'The mica sheet must have burnt, replace it',
  },
  displayOff: { hinglish: 'Display band hai', hi: 'डिस्प्ले बंद है', en: 'The display is off' },
  litNoHeat: {
    hinglish: 'Light chalu hai par garam nahi ho raha',
    hi: 'लाइट चालू है पर गरम नहीं हो रहा',
    en: 'The light is on but it is not heating',
  },
  haan: { hinglish: 'Haan', hi: 'हाँ', en: 'Haan' },
  hmm: { hinglish: 'Hmm', hi: 'हम्म', en: 'Hmm' },
  paisa: { hinglish: 'Paisa', hi: 'पैसा', en: 'Amount' },
  part: { hinglish: 'Part', hi: 'पार्ट', en: 'Part' },
  machine: { hinglish: 'Machine', hi: 'मशीन', en: 'Machine' },
  next: { hinglish: 'Next', hi: 'अगला', en: 'Next' },
} as const satisfies Record<string, Lines>;

export type LineKey = keyof typeof LINES;

/**
 * A sample line in the person's language. The added languages use the
 * Hinglish line: samples are what a technician says at the bench, which the
 * parser understands in Hinglish, Hindi, English and Gujarati words; the
 * interface around them is fully translated.
 */
export const line = (key: LineKey, lang: Lang): string => (LINES[key] as Lines)[isExtraLang(lang) ? 'hinglish' : lang];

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
