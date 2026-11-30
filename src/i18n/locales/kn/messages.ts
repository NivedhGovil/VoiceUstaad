import type { Customer, FixKey } from '../../../domain/types';
import { getMachine } from '../../../lexicon';
import { capitalize, checkLines, faultPhrase, machinePhrase, quietTip, sayOnly, screenOnly, splitFix, type Fmt } from '../../format';
import type { RecheckNote } from '../../messages';
import type { MessageTable } from '../types';

/**
 * Every line the app says, in Kannada. Same order as the base languages:
 * what was heard, then any warning, then the action.
 *
 * The confirmation word stays the English "Yes" / "No" (f.yes / f.no): the
 * app saves only on a plain "Yes", in every language.
 *
 * Names are followed by ಅವರು / ಅವರ / ಅವರಿಗೆ, and machine and part names are
 * never given a case ending, so a name or an English part word is never
 * joined to a Kannada suffix. The phrases that the shared helpers build in
 * Hindi or English word order are built here in Kannada order.
 */

const join = (...parts: Array<string | undefined | false>): string => parts.filter(Boolean).join(' ');

/** A tip or an answer is kept as it was said. Make sure it ends before the next sentence begins. */
const sentence = (text: string): string => {
  const trimmed = text.trim();
  if (!trimmed || /[.!?।]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
};

const safetyOf = (f: Fmt, machine?: string): string => {
  const def = getMachine(machine);
  return def ? f.label(def.safety) : '';
};

const quoteOf = (text: string): string => {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};

/** "Yes ಅಥವಾ no?" — the decisive words stay English. */
const yesNo = (f: Fmt): string => `${f.yes} ಅಥವಾ ${f.no}?`;

/** What was done: "HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ". */
const done = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  if (part === 'service') return 'ಸರ್ವೀಸ್ ಮಾಡಿದೆ';
  if (part === 'reset') return 'ರೀಸೆಟ್ ಮಾಡಿದೆ';
  const p = f.part(part);
  if (action === 'clean') return `${p} ಕ್ಲೀನ್ ಮಾಡಿದೆ`;
  if (action === 'repair') return `${p} ರಿಪೇರಿ ಮಾಡಿದೆ`;
  if (action === 'refill') return `${p} ತುಂಬಿಸಿದೆ`;
  if (action === 'sell') return `${p} ಮಾರಿದೆ`;
  return `${p} ಬದಲಾಯಿಸಿದೆ`;
};

/** What the jobs found: "HV ಡಯೋಡ್ ಕೆಟ್ಟಿತ್ತು". */
const finding = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  if (part === 'service') return 'ಸರ್ವೀಸ್ ಮಾಡಿದಾಗ ಸರಿಯಾಯಿತು';
  if (part === 'reset') return 'ರೀಸೆಟ್ ಮಾಡಿದಾಗ ಸರಿಯಾಯಿತು';
  const p = f.part(part);
  if (action === 'clean') return `${p} ಕ್ಲೀನ್ ಮಾಡಿದಾಗ ಸರಿಯಾಯಿತು`;
  if (action === 'repair') return `${p} ರಿಪೇರಿ ಮಾಡಿದಾಗ ಸರಿಯಾಯಿತು`;
  if (action === 'refill') return `${p} ತುಂಬಿಸಿದಾಗ ಸರಿಯಾಯಿತು`;
  return `${p} ಕೆಟ್ಟಿತ್ತು`;
};

/** What to look at next: "ಮ್ಯಾಗ್ನೆಟ್ರಾನ್ ಚೆಕ್ ಮಾಡಿ". */
const check = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  if (part === 'service') return 'ಸರ್ವೀಸ್ ಮಾಡಿ ನೋಡಿ';
  const p = f.part(part);
  return action === 'clean' ? `${p} ಕ್ಲೀನ್ ಮಾಡಿ ನೋಡಿ` : `${p} ಚೆಕ್ ಮಾಡಿ`;
};

/** "11 ಕೆಲಸಗಳಲ್ಲಿ 2 ಬಾರಿ ಅದೇ ಕಾರಣವಾಗಿತ್ತು." */
const tally = (f: Fmt, key: FixKey, count: number, total: number): string =>
  splitFix(key).action === 'replace'
    ? `${f.n(total)} ಕೆಲಸಗಳಲ್ಲಿ ${f.n(count)} ಬಾರಿ ಅದೇ ಕಾರಣವಾಗಿತ್ತು.`
    : `${f.n(total)} ಕೆಲಸಗಳಲ್ಲಿ ${f.n(count)} ಬಾರಿ ಅದರಿಂದಲೇ ಸರಿಯಾಯಿತು.`;

/** "Shah ಅವರ" */
const possessive = (f: Fmt, customer: Customer | undefined): string =>
  customer?.name ? `${f.name(customer.name)} ಅವರ` : '';

const recheckLine = (f: Fmt, note: RecheckNote | undefined): string | false => {
  if (!note) return false;
  return note.repeatVisits > 0
    ? `ಈ ಫಿಕ್ಸ್ ನಂತರ ಗ್ರಾಹಕರು ${f.n(note.repeatVisits)} ಬಾರಿ ವಾಪಸ್ ಬಂದರು, ${f.name(note.ustaad)} ಅವರು ಇದನ್ನು ಮತ್ತೆ ಚೆಕ್ ಮಾಡುತ್ತಿದ್ದಾರೆ.`
    : `${f.name(note.ustaad)} ಅವರು ಈ ಫಿಕ್ಸ್ ಅನ್ನು ಮತ್ತೆ ಚೆಕ್ ಮಾಡುತ್ತಿದ್ದಾರೆ.`;
};

type WordKind = 'machine' | 'brand' | 'part' | 'symptom';
const targetLabel = (f: Fmt, p: { kind: WordKind; id: string }): string =>
  p.kind === 'machine' ? f.machine(p.id) : p.kind === 'brand' ? f.brand(p.id) : p.kind === 'part' ? f.part(p.id) : f.symptom(p.id);

const askSymptom = (f: Fmt, p: { machine: string }): string => `${capitalize(f.machine(p.machine))} ಏನಾಗಿದೆ? ಏನು ತೊಂದರೆ?`;

export const MESSAGES: MessageTable = {
  /* ---- Technician ---- */

  diagnosis: (f, p) =>
    join(
      screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`),
      safetyOf(f, p.machine),
      sayOnly(`${check(f, p.fix)}. ${tally(f, p.fix, p.count, p.total)}`),
      screenOnly(`ಇಂಥ ${f.n(p.total)} ${
        p.group.kind === 'brand' ? f.brand(p.group.id) : f.machine(p.group.id)
      } ಕೆಲಸಗಳಲ್ಲಿ ${f.n(p.count)} ಬಾರಿ ${finding(f, p.fix)}.`),
      recheckLine(f, p.recheck),
      p.tip && sentence(f.local(quietTip(p.tip))),
      p.bill !== undefined && screenOnly(`ಬಿಲ್ ಸುಮಾರು ${f.rs(p.bill)}.`),
    ),

  nextFix: (f, p) => join(`ಹಾಗಾದರೆ ${check(f, p.fix)}. ${tally(f, p.fix, p.count, p.total)}`, recheckLine(f, p.recheck)),

  ustaadAnswer: (f, p) =>
    join(
      p.prefix && 'ಉತ್ತರ ಬಂದಿದೆ.',
      `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      safetyOf(f, p.machine),
      `${f.name(p.ustaad)} ಅವರ ಉತ್ತರ: ${sentence(f.free(p.answer))}`,
    ),

  clarify: (f, p) => {
    const question = getMachine(p.machine)?.clarify?.question;
    return question ? f.label(question) : askSymptom(f, { machine: p.machine });
  },

  askMachine: () => 'ಯಾವ ಮೆಷಿನ್?',

  askSymptom: (f, p) => askSymptom(f, p),

  noRecord: (f, p) => `ಇದ್ದ ದಾರಿಗಳನ್ನೆಲ್ಲ ನೋಡಿದೆವು. ಈಗ ${f.name(p.ustaad)} ಅವರಿಗೆ ಕಳಿಸಲೇ?`,

  sent: () => 'ಕಳಿಸಿದೆ. ಉತ್ತರ ಬರುವವರೆಗೆ ಯಾವುದೇ ಪಾರ್ಟ್ ಬದಲಾಯಿಸಬೇಡಿ.',

  notSent: () => 'ಸರಿ, ಕಳಿಸಿಲ್ಲ. ಖಚಿತಪಡಿಸದೆ ಪಾರ್ಟ್ ಬದಲಾಯಿಸಬೇಡಿ.',

  alreadySent: (f, p) => `ಈ ಪ್ರಶ್ನೆ ಈಗಾಗಲೇ ${f.name(p.ustaad)} ಅವರ ಬಳಿ ಇದೆ. ಉತ್ತರ ಬರುವವರೆಗೆ ಯಾವುದೇ ಪಾರ್ಟ್ ಬದಲಾಯಿಸಬೇಡಿ.`,

  /* ---- When a line could not be used ---- */

  noise: () => 'ಮೈಕ್‌ಗೆ ತುಂಬಾ ಕಡಿಮೆ ಧ್ವನಿ ಬಂತು. ಫೋನ್ ಸ್ವಲ್ಪ ಹತ್ತಿರ ಹಿಡಿದು ಮತ್ತೆ ಹೇಳಿ.',

  noSpeech: () => 'ಮಾತು ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಮಾತಾಡಿ.',

  silentMic: () => 'ಮೈಕ್‌ಗೆ ಯಾವ ಧ್ವನಿಯೂ ಬರಲಿಲ್ಲ. ಮೈಕ್ ಮ್ಯೂಟ್ ಆಗಿಲ್ಲ, ಮುಚ್ಚಿಲ್ಲ ಎಂದು ನೋಡಿ, ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',

  tooShort: () => 'ರೆಕಾರ್ಡಿಂಗ್ ತುಂಬಾ ಚಿಕ್ಕದಾಗಿತ್ತು. ಮಾತಾಡಿ ಒತ್ತಿ, ಪೂರ್ತಿ ಹೇಳಿ, ನಂತರ ನಿಲ್ಲಿಸಿ ಒತ್ತಿ.',

  noisyAudio: () => 'ಹಿಂದೆ ತುಂಬಾ ಗದ್ದಲ ಇದೆ. ಸಾಧ್ಯವಾದರೆ ಗದ್ದಲದಿಂದ ಸ್ವಲ್ಪ ದೂರ ಹೋಗಿ ಮತ್ತೆ ಹೇಳಿ.',

  unclearWords: () => 'ನಿಮ್ಮ ಧ್ವನಿ ಕೇಳಿಸಿತು, ಆದರೆ ಪದಗಳು ಸ್ಪಷ್ಟವಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',

  noWords: () => 'ಯಾವ ಪದವೂ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',

  notUnderstoodHeard: (f, p) =>
    f.mode === 'show'
      ? `ಕೇಳಿಸಿದ್ದು: "${quoteOf(p.text)}". ಆದರೆ ಮೆಷಿನ್ ಅಥವಾ ತೊಂದರೆ ಗೊತ್ತಾಗಲಿಲ್ಲ. ಮೆಷಿನ್ ಮತ್ತು ತೊಂದರೆ ಹೇಳಿ, ಅಥವಾ ಪದಗಳನ್ನು ಸರಿಪಡಿಸಿ.`
      : 'ಕೇಳಿಸಿತು, ಆದರೆ ಮೆಷಿನ್ ಅಥವಾ ತೊಂದರೆ ಗೊತ್ತಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮೆಷಿನ್ ಮತ್ತು ತೊಂದರೆ ಹೇಳಿ.',

  notUnderstoodTyped: () => 'ಅದು ಅರ್ಥವಾಗಲಿಲ್ಲ. ಮೆಷಿನ್ ಮತ್ತು ತೊಂದರೆ ಬರೆಯಿರಿ, ಉದಾಹರಣೆಗೆ "LG ಮೈಕ್ರೋವೇವ್ ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ".',

  unclearForUstaad: () => 'ಪದಗಳು ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',

  /* ---- The Ustaad asks for more detail before deciding ---- */

  askInfoWhat: (f, p) => `${f.name(p.tech)} ಅವರಿಗೆ ಏನು ಕೇಳಬೇಕು? ಹೇಳಿ.`,

  askInfoConfirm: (f, p) => `${f.name(p.tech)} ಅವರಿಗೆ ಹೀಗೆ ಕೇಳಲೇ: "${f.free(p.text)}"? ${yesNo(f)}`,

  askInfoSent: (f, p) => `ಕೇಳಿದೆ. ${f.name(p.tech)} ಅವರು ಉತ್ತರಿಸಿದಾಗ ಈ ಫಿಕ್ಸ್ ಮತ್ತೆ ನಿಮ್ಮ ಮುಂದೆ ಬರುತ್ತದೆ.`,

  infoRequested: (f, p) =>
    `${f.name(p.ustaad)} ಅವರು ನಿಮ್ಮ ಫಿಕ್ಸ್ ಬಗ್ಗೆ ಕೇಳಿದ್ದಾರೆ (${machinePhrase(f, p.machine, p.brand)}, ${done(f, p.fix)}): "${f.free(p.text)}". ನಿಮ್ಮ ಉತ್ತರ ಹೇಳಿ.`,

  infoReplyConfirm: (f, p) => `${f.name(p.ustaad)} ಅವರಿಗೆ ಈ ಉತ್ತರ ಕಳಿಸಲೇ: "${f.free(p.text)}"? ${yesNo(f)}`,

  infoReplySent: (f, p) => `ಕಳಿಸಿದೆ. ಈಗ ${f.name(p.ustaad)} ಅವರು ಈ ಫಿಕ್ಸ್ ಬಗ್ಗೆ ನಿರ್ಧರಿಸುತ್ತಾರೆ. ಅಲ್ಲಿಯವರೆಗೆ ಇದು ಖಚಿತ ಅಲ್ಲ.`,

  infoReplyAgain: () => 'ಸರಿ. ನಿಮ್ಮ ಉತ್ತರ ಮತ್ತೆ ಹೇಳಿ.',

  tapInstead: () => 'ಇನ್ನೂ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಬಟನ್ ಒತ್ತಿ ತಿಳಿಸಿ: ಯಾವ ಮೆಷಿನ್?',

  yesOrNo: (f) => `ದಯವಿಟ್ಟು ${f.yes} ಅಥವಾ ${f.no} ಎಂದು ಹೇಳಿ.`,

  nothingPending: () => 'ಯಾವುದೂ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯುತ್ತಿಲ್ಲ. ಮೆಷಿನ್ ಮತ್ತು ತೊಂದರೆ ಹೇಳಿ.',

  /* ---- Logging a job ---- */

  jobConfirm: (f, p) =>
    `${capitalize(join(possessive(f, p.customer), machinePhrase(f, p.machine, p.brand)))}, ${done(f, p.fix)}, ಬಿಲ್ ${f.rs(p.amount)}${
      p.warrantyMonths ? `, ವಾರಂಟಿ ${f.n(p.warrantyMonths)} ತಿಂಗಳು` : ''
    }. ${yesNo(f)}`,

  jobDone: () => 'ಆಯಿತು. ಬಿಲ್ ರೆಡಿ ಇದೆ.',

  jobNotSaved: () => 'ಸರಿ, ಸೇವ್ ಮಾಡಿಲ್ಲ.',

  whatIsWrong: () => 'ಏನು ತಪ್ಪಾಗಿದೆ: ಮೆಷಿನ್, ಪಾರ್ಟ್ ಅಥವಾ ಹಣ?',

  askJobMachine: () => 'ಯಾವ ಮೆಷಿನ್ ಆಗಿತ್ತು?',

  askJobFix: () => 'ಏನು ಬದಲಾಯಿಸಿದಿರಿ ಅಥವಾ ರಿಪೇರಿ ಮಾಡಿದಿರಿ?',

  askJobAmount: () => 'ಎಷ್ಟು ಹಣ ತೆಗೆದುಕೊಂಡಿರಿ?',

  askJobSymptom: () => 'ತೊಂದರೆ ಏನಾಗಿತ್ತು?',

  amountCheck: (f, p) => `${f.rs(p.said)} ಅಥವಾ ${f.rs(p.usual)}?`,

  duplicateJob: (f) => `ಈ ಕೆಲಸ ಈಗಷ್ಟೇ ಸೇವ್ ಆಗಿದೆ. ಮತ್ತೆ ಸೇವ್ ಮಾಡಲೇ? ${yesNo(f)}`,

  undone: () => 'ಕೆಲಸ ತೆಗೆದುಹಾಕಲಾಗಿದೆ.',

  partFaultyAck: () => 'ಸರಿ. ಕೆಲಸ ಮುಗಿದ ಮೇಲೆ ಒಂದೇ ಸಾಲಿನಲ್ಲಿ ಹೇಳಿ: ಮೆಷಿನ್, ಏನು ಬದಲಾಯಿಸಿದಿರಿ, ಮತ್ತು ಎಷ್ಟು ಹಣ.',

  /* ---- Words ---- */

  wordConfirm: (f, p) => `${capitalize(p.phrase)} ಅಂದರೆ ${targetLabel(f, p)}?`,

  unsureWord: (f, p) => `ನೀವು ${targetLabel(f, p)} ಅಂದಿರಾ?`,

  wordSaved: (f, p) => `ನೆನಪಿಟ್ಟುಕೊಂಡೆ: ${p.phrase} ಅಂದರೆ ${targetLabel(f, p)}.`,

  wordNotSaved: () => 'ಸರಿ, ನೆನಪಿಟ್ಟುಕೊಂಡಿಲ್ಲ.',

  wordUnknownTarget: (_f, p) => `"${p.targetText}" ನನ್ನ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ. ನನಗೆ ಈಗಾಗಲೇ ಗೊತ್ತಿರುವ ಮೆಷಿನ್ ಅಥವಾ ಪಾರ್ಟ್ ಹೆಸರು ಹೇಳಿ.`,

  /* ---- Notices to the technician ---- */

  fixApprovedNotice: (f, p) =>
    join(
      `${f.name(p.ustaad)} ಅವರು ನಿಮ್ಮ ಫಿಕ್ಸ್‌ಗೆ ಒಪ್ಪಿಗೆ ಕೊಟ್ಟಿದ್ದಾರೆ: ${machinePhrase(f, p.machine, p.brand)}, ${done(f, p.fix)}.`,
      p.tip && `ಟಿಪ್: ${sentence(f.local(p.tip))}`,
    ),

  fixRejectedNotice: (f, p) =>
    `${f.name(p.ustaad)} ಅವರು ಈ ಫಿಕ್ಸ್‌ಗೆ ಒಪ್ಪಿಗೆ ಕೊಡಲಿಲ್ಲ: ${machinePhrase(f, p.machine, p.brand)}, ${done(f, p.fix)}. ಮುಂದಿನ ಬಾರಿ ಮೊದಲು ಕೇಳಿ.`,

  /* ---- Ustaad ---- */

  reviewFix: (f, p) =>
    `${f.name(p.tech)} ಅವರ ಹೊಸ ಫಿಕ್ಸ್: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), done(f, p.fix)]
      .filter(Boolean)
      .join(', ')}. ${yesNo(f)}`,

  confirmed: () => 'ಖಚಿತವಾಯಿತು.',

  fixRejected: () => 'ಸರಿ. ಈ ಫಿಕ್ಸ್ ರೆಕಾರ್ಡ್‌ಗೆ ಹೋಗುವುದಿಲ್ಲ.',

  tipConfirm: (f, p) => `ಟಿಪ್: ${f.free(p.text)}. ${yesNo(f)}`,

  tipRetry: () => 'ಸರಿ, ಟಿಪ್ ಸೇವ್ ಮಾಡಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ ಅಥವಾ ಮುಂದೆ (Next) ಒತ್ತಿ.',

  reviewQuestion: (f, p) =>
    join(
      `${f.name(p.tech)} ಅವರ ಪ್ರಶ್ನೆ: ${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}.`,
      p.ruledOut.length > 0 && `ಈಗಾಗಲೇ ಚೆಕ್ ಮಾಡಿದ್ದು: ${p.ruledOut.map((k) => f.part(splitFix(k).part)).join(', ')}.`,
    ),

  answerConfirm: (f, p) => `ಉತ್ತರ: ${f.free(p.text)}. ${yesNo(f)}`,

  answerSaved: (f, p) => `ಖಚಿತವಾಯಿತು. ${f.name(p.tech)} ಅವರಿಗೆ ಕಳಿಸಿದೆ.`,

  answerRetry: () => 'ಸರಿ. ದಯವಿಟ್ಟು ಉತ್ತರ ಮತ್ತೆ ಹೇಳಿ.',

  queueEmpty: () => 'ಯಾವುದೇ ಪ್ರಶ್ನೆ ಅಥವಾ ಹೊಸ ಫಿಕ್ಸ್ ಬಾಕಿ ಇಲ್ಲ.',

  cancelled: () => 'ಸರಿ.',

  noRecordNoUstaad: () => 'ಇದ್ದ ದಾರಿಗಳನ್ನೆಲ್ಲ ನೋಡಿದೆವು. ಖಚಿತಪಡಿಸದೆ ಪಾರ್ಟ್ ಬದಲಾಯಿಸಬೇಡಿ.',

  amountInvalid: () => 'ಹಣ ಎಷ್ಟು ಎಂದು ಅರ್ಥವಾಗಲಿಲ್ಲ. ಎಷ್ಟು ಹಣ ತೆಗೆದುಕೊಂಡಿರಿ?',

  wordKnown: (_f, p) => `"${p.phrase}" ಈಗಾಗಲೇ ಪಟ್ಟಿಯಲ್ಲಿ ಇದೆ. ಅದರ ಅರ್ಥ ಬದಲಿಸಲು ಆಗುವುದಿಲ್ಲ.`,

  recheckFix: (f, p) =>
    join(
      `ಮರು ಚೆಕ್: ${capitalize([machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), done(f, p.fix)].filter(Boolean).join(', '))}.`,
      p.repeatVisits > 0 && `ಇದರ ನಂತರ ಗ್ರಾಹಕರು ${f.n(p.repeatVisits)} ಬಾರಿ ವಾಪಸ್ ಬಂದರು.`,
      `ಇನ್ನೂ ಖಚಿತವೇ? ${yesNo(f)}`,
    ),

  /* ---- Internet answers ---- */

  webSearching: () => 'ಒಂದು ಕ್ಷಣ, ನೋಡುತ್ತೇನೆ.',

  webStillSearching: () => 'ಇನ್ನೂ ನೋಡುತ್ತಿದ್ದೇನೆ. ಒಂದು ಕ್ಷಣ.',

  webSearchingMore: () => 'ಇನ್ನಷ್ಟು ನೋಡುತ್ತಿದ್ದೇನೆ.',

  webAnswer: (f, p) =>
    join(
      p.first && `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      p.first && safetyOf(f, p.machine),
      checkLines(f, p.text),
      screenOnly(p.ustaad
        ? `ಕೆಲಸ ಆದರೆ ತಿಳಿಸಿ. ಆಗದಿದ್ದರೆ ಹೇಳಿ, ${f.name(p.ustaad)} ಅವರಿಗೆ ಕಳಿಸುತ್ತೇನೆ.`
        : 'ಕೆಲಸ ಆದರೆ ತಿಳಿಸಿ.'),
    ),

  webNothing: () => 'ಇದಕ್ಕೆ ಖಚಿತ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ.',

  webFailed: () => 'ಈಗ ಉತ್ತರ ಬರಲಿಲ್ಲ.',

  webNeedsUstaad: () => 'ಇದು ಉಸ್ತಾದ್ ಜೊತೆ ಮಾಡಬೇಕಾದ ಕೆಲಸ.',

  webWorked: () => 'ಒಳ್ಳೆಯದು. ಕೆಲಸ ಮುಗಿದ ಮೇಲೆ ಒಂದೇ ಸಾಲಿನಲ್ಲಿ ಹೇಳಿ: ಮೆಷಿನ್, ಏನು ಬದಲಾಯಿಸಿದಿರಿ, ಮತ್ತು ಎಷ್ಟು ಹಣ.',

  webAck: () => 'ಸರಿ, ಮಾಡಿ ನೋಡಿ. ಕೆಲಸ ಆದರೆ ತಿಳಿಸಿ; ಆಗದಿದ್ದರೆ ಅದನ್ನೂ ಹೇಳಿ.',
};
