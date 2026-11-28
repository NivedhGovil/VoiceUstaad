import { fold } from '../nlu/normalize';

/**
 * Makes Roman-script Hinglish sayable by a Hindi voice.
 *
 * Rameshbhai's tips and answers are kept exactly as he said them, often in
 * Roman script ("Mica sheet jal gayi hogi, badal do"). A Hindi voice reads
 * Roman letters with English sounds, so for speech only, everyday Hindi words
 * are respelt in Devanagari. English words ("mica sheet", "fuse") are left
 * alone, because the voice already reads those correctly. The shown text is
 * never changed.
 */

const WORDS: Array<[string, string]> = [
  // --- is / be ---
  ['hai', 'है'], ['hain', 'हैं'], ['ho', 'हो'], ['hoga', 'होगा'], ['hogi', 'होगी'], ['honge', 'होंगे'],
  ['hua', 'हुआ'], ['hui', 'हुई'], ['hue', 'हुए'], ['hota', 'होता'], ['hoti', 'होती'], ['hote', 'होते'],
  ['tha', 'था'], ['thi', 'थी'], ['hona', 'होना'], ['hone', 'होने'],
  ['raha', 'रहा'], ['rahi', 'रही'], ['rahe', 'रहे'], ['rehta', 'रहता'], ['rehti', 'रहती'],
  // --- do ---
  ['kar', 'कर'], ['karo', 'करो'], ['karna', 'करना'], ['karne', 'करने'], ['karke', 'करके'], ['karta', 'करता'],
  ['karti', 'करती'], ['karte', 'करते'], ['kiya', 'किया'], ['kiye', 'किए'], ['karega', 'करेगा'],
  ['karenge', 'करेंगे'], ['kijiye', 'कीजिए'], ['karein', 'करें'],
  // --- give / take / go / come ---
  ['do', 'दो'], ['dena', 'देना'], ['diya', 'दिया'], ['di', 'दी'], ['dijiye', 'दीजिए'], ['de', 'दे'],
  ['lo', 'लो'], ['lena', 'लेना'], ['liya', 'लिया'], ['le', 'ले'],
  ['gaya', 'गया'], ['gayi', 'गयी'], ['gai', 'गई'], ['gaye', 'गए'], ['jao', 'जाओ'], ['jana', 'जाना'],
  ['jata', 'जाता'], ['jati', 'जाती'], ['jaye', 'जाए'], ['jayega', 'जाएगा'], ['jayegi', 'जाएगी'],
  ['aaya', 'आया'], ['aayi', 'आई'], ['aata', 'आता'], ['aati', 'आती'], ['aana', 'आना'], ['aane', 'आने'],
  ['aaye', 'आए'], ['aayega', 'आएगा'],
  // --- repair verbs ---
  ['badal', 'बदल'], ['badlo', 'बदलो'], ['badla', 'बदला'], ['badli', 'बदली'], ['badalna', 'बदलना'],
  ['badalne', 'बदलने'], ['dekho', 'देखो'], ['dekh', 'देख'], ['dekhna', 'देखना'], ['dekha', 'देखा'],
  ['lagao', 'लगाओ'], ['lagana', 'लगाना'], ['lagaya', 'लगाया'], ['laga', 'लगा'], ['lagta', 'लगता'],
  ['nikalo', 'निकालो'], ['nikaalo', 'निकालो'], ['nikla', 'निकला'], ['nikli', 'निकली'], ['nikalna', 'निकालना'],
  ['kholo', 'खोलो'], ['kholna', 'खोलना'], ['khol', 'खोल'], ['jodo', 'जोड़ो'], ['jod', 'जोड़'],
  ['bharo', 'भरो'], ['bhari', 'भरी'], ['bharna', 'भरना'], ['bharne', 'भरने'], ['dhoondho', 'ढूँढो'],
  ['rakho', 'रखो'], ['rakhna', 'रखना'], ['chalao', 'चलाओ'], ['chalana', 'चलाना'], ['chalu', 'चालू'],
  ['chal', 'चल'], ['chalta', 'चलता'], ['chalti', 'चलती'], ['jal', 'जल'], ['jala', 'जला'], ['jali', 'जली'],
  ['jalne', 'जलने'], ['ude', 'उड़े'], ['ud', 'उड़'], ['uda', 'उड़ा'], ['toota', 'टूटा'], ['tooti', 'टूटी'],
  ['ghoom', 'घूम'], ['bolo', 'बोलो'], ['batao', 'बताओ'], ['poochho', 'पूछो'], ['pooch', 'पूछ'],
  ['samajh', 'समझ'], ['milao', 'मिलाओ'], ['naapo', 'नापो'], ['kaso', 'कसो'], ['kasna', 'कसना'],
  // --- states ---
  ['kharab', 'ख़राब'], ['theek', 'ठीक'], ['thik', 'ठीक'], ['sahi', 'सही'], ['galat', 'ग़लत'], ['saaf', 'साफ़'],
  ['band', 'बंद'], ['garam', 'गरम'], ['thanda', 'ठंडा'], ['thandi', 'ठंडी'], ['geela', 'गीला'],
  ['sookha', 'सूखा'], ['dheela', 'ढीला'], ['naya', 'नया'], ['nayi', 'नई'], ['purana', 'पुराना'],
  ['purani', 'पुरानी'], ['pakka', 'पक्का'], ['kam', 'कम'], ['zyada', 'ज़्यादा'], ['jyada', 'ज़्यादा'],
  ['thoda', 'थोड़ा'], ['bahut', 'बहुत'], ['poora', 'पूरा'], ['pura', 'पूरा'], ['bilkul', 'बिल्कुल'],
  // --- small words ---
  ['bhi', 'भी'], ['hi', 'ही'], ['toh', 'तो'], ['aur', 'और'], ['ya', 'या'], ['lekin', 'लेकिन'],
  ['par', 'पर'], ['agar', 'अगर'], ['nahi', 'नहीं'], ['nahin', 'नहीं'], ['mat', 'मत'], ['na', 'ना'],
  ['ka', 'का'], ['ki', 'की'], ['ke', 'के'], ['ko', 'को'], ['se', 'से'], ['mein', 'में'], ['pe', 'पे'],
  ['tak', 'तक'], ['ye', 'ये'], ['yeh', 'यह'], ['wo', 'वो'], ['woh', 'वह'], ['isme', 'इसमें'],
  ['usme', 'उसमें'], ['iska', 'इसका'], ['uska', 'उसका'], ['iski', 'इसकी'], ['uski', 'उसकी'],
  ['kya', 'क्या'], ['kyun', 'क्यों'], ['kaise', 'कैसे'], ['kab', 'कब'], ['kahan', 'कहाँ'],
  ['kaun', 'कौन'], ['kaunsa', 'कौन सा'], ['kitna', 'कितना'], ['jab', 'जब'], ['tab', 'तब'],
  ['phir', 'फिर'], ['fir', 'फिर'], ['abhi', 'अभी'], ['kabhi', 'कभी'], ['hamesha', 'हमेशा'],
  ['pehle', 'पहले'], ['pahle', 'पहले'], ['baad', 'बाद'], ['saath', 'साथ'], ['sirf', 'सिर्फ़'],
  ['dobara', 'दोबारा'], ['wapas', 'वापस'], ['zaroor', 'ज़रूर'], ['jaroor', 'ज़रूर'], ['shayad', 'शायद'],
  ['andar', 'अंदर'], ['bahar', 'बाहर'], ['upar', 'ऊपर'], ['neeche', 'नीचे'], ['paas', 'पास'],
  ['wala', 'वाला'], ['wali', 'वाली'], ['wale', 'वाले'], ['chahiye', 'चाहिए'], ['padega', 'पड़ेगा'],
  ['sakta', 'सकता'], ['sakti', 'सकती'], ['sakte', 'सकते'], ['baar', 'बार'], ['kaam', 'काम'],
  ['cheez', 'चीज़'], ['dhyan', 'ध्यान'], ['dhyaan', 'ध्यान'], ['paani', 'पानी'], ['pani', 'पानी'],
  ['awaaz', 'आवाज़'], ['hawa', 'हवा'], ['bijli', 'बिजली'], ['taar', 'तार'], ['jagah', 'जगह'],
  ['matlab', 'मतलब'], ['jaldi', 'जल्दी'], ['dheere', 'धीरे'], ['aaram', 'आराम'], ['haath', 'हाथ'],
  ['paisa', 'पैसा'], ['paise', 'पैसे'], ['rupaye', 'रुपये'], ['sawaal', 'सवाल'], ['jawab', 'जवाब'],
  // --- common repair loan-words that a Hindi voice says better in Devanagari ---
  ['check', 'चेक'], ['test', 'टेस्ट'], ['service', 'सर्विस'], ['leak', 'लीक'], ['gas', 'गैस'],
  ['plug', 'प्लग'], ['switch', 'स्विच'], ['main', 'मेन'],
];

const LEXICON = new Map<string, string>();
for (const [roman, deva] of WORDS) {
  if (!LEXICON.has(roman)) LEXICON.set(roman, deva);
  const key = `~${fold(roman)}`;
  if (!LEXICON.has(key)) LEXICON.set(key, deva);
}

/** The shop's people in the seeded demo, so the Hindi voice says their names properly. */
const NAMES: Record<string, string> = {
  rohan: 'रोहन', rameshbhai: 'रमेशभाई', imran: 'इमरान', jignesh: 'जिग्नेश', sunil: 'सुनील',
  hasmukhbhai: 'हसमुखभाई', shah: 'शाह',
};

export function nameForHindiVoice(name: string): string {
  return name
    .split(/(\s+)/)
    .map((part) => NAMES[part.toLowerCase()] ?? part)
    .join('');
}

/** Exact spelling first. Looser spellings only for longer words, so English "bad" is never read as "baad". */
const lookup = (word: string): string | undefined => {
  const lower = word.toLowerCase();
  return LEXICON.get(lower) ?? (lower.length >= 5 ? LEXICON.get(`~${fold(lower)}`) : undefined);
};

/**
 * Respell everyday Hindi words for a Hindi voice. Text that is already in
 * Devanagari, or that reads as plain English, is returned unchanged.
 */
export function hinglishForHindiVoice(text: string): string {
  const tokens = text.split(/([A-Za-z]+)/);
  const latin = tokens.filter((_, i) => i % 2 === 1);
  if (!latin.length) return text;
  const known = latin.filter((word) => lookup(word)).length;
  // Mostly unknown words means English, not Hinglish: leave it for the voice to read as English.
  if (known / latin.length < 0.3) return text;
  return tokens.map((token, i) => (i % 2 === 1 ? lookup(token) ?? token : token)).join('');
}
