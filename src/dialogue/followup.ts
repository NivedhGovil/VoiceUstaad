import type { DB, FixKey, Job, Lang, SymptomId } from '../domain/types';
import { capitalize, faultPhrase, fixDone, isFault, isSale, machinePhrase, splitFix, type Fmt } from '../i18n/format';
import type { Tpl } from '../i18n/messages';
import { verificationOf } from '../kb/kb';
import { isDone } from '../kb/stats';
import type { Step } from './guide';

/*
 * Follow-ups in the middle of a case, understood as a person would:
 *   "Have we seen this before?"            → what the shop's own jobs say, with real counts
 *   "Explain the second possibility"       → that step again, on its own
 *   "I already checked the power supply"   → ruled out, and on to the next causes
 *   "What should I check before replacing the display?" → the cheaper causes first, then that part's own check
 *   "The customer says it worked yesterday" → kept with the case, and the next check said
 */

/** "Have we seen this before?", "pehle aaya hai kya?", "kitni baar hua?". */
const PAST =
  /\b(have we|did we|has the shop|have you) (seen|had|done|fixed|repaired)\b.*\b(before|earlier|previously)\b|\bseen (this|it|that) before\b|\b(any|similar|previous|past|old) (cases?|jobs?|records?)\b|\bhow many times\b|\b(pehle|pahle) (bhi|kabhi)\b.*\b(aaya|aayi|aaye|dekha|dekhi|hua|hui|kiya|kiye|bana)\b|\baisa (case|kaam|job) pehle\b|\bkitni baar\b|\bkitne (case|job)\b|पहले (भी|कभी)|कितनी बार|पहले आया|આ પહેલાં|પહેલાં (પણ|ક્યારેય)|કેટલી વાર|यापूर्वी|आधी (पण|कधी)|किती वेळा|ಹಿಂದೆ (ಕೂಡ|ಎಂದಾದರೂ)|ಎಷ್ಟು ಸಲ|ಎಷ್ಟು ಬಾರಿ/i;
export const asksPast = (text: string): boolean => PAST.test(text);

/** "the second possibility", "doosra wala", "number 2", "point 1". 1-based; undefined when no step is named. */
export function stepRef(text: string): number | undefined {
  const t = text.toLowerCase();
  if (!/\b(explain|samjha|samjhao|samjhaiye|batao|bataiye|detail|more about|tell me about|what is|what's|kya hai|matlab|possibility|option|step|cause|wala|wali|point|number|reason)\b|समझा|बताओ|बताइए|मतलब|समजाव|સમજાવ|ಸಮಜಾಯಿಸಿ|ವಿವರಿಸಿ/.test(t)) return undefined;
  if (/\b(first|1st|pehla|pehli|pahla|pahli|number 1|no\.? ?1|point 1|step 1|option 1)\b|पहला|पहली|પહેલું|પહેલો|पहिला|पहिली|ಮೊದಲ/.test(t)) return 1;
  if (/\b(second|2nd|doosra|dusra|doosri|dusri|number 2|no\.? ?2|point 2|step 2|option 2)\b|दूसरा|दूसरी|બીજું|બીજો|दुसरा|दुसरी|ಎರಡನೇ/.test(t)) return 2;
  return undefined;
}

/** "I already checked …", "dekh liya", "check kar liya": what follows was looked at. */
const CHECKED = /\b(already (checked|tested|seen|changed|replaced)|i (have )?(checked|tested)|checked (it|that|the)|have checked|dekh liya|dekh li|dekh liye|check kar liya|check kar li|check kiya|check kiye|test kar liya|test kiya|jaanch liya|jaanch li)\b|देख लिया|देख ली|चेक कर लिया|चेक किया|जाँच लिया|તપાસી લીધું|ચેક કરી લીધું|तपासले|चेक केले|ಪರಿಶೀಲಿಸಿದೆ|ಚೆಕ್ ಮಾಡಿದೆ/i;
export const saysChecked = (text: string): boolean => CHECKED.test(text);

/** "Before replacing it", "badalne se pehle". */
const BEFORE_REPLACING = /\bbefore (replacing|changing|swapping|putting a new)\b|\b(badalne|change karne|replace karne) se pehle\b|बदलने से पहले|बदलण्यापूर्वी|બદલતા પહેલાં|ಬದಲಿಸುವ ಮೊದಲು/i;
export const asksBeforeReplacing = (text: string): boolean => BEFORE_REPLACING.test(text);

/* ------------------------------------------------------------------ */
/* What the shop's own jobs say about a fault                          */
/* ------------------------------------------------------------------ */

export interface PastCases {
  total: number;
  /** Each fix that ended a job, with how many jobs, most first. */
  fixes: Array<{ fix: FixKey; count: number }>;
  /** Jobs whose customer came back for the same fault. */
  back: number;
  /** Jobs whose fix the Ustaad has not confirmed (or that are on trial). */
  unconfirmed: number;
}

/** Counted from the shop's finished jobs on this machine with this fault: nothing estimated. Sales are not repairs. */
export function pastCases(db: DB, machine: string, symptoms: SymptomId[], brand?: string): PastCases {
  const faults = symptoms.filter(isFault);
  const jobs = db.jobs.filter(
    (j: Job) =>
      isDone(j) &&
      j.machine === machine &&
      !isSale(j.fix) &&
      (!brand || !j.brand || j.brand === brand) &&
      (!faults.length || j.symptoms.some((s) => faults.includes(s))),
  );
  const counts = new Map<FixKey, number>();
  for (const j of jobs) if (j.fix) counts.set(j.fix, (counts.get(j.fix) ?? 0) + 1);
  return {
    total: jobs.length,
    fixes: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([fix, count]) => ({ fix, count })),
    back: jobs.filter((j) => (j.repeatVisits ?? 0) > 0).length,
    unconfirmed: jobs.filter((j) => verificationOf(db, j) !== 'verified').length,
  };
}

const fixList = (f: Fmt, p: PastCases, sep: string): string =>
  p.fixes
    .slice(0, 3)
    .map((x) => `${fixDone(f, x.fix)} (${f.n(x.count)})`)
    .join(sep);

type PastParams = { machine: string; brand?: string; symptoms: SymptomId[]; past: PastCases };

export const PAST_MSG = {
  summary: {
    hinglish: (f, p) =>
      `Haan. Is dukaan mein ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} ke ${f.n(p.past.total)} job hue: ${fixList(f, p.past, ', ')}.${p.past.back ? ` ${f.n(p.past.back)} mein customer wapas aaya.` : ' Koi customer wapas nahi aaya.'}${p.past.unconfirmed ? ` ${f.n(p.past.unconfirmed)} abhi Ustaad ne pakke nahi kiye.` : ''}`,
    hi: (f, p) =>
      `हाँ। इस दुकान में ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} के ${f.n(p.past.total)} जॉब हुए: ${fixList(f, p.past, ', ')}।${p.past.back ? ` ${f.n(p.past.back)} में ग्राहक वापस आया।` : ' कोई ग्राहक वापस नहीं आया।'}${p.past.unconfirmed ? ` ${f.n(p.past.unconfirmed)} अभी उस्ताद ने पक्के नहीं किए।` : ''}`,
    en: (f, p) =>
      `Yes. This shop has ${f.n(p.past.total)} ${machinePhrase(f, p.machine, p.brand)} ${p.past.total === 1 ? 'job' : 'jobs'} for ${faultPhrase(f, p.symptoms)}: ${fixList(f, p.past, ', ')}.${p.past.back ? ` The customer came back in ${f.n(p.past.back)}.` : ' No customer came back.'}${p.past.unconfirmed ? ` ${f.n(p.past.unconfirmed)} not yet confirmed by the Ustaad.` : ''}`,
    gu: (f, p) =>
      `હા. આ દુકાનમાં ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} ના ${f.n(p.past.total)} જોબ થયા: ${fixList(f, p.past, ', ')}.${p.past.back ? ` ${f.n(p.past.back)} માં ગ્રાહક પાછો આવ્યો.` : ' કોઈ ગ્રાહક પાછો ન આવ્યો.'}${p.past.unconfirmed ? ` ${f.n(p.past.unconfirmed)} હજી ઉસ્તાદે પાકા કર્યા નથી.` : ''}`,
    mr: (f, p) =>
      `हो. या दुकानात ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} ची ${f.n(p.past.total)} कामे झाली: ${fixList(f, p.past, ', ')}.${p.past.back ? ` ${f.n(p.past.back)} मध्ये ग्राहक परत आला.` : ' कोणताही ग्राहक परत आला नाही.'}${p.past.unconfirmed ? ` ${f.n(p.past.unconfirmed)} अजून उस्तादांनी पक्की केलेली नाहीत.` : ''}`,
    kn: (f, p) =>
      `ಹೌದು. ಈ ಅಂಗಡಿಯಲ್ಲಿ ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} ನ ${f.n(p.past.total)} ಕೆಲಸಗಳಾಗಿವೆ: ${fixList(f, p.past, ', ')}.${p.past.back ? ` ${f.n(p.past.back)} ರಲ್ಲಿ ಗ್ರಾಹಕರು ಮರಳಿ ಬಂದರು.` : ' ಯಾವ ಗ್ರಾಹಕರೂ ಮರಳಿ ಬರಲಿಲ್ಲ.'}${p.past.unconfirmed ? ` ${f.n(p.past.unconfirmed)} ಇನ್ನೂ ಉಸ್ತಾದ್ ಖಚಿತಪಡಿಸಿಲ್ಲ.` : ''}`,
  } as Tpl<PastParams>,
  none: {
    hinglish: (f, p) => `Nahi. Is dukaan ke record mein ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} ka koi job abhi tak nahi hai.`,
    hi: (f, p) => `नहीं। इस दुकान के रिकॉर्ड में ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} का कोई जॉब अभी तक नहीं है।`,
    en: (f, p) => `No. This shop's records have no ${machinePhrase(f, p.machine, p.brand)} job for ${faultPhrase(f, p.symptoms)} yet.`,
    gu: (f, p) => `ના. આ દુકાનના રેકોર્ડમાં ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} નો કોઈ જોબ હજી નથી.`,
    mr: (f, p) => `नाही. या दुकानाच्या नोंदीत ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} चे कोणतेही काम अजून नाही.`,
    kn: (f, p) => `ಇಲ್ಲ. ಈ ಅಂಗಡಿಯ ದಾಖಲೆಯಲ್ಲಿ ${machinePhrase(f, p.machine, p.brand)} ${faultPhrase(f, p.symptoms)} ಕೆಲಸ ಇನ್ನೂ ಇಲ್ಲ.`,
  } as Tpl<PastParams>,
  /** "Explain the second one": that step again, on its own. */
  explain: {
    hinglish: (_f, p) => `${p.n}) ${p.text} Dekh ke batao kya mila.`,
    hi: (_f, p) => `${p.n}) ${p.text} देखकर बताओ क्या मिला।`,
    en: (_f, p) => `${p.n}) ${p.text} Tell me what you find.`,
    gu: (_f, p) => `${p.n}) ${p.text} જોઈને કહો શું મળ્યું.`,
    mr: (_f, p) => `${p.n}) ${p.text} पाहून सांगा काय सापडले.`,
    kn: (_f, p) => `${p.n}) ${p.text} ನೋಡಿ ಏನು ಸಿಕ್ಕಿತು ಹೇಳಿ.`,
  } as Tpl<{ n: number; text: string }>,
  /** "What should I check before replacing the display?" */
  beforeReplacing: {
    hinglish: (f, p) => `${capitalize(f.part(p.part))} badalne se pehle ye dekho: ${p.steps}`,
    hi: (f, p) => `${f.part(p.part)} बदलने से पहले ये देखो: ${p.steps}`,
    en: (f, p) => `Before replacing the ${f.part(p.part)}, check these: ${p.steps}`,
    gu: (f, p) => `${f.part(p.part)} બદલતા પહેલાં આ જુઓ: ${p.steps}`,
    mr: (f, p) => `${f.part(p.part)} बदलण्यापूर्वी हे तपासा: ${p.steps}`,
    kn: (f, p) => `${f.part(p.part)} ಬದಲಿಸುವ ಮೊದಲು ಇವುಗಳನ್ನು ನೋಡಿ: ${p.steps}`,
  } as Tpl<{ part: string; steps: string }>,
  /** He asked for something that needs the machine first. */
  machineForUstaad: {
    hinglish: (_f, p) => `Theek, ${p.ustaad} ko bhejta hoon. Kaunsi machine hai?`,
    hi: (_f, p) => `ठीक, ${p.ustaad} को भेजता हूँ। कौन सी मशीन है?`,
    en: (_f, p) => `All right, I will send it to ${p.ustaad}. Which machine is it?`,
    gu: (_f, p) => `બરાબર, ${p.ustaad} ને મોકલું છું. કયું મશીન છે?`,
    mr: (_f, p) => `ठीक, ${p.ustaad} यांना पाठवतो. कोणते मशीन आहे?`,
    kn: (_f, p) => `ಸರಿ, ${p.ustaad} ಅವರಿಗೆ ಕಳುಹಿಸುತ್ತೇನೆ. ಯಾವ ಯಂತ್ರ?`,
  } as Tpl<{ ustaad: string }>,
  machineForRecord: {
    hinglish: () => 'Badhiya! Record ke liye: kaunsi machine thi?',
    hi: () => 'बढ़िया! रिकॉर्ड के लिए: कौन सी मशीन थी?',
    en: () => 'Good. For the record: which machine was it?',
    gu: () => 'સરસ! રેકોર્ડ માટે: કયું મશીન હતું?',
    mr: () => 'छान! नोंदीसाठी: कोणते मशीन होते?',
    kn: () => 'ಒಳ್ಳೆಯದು! ದಾಖಲೆಗಾಗಿ: ಯಾವ ಯಂತ್ರ?',
  } as Tpl<void>,
  /** A detail about the case, kept with it: then what to check next. */
  noted: {
    hinglish: (_f, p) => `Theek, ye is job ke saath likh liya.${p.next ? ` Ab ye dekho: ${p.next}` : ''}`,
    hi: (_f, p) => `ठीक, यह इस जॉब के साथ लिख लिया।${p.next ? ` अब ये देखो: ${p.next}` : ''}`,
    en: (_f, p) => `Noted with this job.${p.next ? ` Next, check: ${p.next}` : ''}`,
    gu: (_f, p) => `બરાબર, આ જોબ સાથે લખી લીધું.${p.next ? ` હવે આ જુઓ: ${p.next}` : ''}`,
    mr: (_f, p) => `ठीक, हे या कामासोबत नोंदवले.${p.next ? ` आता हे तपासा: ${p.next}` : ''}`,
    kn: (_f, p) => `ಸರಿ, ಇದನ್ನು ಈ ಕೆಲಸದ ಜೊತೆ ಬರೆದುಕೊಂಡೆ.${p.next ? ` ಈಗ ಇದನ್ನು ನೋಡಿ: ${p.next}` : ''}`,
  } as Tpl<{ next?: string }>,
};

/** Steps as one line: "1) …. 2) …." */
export const stepLine = (steps: Step[]): string => steps.map((s, i) => `${i + 1}) ${s.text.replace(/\.?$/, '.')}`).join(' ');

/** Which parts a line says were looked at, for "ruled out". */
export const checkedFixes = (parts: string[]): FixKey[] => parts.map((part) => `replace:${part}`);

export const partOf = (key: FixKey): string => splitFix(key).part;

export type { Lang };
