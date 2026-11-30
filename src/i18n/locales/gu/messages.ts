import type { Customer, FixKey } from '../../../domain/types';
import { getMachine, getPart } from '../../../lexicon';
import { capitalize, checkLines, isFault, machinePhrase, quietTip, sayOnly, screenOnly, splitFix, type Fmt } from '../../format';
import type { RecheckNote } from '../../messages';
import type { MessageTable } from '../types';

/**
 * Every line the app says, in Gujarati. Same order as the base languages:
 * what was heard, then any warning, then the action.
 *
 * The confirmation word stays the English "Yes" / "No" (f.yes / f.no): the
 * app saves only on a plain "Yes", in every language.
 *
 * Gujarati has three genders and the past tense agrees with its object
 * ("ડાયોડ બદલ્યું", "મોટર બદલી", "ફ્યુઝ બદલ્યો"), so the phrases that the
 * shared helpers build in Hindi word order are built here in Gujarati.
 */

type GuGender = 'm' | 'f' | 'n';

/** Parts whose Gujarati gender is not neuter. Most English part names are neuter in Gujarati. */
const PART_GENDER: Record<string, GuGender> = {
  fuse: 'm', hv_fuse: 'm', gas: 'm', belt: 'm', fan_belt: 'm', wire: 'm', spark_plug: 'm',
  valve: 'm', inlet_valve: 'm', expansion_valve: 'm', flush_valve: 'm', float_valve: 'm', foot_valve: 'm',
  pump: 'm', drain_pump: 'm', fuel_pump: 'm',
  motor: 'f', fan_motor: 'f', turntable_motor: 'f', self_motor: 'f', switch: 'f', door_switch: 'f',
  backlight: 'f', battery: 'f', mica_sheet: 'f', service: 'f', headlight: 'f', mcb: 'f',
  condenser_coil: 'f', clutch_plate: 'f', drain_pipe: 'f', hard_disk: 'f',
};

/** Machines whose Gujarati gender is not neuter ("પંખો", "કાર", "ટાંકી"). */
const MACHINE_GENDER: Record<string, GuGender> = {
  fan: 'm', mobile: 'm', truck: 'm', tap: 'm', water_pump: 'm', shower: 'm', power_supply: 'm', cold_room: 'm',
  car: 'f', auto_rickshaw: 'f', electric_motor: 'f', pipeline: 'f', water_tank: 'f', bike: 'f',
};

const partGender = (id: string): GuGender => PART_GENDER[id] ?? (getPart(id)?.gender === 'f' ? 'f' : 'n');
const machineGender = (id?: string): GuGender =>
  (id && MACHINE_GENDER[id]) || (getMachine(id)?.gender === 'f' ? 'f' : 'n');

/** Picks the masculine, feminine or neuter ending. */
const by = (g: GuGender, m: string, f: string, n: string): string => (g === 'm' ? m : g === 'f' ? f : n);

/** "ગરમ નથી થતું" — the complaint, without the things that still work. */
const faultPhrase = (f: Fmt, symptoms: string[]): string => {
  const faults = symptoms.filter(isFault);
  return (faults.length ? faults : symptoms).map((id) => f.symptom(id)).join(', ');
};

/** What was done: "HV ડાયોડ બદલ્યું". */
const fixDone = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  if (part === 'service') return 'સર્વિસ કરી';
  if (part === 'reset') return 'રીસેટ કર્યું';
  const g = partGender(part);
  const p = f.part(part);
  if (action === 'clean') return `${p} સાફ ${by(g, 'કર્યો', 'કરી', 'કર્યું')}`;
  if (action === 'repair') return `${p} રિપેર ${by(g, 'કર્યો', 'કરી', 'કર્યું')}`;
  if (action === 'refill') return `${p} ${by(g, 'ભર્યો', 'ભરી', 'ભર્યું')}`;
  if (action === 'sell') return `${p} ${by(g, 'વેચ્યો', 'વેચી', 'વેચ્યું')}`;
  return `${p} ${by(g, 'બદલ્યો', 'બદલી', 'બદલ્યું')}`;
};

/** What the jobs found: "HV ડાયોડ ખરાબ નીકળ્યું". */
const fixFinding = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  if (part === 'service') return 'સર્વિસ કરવાથી ઠીક થયું';
  if (part === 'reset') return 'રીસેટ કરવાથી ઠીક થયું';
  const p = f.part(part);
  if (action === 'clean') return `${p} સાફ કરવાથી ઠીક થયું`;
  if (action === 'repair') return `${p} રિપેર કરવાથી ઠીક થયું`;
  if (action === 'refill') return `${p} ભરવાથી ઠીક થયું`;
  return `${p} ખરાબ ${by(partGender(part), 'નીકળ્યો', 'નીકળી', 'નીકળ્યું')}`;
};

/** What to look at next: "મેગ્નેટ્રોન ચેક કરો". */
const fixCheck = (f: Fmt, key: FixKey): string => {
  const { action, part } = splitFix(key);
  const p = f.part(part);
  return action === 'clean' ? `${p} સાફ કરીને જુઓ` : `${p} ચેક કરો`;
};

/** "11 માંથી 2 વાર એ જ નીકળ્યું." */
const fixTally = (f: Fmt, key: FixKey, count: number, total: number): string => {
  const { action, part } = splitFix(key);
  return action === 'replace'
    ? `${f.n(total)} માંથી ${f.n(count)} વાર એ જ ${by(partGender(part), 'નીકળ્યો', 'નીકળી', 'નીકળ્યું')}.`
    : `${f.n(total)} માંથી ${f.n(count)} વાર એનાથી જ ઠીક થયું.`;
};

/** "Shah જીનું" / "Shah બેનનું" — agrees with the machine's gender. */
const customerPossessive = (f: Fmt, customer: Customer | undefined, machineId?: string): string => {
  if (!customer?.name) return '';
  const honorific = customer.title === 'Mrs' || customer.title === 'Ms' ? 'બેન' : customer.title === 'Mr' ? 'ભાઈ' : 'જી';
  return `${f.name(customer.name)} ${honorific}${by(machineGender(machineId), 'નો', 'ની', 'નું')}`;
};

const safetyOf = (f: Fmt, machine?: string): string => {
  const def = getMachine(machine);
  return def ? f.label(def.safety) : '';
};

const join = (...parts: Array<string | undefined | false>): string => parts.filter(Boolean).join(' ');

/** A tip or an answer is kept as it was said. Make sure it ends before the next sentence begins. */
const sentence = (_f: Fmt, text: string): string => {
  const trimmed = text.trim();
  if (!trimmed || /[.!?।]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
};

const recheckLine = (f: Fmt, note: RecheckNote | undefined): string | false => {
  if (!note) return false;
  return note.repeatVisits > 0
    ? `આ ફિક્સ પછી ગ્રાહક ${f.n(note.repeatVisits)} વાર પાછો આવ્યો, અને ${f.name(note.ustaad)} એને ફરી ચેક કરી રહ્યા છે.`
    : `${f.name(note.ustaad)} આ ફિક્સ ફરી ચેક કરી રહ્યા છે.`;
};

const quoteOf = (text: string): string => {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};

type WordKind = 'machine' | 'brand' | 'part' | 'symptom';
const targetLabel = (f: Fmt, p: { kind: WordKind; id: string }): string =>
  p.kind === 'machine' ? f.machine(p.id) : p.kind === 'brand' ? f.brand(p.id) : p.kind === 'part' ? f.part(p.id) : f.symptom(p.id);

const askSymptom = (f: Fmt, p: { machine: string }): string => `${f.machine(p.machine)} માં શું તકલીફ છે?`;

export const MESSAGES: MessageTable = {
  /* ---------------------------------------------------------------- */
  /* Technician                                                        */
  /* ---------------------------------------------------------------- */

  diagnosis: (f, p) =>
    join(
      screenOnly(`${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`),
      safetyOf(f, p.machine),
      sayOnly(`${fixCheck(f, p.fix)}. ${fixTally(f, p.fix, p.count, p.total)}`),
      screenOnly(`${p.group.kind === 'brand' ? f.brand(p.group.id) : f.machine(p.group.id)} ના આવા ${f.n(p.total)} જોબમાંથી ${f.n(p.count)} માં ${fixFinding(f, p.fix)}.`),
      recheckLine(f, p.recheck),
      p.tip && sentence(f, f.local(quietTip(p.tip))),
      p.bill !== undefined && screenOnly(`બિલ આશરે ${f.rs(p.bill)}.`),
    ),

  nextFix: (f, p) => join(`તો ${fixCheck(f, p.fix)}. ${fixTally(f, p.fix, p.count, p.total)}`, recheckLine(f, p.recheck)),

  ustaadAnswer: (f, p) =>
    join(
      p.prefix && 'જવાબ આવી ગયો.',
      `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      safetyOf(f, p.machine),
      `${f.name(p.ustaad)} નો જવાબ: ${sentence(f, f.free(p.answer))}`,
    ),

  clarify: (f, p) => {
    const question = getMachine(p.machine)?.clarify?.question;
    return question ? f.label(question) : askSymptom(f, { machine: p.machine });
  },

  askMachine: () => 'કયું મશીન છે?',

  askSymptom: (f, p) => askSymptom(f, p),

  noRecord: (f, p) => `જે રસ્તા હતા, બધા જોઈ લીધા. હવે ${f.name(p.ustaad)} ને મોકલું?`,

  sent: () => 'મોકલી દીધું. જવાબ આવે ત્યાં સુધી કોઈ પાર્ટ બદલશો નહીં.',

  notSent: () => 'ઠીક છે, નથી મોકલ્યું. પાકું કર્યા વગર પાર્ટ બદલશો નહીં.',

  alreadySent: (f, p) => `આ સવાલ પહેલેથી ${f.name(p.ustaad)} પાસે છે. જવાબ આવે ત્યાં સુધી કોઈ પાર્ટ બદલશો નહીં.`,

  noise: () => 'અવાજ ચોખ્ખો ન આવ્યો. ફોન થોડો નજીક લાવીને ફરી બોલો.',

  noSpeech: () => 'કોઈ બોલતું હોય એવું સંભળાયું નહીં. બોલો દબાવો અને ફરી બોલો.',

  silentMic: () => 'માઇકમાંથી કોઈ અવાજ ન આવ્યો. જુઓ કે માઇક બંધ કે ઢંકાયેલું તો નથી, પછી ફરી બોલો.',

  tooShort: () => 'રેકોર્ડિંગ બહુ નાનું હતું. બોલો દબાવો, આખી વાત બોલો, પછી રોકો દબાવો.',

  noisyAudio: () => 'પાછળ બહુ ઘોંઘાટ છે. થોડી શાંત જગ્યાએથી ફરી બોલો.',

  unclearWords: () => 'અવાજ આવ્યો, પણ શબ્દો બરાબર સમજાયા નહીં. ફરી બોલો, અથવા લખી દો.',

  noWords: () => 'કોઈ શબ્દ ન મળ્યો. ફરી બોલો, અથવા લખી દો.',

  notUnderstoodHeard: (f, p) =>
    f.mode === 'show'
      ? `સાંભળ્યું: "${quoteOf(p.text)}". પણ મશીન કે તકલીફ સમજાઈ નહીં. મશીન અને તકલીફ બોલો, અથવા ઉપર લખેલા શબ્દો સુધારો.`
      : 'સાંભળ્યું, પણ મશીન કે તકલીફ સમજાઈ નહીં. મશીન અને તકલીફ બોલો.',

  notUnderstoodTyped: () => 'આ સમજાયું નહીં. મશીન અને તકલીફ લખો, જેમ કે "LG માઇક્રોવેવ ગરમ નથી થતું".',

  unclearForUstaad: () => 'શબ્દો સમજાયા નહીં. ફરી બોલો, અથવા લખી દો.',

  /* ---- The Ustaad asks for more detail before deciding ---- */

  askInfoWhat: (f, p) => `${f.name(p.tech)} ને શું પૂછવું છે? બોલો.`,

  askInfoConfirm: (f, p) => `${f.name(p.tech)} ને પૂછું: "${f.free(p.text)}"? ${f.yes} કે ${f.no}?`,

  askInfoSent: (f, p) => `પૂછી લીધું. ${f.name(p.tech)} નો જવાબ આવશે એટલે આ ફિક્સ ફરી તમારી સામે આવશે.`,

  infoRequested: (f, p) =>
    `${f.name(p.ustaad)} એ તમારા ફિક્સ વિશે પૂછ્યું (${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}): "${f.free(p.text)}". જવાબ બોલો.`,

  infoReplyConfirm: (f, p) => `${f.name(p.ustaad)} ને આ જવાબ મોકલું: "${f.free(p.text)}"? ${f.yes} કે ${f.no}?`,

  infoReplySent: (f, p) => `મોકલી દીધું. હવે ${f.name(p.ustaad)} આ ફિક્સ પર નિર્ણય લેશે. ત્યાં સુધી આ પાકું નથી.`,

  infoReplyAgain: () => 'ઠીક છે. જવાબ ફરી બોલો.',

  tapInstead: () => 'હજી પણ સમજાયું નહીં. બટન દબાવીને કહો: કયું મશીન છે?',

  yesOrNo: (f) => `${capitalize(f.yes)} કે ${f.no} બોલો.`,

  nothingPending: () => 'હમણાં કોઈ સવાલ બાકી નથી. મશીન અને તકલીફ બોલો.',

  jobConfirm: (f, p) =>
    `${capitalize(join(customerPossessive(f, p.customer, p.machine), machinePhrase(f, p.machine, p.brand)))}, ${fixDone(f, p.fix)}, બિલ ${f.rs(p.amount)}${
      p.warrantyMonths ? `, વોરંટી ${f.n(p.warrantyMonths)} ${p.warrantyMonths === 1 ? 'મહિનો' : 'મહિના'}` : ''
    }. ${capitalize(f.yes)} કે ${f.no}?`,

  jobDone: () => 'થઈ ગયું. બિલ તૈયાર છે.',

  jobNotSaved: () => 'ઠીક છે, સેવ નથી કર્યું.',

  whatIsWrong: () => 'શું ખોટું છે: મશીન, પાર્ટ કે પૈસા?',

  askJobMachine: () => 'કયું મશીન હતું?',
  askJobFix: () => 'શું બદલ્યું કે રિપેર કર્યું?',
  askJobAmount: () => 'કેટલા પૈસા લીધા?',
  askJobSymptom: () => 'તકલીફ શું હતી?',

  amountCheck: (f, p) => `${f.rs(p.said)} કે ${f.rs(p.usual)}?`,

  duplicateJob: (f) => `આ જોબ હમણાં જ સેવ થઈ છે. ફરી સેવ કરું? ${capitalize(f.yes)} કે ${f.no}?`,

  undone: () => 'જોબ હટાવી દીધી.',

  partFaultyAck: () => 'ઠીક છે. કામ થઈ જાય એટલે એક લાઇનમાં બોલો: મશીન, શું બદલ્યું, કેટલા પૈસા.',

  /* --- words --- */

  wordConfirm: (f, p) => `${capitalize(p.phrase)} એટલે ${targetLabel(f, p)}?`,

  unsureWord: (f, p) => `તમે ${targetLabel(f, p)} બોલ્યા?`,

  wordSaved: (f, p) => `યાદ રાખી લીધું: ${p.phrase} એટલે ${targetLabel(f, p)}.`,

  wordNotSaved: () => 'ઠીક છે, યાદ નથી રાખ્યું.',

  wordUnknownTarget: (_f, p) => `"${p.targetText}" મારી લિસ્ટમાં નથી. કોઈ મશીન કે પાર્ટનું જાણીતું નામ બોલો.`,

  /* --- notices to the technician --- */

  fixApprovedNotice: (f, p) =>
    join(
      `${f.name(p.ustaad)} એ તમારો ફિક્સ પાકો કર્યો: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}.`,
      p.tip && `ટિપ: ${sentence(f, f.local(p.tip))}`,
    ),

  fixRejectedNotice: (f, p) =>
    `${f.name(p.ustaad)} એ આ ફિક્સ પાકો ન કર્યો: ${machinePhrase(f, p.machine, p.brand)}, ${fixDone(f, p.fix)}. આવતી વખતે પહેલાં પૂછી લેજો.`,

  /* ---------------------------------------------------------------- */
  /* Ustaad                                                            */
  /* ---------------------------------------------------------------- */

  reviewFix: (f, p) =>
    `${f.name(p.tech)} નો નવો ફિક્સ: ${[machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)]
      .filter(Boolean)
      .join(', ')}. ${capitalize(f.yes)} કે ${f.no}?`,

  confirmed: () => 'પાકું થઈ ગયું.',

  fixRejected: () => 'ઠીક છે. આ ફિક્સ રેકોર્ડમાં નહીં જાય.',

  tipConfirm: (f, p) => `ટિપ: ${f.free(p.text)}. ${capitalize(f.yes)} કે ${f.no}?`,

  tipRetry: () => 'ઠીક છે, ટિપ નથી રાખી. ફરી બોલો અથવા Next દબાવો.',

  reviewQuestion: (f, p) =>
    join(
      `${f.name(p.tech)} નો સવાલ: ${machinePhrase(f, p.machine, p.brand)}, ${faultPhrase(f, p.symptoms)}.`,
      p.ruledOut.length > 0 && `પહેલેથી ચેક થઈ ગયું છે: ${p.ruledOut.map((k) => f.part(splitFix(k).part)).join(', ')}.`,
    ),

  answerConfirm: (f, p) => `જવાબ: ${f.free(p.text)}. ${capitalize(f.yes)} કે ${f.no}?`,

  answerSaved: (f, p) => `પાકું થઈ ગયું. ${f.name(p.tech)} ને મોકલી દીધું.`,

  answerRetry: () => 'ઠીક છે. જવાબ ફરી બોલો.',

  queueEmpty: () => 'હમણાં કોઈ સવાલ કે નવો ફિક્સ બાકી નથી.',

  cancelled: () => 'ઠીક છે.',

  noRecordNoUstaad: () => 'જે રસ્તા હતા, બધા જોઈ લીધા. પાકું કર્યા વગર પાર્ટ બદલશો નહીં.',

  amountInvalid: () => 'પૈસા સમજાયા નહીં. કેટલા પૈસા લીધા?',

  wordKnown: (_f, p) => `"${p.phrase}" પહેલેથી લિસ્ટમાં છે. એનો મતલબ બદલી શકાય નહીં.`,

  recheckFix: (f, p) =>
    join(
      `ફરી ચેક: ${capitalize([machinePhrase(f, p.machine, p.brand), p.symptoms.length && faultPhrase(f, p.symptoms), fixDone(f, p.fix)].filter(Boolean).join(', '))}.`,
      p.repeatVisits > 0 && `આના પછી ગ્રાહક ${f.n(p.repeatVisits)} વાર પાછો આવ્યો.`,
      `હજી પણ પાકું છે? ${capitalize(f.yes)} કે ${f.no}?`,
    ),

  /* ---------------------------------------------------------------- */
  /* Internet answers                                                  */
  /* ---------------------------------------------------------------- */

  webSearching: () => 'એક પળ, જોઉં છું.',

  webStillSearching: () => 'હજી જોઉં છું. એક પળ રાહ જુઓ.',

  webSearchingMore: () => 'હજી આગળ જોઉં છું.',

  webAnswer: (f, p) =>
    join(
      p.first && `${capitalize(machinePhrase(f, p.machine, p.brand))}, ${faultPhrase(f, p.symptoms)}.`,
      p.first && safetyOf(f, p.machine),
      checkLines(f, p.text),
      screenOnly(p.ustaad ? `કામ થાય તો કહેજો. ન થાય તો કહેજો, ${f.name(p.ustaad)} ને મોકલી દઈશ.` : 'કામ થાય તો કહેજો.'),
    ),

  webNothing: () => 'આનો પાકો જવાબ ન મળ્યો.',

  webFailed: () => 'અત્યારે જવાબ ન આવી શક્યો.',

  webNeedsUstaad: () => 'આ કામ ઉસ્તાદની સાથે રહીને કરવાનું છે.',

  webWorked: () => 'સરસ. કામ પૂરું થાય એટલે એક લાઇનમાં બોલો: મશીન, શું બદલ્યું, કેટલા પૈસા.',

  webAck: () => 'ઠીક છે, કરી જુઓ. કામ થાય તો કહેજો; ન થાય તો પણ કહેજો.',
};
