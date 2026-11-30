import { guideFix } from './solved';
import type { DB, FixKey, Job, Lang, MachineId, SymptomId, User } from '../domain/types';
import { capitalize, faultPhrase, fixDone, labelText, machinePhrase, makeFmt, screenOnly, splitFix } from '../i18n/format';
import type { Tpl } from '../i18n/messages';
import { formatDate } from '../jobs/outputs';
import { guideFor, type Cause, type GuideEntry } from '../kb/guide';
import { CHECK, FIX, NAMES, PROBE, six, WIRE_OF } from '../kb/guideText';
import { isDone, jobTime } from '../kb/stats';
import { getMachine, getPart, getSymptom } from '../lexicon';

/**
 * Guided troubleshooting, before anything goes to the Ustaad:
 *
 *  1. The shop's own records: jobs on this machine with this fault that are
 *     not yet "pakka" (too few, or waiting for approval), and this customer's
 *     own service history on this machine.
 *  2. The two most common causes from the built-in guide (kb/guide.ts), each
 *     with what to check and what to do: general guidance, never shown as the
 *     shop's record.
 *  3. Not fixed: one targeted question, and from the answer the likelier cause
 *     and the one not yet tried.
 *  4. Still not fixed: a third round, the next two causes.
 *  5. Still not fixed after these three rounds (six fixes at most): the Ustaad.
 */

/** `label` is the step's heading ("Inlet valve"), shown before its text but not spoken. */
export type Step = { source: 'shop' | 'history' | 'guide' | 'code'; text: string; label?: string; expert?: boolean; part?: string; fix?: FixKey };

const partName = (id: string, lang: Lang): string => {
  const part = getPart(id);
  if (part) return labelText(part.label, lang);
  const machine = getMachine(id);
  return machine ? labelText(machine.label, lang) : id;
};

/** "Coupler: look closely at the coupler…; replace the coupler if it is faulty". */
export function causeStep(cause: Cause, lang: Lang): Step {
  const fix = cause.part && cause.fix ? guideFix(cause.part, cause.fix) : undefined;
  // An error-code chart's step, in its own words.
  if (cause.text) return { source: 'code', text: cause.text[lang] ?? cause.text.en, expert: cause.expert, part: cause.part, fix };
  // Which wire, or a plainer name, never just "wire" or a microwave "thermostat".
  const named = cause.name ? NAMES[cause.name] : undefined;
  const name = named ? six(named.name, lang) : cause.of ? six(WIRE_OF, lang, partName(cause.of, lang)) : partName(cause.part as string, lang);
  const label = capitalize(named && 'label' in named ? six(named.label, lang) : name);
  const text = `${label}: ${six(CHECK[cause.check as keyof typeof CHECK], lang, name)}; ${six(FIX[cause.fix as keyof typeof FIX], lang, name)}`;
  return { source: 'guide', text, label, expert: cause.expert, part: cause.part, fix };
}

export function probeText(entry: GuideEntry, lang: Lang): string {
  if (!entry.probe) return '';
  return six(PROBE[entry.probe.kind], lang, entry.probe.part ? partName(entry.probe.part, lang) : '');
}

/** What the shop's own records say about this fault, short of being "pakka". */
export function shopLeads(db: DB, user: User, machine: MachineId, symptoms: SymptomId[], ruledOut: FixKey[], lang: Lang): Step[] {
  const f = makeFmt(lang, 'show');
  const steps: Step[] = [];
  // Only real faults count: "light chalu hai" says what works, and matches every heating job.
  const faults = symptoms.filter((id) => getSymptom(id)?.kind === 'fault');
  // Jobs on this machine with this fault, any brand, whatever their approval: the fixes that were done.
  const same = db.jobs.filter((j) => isDone(j) && j.machine === machine && j.fix && j.symptoms.some((s) => faults.includes(s)));
  const byFix = new Map<FixKey, number>();
  for (const job of same) byFix.set(job.fix as FixKey, (byFix.get(job.fix as FixKey) ?? 0) + 1);
  const top = [...byFix.entries()].filter(([fix]) => !ruledOut.includes(fix)).sort((a, b) => b[1] - a[1]).slice(0, 2);
  for (const [fix, count] of top) {
    steps.push({ source: 'shop', text: LEAD[lang](capitalize(fixDone(f, fix)), count), part: splitFix(fix).part, fix });
  }
  // This customer's own history on this machine: the open job's customer.
  const open = db.jobs.find((j) => j.status === 'open' && j.technicianId === user.id && j.machine === machine && j.customer?.name);
  if (open) {
    const earlier = db.jobs
      .filter((j: Job) => isDone(j) && j.machine === machine && j.customer?.name === open.customer?.name && j.id !== open.id && j.fix)
      .sort((a, b) => jobTime(b) - jobTime(a))[0];
    if (earlier) steps.push({ source: 'history', text: HISTORY[lang](formatDate(earlier.doneAt, lang), capitalize(fixDone(f, earlier.fix as FixKey))) });
  }
  return steps;
}

const LEAD: Record<Lang, (fix: string, n: number) => string> = {
  hinglish: (fix, n) => `${fix} (shop ke ${n} milte-julte job mein; abhi pakka nahi)`,
  hi: (fix, n) => `${fix} (दुकान के ${n} मिलते-जुलते जॉब में; अभी पक्का नहीं)`,
  en: (fix, n) => `${fix} (in ${n} similar job${n === 1 ? '' : 's'} at this shop; not yet confirmed)`,
  gu: (fix, n) => `${fix} (દુકાનના ${n} મળતા જોબમાં; હજી પાકું નહીં)`,
  mr: (fix, n) => `${fix} (दुकानाच्या ${n} सारख्या कामांत; अजून पक्के नाही)`,
  kn: (fix, n) => `${fix} (ಅಂಗಡಿಯ ${n} ಹೋಲುವ ಕೆಲಸಗಳಲ್ಲಿ; ಇನ್ನೂ ಖಚಿತವಿಲ್ಲ)`,
};
const HISTORY: Record<Lang, (date: string, fix: string) => string> = {
  hinglish: (date, fix) => `Isi customer ki isi machine par pichhli baar (${date}): ${fix}`,
  hi: (date, fix) => `इसी ग्राहक की इसी मशीन पर पिछली बार (${date}): ${fix}`,
  en: (date, fix) => `Last time on this customer's machine (${date}): ${fix}`,
  gu: (date, fix) => `આ જ ગ્રાહકના આ જ મશીન પર ગઈ વખતે (${date}): ${fix}`,
  mr: (date, fix) => `याच ग्राहकाच्या याच मशीनवर मागच्या वेळी (${date}): ${fix}`,
  kn: (date, fix) => `ಇದೇ ಗ್ರಾಹಕರ ಇದೇ ಯಂತ್ರದಲ್ಲಿ ಹಿಂದಿನ ಬಾರಿ (${date}): ${fix}`,
};

/** What a round shows: the causes given by `order` (guide indexes), after any shop records. */
export function guideSteps(entry: GuideEntry | undefined, leads: Step[], lang: Lang, order: number[]): Step[] {
  const fromGuide = entry ? order.map((i) => entry.causes[i]).filter(Boolean).map((cause) => causeStep(cause, lang)) : [];
  // A guide cause on a part the shop's records already named is not repeated.
  const named = new Set(leads.map((l) => l.part).filter(Boolean));
  return [...leads, ...fromGuide.filter((s) => !named.has(s.part))];
}

/**
 * Round one: the two most likely causes. The shop's own records come first
 * (they are this shop's experience, even unconfirmed); the guide fills the
 * rest. The customer's own history, when there is any, is shown as well.
 * Returns the steps and which guide causes were shown.
 */
export function firstRound(entry: GuideEntry | undefined, leads: Step[], lang: Lang, checked: string[] = []): { steps: Step[]; shown: number[] } {
  const shop = leads.filter((l) => l.source === 'shop').slice(0, 2);
  const history = leads.filter((l) => l.source === 'history');
  const named = new Set(shop.map((l) => l.part));
  const shown: number[] = [];
  if (entry) {
    entry.causes.forEach((cause, i) => {
      // A part already checked and found fine is not suggested again.
      if (shop.length + shown.length < 2 && !(cause.part && (named.has(cause.part) || checked.includes(cause.part)))) shown.push(i);
    });
  }
  return { steps: [...guideSteps(entry, shop, lang, shown), ...history], shown };
}

export { guideFor };

const join = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(' ');
/** A step as written: its label ("Inlet valve: ") is shown, not spoken, so the part is not said twice. */
const stepText = (s: Step) => (s.label && s.text.startsWith(`${s.label}: `) ? `${screenOnly(`${s.label}: `)}${s.text.slice(s.label.length + 2)}.` : `${s.text}.`);
/** One step on its own; two or more numbered. */
const list = (steps: Step[]) => (steps.length === 1 ? stepText(steps[0]) : steps.map((s, i) => `${i + 1}) ${stepText(s)}`).join(' '));

export const GUIDE_MSG = {
  first: {
    hinglish: (f, p) =>
      join(
        p.meaning ? `${screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, `)}${`error code ${p.code} ka matlab: ${p.meaning}`}.` : screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${`${faultPhrase(f, p.symptoms)}${p.code ? ` (${p.code})` : ''}`}.`),
        p.safety,
        p.code && !p.meaning && 'Is code ka matlab abhi app ke chart mein nahi hai: model ka manual ya machine par laga sticker dekho (internet se jawab chalu ho toh app khud dhoondh leta hai). Tab tak aam jaanch:',
        screenOnly(p.steps.length === 1 ? 'Pehle ye dekho:' : 'Pehle ye do cheezein dekho:'),
        list(p.steps),
        p.expert && 'High voltage ya gas wala kaam Ustaad ke saath hi karo.',
        screenOnly('Kaam bane toh batao; na bane toh bolo.'),
      ),
    hi: (f, p) =>
      join(
        p.meaning ? `${screenOnly(`${machinePhrase(f, p.machine, p.brand)}, `)}${`एरर कोड ${p.code} का मतलब: ${p.meaning}`}।` : screenOnly(`${machinePhrase(f, p.machine, p.brand)}, ${`${faultPhrase(f, p.symptoms)}${p.code ? ` (${p.code})` : ''}`}।`),
        p.safety,
        p.code && !p.meaning && 'इस कोड का मतलब अभी ऐप के चार्ट में नहीं है: मॉडल का मैनुअल या मशीन पर लगा स्टिकर देखो (इंटरनेट से जवाब चालू हो तो ऐप ख़ुद ढूँढ लेता है)। तब तक आम जाँच:',
        screenOnly(p.steps.length === 1 ? 'पहले ये देखो:' : 'पहले ये दो चीज़ें देखो:'),
        list(p.steps),
        p.expert && 'हाई वोल्टेज या गैस वाला काम उस्ताद के साथ ही करो।',
        screenOnly('काम बने तो बताओ; न बने तो बोलो।'),
      ),
    en: (f, p) =>
      join(
        p.meaning ? `${screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, `)}${`error code ${p.code} means ${p.meaning}`}.` : screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${`${faultPhrase(f, p.symptoms)}${p.code ? ` (${p.code})` : ''}`}.`),
        p.safety,
        p.code && !p.meaning && 'This code is not in the app\'s chart yet: check the model\'s manual or the sticker on the machine for its meaning (with internet answers switched on, the app looks it up by itself). Meanwhile, the usual checks:',
        screenOnly(p.steps.length === 1 ? 'Check this first:' : 'Check these two first:'),
        list(p.steps),
        p.expert && 'Do any high-voltage or gas work only with the Ustaad.',
        screenOnly('Tell me if it works; if it does not, say so.'),
      ),
    gu: (f, p) =>
      join(
        p.meaning ? `${screenOnly(`${machinePhrase(f, p.machine, p.brand)}, `)}${`એરર કોડ ${p.code} નો અર્થ: ${p.meaning}`}.` : screenOnly(`${machinePhrase(f, p.machine, p.brand)}, ${`${faultPhrase(f, p.symptoms)}${p.code ? ` (${p.code})` : ''}`}.`),
        p.safety,
        p.code && !p.meaning && 'આ કોડનો અર્થ હજી એપના ચાર્ટમાં નથી: મોડેલનું મેન્યુઅલ કે મશીન પરનું સ્ટીકર જુઓ (ઇન્ટરનેટ જવાબ ચાલુ હોય તો એપ જાતે શોધી લે છે). ત્યાં સુધી સામાન્ય તપાસ:',
        screenOnly(p.steps.length === 1 ? 'પહેલાં આ જુઓ:' : 'પહેલાં આ બે વસ્તુ જુઓ:'),
        list(p.steps),
        p.expert && 'હાઇ વોલ્ટેજ કે ગેસનું કામ ઉસ્તાદ સાથે જ કરો.',
        screenOnly('કામ થાય તો કહો; ન થાય તો બોલો.'),
      ),
    mr: (f, p) =>
      join(
        p.meaning ? `${screenOnly(`${machinePhrase(f, p.machine, p.brand)}, `)}${`एरर कोड ${p.code} चा अर्थ: ${p.meaning}`}.` : screenOnly(`${machinePhrase(f, p.machine, p.brand)}, ${`${faultPhrase(f, p.symptoms)}${p.code ? ` (${p.code})` : ''}`}.`),
        p.safety,
        p.code && !p.meaning && 'या कोडचा अर्थ अजून अ‍ॅपच्या चार्टमध्ये नाही: मॉडेलचे मॅन्युअल किंवा मशीनवरचे स्टिकर पाहा (इंटरनेट उत्तरे चालू असल्यास अ‍ॅप स्वतः शोधते). तोपर्यंत नेहमीची तपासणी:',
        screenOnly(p.steps.length === 1 ? 'आधी हे पाहा:' : 'आधी या दोन गोष्टी पाहा:'),
        list(p.steps),
        p.expert && 'हाय व्होल्टेज किंवा गॅसचे काम उस्तादांसोबतच करा.',
        screenOnly('काम झाले तर सांगा; नाही झाले तर बोला.'),
      ),
    kn: (f, p) =>
      join(
        p.meaning ? `${screenOnly(`${machinePhrase(f, p.machine, p.brand)}, `)}${`ಎರರ್ ಕೋಡ್ ${p.code} ಅರ್ಥ: ${p.meaning}`}.` : screenOnly(`${machinePhrase(f, p.machine, p.brand)}, ${`${faultPhrase(f, p.symptoms)}${p.code ? ` (${p.code})` : ''}`}.`),
        p.safety,
        p.code && !p.meaning && 'ಈ ಕೋಡ್‌ನ ಅರ್ಥ ಇನ್ನೂ ಆ್ಯಪ್ ಚಾರ್ಟ್‌ನಲ್ಲಿ ಇಲ್ಲ: ಮಾದರಿಯ ಮ್ಯಾನುಯಲ್ ಅಥವಾ ಯಂತ್ರದ ಮೇಲಿನ ಸ್ಟಿಕರ್ ನೋಡಿ (ಇಂಟರ್ನೆಟ್ ಉತ್ತರ ಚಾಲೂ ಇದ್ದರೆ ಆ್ಯಪ್ ತಾನೇ ಹುಡುಕುತ್ತದೆ). ಅಲ್ಲಿಯವರೆಗೆ ಸಾಮಾನ್ಯ ಪರಿಶೀಲನೆ:',
        screenOnly(p.steps.length === 1 ? 'ಮೊದಲು ಇದನ್ನು ನೋಡಿ:' : 'ಮೊದಲು ಈ ಎರಡನ್ನು ನೋಡಿ:'),
        list(p.steps),
        p.expert && 'ಹೈ ವೋಲ್ಟೇಜ್ ಅಥವಾ ಗ್ಯಾಸ್ ಕೆಲಸವನ್ನು ಉಸ್ತಾದ್ ಜೊತೆಗೇ ಮಾಡಿ.',
        screenOnly('ಕೆಲಸ ಆದರೆ ಹೇಳಿ; ಆಗದಿದ್ದರೆ ತಿಳಿಸಿ.'),
      ),
  } as Tpl<{ machine: string; brand?: string; symptoms: string[]; safety: string; steps: Step[]; expert: boolean; code?: string; meaning?: string }>,
  probe: {
    hinglish: (_f, p) => `${screenOnly('Theek hai, ek sawaal se wajah chhoti karte hain: ')}${p.question}`,
    hi: (_f, p) => `${screenOnly('ठीक है, एक सवाल से वजह छोटी करते हैं: ')}${p.question}`,
    en: (_f, p) => `${screenOnly('All right, one question to narrow it down: ')}${p.question}`,
    gu: (_f, p) => `${screenOnly('બરાબર, એક સવાલથી કારણ નાનું કરીએ: ')}${p.question}`,
    mr: (_f, p) => `${screenOnly('ठीक आहे, एका प्रश्नाने कारण शोधूया: ')}${p.question}`,
    kn: (_f, p) => `${screenOnly('ಸರಿ, ಒಂದು ಪ್ರಶ್ನೆಯಿಂದ ಕಾರಣ ಕಿರಿದು ಮಾಡೋಣ: ')}${p.question}`,
  } as Tpl<{ question: string }>,
  second: {
    hinglish: (_f, p) => join(screenOnly('Aapke jawab se ab ye dekho:'), list(p.steps), p.expert && 'High voltage ya gas wala kaam Ustaad ke saath hi karo.', screenOnly('Kaam bane toh batao; na bane toh bolo.')),
    hi: (_f, p) => join(screenOnly('आपके जवाब से अब ये देखो:'), list(p.steps), p.expert && 'हाई वोल्टेज या गैस वाला काम उस्ताद के साथ ही करो।', screenOnly('काम बने तो बताओ; न बने तो बोलो।')),
    en: (_f, p) => join(screenOnly('From your answer, check these next:'), list(p.steps), p.expert && 'Do any high-voltage or gas work only with the Ustaad.', screenOnly('Tell me if it works; if it does not, say so.')),
    gu: (_f, p) => join(screenOnly('તમારા જવાબ પરથી હવે આ જુઓ:'), list(p.steps), p.expert && 'હાઇ વોલ્ટેજ કે ગેસનું કામ ઉસ્તાદ સાથે જ કરો.', screenOnly('કામ થાય તો કહો; ન થાય તો બોલો.')),
    mr: (_f, p) => join(screenOnly('तुमच्या उत्तरावरून आता हे पाहा:'), list(p.steps), p.expert && 'हाय व्होल्टेज किंवा गॅसचे काम उस्तादांसोबतच करा.', screenOnly('काम झाले तर सांगा; नाही झाले तर बोला.')),
    kn: (_f, p) => join(screenOnly('ನಿಮ್ಮ ಉತ್ತರದಿಂದ ಈಗ ಇವುಗಳನ್ನು ನೋಡಿ:'), list(p.steps), p.expert && 'ಹೈ ವೋಲ್ಟೇಜ್ ಅಥವಾ ಗ್ಯಾಸ್ ಕೆಲಸವನ್ನು ಉಸ್ತಾದ್ ಜೊತೆಗೇ ಮಾಡಿ.', screenOnly('ಕೆಲಸ ಆದರೆ ಹೇಳಿ; ಆಗದಿದ್ದರೆ ತಿಳಿಸಿ.')),
  } as Tpl<{ steps: Step[]; expert: boolean }>,
  third: {
    hinglish: (_f, p) => join(screenOnly(p.steps.length === 1 ? 'Ek aur cheez dekho:' : 'Do aur cheezein dekho:'), list(p.steps), p.expert && 'High voltage ya gas wala kaam Ustaad ke saath hi karo.', screenOnly('Kaam bane toh batao; na bane toh bolo.')),
    hi: (_f, p) => join(screenOnly(p.steps.length === 1 ? 'एक और चीज़ देखो:' : 'दो और चीज़ें देखो:'), list(p.steps), p.expert && 'हाई वोल्टेज या गैस वाला काम उस्ताद के साथ ही करो।', screenOnly('काम बने तो बताओ; न बने तो बोलो।')),
    en: (_f, p) => join(screenOnly(p.steps.length === 1 ? 'One more to check:' : 'Two more to check:'), list(p.steps), p.expert && 'Do any high-voltage or gas work only with the Ustaad.', screenOnly('Tell me if it works; if it does not, say so.')),
    gu: (_f, p) => join(screenOnly(p.steps.length === 1 ? 'એક વધુ વસ્તુ જુઓ:' : 'બે વધુ વસ્તુ જુઓ:'), list(p.steps), p.expert && 'હાઇ વોલ્ટેજ કે ગેસનું કામ ઉસ્તાદ સાથે જ કરો.', screenOnly('કામ થાય તો કહો; ન થાય તો બોલો.')),
    mr: (_f, p) => join(screenOnly(p.steps.length === 1 ? 'आणखी एक गोष्ट पाहा:' : 'आणखी दोन गोष्टी पाहा:'), list(p.steps), p.expert && 'हाय व्होल्टेज किंवा गॅसचे काम उस्तादांसोबतच करा.', screenOnly('काम झाले तर सांगा; नाही झाले तर बोला.')),
    kn: (_f, p) => join(screenOnly(p.steps.length === 1 ? 'ಇನ್ನೂ ಒಂದನ್ನು ನೋಡಿ:' : 'ಇನ್ನೂ ಎರಡನ್ನು ನೋಡಿ:'), list(p.steps), p.expert && 'ಹೈ ವೋಲ್ಟೇಜ್ ಅಥವಾ ಗ್ಯಾಸ್ ಕೆಲಸವನ್ನು ಉಸ್ತಾದ್ ಜೊತೆಗೇ ಮಾಡಿ.', screenOnly('ಕೆಲಸ ಆದರೆ ಹೇಳಿ; ಆಗದಿದ್ದರೆ ತಿಳಿಸಿ.')),
  } as Tpl<{ steps: Step[]; expert: boolean }>,
  worked: {
    hinglish: () => 'Badhiya! Ab job likhwao: kya badla aur kitna paisa.',
    hi: () => 'बढ़िया! अब जॉब लिखवाओ: क्या बदला और कितना पैसा।',
    en: () => 'Good. Now log the job: what you replaced and the amount.',
    gu: () => 'સરસ! હવે જોબ લખાવો: શું બદલ્યું અને કેટલા પૈસા.',
    mr: () => 'छान! आता काम नोंदवा: काय बदलले आणि किती पैसे.',
    kn: () => 'ಒಳ್ಳೆಯದು! ಈಗ ಕೆಲಸ ದಾಖಲಿಸಿ: ಏನು ಬದಲಿಸಿದಿರಿ ಮತ್ತು ಎಷ್ಟು ಹಣ.',
  } as Tpl<void>,
  exhausted: {
    hinglish: () => 'Wajah abhi pakdi nahi gayi. Ab Ustaad ki madad lete hain.',
    hi: () => 'वजह अभी पकड़ी नहीं गई। अब उस्ताद की मदद लेते हैं।',
    en: () => 'The cause is not clear yet. Time to ask the Ustaad.',
    gu: () => 'કારણ હજુ પકડાયું નથી. હવે ઉસ્તાદની મદદ લઈએ.',
    mr: () => 'कारण अजून सापडले नाही. आता उस्तादांची मदत घेऊ.',
    kn: () => 'ಕಾರಣ ಇನ್ನೂ ಸಿಗಲಿಲ್ಲ. ಈಗ ಉಸ್ತಾದ್ ಸಹಾಯ ಪಡೆಯೋಣ.',
  } as Tpl<void>,
  /** Said with the guide's first checks when the internet is being searched as well. */
  researching: {
    hinglish: () => 'Internet par bhi dhoondh raha hoon; jo milega, neeche source ke saath aayega.',
    hi: () => 'इंटरनेट पर भी ढूँढ रहा हूँ; जो मिलेगा, नीचे स्रोत के साथ आएगा।',
    en: () => 'Also searching the internet; what it finds comes below, with its sources.',
    gu: () => 'ઇન્ટરનેટ પર પણ શોધું છું; જે મળશે તે નીચે સ્રોત સાથે આવશે.',
    mr: () => 'इंटरनेटवरही शोधतो आहे; जे मिळेल ते खाली स्रोतासह येईल.',
    kn: () => 'ಇಂಟರ್ನೆಟ್‌ನಲ್ಲೂ ಹುಡುಕುತ್ತಿದ್ದೇನೆ; ಸಿಕ್ಕಿದ್ದು ಕೆಳಗೆ ಮೂಲಗಳೊಂದಿಗೆ ಬರುತ್ತದೆ.',
  } as Tpl<void>,
  /** The internet's answer, beside the guide's checks. Only the answer is said; its card is tagged "from the internet, not shop-verified" and lists its sources. */
  research: {
    hinglish: (f, p) => f.free(p.text),
    hi: (f, p) => f.free(p.text),
    en: (f, p) => f.free(p.text),
    gu: (f, p) => f.free(p.text),
    mr: (f, p) => f.free(p.text),
    kn: (f, p) => f.free(p.text),
  } as Tpl<{ text: string }>,
  /** The search did not work, with nothing else to go by: why, before the Ustaad is offered. */
  searchFailed: {
    hinglish: (_f, p) => `Internet search nahi ho paya: ${p.why}.`,
    hi: (_f, p) => `इंटरनेट पर खोज नहीं हो पाई: ${p.why}।`,
    en: (_f, p) => `The internet search did not work: ${p.why}.`,
    gu: (_f, p) => `ઇન્ટરનેટ શોધ ન થઈ: ${p.why}.`,
    mr: (_f, p) => `इंटरनेट शोध झाला नाही: ${p.why}.`,
    kn: (_f, p) => `ಇಂಟರ್ನೆಟ್ ಹುಡುಕಾಟ ಆಗಲಿಲ್ಲ: ${p.why}.`,
  } as Tpl<{ why: string }>,
  /** The search did not work: why, and what to do instead. */
  researchFailed: {
    hinglish: (_f, p) => `Internet search nahi ho paya: ${p.why}. Upar wali jaanch karo; kaam na bane toh bolo, ${p.ustaad} ko bhej dunga.`,
    hi: (_f, p) => `इंटरनेट पर खोज नहीं हो पाई: ${p.why}। ऊपर वाली जाँच करो; काम न बने तो बोलो, ${p.ustaad} को भेज दूँगा।`,
    en: (_f, p) => `The internet search did not work: ${p.why}. Go by the checks above; if they do not fix it, say so and I will send it to ${p.ustaad}.`,
    gu: (_f, p) => `ઇન્ટરનેટ શોધ ન થઈ: ${p.why}. ઉપરની તપાસ કરો; કામ ન થાય તો કહો, ${p.ustaad} ને મોકલી દઈશ.`,
    mr: (_f, p) => `इंटरनेट शोध झाला नाही: ${p.why}. वरची तपासणी करा; काम न झाल्यास सांगा, ${p.ustaad} यांना पाठवतो.`,
    kn: (_f, p) => `ಇಂಟರ್ನೆಟ್ ಹುಡುಕಾಟ ಆಗಲಿಲ್ಲ: ${p.why}. ಮೇಲಿನ ಪರಿಶೀಲನೆ ಮಾಡಿ; ಕೆಲಸ ಆಗದಿದ್ದರೆ ಹೇಳಿ, ${p.ustaad} ಅವರಿಗೆ ಕಳುಹಿಸುತ್ತೇನೆ.`,
  } as Tpl<{ why: string; ustaad: string }>,
};

/** Why an internet search did not work, in plain words. */
export const SEARCH_WHY: Record<string, Record<Lang, string>> = {
  offline: { hinglish: 'phone offline hai', hi: 'फ़ोन ऑफ़लाइन है', en: 'this phone is offline', gu: 'ફોન ઑફલાઇન છે', mr: 'फोन ऑफलाइन आहे', kn: 'ಫೋನ್ ಆಫ್‌ಲೈನ್ ಇದೆ' },
  timeout: { hinglish: 'search sites ne bahut der lagayi', hi: 'सर्च साइटों ने बहुत देर लगाई', en: 'the search sites took too long', gu: 'સર્ચ સાઇટોએ બહુ વાર લગાડી', mr: 'सर्च साइटनी खूप वेळ घेतला', kn: 'ಹುಡುಕಾಟ ಸೈಟ್‌ಗಳು ತುಂಬಾ ತಡ ಮಾಡಿದವು' },
  unreachable: { hinglish: 'server se search sites tak pahunch nahi hui', hi: 'सर्वर से सर्च साइटों तक पहुँच नहीं हुई', en: 'the server could not reach the search sites', gu: 'સર્વરથી સર્ચ સાઇટ સુધી પહોંચાયું નહીં', mr: 'सर्व्हरवरून सर्च साइटपर्यंत पोहोचता आले नाही', kn: 'ಸರ್ವರ್‌ನಿಂದ ಹುಡುಕಾಟ ಸೈಟ್‌ಗಳನ್ನು ತಲುಪಲಾಗಲಿಲ್ಲ' },
  busy: { hinglish: 'abhi bahut search ho chuke, thodi der baad', hi: 'अभी बहुत खोजें हो चुकीं, थोड़ी देर बाद', en: 'too many searches just now; try in a while', gu: 'હમણાં બહુ શોધ થઈ ગઈ, થોડી વાર પછી', mr: 'आत्ता खूप शोध झाले, थोड्या वेळाने', kn: 'ಈಗ ತುಂಬಾ ಹುಡುಕಾಟಗಳಾಗಿವೆ, ಸ್ವಲ್ಪ ಹೊತ್ತಿನ ನಂತರ' },
  not_set_up: { hinglish: 'server par internet search band hai (WEB_SEARCH=off)', hi: 'सर्वर पर इंटरनेट खोज बंद है (WEB_SEARCH=off)', en: 'internet search is switched off on the server (WEB_SEARCH=off)', gu: 'સર્વર પર ઇન્ટરનેટ શોધ બંધ છે (WEB_SEARCH=off)', mr: 'सर्व्हरवर इंटरनेट शोध बंद आहे (WEB_SEARCH=off)', kn: 'ಸರ್ವರ್‌ನಲ್ಲಿ ಇಂಟರ್ನೆಟ್ ಹುಡುಕಾಟ ಆಫ್ ಆಗಿದೆ (WEB_SEARCH=off)' },
  not_found: { hinglish: 'bharose layak kuch nahi mila', hi: 'भरोसे लायक़ कुछ नहीं मिला', en: 'nothing reliable was found', gu: 'ભરોસાપાત્ર કંઈ મળ્યું નહીં', mr: 'विश्वासार्ह काही सापडले नाही', kn: 'ನಂಬಲರ್ಹವಾದದ್ದು ಏನೂ ಸಿಗಲಿಲ್ಲ' },
  error: { hinglish: 'search ka jawab nahi aaya', hi: 'खोज का जवाब नहीं आया', en: 'the search gave no answer', gu: 'શોધનો જવાબ ન આવ્યો', mr: 'शोधाचे उत्तर आले नाही', kn: 'ಹುಡುಕಾಟದ ಉತ್ತರ ಬರಲಿಲ್ಲ' },
};

/** Words that sit next to "error" but are never a code. */
const NOT_A_CODE = new Set([
  'AC', 'TV', 'RO', 'LG', 'HP', 'IFB', 'MCB', 'PCB', 'LED', 'LCD', 'OK', 'NO', 'ON', 'OFF', 'IS', 'IT', 'MY', 'THE', 'AN', 'A', 'OF', 'IN',
  'KA', 'KI', 'KE', 'AA', 'HAI', 'HO', 'DO', 'PAR', 'MEIN', 'YE', 'WO', 'JO',
  'FAN', 'CAR', 'TAP', 'PC', 'CPU', 'UPS', 'MI', 'JBL', 'TCL', 'BPL',
]);
/** Everyday words that, typed in small letters next to "error", are words and not a code. */
/** A number with a unit or an ordinal after it: a size, a rating or a count, never a code. */
const UNIT = /^\d{1,4}(kg|kgs|v|kv|w|kw|l|ltr|lt|litre|liter|hp|ton|tons|tr|st|nd|rd|th|mm|cm|hz|mah|gb|tb|inch|ft|yr|yrs)$/i;

const SMALL_WORDS = new Set([
  'de', 'do', 'aa', 'aya', 'hai', 'he', 'hi', 'ho', 'h', 'ka', 'ki', 'ke', 'me', 'pe', 'par', 'ye', 'wo', 'jo', 'to', 'toh', 'se', 'sa', 'ek',
  'koi', 'kya', 'kar', 'kr', 'bhi', 'rha', 'rhe', 'rhi', 'nhi', 'mai', 'mera', 'the', 'an', 'a', 'is', 'it', 'my', 'on', 'in', 'of', 'no',
  'not', 'ok', 'and', 'or', 'any', 'new', 'old', 'got', 'has', 'had', 'was', 'are', 'its', 'all', 'one', 'two', 'say', 'see', 'now', 'yes',
]);
const ERROR_WORD = /^(error|errors|eror|erorr|errer|code|codes|एरर|कोड|त्रुटि|એરર|કોડ|ಎರರ್|ಕೋಡ್)$/i;

/**
 * The error code in what was said, when there is one: "U4", "E1", "F-07",
 * "CH05", "22E", "AF", "UE", "dE", a hex code such as 0x0007, or a plain
 * number right after "code".
 *
 * A code with a digit is taken anywhere (one to three letters around one to
 * three digits, so model numbers such as MS2049 are not). A code of letters
 * only ("AF", "ACH") or digits only ("2") is taken only right next to "error"
 * or "code"; in small letters only when it is not an everyday word, so
 * "error de raha" stays words.
 */
export function errorCodeIn(text: string): string | undefined {
  const tokens = text.split(/[\s,.;:!?()"'“”]+/u).filter(Boolean);
  // A hex code, as computers show them: 0x0007.
  const hex = tokens.find((tok) => /^0x[0-9a-f]{1,8}$/i.test(tok));
  if (hex) return hex;
  // Letters and digits together (E21, U4, 4C, F-07), but not a size, a rating or a count
  // ("7kg", "230v", "1.5ton", "2nd"). One next to "error"/"code" wins over one further away.
  const isMixed = (tok: string) => /^[A-Za-z]{0,3}-?\d{1,3}-?[A-Za-z]{0,2}$/.test(tok) && /[A-Za-z]/.test(tok) && /\d/.test(tok) && !UNIT.test(tok);
  const near = (j: number) => [j - 2, j - 1, j + 1, j + 2].some((k) => tokens[k] !== undefined && ERROR_WORD.test(tokens[k]));
  const mixed = tokens.map((tok, j) => ({ tok, j })).filter(({ tok }) => isMixed(tok));
  const best = mixed.find(({ j }) => near(j)) ?? mixed[0];
  if (best) return best.tok.toUpperCase();
  for (let i = 0; i < tokens.length; i++) {
    if (!ERROR_WORD.test(tokens[i])) continue;
    for (const j of [i - 1, i + 1, i + 2]) {
      const tok = tokens[j];
      if (!tok || ERROR_WORD.test(tok)) continue;
      // A number: after "error code" ("code 2"), or two or three digits just before it ("22 error").
      if (/^\d{1,3}$/.test(tok) && (j > i || tok.length >= 2)) return tok;
      // Letters only: as typed when it has a capital ("dE", "AF"); in small letters (as speech
      // engines often write) when it is not an everyday word, and then in capitals ("ach" is ACH).
      if (/^[A-Za-z]{1,3}$/.test(tok) && !NOT_A_CODE.has(tok.toUpperCase())) {
        if (/[A-Z]/.test(tok)) return tok;
        if (tok.length >= 2 && !SMALL_WORDS.has(tok)) return tok.toUpperCase();
      }
    }
  }
  return undefined;
}

export const machineSafety = (machine: MachineId, lang: Lang): string => {
  const def = getMachine(machine);
  return def ? labelText(def.safety, lang) : '';
};
