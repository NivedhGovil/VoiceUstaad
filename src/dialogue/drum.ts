import type { JobDraft, Lang, PartId } from '../domain/types';
import type { Tpl } from '../i18n/messages';
import { fold, words } from '../nlu/normalize';
import type { Parsed } from '../nlu/parse';
import { per, reply, symptomChoices, type Ctx } from './core';
import { labelText } from '../i18n/format';
import { getPart } from '../lexicon';

/**
 * "Drum was not working so we change the drum loop, it is solid working."
 *
 * "Drum" names where the fault is, not what the fault is, and "drum loop" is
 * not a part this shop's catalogue knows. The app says what it understood (a
 * fault at the drum), says it is not treating the unknown words as a part,
 * and asks: which fault, or which part was replaced. Nothing is assumed.
 */

const set = (...list: string[]) => new Set(list.map((w) => fold(w)));
const DRUM = set('drum', 'dram', 'tub', 'ड्रम', 'टब', 'ડ્રમ', 'ಡ್ರಮ್');
const MOVES = set(
  'ghoom', 'ghum', 'ghoomti', 'ghoomta', 'ghumta', 'ghumti', 'rotate', 'rotating', 'turning', 'spin', 'spinning', 'spins', 'nichod',
  'fare', 'farti', 'fartu', 'घूम', 'घूमता', 'घूमती', 'स्पिन', 'ફરે', 'ફરતું', 'ફરતી', 'સ્પિન',
);
const CHANGED = set(
  'change', 'changed', 'changing', 'replace', 'replaced', 'badla', 'badli', 'badle', 'badal', 'badlaa', 'lagaya', 'lagayi', 'naya',
  'badlyu', 'badlyo', 'badli', 'बदला', 'बदली', 'बदले', 'बदल', 'लगाया', 'બદલ્યું', 'બદલ્યો', 'બદલી', 'बदलला', 'बदलली', 'ಬದಲಾಯಿಸಿದೆ', 'ಬದಲಿಸಿದೆ',
);
const SMALL = set('is', 'was', 'ka', 'ki', 'ke', 'ko', 'me', 'mein', 'the', 'and', 'nahi', 'not', 'hai', 'tha', 'so', 'it', 'no', 'ni', 'nu', 'no');

/** Parts a drum repair usually is, offered as buttons: never chosen for the technician. */
const DRUM_PARTS: PartId[] = ['belt', 'bearing', 'motor'];

const T = {
  whichPart: {
    hinglish: (_f, p) => `Drum ki dikkat samjha. "${p.said}" naam ka part mere paas nahi hai, isliye use part nahi maana. Kya badla: ${p.parts}, ya kuch aur? Bolo ya dabao.`,
    hi: (_f, p) => `ड्रम की दिक्कत समझा। "${p.said}" नाम का पार्ट मेरे पास नहीं है, इसलिए उसे पार्ट नहीं माना। क्या बदला: ${p.parts}, या कुछ और? बोलें या दबाएँ।`,
    en: (_f, p) => `I understood a fault at the drum. "${p.said}" is not a part I know, so I have not taken it as one. What did you replace: ${p.parts}, or something else? Say it or tap.`,
    gu: (_f, p) => `ડ્રમની તકલીફ સમજાઈ. "${p.said}" નામનો પાર્ટ મારી પાસે નથી, એટલે એને પાર્ટ માન્યો નથી. શું બદલ્યું: ${p.parts}, કે બીજું કંઈ? બોલો અથવા દબાવો.`,
    mr: (_f, p) => `ड्रमची अडचण समजली. "${p.said}" नावाचा पार्ट माझ्याकडे नाही, म्हणून तो पार्ट मानला नाही. काय बदलले: ${p.parts}, की आणखी काही? सांगा किंवा दाबा.`,
    kn: (_f, p) => `ಡ್ರಮ್ ತೊಂದರೆ ಅರ್ಥವಾಯಿತು. "${p.said}" ಎಂಬ ಭಾಗ ನನಗೆ ಗೊತ್ತಿಲ್ಲ, ಆದ್ದರಿಂದ ಅದನ್ನು ಭಾಗ ಎಂದು ತೆಗೆದುಕೊಂಡಿಲ್ಲ. ಏನು ಬದಲಾಯಿಸಿದಿರಿ: ${p.parts}, ಅಥವಾ ಬೇರೆ ಏನಾದರೂ? ಹೇಳಿ ಅಥವಾ ಒತ್ತಿ.`,
  } as Tpl<{ said: string; parts: string }>,
  whichFault: {
    hinglish: () => 'Drum ki dikkat samjha, par kaunsi? Drum ghoom nahi raha, awaaz kar raha, bahut hil raha, ya kuch aur? Bolo ya dabao.',
    hi: () => 'ड्रम की दिक्कत समझा, पर कौन-सी? ड्रम घूम नहीं रहा, आवाज़ कर रहा, बहुत हिल रहा, या कुछ और? बोलें या दबाएँ।',
    en: () => 'I understood a fault at the drum, but which one? Is it not spinning, making noise, shaking hard, or something else? Say it or tap.',
    gu: () => 'ડ્રમની તકલીફ સમજાઈ, પણ કઈ? ડ્રમ ફરતું નથી, અવાજ કરે છે, બહુ હલે છે, કે બીજું કંઈ? બોલો અથવા દબાવો.',
    mr: () => 'ड्रमची अडचण समजली, पण कोणती? ड्रम फिरत नाही, आवाज करतो, खूप हलतो, की आणखी काही? सांगा किंवा दाबा.',
    kn: () => 'ಡ್ರಮ್ ತೊಂದರೆ ಅರ್ಥವಾಯಿತು, ಆದರೆ ಯಾವುದು? ಡ್ರಮ್ ತಿರುಗುತ್ತಿಲ್ಲವೇ, ಶಬ್ದ ಮಾಡುತ್ತಿದೆಯೇ, ತುಂಬಾ ಅಲುಗಾಡುತ್ತಿದೆಯೇ, ಅಥವಾ ಬೇರೆ ಏನಾದರೂ? ಹೇಳಿ ಅಥವಾ ಒತ್ತಿ.',
  } as Tpl<void>,
};

/** The line says only that the drum is "not working", not how. */
export function readDrumVague(parsed: Parsed): boolean {
  const folds = words(parsed.tokens).map((t) => t.fold);
  return !folds.some((w) => MOVES.has(w)) && parsed.symptoms.every((s) => s === 'not_spinning');
}

export type DrumReading = { kind: 'part'; said: string } | { kind: 'fault' } | null;

/** Does this line talk about the drum without saying what is wrong with it, or what was replaced? */
export function readDrum(parsed: Parsed): DrumReading {
  if (parsed.fix || (parsed.machine && parsed.machine !== 'washing_machine')) return null;
  const toks = words(parsed.tokens);
  const folds = toks.map((t) => t.fold);
  const at = folds.findIndex((w) => DRUM.has(w));
  if (at < 0) return null;
  // "Drum nahi ghoom raha" says what is wrong; "drum not working" does not.
  const vague = !folds.some((w) => MOVES.has(w)) && parsed.symptoms.every((s) => s === 'not_spinning');
  const changedAt = folds.findIndex((w) => CHANGED.has(w));
  if (changedAt >= 0) {
    // The "drum" after "changed", and the words after it up to a small word: what was said to be replaced.
    const after: string[] = [];
    const later = folds.findIndex((w, i) => i > changedAt && DRUM.has(w));
    const d = later >= 0 ? later : at;
    for (const t of toks.slice(d + 1)) {
      if (SMALL.has(t.fold) || CHANGED.has(t.fold) || after.length >= 2) break;
      after.push(t.raw);
    }
    const unknown = new Set(parsed.unknown.map((w) => fold(w)));
    const said = after.length && after.every((w) => unknown.has(fold(w))) ? `${toks[d].raw} ${after.join(' ')}` : toks[d].raw;
    return { kind: 'part', said };
  }
  return vague && parsed.symptoms.length ? { kind: 'fault' } : null;
}

/** Ask which part was replaced, keeping everything else that was said. */
export function askDrumPart(ctx: Ctx, said: string, draft: JobDraft): void {
  ctx.convo.pending = { kind: 'job_missing', draft, field: 'fix' };
  const nameIn = (id: string, lang: Lang) => {
    const part = getPart(id);
    return part ? labelText(part.label, lang) : id;
  };
  const names = DRUM_PARTS.map((id) => per((lang) => nameIn(id, lang)));
  reply(ctx, T.whichPart, { said, parts: per((lang) => DRUM_PARTS.map((id) => nameIn(id, lang)).join(', ')) }, {
    tone: 'question',
    choices: DRUM_PARTS.map((id, i) => ({ label: names[i], payload: { kind: 'part', id } })),
  });
}

/** Ask which drum fault it is, offering this machine's faults as buttons. */
export function askDrumFault(ctx: Ctx, statement: string): void {
  ctx.convo.pending = { kind: 'clarify_symptom', query: { machine: 'washing_machine', symptoms: [] }, statement, full: true };
  reply(ctx, T.whichFault, undefined, { tone: 'question', choices: symptomChoices(ctx, 'washing_machine') });
}
