import { isExtraLang, type BaseLang, type Customer, type ExtraLang, type FixKey, type Lang, type LocalText } from '../domain/types';
import { getMachine } from '../lexicon';
import {
  asSaid, asShown, capitalize, checkLines, customerPossessive, faultPhrase, fixCheck, fixDone, fixFinding, fixTally, machinePhrase,
  makeFmt, quietTip, sayOnly, screenOnly, splitFix, type Fmt,
} from './format';

/**
 * Every line the app says, in Hinglish, Hindi and English.
 *
 * Replies keep a fixed order so they can be acted on after one hearing:
 * first what was heard, then any warning, then the action. Detail goes on
 * the screen. Each template is rendered twice: once to show, once to speak.
 */

export interface Rendered {
  text: string;
  say: { hi: string; en: string };
}

/**
 * A reply in every language. The three base languages are written here; the
 * others (Gujarati, Marathi, Kannada) are added from src/i18n/locales, where
 * the type makes every template required.
 */
export type Tpl<P> = Record<BaseLang, (f: Fmt, p: P) => string> & Partial<Record<ExtraLang, (f: Fmt, p: P) => string>>;

export function render<P>(tpl: Tpl<P>, lang: Lang, p: P): Rendered {
  const r = renderRaw(tpl, lang, p);
  return { text: asShown(r.text), say: { hi: asSaid(r.say.hi), en: asSaid(r.say.en) } };
}

function renderRaw<P>(tpl: Tpl<P>, lang: Lang, p: P): Rendered {
  if (isExtraLang(lang)) {
    const fn = tpl[lang] ?? tpl.en;
    // Spoken by a voice for that language, from the same native-script text.
    return { text: fn(makeFmt(lang, 'show'), p), say: { hi: fn(makeFmt(lang, 'say'), p), en: '' } };
  }
  const text = tpl[lang](makeFmt(lang, 'show'), p);
  if (lang === 'en') return { text, say: { hi: '', en: tpl.en(makeFmt('en', 'say'), p) } };
  return {
    text,
    // Hinglish and Hindi are both spoken by a Hindi voice from Devanagari;
    // the Roman form is the fallback for devices that only have an English voice.
    say: { hi: tpl.hi(makeFmt('hi', 'say'), p), en: tpl.hinglish(makeFmt('hinglish', 'say'), p) },
  };
}

const same = (fn: (f: Fmt) => string): Tpl<void> => ({ hinglish: fn, hi: fn, en: fn });
const fixed = (hinglish: string, hi: string, en: string): Tpl<void> => ({
  hinglish: () => hinglish,
  hi: () => hi,
  en: () => en,
});

const safetyOf = (f: Fmt, machine?: string): string => {
  const def = getMachine(machine);
  return def ? f.label(def.safety) : '';
};

const join = (...parts: Array<string | undefined | false>): string => parts.filter(Boolean).join(' ');

/** A tip or an answer is kept as it was said. Make sure it ends before the next sentence begins. */
const sentence = (f: Fmt, text: string): string => {
  const trimmed = text.trim();
  if (!trimmed || /[.!?।]$/.test(trimmed)) return trimmed;
  return `${trimmed}${f.lang === 'hi' ? '।' : '.'}`;
};

/** Said with a fix that is back with the Ustaad for another look. */
export interface RecheckNote {
  repeatVisits: number;
  ustaad: string;
}

const recheckLine = (f: Fmt, note: RecheckNote | undefined): string | false => {
  if (!note) return false;
  if (f.lang === 'hi') {
    return note.repeatVisits > 0
      ? `इस फ़िक्स के बाद ${f.n(note.repeatVisits)} बार ग्राहक वापस आया, ${f.name(note.ustaad)} दोबारा चेक कर रहे हैं।`
      : `${f.name(note.ustaad)} इस फ़िक्स को दोबारा चेक कर रहे हैं।`;
  }
  if (f.lang === 'en') {
    return note.repeatVisits > 0
      ? `After this fix the customer came back ${f.n(note.repeatVisits)} ${note.repeatVisits === 1 ? 'time' : 'times'}, and ${note.ustaad} is checking it again.`
      : `${note.ustaad} is checking this fix again.`;
  }
  return note.repeatVisits > 0
    ? `Is fix ke baad ${f.n(note.repeatVisits)} baar customer wapas aaya, ${note.ustaad} dobara check kar rahe hain.`
    : `${note.ustaad} is fix ko dobara check kar rahe hain.`;
};

/* ------------------------------------------------------------------ */
/* Technician                                                          */
/* ------------------------------------------------------------------ */

export interface DiagnosisParams {
  machine: string;
  brand?: string;
  symptoms: string[];
  group: { kind: 'brand' | 'machine'; id: string };
  total: number;
  count: number;
  fix: FixKey;
  tip?: LocalText;
  bill?: number;
  recheck?: RecheckNote;
}

const groupName = (f: Fmt, group: DiagnosisParams['group']): string =>
  capitalize(group.kind === 'brand' ? f.brand(group.id) : f.machine(group.id));

/** "LG microwave, garam nahi ho raha. Plug nikaalo, … LG ke aise 11 mein se 9 mein HV diode kharab nikla. …" */
export const diagnosis: Tpl<DiagnosisParams> = {
  hinglish: (f, p) =>
    join(
      screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`),
      safetyOf(f, p.machine),
      // Said: what to do first, then how often it was the cause. Shown: the finding in full.
      sayOnly(`${capitalize(fixCheck(f, p.fix))}. ${fixTally(f, p.fix, p.count, p.total)}`),
      screenOnly(`${groupName(f, p.group)} ke aise ${f.n(p.total)} mein se ${f.n(p.count)} mein ${fixFinding(f, p.fix)}.`),
      recheckLine(f, p.recheck),
      p.tip && sentence(f, f.local(quietTip(p.tip))),
      p.bill !== undefined && screenOnly(`Bill lagbhag ${f.rs(p.bill)}.`),
    ),
  hi: (f, p) =>
    join(
      screenOnly(`${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}।`),
      safetyOf(f, p.machine),
      sayOnly(`${fixCheck(f, p.fix)}। ${fixTally(f, p.fix, p.count, p.total)}`),
      screenOnly(`${groupName(f, p.group)} के ऐसे ${f.n(p.total)} में से ${f.n(p.count)} में ${fixFinding(f, p.fix)}।`),
      recheckLine(f, p.recheck),
      p.tip && sentence(f, f.local(quietTip(p.tip))),
      p.bill !== undefined && screenOnly(`बिल लगभग ${f.rs(p.bill)}।`),
    ),
  en: (f, p) =>
    join(
      screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`),
      safetyOf(f, p.machine),
      sayOnly(`${capitalize(fixCheck(f, p.fix))}. ${fixTally(f, p.fix, p.count, p.total)}`),
      screenOnly(`In ${f.n(p.count)} of ${f.n(p.total)} ${
        p.group.kind === 'brand' ? f.brand(p.group.id) : f.machine(p.group.id)
      } jobs like this, ${fixFinding(f, p.fix)}.`),
      recheckLine(f, p.recheck),
      p.tip && sentence(f, f.local(quietTip(p.tip))),
      p.bill !== undefined && screenOnly(`Bill is about ${f.rs(p.bill)}.`),
    ),
};

/** "Toh magnetron check karo. 11 mein se 2 baar wahi nikla." */
export const nextFix: Tpl<{ fix: FixKey; count: number; total: number; recheck?: RecheckNote }> = {
  hinglish: (f, p) => join(`Toh ${fixCheck(f, p.fix)}. ${fixTally(f, p.fix, p.count, p.total)}`, recheckLine(f, p.recheck)),
  hi: (f, p) => join(`तो ${fixCheck(f, p.fix)}। ${fixTally(f, p.fix, p.count, p.total)}`, recheckLine(f, p.recheck)),
  en: (f, p) => join(`Then ${fixCheck(f, p.fix)}. ${fixTally(f, p.fix, p.count, p.total)}`, recheckLine(f, p.recheck)),
};

/** Answer that rests on the Ustaad's own reply. Safety warning still comes first. */
export const ustaadAnswer: Tpl<{
  machine: string;
  brand?: string;
  symptoms: string[];
  ustaad: string;
  answer: string;
  prefix?: boolean;
}> = {
  hinglish: (f, p) =>
    join(
      p.prefix && 'Jawab aa gaya.',
      `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      safetyOf(f, p.machine),
      `${p.ustaad} ka jawab: ${sentence(f, f.free(p.answer))}`,
    ),
  hi: (f, p) =>
    join(
      p.prefix && 'जवाब आ गया।',
      `${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}।`,
      safetyOf(f, p.machine),
      `${f.name(p.ustaad)} का जवाब: ${sentence(f, f.free(p.answer))}`,
    ),
  en: (f, p) =>
    join(
      p.prefix && 'The answer has come.',
      `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      safetyOf(f, p.machine),
      `${p.ustaad} says: ${sentence(f, f.free(p.answer))}`,
    ),
};

/** The machine's own either-or question, e.g. "Display band hai, ya light chalu hai par garam nahi ho raha?" */
/** The machine's own either-or question; equipment without one is asked what the trouble is. */
const clarifyQuestion = (f: Fmt, machine: string, ask: (f: Fmt, p: { machine: string }) => string): string => {
  const question = getMachine(machine)?.clarify?.question;
  return question ? f.label(question) : ask(f, { machine });
};

export const clarify: Tpl<{ machine: string }> = {
  hinglish: (f, p) => clarifyQuestion(f, p.machine, askSymptom.hinglish),
  hi: (f, p) => clarifyQuestion(f, p.machine, askSymptom.hi),
  en: (f, p) => clarifyQuestion(f, p.machine, askSymptom.en),
};

export const askMachine = fixed('Kaunsi machine hai?', 'कौन सी मशीन है?', 'Which machine is it?');

export const askSymptom: Tpl<{ machine: string }> = {
  hinglish: (f, p) => `${capitalize(f.machine(p.machine))} mein kya dikkat hai?`,
  hi: (f, p) => `${f.machine(p.machine)} में क्या दिक्कत है?`,
  en: (f, p) => `What is wrong with the ${f.machine(p.machine)}?`,
};

export const noRecord: Tpl<{ ustaad: string }> = {
  hinglish: (_f, p) => `Jo tareeke the, sab dekh liye. Ab ${p.ustaad} ko bhej doon?`,
  hi: (f, p) => `जो तरीक़े थे, सब देख लिए। अब ${f.name(p.ustaad)} को भेज दूँ?`,
  en: (_f, p) => `We have tried what we could. Shall I send it to ${p.ustaad} now?`,
};

export const sent = fixed(
  'Bhej diya. Jawab aane tak part mat badlo.',
  'भेज दिया। जवाब आने तक पार्ट मत बदलो।',
  'Sent. Do not replace any part until the answer comes.',
);

export const notSent = fixed(
  'Theek hai, nahi bheja. Bina pakka kiye part mat badlo.',
  'ठीक है, नहीं भेजा। बिना पक्का किए पार्ट मत बदलो।',
  'Okay, not sent. Do not replace a part until it is confirmed.',
);

export const alreadySent: Tpl<{ ustaad: string }> = {
  hinglish: (_f, p) => `Ye sawaal pehle se ${p.ustaad} ke paas hai. Jawab aane tak part mat badlo.`,
  hi: (f, p) => `यह सवाल पहले से ${f.name(p.ustaad)} के पास है। जवाब आने तक पार्ट मत बदलो।`,
  en: (_f, p) => `${p.ustaad} already has this question. Do not replace any part until the answer comes.`,
};

/*
 * When a line could not be used. Each cause has its own words, so nobody is
 * told to move the phone because a word was unknown or a service was down.
 * "Bring the phone closer" is said only when the microphone level was
 * measured and was weak (see voice/audio/analyse.ts).
 */

/** The brief's line. Only for a recording whose measured level was weak. */
export const noise = fixed(
  'Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.',
  'आवाज़ साफ़ नहीं आई। फ़ोन पास लाकर दोबारा बोलो।',
  'The microphone picked up very little sound. Hold the phone a little closer and say it again.',
);

/** Nothing stood out from the room's own sound. */
export const noSpeech = fixed(
  'Koi bolta hua sunai nahi diya. Bolo dabao aur dobara bolo.',
  'कोई बोलता हुआ सुनाई नहीं दिया। बोलें दबाएँ और दोबारा बोलें।',
  "I couldn't detect speech. Please try speaking again.",
);

/** No signal at all: muted, covered or dead microphone. */
export const silentMic = fixed(
  'Mic se koi awaaz nahi aayi. Dekho mic band ya dhaka toh nahi hai, phir dobara bolo.',
  'माइक से कोई आवाज़ नहीं आई। देखें माइक बंद या ढका तो नहीं है, फिर दोबारा बोलें।',
  'No sound reached the microphone. Check that it is not muted or covered, then try again.',
);

/** A tap and a stop, with no time to speak. */
export const tooShort = fixed(
  'Recording bahut chhoti thi. Bolo dabao, poori baat bolo, phir Ruko dabao.',
  'रिकॉर्डिंग बहुत छोटी थी। बोलें दबाएँ, पूरी बात बोलें, फिर रुकें दबाएँ।',
  'That recording was too short. Tap Speak, say the whole thing, then tap Stop.',
);

/** Sound, but buried in a loud background. */
export const noisyAudio = fixed(
  'Peeche shor bahut hai. Thoda shaant jagah se dobara bolo.',
  'पीछे शोर बहुत है। थोड़ी शांत जगह से दोबारा बोलें।',
  'There is a lot of background noise. Please try again, away from the noise if you can.',
);

/** Speech was there, but the engine returned no words. */
export const unclearWords = fixed(
  'Awaaz aayi, par shabd saaf samajh nahi aaye. Dobara bolo, ya likh do.',
  'आवाज़ आई, पर शब्द साफ़ समझ नहीं आए। दोबारा बोलें, या लिख दें।',
  "I heard you, but couldn't understand the words clearly. Please say it again, or type it.",
);

/** No words came back, and the level could not be measured on this device. */
export const noWords = fixed(
  'Koi shabd nahi mila. Dobara bolo, ya likh do.',
  'कोई शब्द नहीं मिला। दोबारा बोलें, या लिख दें।',
  "I didn't get any words. Please say it again, or type it.",
);

const quoteOf = (text: string): string => {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};

/**
 * Words came through, but they name neither a machine nor a fault. What was
 * heard is shown, so a misheard word can be spotted and corrected; it is not
 * read aloud, which would only repeat the mistake.
 */
export const notUnderstoodHeard: Tpl<{ text: string }> = {
  hinglish: (f, p) =>
    f.mode === 'show'
      ? `Suna: "${quoteOf(p.text)}". Par machine ya dikkat samajh nahi aayi. Machine aur dikkat bolo, ya upar likha theek karo.`
      : 'Suna, par machine ya dikkat samajh nahi aayi. Machine aur dikkat bolo.',
  hi: (f, p) =>
    f.mode === 'show'
      ? `सुना: "${quoteOf(p.text)}"। पर मशीन या दिक्कत समझ नहीं आई। मशीन और दिक्कत बोलें, या लिखा हुआ ठीक करें।`
      : 'सुना, पर मशीन या दिक्कत समझ नहीं आई। मशीन और दिक्कत बोलें।',
  en: (f, p) =>
    f.mode === 'show'
      ? `I heard "${quoteOf(p.text)}", but couldn't tell the machine or the fault. Say the machine and the fault, or correct the words.`
      : "I heard you, but couldn't tell the machine or the fault. Please say the machine and the fault.",
};

/** The same, for typed text. */
export const notUnderstoodTyped = fixed(
  'Ye samajh nahi aaya. Machine aur dikkat likho, jaise "LG microwave garam nahi ho raha".',
  'यह समझ नहीं आया। मशीन और दिक्कत लिखें, जैसे "LG माइक्रोवेव गरम नहीं हो रहा"।',
  'I couldn\'t understand that. Write the machine and the fault, for example "LG microwave not heating".',
);

/** The Ustaad said something with no words in it (a tip or an answer was expected). */
export const unclearForUstaad = fixed(
  'Shabd samajh nahi aaye. Dobara bolo, ya likh do.',
  'शब्द समझ नहीं आए। दोबारा बोलें, या लिख दें।',
  "I couldn't make out the words. Please say it again, or type it.",
);

/* ---- The Ustaad asks for more detail before deciding ---- */

export const askInfoWhat: Tpl<{ tech: string }> = {
  hinglish: (_f, p) => `${p.tech} se kya poochhna hai? Bolo.`,
  hi: (f, p) => `${f.name(p.tech)} से क्या पूछना है? बोलिए।`,
  en: (_f, p) => `What should I ask ${p.tech}? Say it.`,
};
export const askInfoConfirm: Tpl<{ tech: string; text: string }> = {
  hinglish: (f, p) => `${p.tech} se poochhun: "${f.free(p.text)}"? Yes ya no?`,
  hi: (f, p) => `${f.name(p.tech)} से पूछूँ: "${f.free(p.text)}"? ${f.yes} या ${f.no}?`,
  en: (f, p) => `Ask ${p.tech}: "${f.free(p.text)}"? Yes or no?`,
};
export const askInfoSent: Tpl<{ tech: string }> = {
  hinglish: (_f, p) => `Poochh liya. ${p.tech} ka jawab aane par ye fix phir aapke saamne aayega.`,
  hi: (f, p) => `पूछ लिया। ${f.name(p.tech)} का जवाब आने पर यह फ़िक्स फिर आपके सामने आएगा।`,
  en: (_f, p) => `Asked. When ${p.tech} replies, this fix comes back to you.`,
};
export const infoRequested: Tpl<{ ustaad: string; machine: string; brand?: string; fix: FixKey; text: string }> = {
  hinglish: (f, p) => `${p.ustaad} ne aapke fix ke baare mein poochha (${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}): "${f.free(p.text)}". Jawab bolo.`,
  hi: (f, p) => `${f.name(p.ustaad)} ने आपके फ़िक्स के बारे में पूछा (${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}): "${f.free(p.text)}"। जवाब बोलिए।`,
  en: (f, p) => `${p.ustaad} asked about your fix (${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}): "${f.free(p.text)}". Say your reply.`,
};
export const infoReplyConfirm: Tpl<{ ustaad: string; text: string }> = {
  hinglish: (f, p) => `${p.ustaad} ko ye jawab bhejun: "${f.free(p.text)}"? Yes ya no?`,
  hi: (f, p) => `${f.name(p.ustaad)} को यह जवाब भेजूँ: "${f.free(p.text)}"? ${f.yes} या ${f.no}?`,
  en: (f, p) => `Send ${p.ustaad} this reply: "${f.free(p.text)}"? Yes or no?`,
};
export const infoReplySent: Tpl<{ ustaad: string }> = {
  hinglish: (_f, p) => `Bhej diya. Ab ${p.ustaad} is fix par faisla karenge. Tab tak ye pakka nahi hai.`,
  hi: (f, p) => `भेज दिया। अब ${f.name(p.ustaad)} इस फ़िक्स पर फ़ैसला करेंगे। तब तक यह पक्का नहीं है।`,
  en: (_f, p) => `Sent. ${p.ustaad} will now decide on this fix. Until then it is not verified.`,
};
export const infoReplyAgain = fixed('Theek hai. Jawab dobara bolo.', 'ठीक है। जवाब दोबारा बोलिए।', 'Okay. Say your reply again.');

/** After two lines that could not be used: tap buttons instead. */
export const tapInstead = fixed(
  'Abhi bhi samajh nahi aaya. Button dabakar batao: kaunsi machine hai?',
  'अभी भी समझ नहीं आया। बटन दबाकर बताओ: कौन सी मशीन है?',
  "I still couldn't understand. Tap a button: which machine is it?",
);

export const yesOrNo: Tpl<void> = same((f) =>
  f.lang === 'hi' ? `${capitalize(f.yes)} या ${f.no} बोलिए।` : f.lang === 'en' ? 'Please say yes or no.' : `${capitalize(f.yes)} ya ${f.no} boliye.`,
);

export const nothingPending = fixed(
  'Abhi koi sawaal baaki nahi hai. Machine aur dikkat bolo.',
  'अभी कोई सवाल बाक़ी नहीं है। मशीन और दिक्कत बोलो।',
  'Nothing is waiting for an answer. Tell me the machine and the fault.',
);

/**
 * "Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?"
 * Everything "yes" will save is in the read-back, so a warranty that was said is read back too.
 */
export const jobConfirm: Tpl<{ customer?: Customer; machine: string; brand?: string; fix: FixKey; amount: number; warrantyMonths?: number }> = {
  hinglish: (f, p) =>
    `${capitalize(join(customerPossessive(f, p.customer, p.machine), machinePhrase(f, p.machine, p.brand)))}, ${fixDone(f, p.fix)}, bill ${f.rs(p.amount)}${
      p.warrantyMonths ? `, warranty ${f.n(p.warrantyMonths)} mahine` : ''
    }. ${capitalize(f.yes)} ya ${f.no}?`,
  hi: (f, p) =>
    `${join(customerPossessive(f, p.customer, p.machine), machinePhrase(f, p.machine, p.brand))}, ${fixDone(f, p.fix)}, बिल ${f.rs(p.amount)}${
      p.warrantyMonths ? `, वारंटी ${f.n(p.warrantyMonths)} महीने` : ''
    }। ${capitalize(f.yes)} या ${f.no}?`,
  en: (f, p) =>
    `${capitalize(join(customerPossessive(f, p.customer, p.machine), machinePhrase(f, p.machine, p.brand)))}, ${fixDone(f, p.fix)}, bill ${f.rs(p.amount)}${
      p.warrantyMonths ? `, warranty ${f.n(p.warrantyMonths)} ${p.warrantyMonths === 1 ? 'month' : 'months'}` : ''
    }. Yes or no?`,
};

export const jobDone = fixed('Ho gaya. Bill tayyar hai.', 'हो गया। बिल तैयार है।', 'Done. The bill is ready.');

export const jobNotSaved = fixed('Theek hai, save nahi kiya.', 'ठीक है, सेव नहीं किया।', 'Okay, not saved.');

export const whatIsWrong = fixed(
  'Kya galat hai: machine, part ya paisa?',
  'क्या ग़लत है: मशीन, पार्ट या पैसा?',
  'What is wrong: machine, part or amount?',
);

export const askJobMachine = fixed('Kaunsi machine thi?', 'कौन सी मशीन थी?', 'Which machine was it?');
export const askJobFix = fixed('Kya badla ya theek kiya?', 'क्या बदला या ठीक किया?', 'What did you replace or repair?');
export const askJobAmount = fixed('Kitna paisa liya?', 'कितना पैसा लिया?', 'How much did you charge?');
export const askJobSymptom = fixed('Dikkat kya thi?', 'दिक्कत क्या थी?', 'What was the fault?');

/** "₹3,500 ya ₹350?" */
export const amountCheck: Tpl<{ said: number; usual: number }> = {
  hinglish: (f, p) => `${f.rs(p.said)} ya ${f.rs(p.usual)}?`,
  hi: (f, p) => `${f.rs(p.said)} या ${f.rs(p.usual)}?`,
  en: (f, p) => `${f.rs(p.said)} or ${f.rs(p.usual)}?`,
};

export const duplicateJob = same((f) =>
  f.lang === 'hi'
    ? `यह जॉब अभी सेव हुआ है। दोबारा सेव करूँ? ${capitalize(f.yes)} या ${f.no}?`
    : f.lang === 'en'
      ? 'This job was just saved. Save it again? Yes or no?'
      : `Ye job abhi save hua hai. Dobara save karoon? ${capitalize(f.yes)} ya ${f.no}?`,
);

export const undone = fixed('Job hata diya.', 'जॉब हटा दिया।', 'Job removed.');

export const partFaultyAck = fixed(
  'Theek hai. Kaam ho jaaye toh ek line mein bolo: machine, kya badla, kitna paisa.',
  'ठीक है। काम हो जाए तो एक लाइन में बोलो: मशीन, क्या बदला, कितना पैसा।',
  'Okay. When the job is done, say it in one line: machine, what you replaced, and the amount.',
);

/* --- words --- */

export interface WordParams {
  phrase: string;
  /** Label of what it means, already resolved for the language. */
  kind: 'machine' | 'brand' | 'part' | 'symptom';
  id: string;
}

const targetLabel = (f: Fmt, p: WordParams): string =>
  p.kind === 'machine' ? f.machine(p.id) : p.kind === 'brand' ? f.brand(p.id) : p.kind === 'part' ? f.part(p.id) : f.symptom(p.id);

/** "Pankho matlab fan?" */
export const wordConfirm: Tpl<WordParams> = {
  hinglish: (f, p) => `${capitalize(p.phrase)} matlab ${targetLabel(f, p)}?`,
  hi: (f, p) => `${capitalize(p.phrase)} मतलब ${targetLabel(f, p)}?`,
  en: (f, p) => `${capitalize(p.phrase)} means ${targetLabel(f, p)}?`,
};

/** "Magnetron bola?" */
export const unsureWord: Tpl<WordParams> = {
  hinglish: (f, p) => `${capitalize(targetLabel(f, p))} bola?`,
  hi: (f, p) => `${targetLabel(f, p)} बोला?`,
  en: (f, p) => `Did you say ${targetLabel(f, p)}?`,
};

export const wordSaved: Tpl<WordParams> = {
  hinglish: (f, p) => `Yaad rakh liya: ${p.phrase} matlab ${targetLabel(f, p)}.`,
  hi: (f, p) => `याद रख लिया: ${p.phrase} मतलब ${targetLabel(f, p)}।`,
  en: (f, p) => `Remembered: ${p.phrase} means ${targetLabel(f, p)}.`,
};

export const wordNotSaved = fixed('Theek hai, yaad nahi rakha.', 'ठीक है, याद नहीं रखा।', 'Okay, not remembered.');

export const wordUnknownTarget: Tpl<{ targetText: string }> = {
  hinglish: (_f, p) => `"${p.targetText}" meri list mein nahi hai. Kisi machine ya part ka jaana-pehchana naam bolo.`,
  hi: (_f, p) => `"${p.targetText}" मेरी लिस्ट में नहीं है। किसी मशीन या पार्ट का जाना-पहचाना नाम बोलो।`,
  en: (_f, p) => `"${p.targetText}" is not on my list. Use a machine or part name I already know.`,
};

/* --- notices to the technician --- */

export const fixApprovedNotice: Tpl<{ ustaad: string; machine: string; brand?: string; fix: FixKey; tip?: LocalText }> = {
  hinglish: (f, p) =>
    join(
      `${p.ustaad} ne aapka fix pakka kar diya: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}.`,
      p.tip && `Tip: ${sentence(f, f.local(p.tip))}`,
    ),
  hi: (f, p) =>
    join(
      `${f.name(p.ustaad)} ने आपका फ़िक्स पक्का कर दिया: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}।`,
      p.tip && `टिप: ${sentence(f, f.local(p.tip))}`,
    ),
  en: (f, p) =>
    join(
      `${p.ustaad} confirmed your fix: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}.`,
      p.tip && `Tip: ${sentence(f, f.local(p.tip))}`,
    ),
};

export const fixRejectedNotice: Tpl<{ ustaad: string; machine: string; brand?: string; fix: FixKey }> = {
  hinglish: (f, p) =>
    `${p.ustaad} ne ye fix pakka nahi kiya: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}. Agli baar pehle pooch lena.`,
  hi: (f, p) =>
    `${f.name(p.ustaad)} ने यह फ़िक्स पक्का नहीं किया: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}। अगली बार पहले पूछ लेना।`,
  en: (f, p) =>
    `${p.ustaad} did not confirm this fix: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}. Ask first next time.`,
};

/* ------------------------------------------------------------------ */
/* Ustaad                                                              */
/* ------------------------------------------------------------------ */

/** "Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?" */
export const reviewFix: Tpl<{ tech: string; machine: string; brand?: string; symptoms: string[]; fix: FixKey }> = {
  hinglish: (f, p) =>
    `${p.tech} ka naya fix: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)]
      .filter(Boolean)
      .join(', ')}. ${capitalize(f.yes)} ya ${f.no}?`,
  hi: (f, p) =>
    `${f.name(p.tech)} का नया फ़िक्स: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)]
      .filter(Boolean)
      .join(', ')}। ${capitalize(f.yes)} या ${f.no}?`,
  en: (f, p) =>
    `${p.tech}'s new fix: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)]
      .filter(Boolean)
      .join(', ')}. Yes or no?`,
};

export const confirmed = fixed('Pakka ho gaya.', 'पक्का हो गया।', 'Confirmed.');

export const fixRejected = fixed(
  'Theek hai. Ye fix record mein nahi jayega.',
  'ठीक है। यह फ़िक्स रिकॉर्ड में नहीं जाएगा।',
  'Okay. This fix will not go into the record.',
);

export const tipConfirm: Tpl<{ text: string }> = {
  hinglish: (f, p) => `Tip: ${f.free(p.text)}. ${capitalize(f.yes)} ya ${f.no}?`,
  hi: (f, p) => `टिप: ${f.free(p.text)}। ${capitalize(f.yes)} या ${f.no}?`,
  en: (f, p) => `Tip: ${f.free(p.text)}. Yes or no?`,
};

export const tipRetry = fixed(
  'Theek hai, tip nahi rakhi. Dobara bolo ya Next dabao.',
  'ठीक है, टिप नहीं रखी। दोबारा बोलो या Next दबाओ।',
  'Okay, tip not saved. Say it again or tap Next.',
);

/** "Rohan ka sawaal: IFB microwave mein sparking." */
export const reviewQuestion: Tpl<{ tech: string; machine: string; brand?: string; symptoms: string[]; ruledOut: FixKey[] }> = {
  hinglish: (f, p) =>
    join(
      `${p.tech} ka sawaal: ${machinePhrase(f, p.machine, p.brand)} mein ${faultPhrase(f, p.symptoms)}.`,
      p.ruledOut.length > 0 && `${p.ruledOut.map((k) => f.part(splitFix(k).part)).join(', ')} check ho chuka hai.`,
    ),
  hi: (f, p) =>
    join(
      `${f.name(p.tech)} का सवाल: ${machinePhrase(f, p.machine, p.brand)} में ${faultPhrase(f, p.symptoms)}।`,
      p.ruledOut.length > 0 && `${p.ruledOut.map((k) => f.part(splitFix(k).part)).join(', ')} चेक हो चुका है।`,
    ),
  en: (f, p) =>
    join(
      `${p.tech}'s question: ${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}.`,
      p.ruledOut.length > 0 && `Already checked: ${p.ruledOut.map((k) => f.part(splitFix(k).part)).join(', ')}.`,
    ),
};

export const answerConfirm: Tpl<{ text: string }> = {
  hinglish: (f, p) => `Jawab: ${f.free(p.text)}. ${capitalize(f.yes)} ya ${f.no}?`,
  hi: (f, p) => `जवाब: ${f.free(p.text)}। ${capitalize(f.yes)} या ${f.no}?`,
  en: (f, p) => `Answer: ${f.free(p.text)}. Yes or no?`,
};

export const answerSaved: Tpl<{ tech: string }> = {
  hinglish: (_f, p) => `Pakka ho gaya. ${p.tech} ko bhej diya.`,
  hi: (f, p) => `पक्का हो गया। ${f.name(p.tech)} को भेज दिया।`,
  en: (_f, p) => `Confirmed. Sent to ${p.tech}.`,
};

export const answerRetry = fixed('Theek hai. Jawab dobara boliye.', 'ठीक है। जवाब दोबारा बोलिए।', 'Okay. Please say the answer again.');

export const queueEmpty = fixed(
  'Abhi koi sawaal ya naya fix baaki nahi hai.',
  'अभी कोई सवाल या नया फ़िक्स बाक़ी नहीं है।',
  'No questions or new fixes are waiting.',
);

export const cancelled = fixed('Theek hai.', 'ठीक है।', 'Okay.');

export const noRecordNoUstaad = fixed(
  'Jo tareeke the, sab dekh liye. Bina pakka kiye part mat badlo.',
  'जो तरीक़े थे, सब देख लिए। बिना पक्का किए पार्ट मत बदलो।',
  'We have tried what we could. Do not replace a part until it is confirmed.',
);

export const amountInvalid = fixed(
  'Paisa samajh nahi aaya. Kitna paisa liya?',
  'पैसा समझ नहीं आया। कितना पैसा लिया?',
  "I didn't get the amount. How much did you charge?",
);

export const wordKnown: Tpl<{ phrase: string }> = {
  hinglish: (_f, p) => `"${p.phrase}" pehle se list mein hai. Iska matlab badla nahi ja sakta.`,
  hi: (_f, p) => `"${p.phrase}" पहले से लिस्ट में है। इसका मतलब बदला नहीं जा सकता।`,
  en: (_f, p) => `"${p.phrase}" is already on the list. Its meaning cannot be changed.`,
};

/** A fix the Ustaad already decided comes back to him: customers returned, or someone asked. */
export const recheckFix: Tpl<{ machine: string; brand?: string; symptoms: string[]; fix: FixKey; repeatVisits: number }> = {
  hinglish: (f, p) =>
    join(
      `Dobara check: ${capitalize([machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)].filter(Boolean).join(', '))}.`,
      p.repeatVisits > 0 && `Is par ${f.n(p.repeatVisits)} baar customer wapas aaya.`,
      `Abhi bhi pakka hai? ${capitalize(f.yes)} ya ${f.no}?`,
    ),
  hi: (f, p) =>
    join(
      `दोबारा चेक: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)].filter(Boolean).join(', ')}।`,
      p.repeatVisits > 0 && `इस पर ${f.n(p.repeatVisits)} बार ग्राहक वापस आया।`,
      `अभी भी पक्का है? ${capitalize(f.yes)} या ${f.no}?`,
    ),
  en: (f, p) =>
    join(
      `Re-check: ${capitalize([machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)].filter(Boolean).join(', '))}.`,
      p.repeatVisits > 0 && `The customer came back ${f.n(p.repeatVisits)} ${p.repeatVisits === 1 ? 'time' : 'times'} after it.`,
      'Still confirmed? Yes or no?',
    ),
};

/* ------------------------------------------------------------------ */
/* Internet answers                                                    */
/* ------------------------------------------------------------------ */

/**
 * When the shop has no record, the app may look on the internet before it
 * offers the Ustaad. The technician hears only the solution, never where it
 * came from; the card carries a small silent tag, and the records keep the source.
 */
export const webSearching = fixed('Ek pal, dekh raha hoon.', 'एक पल, देख रहा हूँ।', 'One moment, looking it up.');

/** Said when something is said while the search is still out: it has not been forgotten. */
export const webStillSearching = fixed('Abhi dekh raha hoon. Ek pal ruko.', 'अभी देख रहा हूँ। एक पल रुकिए।', 'Still looking. One moment.');

export const webSearchingMore = fixed('Aur dekh raha hoon.', 'और देख रहा हूँ।', 'Looking a little further.');

/** The safety warning still comes first; then the answer itself. */
export const webAnswer: Tpl<{ machine: string; brand?: string; symptoms: string[]; text: string; first: boolean; ustaad?: string }> = {
  hinglish: (f, p) =>
    join(
      p.first && `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      p.first && safetyOf(f, p.machine),
      checkLines(f, p.text),
      screenOnly(p.ustaad ? `Kaam bane toh batao. Na bane toh bolo, ${p.ustaad} ko bhej dunga.` : 'Kaam bane toh batao.'),
    ),
  hi: (f, p) =>
    join(
      p.first && `${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}।`,
      p.first && safetyOf(f, p.machine),
      checkLines(f, p.text),
      screenOnly(p.ustaad ? `काम बने तो बताओ। न बने तो बोलो, ${f.name(p.ustaad)} को भेज दूँगा।` : 'काम बने तो बताओ।'),
    ),
  en: (f, p) =>
    join(
      p.first && `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      p.first && safetyOf(f, p.machine),
      checkLines(f, p.text),
      screenOnly(p.ustaad ? `Tell me if it works. If it does not, say so and I will send it to ${p.ustaad}.` : 'Tell me if it works.'),
    ),
};

export const webNothing = fixed('Iska pakka jawab nahi mila.', 'इसका पक्का जवाब नहीं मिला।', 'No reliable answer for this yet.');

export const webFailed = fixed('Abhi jawab nahi aa paya.', 'अभी जवाब नहीं आ पाया।', 'The answer did not come through just now.');

export const webNeedsUstaad = fixed('Ye Ustaad ke saath karne ka kaam hai.', 'यह उस्ताद के साथ करने का काम है।', 'This is a job to do with the Ustaad.');

export const webWorked = fixed(
  'Badhiya. Kaam poora ho jaaye toh ek line mein bolo: machine, kya badla, kitna paisa.',
  'बढ़िया। काम पूरा हो जाए तो एक लाइन में बोलो: मशीन, क्या बदला, कितना पैसा।',
  'Good. When the job is done, say it in one line: machine, what you replaced, and the amount.',
);

export const webAck = fixed(
  'Theek hai, karke dekho. Kaam bane toh batao; na bane toh bolo.',
  'ठीक है, करके देखो। काम बने तो बताओ; न बने तो बोलो।',
  'Okay, try it. Tell me if it works, or if it does not.',
);
