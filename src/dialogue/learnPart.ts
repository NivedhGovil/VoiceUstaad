import type { FixAction, PartId } from '../domain/types';
import { catalogueTradeId, tradeOf } from '../lexicon';
import { buildLexicon } from '../nlu/lexindex';
import { parse, type Parsed } from '../nlu/parse';
import { newCatalogItem } from '../store/newShop';
import type { Ctx } from './core';

/*
 * The answer to "What did you replace or repair?" is taken as it is meant, whatever the part.
 * First it is read against every part the app knows (any trade: "IGBT", "inductor coil", "reset").
 * If the part is still unknown, the technician's own words for it are kept as a new part in the
 * shop's list, and the job goes to the Ustaad to check them (Settings → the shop's own words can
 * remove them). The technician is never asked to teach the app a word. Asking the same question
 * again, when he has plainly answered it, is never the answer.
 */

/** Words around a part name that are not the part: actions, fillers, pronouns, in the languages heard. */
const NOT_PART = new Set(
  (
    'i we he she it its it\'s the a an this that these those my his her our was were is are am be been has have had do did done ' +
    'replace replaced replacing change changed changing fix fixed fixing repair repaired repairing put new fitted fit installed install ' +
    'swap swapped with by and then so now also just only already finally after before because of in on at to for from was broken ' +
    'kharab tha thi the hai badla badli badle badal diya di kiya ki kar karke diya laga lagaya lagayi naya nayi theek sahi wala wali ' +
    'ne se ka ki ke ko mein par aur bhi toh to fir phir ab abhi maine humne usne yes no okay ok please the part it worked worked work works ' +
    // Yes, no and fillers as speech engines write them.
    'यश येस यस हाँ हां नहीं ना जी ठीक યશ યસ હા ના જી ಯೆಸ್ ಹೌದು ಇಲ್ಲ ಸರಿ होय नाही ' +
    'next skip continue back cancel stop wait more again agla agle aage chhodo ruko bas ' +
    'machine machines mashin masin machin मशीन મશીન ಮೆಷಿನ್ ' +
    'yaas yas yess yesh yeah yep yup ya haan han haa ha hanji ji nah nahi nope na achha accha acha theek thik hmm hmmm hm umm uh oh sure right fine'
  ).split(' '),
);

/** Whether a line says anything beyond yes, no, fillers and noise ("hmm", "ok", "ँ ्"). */
export function hasContent(text: string): boolean {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .some((w) => /\p{L}{2,}|\p{N}/u.test(w) && !NOT_PART.has(w));
}

export interface LearnedPart {
  part: PartId;
  action: FixAction;
  /** True when a new part was added to the shop's list from his words. */
  added: boolean;
  /** His words for a new part: they go to the Ustaad to check and keep in the shop's words. */
  words?: string;
}

const MONEY = /\b(rupaye|rupaya|rupees|rupee|rs|bill|paisa|paise|amount|charge|charged)\b|₹|रुपय|रुपए|રૂપિયા|रुपये|ರೂಪಾಯಿ/i;
const SENDING = /\b(send|bhejo|bhej|forward|whatsapp|ask|poochh?o|ustaad|ustad)\b|भेज|पूछ|उस्ताद/i;
const REPAIRED = /\b(fix|fixed|fixing|repair|repaired|tightened|adjusted|realigned|repair kiya|theek kiya|theek kar diya|sahi kiya|solder|resolder|joda)\b/i;

/** The part (and what was done) in an answer to "what did you replace?", known or learned. */
export function partFromAnswer(ctx: Ctx, text: string, parsed: Parsed, maxWords = 4): LearnedPart | undefined {
  // Not an answer about a part: yes/no, a refusal, a request to send or to the Ustaad, a cancel.
  if (parsed.yes || parsed.no || parsed.soft || parsed.leading || parsed.cancel || parsed.toUstaad || parsed.negWord || parsed.empty) return undefined;
  const action: FixAction = parsed.doneAction ?? (REPAIRED.test(text) ? 'repair' : 'replace');
  // Any trade's parts: a TV part in an appliance shop, an induction cooktop's IGBT anywhere.
  const wide = parse(text, buildLexicon(catalogueTradeId(), ctx.db.words), { skipUnsure: true, expect: 'part' });
  const known = wide.fix ?? (wide.adviceNegated ? undefined : wide.advice);
  if (known) return { part: known.part, action: known.part === 'reset' ? 'repair' : known.action, added: false };
  if (wide.parts.length) return { part: wide.parts[0], action: wide.parts[0] === 'reset' ? 'repair' : wide.doneAction ?? action, added: false };
  // His own words for the part: what is left once the actions and small words are taken out.
  // Never a person, money, or a request: "Rameshbhai ko bhejo", "400 rupaye".
  const people = new Set(ctx.db.users.flatMap((u) => u.name.toLowerCase().split(/\s+/)));
  if (parsed.amount !== undefined || parsed.numbers.length || MONEY.test(text) || SENDING.test(text)) return undefined;
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !NOT_PART.has(w) && !/^\d+$/.test(w));
  if (!words.length || words.length > maxWords || words.some((w) => people.has(w)) || !words.some((w) => w.length >= 2)) return undefined;
  const name = words.join(' ');
  const shop = ctx.db.shop;
  const existing = (shop.catalog?.parts ?? []).find((p) => p.name.toLowerCase() === name || p.words.some((w) => w.toLowerCase() === name));
  if (existing) return { part: existing.id, action, added: false };
  const item = newCatalogItem('p', name, [name], ctx.user.id, ctx.now);
  shop.catalog = { ...shop.catalog, parts: [...(shop.catalog?.parts ?? []), item] };
  ctx.lex = buildLexicon(tradeOf(shop).id, ctx.db.words);
  return { part: item.id, action, added: true, words: name };
}
