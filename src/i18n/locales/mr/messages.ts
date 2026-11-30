import type { Customer, FixKey } from '../../../domain/types';
import { getMachine, getPart } from '../../../lexicon';
import { capitalize, checkLines, faultPhrase, machinePhrase, quietTip, sayOnly, screenOnly, splitFix, type Fmt } from '../../format';
import type { RecheckNote, WordParams } from '../../messages';
import type { MessageTable } from '../types';

/**
 * Every line the app says, in Marathi. Same order as the English: what was
 * heard, then any warning, then the action. Marathi ends sentences with ".".
 * The decisive word stays the English "Yes" / "No" (f.yes / f.no).
 */

const join = (...parts: Array<string | undefined | false>): string => parts.filter(Boolean).join(' ');

/** A tip or an answer is kept as it was said; make sure it ends before the next sentence. */
const sentence = (text: string): string => {
  const trimmed = text.trim();
  if (!trimmed || /[.!?।]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
};

/** "मायक्रोवेव्हमध्ये", "AC मध्ये": the case ending joins a Devanagari word, and follows a space after Roman letters. */
const inside = (word: string): string => (/[ऀ-ॿ]$/.test(word) ? `${word}मध्ये` : `${word} मध्ये`);

const safetyOf = (f: Fmt, machine?: string): string => {
  const def = getMachine(machine);
  return def ? f.label(def.safety) : '';
};

const femPart = (partId: string): boolean => getPart(partId)?.gender === 'f';

/** What was done: "HV डायोड बदलला", "बॅटरी बदलली". */
const done = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  if (part === 'service') return 'सर्व्हिसिंग केली';
  if (part === 'reset') return 'रीसेट केले';
  const fem = femPart(part);
  const p = f.part(part);
  if (action === 'clean') return `${p} साफ ${fem ? 'केली' : 'केला'}`;
  if (action === 'repair') return `${p} दुरुस्त ${fem ? 'केली' : 'केला'}`;
  if (action === 'refill') return `${p} ${fem ? 'भरली' : 'भरला'}`;
  if (action === 'sell') return `${p} ${fem ? 'विकली' : 'विकला'}`;
  return `${p} ${fem ? 'बदलली' : 'बदलला'}`;
};

/** What the jobs found: "HV डायोड खराब निघाला". */
const finding = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  const p = f.part(part);
  if (part === 'service') return 'सर्व्हिसिंग केल्यावर ठीक झाले';
  if (part === 'reset') return 'रीसेट केल्यावर ठीक झाले';
  if (action === 'clean') return `${p} साफ केल्यावर ठीक झाले`;
  if (action === 'repair') return `${p} दुरुस्त केल्यावर ठीक झाले`;
  if (action === 'refill') return `${p} भरल्यावर ठीक झाले`;
  return `${p} खराब ${femPart(part) ? 'निघाली' : 'निघाला'}`;
};

/** What to look at next: "मॅग्नेट्रॉन तपासा". */
const check = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  const p = f.part(part);
  return action === 'clean' ? `${p} साफ करून पाहा` : `${p} तपासा`;
};

/** "11 पैकी 2 वेळा तोच निघाला." */
const tally = (f: Fmt, key: FixKey, count: number, total: number): string => {
  const { action, part } = splitFix(key);
  if (action === 'replace') {
    return `${f.n(total)} पैकी ${f.n(count)} वेळा ${femPart(part) ? 'तीच निघाली' : 'तोच निघाला'}.`;
  }
  return `${f.n(total)} पैकी ${f.n(count)} वेळा त्यानेच ठीक झाले.`;
};

/** "शाह यांचा मायक्रोवेव्ह", "शाह यांची वॉशिंग मशीन": agrees with the machine. */
const possessive = (f: Fmt, customer: Customer | undefined, machineId?: string): string => {
  if (!customer?.name) return '';
  return `${f.name(customer.name)} ${getMachine(machineId)?.gender === 'f' ? 'यांची' : 'यांचा'}`;
};

const recheckLine = (f: Fmt, note: RecheckNote | undefined): string | false => {
  if (!note) return false;
  return note.repeatVisits > 0
    ? `या फिक्सनंतर ग्राहक ${f.n(note.repeatVisits)} वेळा परत आला, ${f.name(note.ustaad)} पुन्हा तपासत आहेत.`
    : `${f.name(note.ustaad)} हा फिक्स पुन्हा तपासत आहेत.`;
};

const quoteOf = (text: string): string => {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};

const targetLabel = (f: Fmt, p: WordParams): string =>
  p.kind === 'machine' ? f.machine(p.id) : p.kind === 'brand' ? f.brand(p.id) : p.kind === 'part' ? f.part(p.id) : f.symptom(p.id);

const askSymptom = (f: Fmt, p: { machine: string }): string => `${inside(f.machine(p.machine))} काय बिघाड आहे?`;

export const MESSAGES: MessageTable = {
  /* ---- Technician ---- */

  diagnosis: (f, p) =>
    join(
      screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`),
      safetyOf(f, p.machine),
      sayOnly(`${check(f, p.fix)}. ${tally(f, p.fix, p.count, p.total)}`),
      screenOnly(`अशा ${f.n(p.total)} ${
        p.group.kind === 'brand' ? f.brand(p.group.id) : f.machine(p.group.id)
      } जॉबपैकी ${f.n(p.count)} मध्ये ${finding(f, p.fix)}.`),
      recheckLine(f, p.recheck),
      p.tip && sentence(f.local(quietTip(p.tip))),
      p.bill !== undefined && screenOnly(`बिल साधारण ${f.rs(p.bill)}.`),
    ),

  nextFix: (f, p) => join(`मग ${check(f, p.fix)}. ${tally(f, p.fix, p.count, p.total)}`, recheckLine(f, p.recheck)),

  ustaadAnswer: (f, p) =>
    join(
      p.prefix && 'उत्तर आले.',
      `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      safetyOf(f, p.machine),
      `${f.name(p.ustaad)} यांचे उत्तर: ${sentence(f.free(p.answer))}`,
    ),

  clarify: (f, p) => {
    const question = getMachine(p.machine)?.clarify?.question;
    return question ? f.label(question) : askSymptom(f, { machine: p.machine });
  },

  askMachine: () => 'कोणती मशीन आहे?',

  askSymptom,

  noRecord: (f, p) => `जे उपाय होते, ते सगळे पाहिले. आता ${f.name(p.ustaad)} यांच्याकडे पाठवू का?`,

  sent: () => 'पाठवले. उत्तर येईपर्यंत कोणताही पार्ट बदलू नका.',

  notSent: () => 'ठीक आहे, पाठवले नाही. पक्के केल्याशिवाय पार्ट बदलू नका.',

  alreadySent: (f, p) => `हा प्रश्न आधीच ${f.name(p.ustaad)} यांच्याकडे आहे. उत्तर येईपर्यंत कोणताही पार्ट बदलू नका.`,

  /* ---- When a line could not be used ---- */

  noise: () => 'आवाज नीट आला नाही. फोन जवळ आणून पुन्हा बोला.',

  noSpeech: () => 'कोणी बोलताना ऐकू आले नाही. बोला दाबा आणि पुन्हा बोला.',

  silentMic: () => 'माइकमधून काहीच आवाज आला नाही. माइक बंद किंवा झाकलेला नाही ना ते पाहा, मग पुन्हा बोला.',

  tooShort: () => 'रेकॉर्डिंग खूपच छोटे होते. बोला दाबा, पूर्ण बोला, मग थांबा दाबा.',

  noisyAudio: () => 'मागे खूप गोंगाट आहे. जमले तर थोड्या शांत जागी जाऊन पुन्हा बोला.',

  unclearWords: () => 'आवाज आला, पण शब्द नीट समजले नाहीत. पुन्हा बोला, किंवा लिहा.',

  noWords: () => 'एकही शब्द मिळाला नाही. पुन्हा बोला, किंवा लिहा.',

  notUnderstoodHeard: (f, p) =>
    f.mode === 'show'
      ? `ऐकले: "${quoteOf(p.text)}". पण मशीन किंवा बिघाड समजला नाही. मशीन आणि बिघाड सांगा, किंवा वर लिहिलेले दुरुस्त करा.`
      : 'ऐकले, पण मशीन किंवा बिघाड समजला नाही. कृपया मशीन आणि बिघाड सांगा.',

  notUnderstoodTyped: () => 'हे समजले नाही. मशीन आणि बिघाड लिहा, जसे "LG मायक्रोवेव्ह गरम होत नाही".',

  unclearForUstaad: () => 'शब्द समजले नाहीत. पुन्हा बोला, किंवा लिहा.',

  /* ---- The Ustaad asks for more detail before deciding ---- */

  askInfoWhat: (f, p) => `${f.name(p.tech)} यांना काय विचारायचे आहे? बोला.`,

  askInfoConfirm: (f, p) => `${f.name(p.tech)} यांना असे विचारू: "${f.free(p.text)}"? ${f.yes} की ${f.no}?`,

  askInfoSent: (f, p) => `विचारले. ${f.name(p.tech)} यांचे उत्तर आले की हा फिक्स पुन्हा तुमच्यासमोर येईल.`,

  infoRequested: (f, p) =>
    `${f.name(p.ustaad)} यांनी तुमच्या फिक्सबद्दल विचारले आहे (${machinePhrase(f, p.machine, p.brand)}, ${done(f, p.fix)}): "${f.free(p.text)}". तुमचे उत्तर बोला.`,

  infoReplyConfirm: (f, p) => `${f.name(p.ustaad)} यांना हे उत्तर पाठवू: "${f.free(p.text)}"? ${f.yes} की ${f.no}?`,

  infoReplySent: (f, p) => `पाठवले. आता ${f.name(p.ustaad)} या फिक्सबद्दल निर्णय घेतील. तोपर्यंत हा फिक्स पक्का नाही.`,

  infoReplyAgain: () => 'ठीक आहे. तुमचे उत्तर पुन्हा बोला.',

  tapInstead: () => 'अजूनही समजले नाही. बटण दाबून सांगा: कोणती मशीन आहे?',

  yesOrNo: (f) => `कृपया ${capitalize(f.yes)} किंवा ${f.no} बोला.`,

  nothingPending: () => 'सध्या कोणताही प्रश्न बाकी नाही. मशीन आणि बिघाड सांगा.',

  /* ---- Logging a job ---- */

  jobConfirm: (f, p) =>
    `${capitalize(join(possessive(f, p.customer, p.machine), machinePhrase(f, p.machine, p.brand)))}, ${done(f, p.fix)}, बिल ${f.rs(p.amount)}${
      p.warrantyMonths ? `, वॉरंटी ${f.n(p.warrantyMonths)} ${p.warrantyMonths === 1 ? 'महिना' : 'महिने'}` : ''
    }. ${capitalize(f.yes)} की ${f.no}?`,

  jobDone: () => 'झाले. बिल तयार आहे.',

  jobNotSaved: () => 'ठीक आहे, सेव्ह केले नाही.',

  whatIsWrong: () => 'काय चुकले: मशीन, पार्ट की पैसे?',

  askJobMachine: () => 'कोणती मशीन होती?',

  askJobFix: () => 'काय बदलले किंवा दुरुस्त केले?',

  askJobAmount: () => 'किती पैसे घेतले?',

  askJobSymptom: () => 'बिघाड काय होता?',

  amountCheck: (f, p) => `${f.rs(p.said)} की ${f.rs(p.usual)}?`,

  duplicateJob: (f) => `हा जॉब आत्ताच सेव्ह झाला आहे. पुन्हा सेव्ह करू? ${capitalize(f.yes)} की ${f.no}?`,

  undone: () => 'जॉब काढला.',

  partFaultyAck: () => 'ठीक आहे. काम झाले की एका ओळीत सांगा: मशीन, काय बदलले, आणि किती पैसे.',

  /* ---- Words ---- */

  wordConfirm: (f, p) => `${capitalize(p.phrase)} म्हणजे ${targetLabel(f, p)}?`,

  unsureWord: (f, p) => `${targetLabel(f, p)} म्हणालात का?`,

  wordSaved: (f, p) => `लक्षात ठेवले: ${p.phrase} म्हणजे ${targetLabel(f, p)}.`,

  wordNotSaved: () => 'ठीक आहे, लक्षात ठेवले नाही.',

  wordUnknownTarget: (_f, p) => `"${p.targetText}" माझ्या यादीत नाही. मला आधीपासून माहीत असलेले मशीनचे किंवा पार्टचे नाव सांगा.`,

  /* ---- Notices to the technician ---- */

  fixApprovedNotice: (f, p) =>
    join(
      `${f.name(p.ustaad)} यांनी तुमचा फिक्स पक्का केला: ${machinePhrase(f, p.machine, p.brand)}, ${done(f, p.fix)}.`,
      p.tip && `टिप: ${sentence(f.local(p.tip))}`,
    ),

  fixRejectedNotice: (f, p) =>
    `${f.name(p.ustaad)} यांनी हा फिक्स पक्का केला नाही: ${machinePhrase(f, p.machine, p.brand)}, ${done(f, p.fix)}. पुढच्या वेळी आधी विचारा.`,

  /* ---- Ustaad ---- */

  reviewFix: (f, p) =>
    `${f.name(p.tech)} यांचा नवीन फिक्स: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), done(f, p.fix)]
      .filter(Boolean)
      .join(', ')}. ${capitalize(f.yes)} की ${f.no}?`,

  confirmed: () => 'पक्का झाला.',

  fixRejected: () => 'ठीक आहे. हा फिक्स रेकॉर्डमध्ये जाणार नाही.',

  tipConfirm: (f, p) => `टिप: ${f.free(p.text)}. ${capitalize(f.yes)} की ${f.no}?`,

  tipRetry: () => 'ठीक आहे, टिप ठेवली नाही. पुन्हा बोला किंवा Next दाबा.',

  reviewQuestion: (f, p) =>
    join(
      `${f.name(p.tech)} यांचा प्रश्न: ${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}.`,
      p.ruledOut.length > 0 && `आधीच तपासले: ${p.ruledOut.map((k) => f.part(splitFix(k).part)).join(', ')}.`,
    ),

  answerConfirm: (f, p) => `उत्तर: ${f.free(p.text)}. ${capitalize(f.yes)} की ${f.no}?`,

  answerSaved: (f, p) => `पक्का झाला. ${f.name(p.tech)} यांना पाठवले.`,

  answerRetry: () => 'ठीक आहे. कृपया उत्तर पुन्हा बोला.',

  queueEmpty: () => 'सध्या कोणताही प्रश्न किंवा नवीन फिक्स बाकी नाही.',

  cancelled: () => 'ठीक आहे.',

  noRecordNoUstaad: () => 'जे उपाय होते, ते सगळे पाहिले. पक्के केल्याशिवाय पार्ट बदलू नका.',

  amountInvalid: () => 'पैसे समजले नाहीत. किती पैसे घेतले?',

  wordKnown: (_f, p) => `"${p.phrase}" आधीपासून यादीत आहे. त्याचा अर्थ बदलता येत नाही.`,

  recheckFix: (f, p) =>
    join(
      `पुन्हा तपासणी: ${capitalize([machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), done(f, p.fix)].filter(Boolean).join(', '))}.`,
      p.repeatVisits > 0 && `यानंतर ग्राहक ${f.n(p.repeatVisits)} वेळा परत आला.`,
      `अजूनही पक्का आहे? ${capitalize(f.yes)} की ${f.no}?`,
    ),

  /* ---- Internet answers ---- */

  webSearching: () => 'एक क्षण, बघतो.',

  webStillSearching: () => 'अजून बघतो आहे. एक क्षण थांबा.',

  webSearchingMore: () => 'अजून पुढे बघतो.',

  webAnswer: (f, p) =>
    join(
      p.first && `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      p.first && safetyOf(f, p.machine),
      checkLines(f, p.text),
      screenOnly(p.ustaad
        ? `काम झाले तर सांगा. नाही झाले तर तसे सांगा, मी ${f.name(p.ustaad)} यांच्याकडे पाठवतो.`
        : 'काम झाले तर सांगा.'),
    ),

  webNothing: () => 'याचे पक्के उत्तर मिळाले नाही.',

  webFailed: () => 'आत्ता उत्तर येऊ शकले नाही.',

  webNeedsUstaad: () => 'हे काम उस्तादांसोबत करायचे आहे.',

  webWorked: () => 'छान. काम पूर्ण झाले की एका ओळीत सांगा: मशीन, काय बदलले, आणि किती पैसे.',

  webAck: () => 'ठीक आहे, करून पाहा. काम झाले तर सांगा, नाही झाले तरी सांगा.',
};
