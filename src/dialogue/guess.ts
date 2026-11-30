import type { DB, MachineId, SymptomId } from '../domain/types';
import { capitalize, faultPhrase, machinePhrase } from '../i18n/format';
import type { Tpl } from '../i18n/messages';
import { topFaults } from '../kb/stats';
import { getMachine, getTrade } from '../lexicon';
import { fold, tokenize, words } from '../nlu/normalize';
import type { Parsed } from '../nlu/parse';

/**
 * When the app is not sure, it guesses and asks, instead of saying it did
 * not understand. A guess is always read back for a "yes"; nothing is taken
 * as said until then.
 *
 *  - No machine heard: the closest machine name to a word that was said
 *    ("mykrowev" → microwave), from this shop's own list.
 *  - Machine heard, fault not: the commonest fault for that machine in this
 *    shop's own records, or, with no records, the machine's first fault.
 *
 * After two rounds of not understanding, the app stops asking and searches
 * the internet with what it has (when internet answers are on), or offers
 * the Ustaad (when they are not). That part is in technician.ts.
 */

/** Edit distance, for short words. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

const similarity = (a: string, b: string): number => 1 - distance(a, b) / Math.max(a.length, b.length);

/** The machine a garbled word most likely meant, if one is close enough. */
/** Common words that sound like a machine's name and are never one (folded as said words are). */
const EVERYDAY_WORDS = [
  'working', 'work', 'worked', 'works', 'waiting', 'wanting', 'writing', 'wearing', 'warning', 'wiping', 'morning', 'evening',
  'nothing', 'something', 'anything', 'everything', 'running', 'coming', 'going', 'doing', 'saying', 'getting', 'putting',
  'checking', 'trying', 'thinking', 'still', 'earlier', 'broken', 'problem', 'what', 'when', 'where', 'there', 'their', 'which',
  'kaam', 'karna', 'kaha', 'kahan', 'kuch', 'abhi', 'pehle', 'phir', 'wala', 'wali', 'nahi', 'nahin', 'raha', 'rahi', 'rahe',
  'karta', 'karti', 'tha', 'thi', 'the', 'hai', 'haan', 'theek', 'sab', 'bhi', 'aur', 'lekin', 'magar',
];
const EVERYDAY = new Set(EVERYDAY_WORDS.flatMap((w) => [w, fold(w), ...words(tokenize(w)).map((t) => t.fold)]));

export function guessMachine(parsed: Parsed, tradeId: string): MachineId | undefined {
  // Everyday words are never taken for a machine: "it was working" is not "wiring".
  const said = words(parsed.tokens).map((t) => t.fold).filter((w) => w.length >= 3 && !EVERYDAY.has(w));
  // Single words, and two words run together ("micro wave", "washing mashin").
  const candidates = new Set<string>(said);
  said.forEach((w, i) => said[i + 1] && candidates.add(w + said[i + 1]));
  let best: { id: MachineId; score: number } | undefined;
  for (const machine of getTrade(tradeId).machines) {
    for (const name of machine.words) {
      const target = fold(name).replace(/\s+/g, '');
      if (target.length < 4) continue;
      for (const c of candidates) {
        if (c.length < 4) continue;
        const score = similarity(c, target);
        if (score >= 0.7 && (!best || score > best.score)) best = { id: machine.id, score };
      }
    }
  }
  return best?.id;
}

/** The fault to suggest for a machine, and whether it comes from this shop's own records. */
export function guessFault(db: DB, machine: MachineId): { symptoms: SymptomId[]; fromShop: boolean } | undefined {
  const fromRecords = topFaults(db, 50).find((f) => f.machine === machine);
  if (fromRecords) return { symptoms: [fromRecords.symptom], fromShop: true };
  const def = getMachine(machine);
  const first = def?.clarify?.options[0]?.symptoms ?? (def?.symptoms[0] ? [def.symptoms[0]] : undefined);
  return first?.length ? { symptoms: [...first], fromShop: false } : undefined;
}

export const GUESS = {
  machine: {
    hinglish: (f, p) => `Pakka nahi samjha. Kya aap ${machinePhrase(f, p.machine)} ki baat kar rahe ho? Yes ya no?`,
    hi: (f, p) => `पक्का नहीं समझा। क्या आप ${machinePhrase(f, p.machine)} की बात कर रहे हैं? हाँ या ना?`,
    en: (f, p) => `I am not sure I understood. Are you talking about the ${machinePhrase(f, p.machine)}? Yes or no?`,
    gu: (f, p) => `પાકું સમજાયું નહીં. શું તમે ${machinePhrase(f, p.machine)} ની વાત કરો છો? ${f.yes} કે ${f.no}?`,
    mr: (f, p) => `नीट समजले नाही. तुम्ही ${machinePhrase(f, p.machine)} बद्दल बोलत आहात का? ${f.yes} की ${f.no}?`,
    kn: (f, p) => `ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ನೀವು ${machinePhrase(f, p.machine)} ಬಗ್ಗೆ ಹೇಳುತ್ತಿದ್ದೀರಾ? ${f.yes} ಅಥವಾ ${f.no}?`,
  } as Tpl<{ machine: string }>,
  fault: {
    hinglish: (f, p) =>
      `${capitalize(machinePhrase(f, p.machine))} samajh gaya, par dikkat pakki nahi samjhi. Mera andaaza: ${faultPhrase(f, p.symptoms)}${p.fromShop ? ` (shop mein ${machinePhrase(f, p.machine)} ki sabse aam dikkat)` : ''}. Yahi hai? Yes ya no, ya neeche se chuno.`,
    hi: (f, p) =>
      `${machinePhrase(f, p.machine)} समझ गया, पर दिक्कत पक्की नहीं समझी। मेरा अंदाज़ा: ${faultPhrase(f, p.symptoms)}${p.fromShop ? ` (दुकान में ${machinePhrase(f, p.machine)} की सबसे आम दिक्कत)` : ''}। यही है? हाँ या ना, या नीचे से चुनें।`,
    en: (f, p) =>
      `Got it, the ${machinePhrase(f, p.machine)}, but I am not sure of the fault. My guess: ${faultPhrase(f, p.symptoms)}${p.fromShop ? ` (the most common ${machinePhrase(f, p.machine)} fault in this shop)` : ''}. Is that it? Yes or no, or pick one below.`,
    gu: (f, p) =>
      `${machinePhrase(f, p.machine)} સમજાયું, પણ તકલીફ પાકી સમજાઈ નહીં. મારો અંદાજ: ${faultPhrase(f, p.symptoms)}${p.fromShop ? ` (દુકાનમાં ${machinePhrase(f, p.machine)} ની સૌથી સામાન્ય તકલીફ)` : ''}. આ જ છે? ${f.yes} કે ${f.no}, અથવા નીચેથી પસંદ કરો.`,
    mr: (f, p) =>
      `${machinePhrase(f, p.machine)} समजले, पण अडचण नीट समजली नाही. माझा अंदाज: ${faultPhrase(f, p.symptoms)}${p.fromShop ? ` (दुकानात ${machinePhrase(f, p.machine)} ची सर्वात सामान्य अडचण)` : ''}. हीच आहे का? ${f.yes} की ${f.no}, किंवा खालून निवडा.`,
    kn: (f, p) =>
      `${machinePhrase(f, p.machine)} ಅರ್ಥವಾಯಿತು, ಆದರೆ ತೊಂದರೆ ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ನನ್ನ ಊಹೆ: ${faultPhrase(f, p.symptoms)}${p.fromShop ? ` (ಅಂಗಡಿಯಲ್ಲಿ ${machinePhrase(f, p.machine)} ನ ಅತ್ಯಂತ ಸಾಮಾನ್ಯ ತೊಂದರೆ)` : ''}. ಇದೇನಾ? ${f.yes} ಅಥವಾ ${f.no}, ಅಥವಾ ಕೆಳಗಿನಿಂದ ಆರಿಸಿ.`,
  } as Tpl<{ machine: string; symptoms: SymptomId[]; fromShop: boolean }>,
  /** Twice not understood, and internet answers are off: say so, and offer the Ustaad. */
  stuck: {
    hinglish: () => 'Pakka nahi samjha, aur internet search is app mein chalu nahi hai.',
    hi: () => 'पक्का नहीं समझा, और इंटरनेट खोज इस ऐप में चालू नहीं है।',
    en: () => 'I could not be sure, and internet search is not switched on in this app.',
    gu: () => 'પાકું સમજાયું નહીં, અને ઇન્ટરનેટ સર્ચ આ એપમાં ચાલુ નથી.',
    mr: () => 'नीट समजले नाही, आणि इंटरनेट शोध या अ‍ॅपमध्ये चालू नाही.',
    kn: () => 'ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ, ಮತ್ತು ಇಂಟರ್ನೆಟ್ ಹುಡುಕಾಟ ಈ ಆ್ಯಪ್‌ನಲ್ಲಿ ಚಾಲೂ ಇಲ್ಲ.',
  } as Tpl<void>,
  /** Twice not understood: search with what was said. */
  searching: {
    hinglish: () => 'Pakka nahi samjha, isliye jo bola usi se dhoondh raha hoon.',
    hi: () => 'पक्का नहीं समझा, इसलिए जो बोला उसी से ढूँढ रहा हूँ।',
    en: () => 'I could not be sure, so I am looking it up with what you said.',
    gu: () => 'પાકું સમજાયું નહીં, એટલે જે કહ્યું તેનાથી જ શોધું છું.',
    mr: () => 'नीट समजले नाही, म्हणून तुम्ही जे सांगितले त्यावरूनच शोधत आहे.',
    kn: () => 'ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ, ಆದ್ದರಿಂದ ನೀವು ಹೇಳಿದ್ದರಿಂದಲೇ ಹುಡುಕುತ್ತಿದ್ದೇನೆ.',
  } as Tpl<void>,
};
