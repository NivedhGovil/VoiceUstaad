import type { DB, Job, Lang, SendDraft, SendRequest, SendResult, TechPending, User } from '../domain/types';
import { customerName, fixDone, machinePhrase, makeFmt, rupees, type Fmt } from '../i18n/format';
import type { Tpl } from '../i18n/messages';
import { buildBill } from '../jobs/outputs';
import { canSetUp } from '../kb/kb';
import { isDone, jobTime } from '../kb/stats';
import { fold, tokenize, words } from '../nlu/normalize';
import type { Parsed } from '../nlu/parse';
import { shopOf } from '../store/config';
import { machineChoices, newId, openCtx, per, reply, yesNoChoices, type Ctx } from './core';

/**
 * "Send that record to the owner with the receipt": find the job, read it
 * back, and send it only on "yes", through the shop's WhatsApp Cloud API
 * number. The reply after sending says exactly what WhatsApp accepted. When
 * the server has no WhatsApp keys nothing is sent, the reply says so, and the
 * person gets a WhatsApp link to send it from their own phone.
 */

// Folded exactly as a line's words are, so "મોકલો" and "ಕಳುಹಿಸಿ" match what is said in any script.
const set = (...list: string[]) => new Set(list.flatMap((w) => [fold(w), ...words(tokenize(w)).map((t) => t.fold)]));
const has = (folds: Set<string>, list: Set<string>): boolean => [...folds].some((w) => list.has(w));

const SEND = set(
  'bhejo', 'bhej', 'bhejna', 'bhejiye', 'bhejdo', 'bhejde', 'bhijwao', 'send', 'forward', 'share', 'whatsapp',
  'mokal', 'mokalo', 'mokli', 'mokaljo', 'mokalvo', 'pathva', 'pathav', 'pathava', 'pathvaa', 'pathvun', 'kalisi', 'kalusi', 'kalsi',
  'भेजो', 'भेज', 'भेजें', 'भेजिए', 'भेजना', 'पाठवा', 'पाठव', 'पाठवून', 'મોકલો', 'મોકલ', 'મોકલી', 'ಕಳುಹಿಸಿ', 'ಕಳಿಸಿ', 'ಕಳುಹಿಸು',
);
const RECEIPT = set(
  'receipt', 'reciept', 'receipts', 'rasid', 'raseed', 'rasidi', 'bill', 'record', 'parchi', 'pavti', 'pauti', 'invoice',
  'रसीद', 'बिल', 'रिकॉर्ड', 'पावती', 'રસીદ', 'બિલ', 'રેકોર્ડ', 'ರಸೀದಿ', 'ರಶೀದಿ', 'ಬಿಲ್',
);
const OWNER = set(
  'owner', 'malik', 'maalik', 'malak', 'maalak', 'sheth', 'seth', 'boss', 'maliko',
  'मालिक', 'मालक', 'मालकांना', 'માલિક', 'શેઠ', 'ಮಾಲೀಕ', 'ಮಾಲೀಕರು', 'ಮಾಲೀಕರಿಗೆ',
);
/** Words of respect people put after a name: "Nitesh bhai", "Hasmukh ji". */
const HONORIFICS = ['bhai', 'bhaai', 'ben', 'bhen', 'ji', 'jee', 'sir', 'saheb', 'sheth', 'seth'].map((w) => fold(w));
const HONORIFIC = new RegExp(`(${[...new Set(HONORIFICS)].sort((a, b) => b.length - a.length).join('|')})$`);

const core = (text: string): string => fold(text).replace(/\s+/g, '').replace(HONORIFIC, '');

/** A person named in the line, also when the name is said in two words ("Nitesh Bhai" for "Niteshbhai"). */
function personSaid(db: DB, folds: string[], self: string): User | undefined {
  const said = new Set<string>();
  folds.forEach((w, i) => {
    said.add(core(w));
    if (folds[i + 1]) said.add(core(w + folds[i + 1]));
  });
  return db.users.find((u) => u.active !== false && u.id !== self && core(u.name).length > 2 && said.has(core(u.name)));
}

const ownerOf = (db: DB): User | undefined => db.users.find((u) => u.role === 'owner' && u.active !== false);

/**
 * A request to send a record, if this line is one. A line that also
 * describes a new repair is a job: it is saved first, and sent after.
 */
export function detectSend(ctx: Ctx, parsed: Parsed): SendDraft | null {
  const toks = words(parsed.tokens);
  const list = toks.map((t) => t.fold);
  const folds = new Set(list);
  if (!has(folds, SEND)) return null;
  const named = personSaid(ctx.db, list, ctx.user.id);
  const toOwner = has(folds, OWNER);
  // "Ustaad ko bhejo" on its own is the question flow, not a record.
  if (!has(folds, RECEIPT) && !toOwner && !(named && named.role === 'owner')) return null;
  const to = named ?? (toOwner ? ownerOf(ctx.db) : undefined) ?? ownerOf(ctx.db);
  return {
    to: to?.id,
    // "350 wala record": with a send, a lone number is the bill's amount.
    amount: parsed.amount ?? (parsed.numbers[0] >= 10 ? parsed.numbers[0] : undefined),
    machine: parsed.machine,
    brand: parsed.brand,
    receipt: true,
  };
}

/** Jobs this person may send: their own, or the whole shop's for the owner and the Ustaads. */
function jobsInScope(ctx: Ctx): Job[] {
  const all = ctx.user.role !== 'technician' || canSetUp(ctx.db, ctx.user);
  return ctx.db.jobs.filter((j) => isDone(j) && (all || j.technicianId === ctx.user.id)).sort((a, b) => jobTime(b) - jobTime(a));
}

/** The job the line is about, or what is still needed to know it. */
function findJob(ctx: Ctx, send: SendDraft): { job?: Job; need?: 'machine' | 'none' } {
  if (send.jobId) return { job: ctx.db.jobs.find((j) => j.id === send.jobId) };
  const scope = jobsInScope(ctx);
  const matches = scope.filter(
    (j) =>
      (send.amount === undefined || j.amount === send.amount) &&
      (!send.machine || j.machine === send.machine) &&
      (!send.brand || !j.brand || j.brand === send.brand),
  );
  if (send.amount === undefined && !send.machine) {
    // "Wo record malik ko bhejo": the job just saved, if there is one.
    const last = ctx.convo.lastSave ? ctx.db.jobs.find((j) => j.id === ctx.convo.lastSave?.jobId) : undefined;
    if (last && isDone(last)) return { job: last };
    return { need: 'machine' };
  }
  if (!matches.length) return { need: send.machine ? 'none' : 'machine' };
  // Several jobs of the same amount on different machines: ask which machine.
  if (!send.machine && new Set(matches.map((j) => j.machine)).size > 1) return { need: 'machine' };
  return { job: matches[0] };
}

/** Digits WhatsApp accepts: the country code and the number. A 10-digit Indian number gets 91. */
export function whatsappNumber(phone: string | undefined, db: DB): string | undefined {
  let digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10 && /^[6-9]/.test(digits) && (db.shop.currency ?? 'INR') === 'INR') digits = `91${digits}`;
  return digits.length >= 10 && digits.length <= 15 ? digits : undefined;
}

/** The owner's number may be the shop's own number. */
const phoneOf = (db: DB, user: User): string | undefined => user.phone || (user.role === 'owner' ? db.shop.phone : undefined);

function jobLabel(lang: Lang, f: Fmt, job: Job): string {
  const machine = machinePhrase(f, job.machine, job.brand);
  const who = customerName(lang, job.customer);
  if (!who) return machine;
  switch (lang) {
    case 'en':
      return `${who}'s ${machine}`;
    case 'hi':
      return `${who} का ${machine}`;
    case 'gu':
      return `${who} નું ${machine}`;
    case 'mr':
      return `${who} यांचे ${machine}`;
    case 'kn':
      return `${who} ಅವರ ${machine}`;
    default:
      return `${who} ka ${machine}`;
  }
}

/** The message and the receipt, in the language of the person who gets them. */
export function sendRequestFor(db: DB, job: Job, sender: User, recipient: User, to: string): SendRequest {
  const lang = recipient.lang;
  const bill = buildBill(db, job, lang, shopOf(db));
  const head = HEAD[lang]({ who: sender.name, shop: bill.shopName });
  const plain = bill.text.replace(/\*/g, '');
  return {
    to,
    text: `${head}\n\n${bill.text}`,
    receipt: { filename: `receipt-${bill.billNo.replace(/[^\w.-]/g, '_')}.txt`, body: plain, caption: `${CAPTION[lang]} ${bill.billNo}` },
  };
}

const HEAD: Record<Lang, (p: { who: string; shop: string }) => string> = {
  hinglish: (p) => `Job record, ${p.who} ki taraf se (${p.shop}). Receipt saath mein hai.`,
  hi: (p) => `जॉब रिकॉर्ड, ${p.who} की तरफ़ से (${p.shop})। रसीद साथ में है।`,
  en: (p) => `Job record from ${p.who} (${p.shop}). The receipt is attached.`,
  gu: (p) => `જોબ રેકોર્ડ, ${p.who} તરફથી (${p.shop}). રસીદ સાથે છે.`,
  mr: (p) => `कामाची नोंद, ${p.who} यांच्याकडून (${p.shop}). पावती सोबत आहे.`,
  kn: (p) => `ಕೆಲಸದ ದಾಖಲೆ, ${p.who} ಅವರಿಂದ (${p.shop}). ರಸೀದಿ ಜೊತೆಗಿದೆ.`,
};
const CAPTION: Record<Lang, string> = { hinglish: 'Receipt', hi: 'रसीद', en: 'Receipt', gu: 'રસીદ', mr: 'पावती', kn: 'ರಸೀದಿ' };

/* ------------------------------------------------------------------ */
/* Replies                                                             */
/* ------------------------------------------------------------------ */

type Reason = Extract<SendResult, { status: 'error' }>['reason'];

const S = {
  whichJob: {
    hinglish: (f, p) => (p.amount !== undefined ? `${p.who} ko ${f.rs(p.amount)} wala record bhejna hai. Kaunsi machine thi? Baaki yaad hai.` : `${p.who} ko kaunsa record bhejun? Machine bolo.`),
    hi: (f, p) => (p.amount !== undefined ? `${p.who} को ${f.rs(p.amount)} वाला रिकॉर्ड भेजना है। कौन-सी मशीन थी? बाक़ी याद है।` : `${p.who} को कौन-सा रिकॉर्ड भेजूँ? मशीन बोलें।`),
    en: (f, p) => (p.amount !== undefined ? `Sending the ${f.rs(p.amount)} record to ${p.who}. Which machine was it? I have kept the rest.` : `Which record should I send to ${p.who}? Say the machine.`),
    gu: (f, p) => (p.amount !== undefined ? `${p.who} ને ${f.rs(p.amount)} વાળો રેકોર્ડ મોકલવાનો છે. કયું મશીન હતું? બાકીનું યાદ છે.` : `${p.who} ને કયો રેકોર્ડ મોકલું? મશીન બોલો.`),
    mr: (f, p) => (p.amount !== undefined ? `${p.who} यांना ${f.rs(p.amount)} ची नोंद पाठवायची आहे. कोणते मशीन होते? बाकी लक्षात आहे.` : `${p.who} यांना कोणती नोंद पाठवू? मशीन सांगा.`),
    kn: (f, p) => (p.amount !== undefined ? `${p.who} ಅವರಿಗೆ ${f.rs(p.amount)} ದಾಖಲೆ ಕಳುಹಿಸಬೇಕು. ಯಾವ ಯಂತ್ರ? ಉಳಿದದ್ದು ನೆನಪಿದೆ.` : `${p.who} ಅವರಿಗೆ ಯಾವ ದಾಖಲೆ ಕಳುಹಿಸಲಿ? ಯಂತ್ರ ಹೇಳಿ.`),
  } as Tpl<{ who: string; amount?: number }>,
  noJob: {
    hinglish: (f, p) => `${p.amount !== undefined ? `${f.rs(p.amount)} ka ` : ''}${p.machine} ka koi poora job nahi mila. Pehle job likhwao: machine, kya badla, kitna paisa.`,
    hi: (f, p) => `${p.amount !== undefined ? `${f.rs(p.amount)} का ` : ''}${p.machine} का कोई पूरा जॉब नहीं मिला। पहले जॉब लिखवाएँ: मशीन, क्या बदला, कितना पैसा।`,
    en: (f, p) => `I found no finished ${p.machine} job${p.amount !== undefined ? ` of ${f.rs(p.amount)}` : ''}. Record the job first: the machine, what you replaced, and the amount.`,
    gu: (f, p) => `${p.amount !== undefined ? `${f.rs(p.amount)} નો ` : ''}${p.machine} નો કોઈ પૂરો જોબ મળ્યો નહીં. પહેલાં જોબ લખાવો: મશીન, શું બદલ્યું, કેટલા પૈસા.`,
    mr: (f, p) => `${p.amount !== undefined ? `${f.rs(p.amount)} चे ` : ''}${p.machine} चे कोणतेही पूर्ण काम सापडले नाही. आधी काम नोंदवा: मशीन, काय बदलले, किती पैसे.`,
    kn: (f, p) => `${p.amount !== undefined ? `${f.rs(p.amount)} ನ ` : ''}${p.machine} ಮುಗಿದ ಕೆಲಸ ಸಿಗಲಿಲ್ಲ. ಮೊದಲು ಕೆಲಸ ದಾಖಲಿಸಿ: ಯಂತ್ರ, ಏನು ಬದಲಾಯಿಸಿದಿರಿ, ಎಷ್ಟು ಹಣ.`,
  } as Tpl<{ machine: string; amount?: number }>,
  noRecipient: {
    hinglish: () => 'Shop mein malik ka naam nahi hai, isliye kisi ko nahi bheja. Kisko bhejun, naam bolo.',
    hi: () => 'शॉप में मालिक का नाम नहीं है, इसलिए किसी को नहीं भेजा। किसे भेजूँ, नाम बोलें।',
    en: () => 'The shop has no owner on record, so nothing was sent. Say the name of the person to send it to.',
    gu: () => 'શોપમાં માલિકનું નામ નથી, એટલે કોઈને મોકલ્યું નથી. કોને મોકલું, નામ બોલો.',
    mr: () => 'दुकानात मालकाचे नाव नाही, म्हणून कोणालाही पाठवले नाही. कोणाला पाठवू, नाव सांगा.',
    kn: () => 'ಅಂಗಡಿಯಲ್ಲಿ ಮಾಲೀಕರ ಹೆಸರಿಲ್ಲ, ಆದ್ದರಿಂದ ಯಾರಿಗೂ ಕಳುಹಿಸಿಲ್ಲ. ಯಾರಿಗೆ ಕಳುಹಿಸಲಿ, ಹೆಸರು ಹೇಳಿ.',
  } as Tpl<void>,
  toNumberNotSetUp: {
    hinglish: (_f, p) => `${p.what} ka bill tayyar hai. Key set nahi (WHATSAPP_TOKEN), isliye app khud nahi bhej sakta. Neeche WhatsApp kholo: ${p.number} aur bill pehle se bhare hain, bas Send dabao.`,
    hi: (_f, p) => `${p.what} का बिल तैयार है। Key सेट नहीं (WHATSAPP_TOKEN), इसलिए ऐप ख़ुद नहीं भेज सकता। नीचे WhatsApp खोलो: ${p.number} और बिल पहले से भरे हैं, बस Send दबाओ।`,
    en: (_f, p) => `The bill for ${p.what} is ready. Key not set (WHATSAPP_TOKEN), so the app cannot send it itself. Open WhatsApp below: ${p.number} and the bill are already filled in, just press Send.`,
    gu: (_f, p) => `${p.what} નું બિલ તૈયાર છે. Key સેટ નથી (WHATSAPP_TOKEN), એટલે એપ જાતે મોકલી શકતી નથી. નીચે WhatsApp ખોલો: ${p.number} અને બિલ પહેલેથી ભરેલા છે, બસ Send દબાવો.`,
    mr: (_f, p) => `${p.what} चे बिल तयार आहे. Key सेट नाही (WHATSAPP_TOKEN), म्हणून अ‍ॅप स्वतः पाठवू शकत नाही. खाली WhatsApp उघडा: ${p.number} आणि बिल आधीच भरलेले आहे, फक्त Send दाबा.`,
    kn: (_f, p) => `${p.what} ಬಿಲ್ ಸಿದ್ಧವಾಗಿದೆ. Key ಸೆಟ್ ಆಗಿಲ್ಲ (WHATSAPP_TOKEN), ಆದ್ದರಿಂದ ಆ್ಯಪ್ ತಾನೇ ಕಳುಹಿಸಲಾಗದು. ಕೆಳಗೆ WhatsApp ತೆರೆಯಿರಿ: ${p.number} ಮತ್ತು ಬಿಲ್ ಈಗಾಗಲೇ ತುಂಬಿದೆ, Send ಒತ್ತಿ.`,
  } as Tpl<{ number: string; what: string }>,
  /** "Make the receipt": the bill of the job just done, and how to send it. */
  billReady: {
    hinglish: (f, p) => `${p.what} ka bill ${p.bill} tayyar hai${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}. WhatsApp par bhejna ho toh number bolo, jaise "98765 43210 par bhejo".`,
    hi: (f, p) => `${p.what} का बिल ${p.bill} तैयार है${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}। WhatsApp पर भेजना हो तो नंबर बोलो, जैसे "98765 43210 पर भेजो"।`,
    en: (f, p) => `The bill ${p.bill} for ${p.what} is ready${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}. To send it on WhatsApp, say the number, like "send it to 98765 43210".`,
    gu: (f, p) => `${p.what} નું બિલ ${p.bill} તૈયાર છે${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}. WhatsApp પર મોકલવું હોય તો નંબર બોલો, જેમ કે "98765 43210 પર મોકલો".`,
    mr: (f, p) => `${p.what} चे बिल ${p.bill} तयार आहे${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}. WhatsApp वर पाठवायचे असेल तर नंबर सांगा, जसे "98765 43210 वर पाठवा".`,
    kn: (f, p) => `${p.what} ಬಿಲ್ ${p.bill} ಸಿದ್ಧವಾಗಿದೆ${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}. WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲು ನಂಬರ್ ಹೇಳಿ, ಉದಾ "98765 43210 ಗೆ ಕಳುಹಿಸಿ".`,
  } as Tpl<{ what: string; bill: string; amount?: number }>,
  noBillYet: {
    hinglish: () => 'Abhi koi bill nahi bana. Pehle kaam bolo, jaise "LG microwave, HV diode badla, 350 rupaye", phir number bolo.',
    hi: () => 'अभी कोई बिल नहीं बना। पहले काम बोलो, जैसे "LG microwave, HV diode बदला, 350 रुपये", फिर नंबर बोलो।',
    en: () => 'There is no bill yet. Say the job first, like "LG microwave, replaced HV diode, 350 rupees", then the number.',
    gu: () => 'હજી કોઈ બિલ બન્યું નથી. પહેલા કામ બોલો, જેમ કે "LG microwave, HV diode બદલ્યો, 350 રૂપિયા", પછી નંબર બોલો.',
    mr: () => 'अजून कोणतेही बिल नाही. आधी काम सांगा, जसे "LG microwave, HV diode बदलला, 350 रुपये", मग नंबर सांगा.',
    kn: () => 'ಇನ್ನೂ ಯಾವ ಬಿಲ್ ಇಲ್ಲ. ಮೊದಲು ಕೆಲಸ ಹೇಳಿ, ಉದಾ "LG microwave, HV diode ಬದಲಿಸಿದೆ, 350 ರೂಪಾಯಿ", ನಂತರ ನಂಬರ್ ಹೇಳಿ.',
  } as Tpl<void>,
  whatNext: {
    hinglish: () => 'Ye samajh nahi aaya. Bill bhejna ho toh number bolo, jaise "bill 98765 43210 par bhejo". Nayi dikkat ho toh machine aur dikkat bolo.',
    hi: () => 'यह समझ नहीं आया। बिल भेजना हो तो नंबर बोलो, जैसे "बिल 98765 43210 पर भेजो"। नई दिक़्क़त हो तो मशीन और दिक़्क़त बोलो।',
    en: () => 'I did not catch that. To send the bill, say the number, like "send the bill to 98765 43210". For a new problem, say the machine and the fault.',
    gu: () => 'આ સમજાયું નહીં. બિલ મોકલવું હોય તો નંબર બોલો, જેમ કે "બિલ 98765 43210 પર મોકલો". નવી તકલીફ હોય તો મશીન અને તકલીફ બોલો.',
    mr: () => 'हे समजले नाही. बिल पाठवायचे असेल तर नंबर सांगा, जसे "बिल 98765 43210 वर पाठवा". नवी अडचण असेल तर मशीन आणि अडचण सांगा.',
    kn: () => 'ಇದು ಅರ್ಥವಾಗಲಿಲ್ಲ. ಬಿಲ್ ಕಳುಹಿಸಬೇಕಾದರೆ ನಂಬರ್ ಹೇಳಿ, ಉದಾ "ಬಿಲ್ 98765 43210 ಗೆ ಕಳುಹಿಸಿ". ಹೊಸ ತೊಂದರೆ ಇದ್ದರೆ ಯಂತ್ರ ಮತ್ತು ತೊಂದರೆ ಹೇಳಿ.',
  } as Tpl<void>,
  confirm: {
    hinglish: (f, p) => `${p.who} ko WhatsApp par bhejun: ${p.what}${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}, bill ${p.bill}, receipt ke saath? Yes ya no?`,
    hi: (f, p) => `${p.who} को WhatsApp पर भेजूँ: ${p.what}${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}, बिल ${p.bill}, रसीद के साथ? हाँ या ना?`,
    en: (f, p) => `Send this to ${p.who} on WhatsApp: ${p.what}${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}, bill ${p.bill}, with the receipt? Yes or no?`,
    gu: (f, p) => `${p.who} ને WhatsApp પર મોકલું: ${p.what}${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}, બિલ ${p.bill}, રસીદ સાથે? ${f.yes} કે ${f.no}?`,
    mr: (f, p) => `${p.who} यांना WhatsApp वर पाठवू: ${p.what}${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}, बिल ${p.bill}, पावतीसह? ${f.yes} की ${f.no}?`,
    kn: (f, p) => `${p.who} ಅವರಿಗೆ WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲೇ: ${p.what}${p.amount !== undefined ? `, ${f.rs(p.amount)}` : ''}, ಬಿಲ್ ${p.bill}, ರಸೀದಿ ಜೊತೆ? ${f.yes} ಅಥವಾ ${f.no}?`,
  } as Tpl<{ who: string; what: string; amount?: number; bill: string }>,
  /** The same bill already went to this number: sending again only on a fresh "yes". */
  sentBefore: {
    hinglish: (_f, p) => `Ye bill (${p.bill}) ${p.who} ko pehle hi bheja ja chuka hai, ${p.time} baje. Dobara bhejun? Yes ya no?`,
    hi: (_f, p) => `यह बिल (${p.bill}) ${p.who} को पहले ही भेजा जा चुका है, ${p.time} बजे। दोबारा भेजूँ? हाँ या ना?`,
    en: (_f, p) => `This bill (${p.bill}) already went to ${p.who} at ${p.time}. Send it again? Yes or no?`,
    gu: (f, p) => `આ બિલ (${p.bill}) ${p.who} ને ${p.time} વાગ્યે મોકલાઈ ગયું છે. ફરી મોકલું? ${f.yes} કે ${f.no}?`,
    mr: (f, p) => `हे बिल (${p.bill}) ${p.who} यांना ${p.time} वाजता आधीच पाठवले आहे. पुन्हा पाठवू? ${f.yes} की ${f.no}?`,
    kn: (f, p) => `ಈ ಬಿಲ್ (${p.bill}) ಈಗಾಗಲೇ ${p.time} ಕ್ಕೆ ${p.who} ಅವರಿಗೆ ಹೋಗಿದೆ. ಮತ್ತೆ ಕಳುಹಿಸಲೇ? ${f.yes} ಅಥವಾ ${f.no}?`,
  } as Tpl<{ who: string; bill: string; time: string }>,
  notSetUp: {
    hinglish: (_f, p) => `${p.what} ka record mil gaya. Lekin WhatsApp bhejne ki key set nahi hai (WHATSAPP_TOKEN), isliye maine kuch nahi bheja. Neeche WhatsApp kholkar aap khud ${p.who} ko bhej sakte ho.`,
    hi: (_f, p) => `${p.what} का रिकॉर्ड मिल गया। लेकिन WhatsApp भेजने की key सेट नहीं है (WHATSAPP_TOKEN), इसलिए मैंने कुछ नहीं भेजा। नीचे WhatsApp खोलकर आप ख़ुद ${p.who} को भेज सकते हैं।`,
    en: (_f, p) => `I found the record for ${p.what}. Key not set (WHATSAPP_TOKEN): sending by WhatsApp is off, so nothing was sent. You can open WhatsApp below and send it to ${p.who} yourself.`,
    gu: (_f, p) => `${p.what} નો રેકોર્ડ મળી ગયો. પણ WhatsApp મોકલવાની key સેટ નથી (WHATSAPP_TOKEN), એટલે મેં કંઈ મોકલ્યું નથી. નીચે WhatsApp ખોલીને તમે જાતે ${p.who} ને મોકલી શકો છો.`,
    mr: (_f, p) => `${p.what} ची नोंद सापडली. पण WhatsApp पाठवण्याची key सेट नाही (WHATSAPP_TOKEN), म्हणून मी काहीही पाठवले नाही. खाली WhatsApp उघडून तुम्ही स्वतः ${p.who} यांना पाठवू शकता.`,
    kn: (_f, p) => `${p.what} ದಾಖಲೆ ಸಿಕ್ಕಿತು. ಆದರೆ WhatsApp ಕಳುಹಿಸುವ key ಸೆಟ್ ಆಗಿಲ್ಲ (WHATSAPP_TOKEN), ಆದ್ದರಿಂದ ನಾನು ಏನೂ ಕಳುಹಿಸಿಲ್ಲ. ಕೆಳಗೆ WhatsApp ತೆರೆದು ನೀವೇ ${p.who} ಅವರಿಗೆ ಕಳುಹಿಸಬಹುದು.`,
  } as Tpl<{ who: string; what: string }>,
  noPhone: {
    hinglish: (_f, p) => `${p.who} ka phone number shop mein saved nahi hai, isliye kuch nahi bheja. Settings mein People par jaakar number daalo.`,
    hi: (_f, p) => `${p.who} का फ़ोन नंबर शॉप में सेव नहीं है, इसलिए कुछ नहीं भेजा। सेटिंग्स में लोग पर जाकर नंबर डालें।`,
    en: (_f, p) => `${p.who}'s phone number is not saved in the shop, so nothing was sent. Add it in Settings, under People.`,
    gu: (_f, p) => `${p.who} નો ફોન નંબર શોપમાં સેવ નથી, એટલે કંઈ મોકલ્યું નથી. સેટિંગ્સમાં લોકો પર જઈને નંબર નાખો.`,
    mr: (_f, p) => `${p.who} यांचा फोन नंबर दुकानात जतन केलेला नाही, म्हणून काहीही पाठवले नाही. सेटिंग्जमध्ये लोक येथे नंबर टाका.`,
    kn: (_f, p) => `${p.who} ಅವರ ಫೋನ್ ಸಂಖ್ಯೆ ಅಂಗಡಿಯಲ್ಲಿ ಉಳಿಸಿಲ್ಲ, ಆದ್ದರಿಂದ ಏನೂ ಕಳುಹಿಸಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಜನರು ವಿಭಾಗದಲ್ಲಿ ಸಂಖ್ಯೆ ಸೇರಿಸಿ.`,
  } as Tpl<{ who: string }>,
  sending: {
    hinglish: (_f, p) => `${p.who} ko bhej raha hoon…`,
    hi: (_f, p) => `${p.who} को भेज रहा हूँ…`,
    en: (_f, p) => `Sending to ${p.who}…`,
    gu: (_f, p) => `${p.who} ને મોકલી રહ્યો છું…`,
    mr: (_f, p) => `${p.who} यांना पाठवत आहे…`,
    kn: (_f, p) => `${p.who} ಅವರಿಗೆ ಕಳುಹಿಸುತ್ತಿದ್ದೇನೆ…`,
  } as Tpl<{ who: string }>,
  stillSending: {
    hinglish: () => 'Abhi bhej raha hoon. WhatsApp ka jawab aate hi bataunga.',
    hi: () => 'अभी भेज रहा हूँ। WhatsApp का जवाब आते ही बताऊँगा।',
    en: () => 'Still sending. I will tell you as soon as WhatsApp answers.',
    gu: () => 'હજી મોકલી રહ્યો છું. WhatsApp નો જવાબ આવતાં જ કહીશ.',
    mr: () => 'अजून पाठवत आहे. WhatsApp चे उत्तर येताच सांगतो.',
    kn: () => 'ಇನ್ನೂ ಕಳುಹಿಸುತ್ತಿದ್ದೇನೆ. WhatsApp ಉತ್ತರ ಬಂದ ತಕ್ಷಣ ಹೇಳುತ್ತೇನೆ.',
  } as Tpl<void>,
  sent: {
    hinglish: (_f, p) => `WhatsApp ne le liya: record aur receipt ${p.who} ko bheje gaye (${p.count} message). Pahuncha ya padha, ye job ke card par 'WhatsApp bill' mein dikhega, jab WhatsApp batayega.`,
    hi: (_f, p) => `WhatsApp ने ले लिया: रिकॉर्ड और रसीद ${p.who} को भेजे गए (${p.count} मैसेज)। पहुँचा या पढ़ा, यह जॉब के कार्ड पर 'WhatsApp बिल' में दिखेगा, जब WhatsApp बताएगा।`,
    en: (_f, p) => `WhatsApp accepted it: the record and the receipt were sent to ${p.who} (${p.count} messages). Delivered and read show on the job's card under 'WhatsApp bill' when WhatsApp reports them.`,
    gu: (_f, p) => `WhatsApp એ લઈ લીધું: રેકોર્ડ અને રસીદ ${p.who} ને મોકલ્યા (${p.count} મેસેજ). પહોંચ્યું કે વાંચ્યું, એ જોબના કાર્ડ પર 'WhatsApp બિલ' માં દેખાશે, જ્યારે WhatsApp કહેશે.`,
    mr: (_f, p) => `WhatsApp ने स्वीकारले: नोंद आणि पावती ${p.who} यांना पाठवली (${p.count} संदेश). पोहोचले की वाचले, हे कामाच्या कार्डवर 'WhatsApp बिल' मध्ये दिसेल, जेव्हा WhatsApp सांगेल.`,
    kn: (_f, p) => `WhatsApp ಸ್ವೀಕರಿಸಿದೆ: ದಾಖಲೆ ಮತ್ತು ರಸೀದಿ ${p.who} ಅವರಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ (${p.count} ಸಂದೇಶ). ತಲುಪಿತೇ ಅಥವಾ ಓದಿದರೇ ಎಂಬುದು ಕೆಲಸದ ಕಾರ್ಡ್‌ನ 'WhatsApp ಬಿಲ್' ನಲ್ಲಿ, WhatsApp ತಿಳಿಸಿದಾಗ, ಕಾಣುತ್ತದೆ.`,
  } as Tpl<{ who: string; count: number }>,
  failed: {
    hinglish: (_f, p) => `Nahi bheja gaya. ${p.why}${p.partial ? ' Record wala message chala gaya, receipt nahi gayi.' : ''}`,
    hi: (_f, p) => `नहीं भेजा गया। ${p.why}${p.partial ? ' रिकॉर्ड वाला मैसेज चला गया, रसीद नहीं गई।' : ''}`,
    en: (_f, p) => `It was not sent. ${p.why}${p.partial ? ' The record message went through; the receipt did not.' : ''}`,
    gu: (_f, p) => `મોકલાયું નથી. ${p.why}${p.partial ? ' રેકોર્ડનો મેસેજ ગયો, રસીદ ગઈ નથી.' : ''}`,
    mr: (_f, p) => `पाठवले गेले नाही. ${p.why}${p.partial ? ' नोंदीचा संदेश गेला, पावती गेली नाही.' : ''}`,
    kn: (_f, p) => `ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. ${p.why}${p.partial ? ' ದಾಖಲೆಯ ಸಂದೇಶ ಹೋಯಿತು, ರಸೀದಿ ಹೋಗಲಿಲ್ಲ.' : ''}`,
  } as Tpl<{ why: string; partial: boolean }>,
  unknown: {
    hinglish: (_f, p) => p.why,
    hi: (_f, p) => p.why,
    en: (_f, p) => p.why,
    gu: (_f, p) => p.why,
    mr: (_f, p) => p.why,
    kn: (_f, p) => p.why,
  } as Tpl<{ why: string; partial: boolean }>,
};

const WHY: Record<Reason, Record<Lang, (who: string) => string>> = {
  interrupted: {
    hinglish: (who) => `Bhejte waqt page band ho gaya, isliye pata nahi ki gaya ya nahi. ${who} se poochh lo, ya dobara bolo.`,
    hi: (who) => `भेजते समय पेज बंद हो गया, इसलिए पता नहीं कि गया या नहीं। ${who} से पूछ लें, या दोबारा बोलें।`,
    en: (who) => `The page closed while sending, so it is not known whether it went. Ask ${who}, or say it again.`,
    gu: (who) => `મોકલતી વખતે પેજ બંધ થઈ ગયું, એટલે ખબર નથી કે ગયું કે નહીં. ${who} ને પૂછી લો, અથવા ફરી બોલો.`,
    mr: (who) => `पाठवताना पान बंद झाले, म्हणून गेले की नाही हे माहीत नाही. ${who} यांना विचारा, किंवा पुन्हा सांगा.`,
    kn: (who) => `ಕಳುಹಿಸುವಾಗ ಪುಟ ಮುಚ್ಚಿತು, ಆದ್ದರಿಂದ ಹೋಯಿತೇ ಇಲ್ಲವೇ ಗೊತ್ತಿಲ್ಲ. ${who} ಅವರನ್ನು ಕೇಳಿ, ಅಥವಾ ಮತ್ತೆ ಹೇಳಿ.`,
  },
  not_set_up: {
    hinglish: () => 'Server par WhatsApp ki key set nahi (WHATSAPP_TOKEN).',
    hi: () => 'सर्वर पर WhatsApp की key सेट नहीं (WHATSAPP_TOKEN)।',
    en: () => 'Key not set on the server (WHATSAPP_TOKEN).',
    gu: () => 'સર્વર પર WhatsApp ની key સેટ નથી (WHATSAPP_TOKEN).',
    mr: () => 'सर्व्हरवर WhatsApp ची key सेट नाही (WHATSAPP_TOKEN).',
    kn: () => 'ಸರ್ವರ್‌ನಲ್ಲಿ WhatsApp key ಸೆಟ್ ಆಗಿಲ್ಲ (WHATSAPP_TOKEN).',
  },
  key_rejected: {
    hinglish: () => 'WhatsApp ne shop ka token mana kar diya. Server ka WHATSAPP_TOKEN check karwao.',
    hi: () => 'WhatsApp ने शॉप का टोकन मना कर दिया। सर्वर का WHATSAPP_TOKEN जाँचें।',
    en: () => 'WhatsApp refused the shop token. Have the server WHATSAPP_TOKEN checked.',
    gu: () => 'WhatsApp એ શોપનું ટોકન નકાર્યું. સર્વરનું WHATSAPP_TOKEN તપાસાવો.',
    mr: () => 'WhatsApp ने दुकानाचा टोकन नाकारला. सर्व्हरचा WHATSAPP_TOKEN तपासा.',
    kn: () => 'WhatsApp ಅಂಗಡಿಯ ಟೋಕನ್ ನಿರಾಕರಿಸಿದೆ. ಸರ್ವರ್‌ನ WHATSAPP_TOKEN ಪರಿಶೀಲಿಸಿ.',
  },
  template_rejected: {
    hinglish: () => 'WhatsApp ne bill ka template mana kar diya. Server ka WHATSAPP_RECEIPT_TEMPLATE (naam, bhasha, 3 variable) check karwao.',
    hi: () => 'WhatsApp ने बिल का टेम्पलेट मना कर दिया। सर्वर का WHATSAPP_RECEIPT_TEMPLATE (नाम, भाषा, 3 वेरिएबल) जाँचें।',
    en: () => 'WhatsApp refused the bill template. Have the server WHATSAPP_RECEIPT_TEMPLATE checked (its name, language and 3 variables).',
    gu: () => 'WhatsApp એ બિલનું ટેમ્પલેટ નકાર્યું. સર્વરનું WHATSAPP_RECEIPT_TEMPLATE (નામ, ભાષા, 3 વેરિએબલ) તપાસાવો.',
    mr: () => 'WhatsApp ने बिलाचा टेम्पलेट नाकारला. सर्व्हरचा WHATSAPP_RECEIPT_TEMPLATE (नाव, भाषा, 3 व्हेरिएबल) तपासा.',
    kn: () => 'WhatsApp ಬಿಲ್ ಟೆಂಪ್ಲೇಟ್ ನಿರಾಕರಿಸಿದೆ. ಸರ್ವರ್‌ನ WHATSAPP_RECEIPT_TEMPLATE (ಹೆಸರು, ಭಾಷೆ, 3 ವೇರಿಯಬಲ್) ಪರಿಶೀಲಿಸಿ.',
  },
  window_closed: {
    hinglish: (who) => `WhatsApp aise message tabhi deta hai jab ${who} ne pichhle 24 ghante mein shop ke WhatsApp number par message kiya ho. ${who} ek message bhejein, phir dobara bolo.`,
    hi: (who) => `WhatsApp ऐसे मैसेज तभी देता है जब ${who} ने पिछले 24 घंटे में शॉप के WhatsApp नंबर पर मैसेज किया हो। ${who} एक मैसेज भेजें, फिर दोबारा बोलें।`,
    en: (who) => `WhatsApp only delivers these messages if ${who} wrote to the shop WhatsApp number in the last 24 hours. Ask ${who} to send it a message, then try again.`,
    gu: (who) => `WhatsApp આવા મેસેજ ત્યારે જ આપે છે જ્યારે ${who} એ છેલ્લા 24 કલાકમાં શોપના WhatsApp નંબર પર મેસેજ કર્યો હોય. ${who} એક મેસેજ મોકલે, પછી ફરી બોલો.`,
    mr: (who) => `${who} यांनी मागील 24 तासांत दुकानाच्या WhatsApp नंबरवर संदेश पाठवला असेल तरच WhatsApp असे संदेश देते. ${who} यांनी एक संदेश पाठवावा, मग पुन्हा सांगा.`,
    kn: (who) => `${who} ಅವರು ಕಳೆದ 24 ಗಂಟೆಗಳಲ್ಲಿ ಅಂಗಡಿಯ WhatsApp ಸಂಖ್ಯೆಗೆ ಸಂದೇಶ ಕಳುಹಿಸಿದ್ದರೆ ಮಾತ್ರ WhatsApp ಇಂತಹ ಸಂದೇಶ ತಲುಪಿಸುತ್ತದೆ. ${who} ಒಂದು ಸಂದೇಶ ಕಳುಹಿಸಲಿ, ನಂತರ ಮತ್ತೆ ಹೇಳಿ.`,
  },
  bad_recipient: {
    hinglish: (who) => `${who} ka number WhatsApp par nahi mila. Settings mein number check karo.`,
    hi: (who) => `${who} का नंबर WhatsApp पर नहीं मिला। सेटिंग्स में नंबर जाँचें।`,
    en: (who) => `WhatsApp could not reach ${who}'s number. Check the number in Settings.`,
    gu: (who) => `${who} નો નંબર WhatsApp પર મળ્યો નહીં. સેટિંગ્સમાં નંબર તપાસો.`,
    mr: (who) => `${who} यांचा नंबर WhatsApp वर सापडला नाही. सेटिंग्जमध्ये नंबर तपासा.`,
    kn: (who) => `${who} ಅವರ ಸಂಖ್ಯೆ WhatsApp ನಲ್ಲಿ ಸಿಗಲಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ.`,
  },
  busy: {
    hinglish: () => 'WhatsApp abhi bahut message le raha hai. Thodi der baad dobara bolo.',
    hi: () => 'WhatsApp अभी बहुत मैसेज ले रहा है। थोड़ी देर बाद दोबारा बोलें।',
    en: () => 'WhatsApp is busy right now. Try again in a little while.',
    gu: () => 'WhatsApp હમણાં વ્યસ્ત છે. થોડી વાર પછી ફરી બોલો.',
    mr: () => 'WhatsApp सध्या व्यस्त आहे. थोड्या वेळाने पुन्हा सांगा.',
    kn: () => 'WhatsApp ಈಗ ಕಾರ್ಯನಿರತವಾಗಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಹೇಳಿ.',
  },
  unreachable: {
    hinglish: () => 'WhatsApp tak nahi pahunch paya. Internet check karke dobara bolo.',
    hi: () => 'WhatsApp तक नहीं पहुँच पाया। इंटरनेट जाँचकर दोबारा बोलें।',
    en: () => 'Could not reach WhatsApp. Check the internet and try again.',
    gu: () => 'WhatsApp સુધી પહોંચી શકાયું નહીં. ઇન્ટરનેટ તપાસીને ફરી બોલો.',
    mr: () => 'WhatsApp पर्यंत पोहोचता आले नाही. इंटरनेट तपासून पुन्हा सांगा.',
    kn: () => 'WhatsApp ತಲುಪಲಾಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಹೇಳಿ.',
  },
  error: {
    hinglish: () => 'WhatsApp ne galti batayi. Thodi der baad dobara bolo.',
    hi: () => 'WhatsApp ने गड़बड़ी बताई। थोड़ी देर बाद दोबारा बोलें।',
    en: () => 'WhatsApp returned an error. Try again in a little while.',
    gu: () => 'WhatsApp એ ભૂલ બતાવી. થોડી વાર પછી ફરી બોલો.',
    mr: () => 'WhatsApp ने त्रुटी दाखवली. थोड्या वेळाने पुन्हा सांगा.',
    kn: () => 'WhatsApp ದೋಷ ತೋರಿಸಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಹೇಳಿ.',
  },
};

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */

const fmtOf = (ctx: Ctx): Fmt => makeFmt(ctx.lang, 'show');

/** Start, or continue, a request to send a record. */
export function startSend(ctx: Ctx, send: SendDraft): void {
  const recipient = ctx.db.users.find((u) => u.id === send.to);
  if (!recipient) {
    ctx.convo.pending = null;
    reply(ctx, S.noRecipient, undefined, { tone: 'info' });
    return;
  }
  const found = findJob(ctx, send);
  if (!found.job) {
    if (found.need === 'machine') {
      ctx.convo.pending = { kind: 'send_which_job', send };
      reply(ctx, S.whichJob, { who: recipient.name, amount: send.amount }, { tone: 'question', choices: machineChoices(ctx) });
      return;
    }
    ctx.convo.pending = null;
    reply(ctx, S.noJob, { machine: machinePhrase(fmtOf(ctx), send.machine, send.brand), amount: send.amount }, { tone: 'info' });
    return;
  }
  const job = found.job;
  const f = fmtOf(ctx);
  const what = jobLabel(ctx.lang, f, job);
  const phone = phoneOf(ctx.db, recipient);
  const to = whatsappNumber(phone, ctx.db);
  const request = sendRequestFor(ctx.db, job, ctx.user, recipient, to ?? '');
  if (!to) {
    ctx.convo.pending = null;
    reply(ctx, S.noPhone, { who: recipient.name }, { tone: 'warning', card: { type: 'send', jobId: job.id, to: recipient.id, status: 'no_phone', text: request.text } });
    return;
  }
  if (!ctx.turn.messaging) {
    ctx.convo.pending = null;
    reply(ctx, S.notSetUp, { who: recipient.name, what }, {
      tone: 'warning',
      card: { type: 'send', jobId: job.id, to: recipient.id, status: 'not_set_up', text: request.text, share: `https://wa.me/${to}?text=${encodeURIComponent(request.text)}` },
    });
    return;
  }
  ctx.convo.pending = { kind: 'confirm_send', send: { ...send, jobId: job.id } };
  reply(ctx, S.confirm, { who: recipient.name, what, amount: job.amount, bill: job.billNo ?? job.id }, {
    tone: 'question',
    choices: yesNoChoices(),
    card: { type: 'send', jobId: job.id, to: recipient.id, status: 'confirm', text: request.text },
  });
}

/* ------------------------------------------------------------------ */
/* The bill to a phone number: "send to 98765 43210"                     */
/* ------------------------------------------------------------------ */

/** A mobile number in the line: "9902359757", "+91 99023 59757", "099023-59757". Ten digits, starting 6 to 9. */
/** The line with its phone number taken out, so "bill 98765 43210" is never read as ₹98,765. */
export const withoutPhone = (text: string): string => text.replace(/(?:\+?91[\s-]?|\b0)?\b[6-9](?:[\s-]?\d){9}\b/g, ' ');

export function phoneIn(text: string): string | undefined {
  const m = text.replace(/[\s().-]/g, '').match(/(?:\+?91|0)?([6-9]\d{9})(?!\d)/);
  return m ? m[1] : undefined;
}

/** "+91 99023 59757" */
const prettyNumber = (digits: string): string => {
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : `+${digits}`;
};

/**
 * "Send to 9902359757", "bill 98765 43210 par bhejo", or the number on its own right
 * after the app said a number was missing: the bill of the job just done goes to that
 * number. Anything else with a number in it ("Shah ji ka phone aaya tha 98…") is not this.
 */
export function detectSendToNumber(ctx: Ctx, parsed: Parsed): string | undefined {
  const number = phoneIn(ctx.turn.text);
  if (!number) return undefined;
  const folds = new Set(words(parsed.tokens).map((t) => t.fold));
  if (has(folds, SEND)) return number;
  const lastApp = [...ctx.convo.messages].reverse().find((m) => m.from === 'app');
  const justAsked = lastApp?.card?.type === 'send' && (lastApp.card.status === 'no_phone' || lastApp.card.status === 'not_set_up');
  return justAsked && !parsed.machine && !parsed.symptoms.length ? number : undefined;
}

/** The customer's bill, as WhatsApp text, with the receipt. */
function billRequest(ctx: Ctx, job: Job, to: string): SendRequest {
  const bill = buildBill(ctx.db, job, ctx.lang, shopOf(ctx.db));
  const f = fmtOf(ctx);
  return {
    to,
    text: bill.text,
    receipt: { filename: `receipt-${bill.billNo.replace(/[^\w.-]/g, '_')}.txt`, body: bill.text.replace(/\*/g, ''), caption: `${CAPTION[ctx.lang]} ${bill.billNo}` },
    // For a customer who never wrote to the shop's number: the approved template's three variables.
    fields: { summary: [jobLabel(ctx.lang, f, job), job.fix ? fixDone(makeFmt(ctx.lang, 'show'), job.fix) : ''].filter(Boolean).join(', '), amount: rupees(job.amount ?? 0), billNo: bill.billNo },
  };
}

export function startSendToNumber(ctx: Ctx, number: string, forJob?: Job): void {
  // The job named (just saved from this same line), or the job just saved here, or else this person's latest finished job.
  const saved = ctx.convo.lastSave ? ctx.db.jobs.find((j) => j.id === ctx.convo.lastSave?.jobId && isDone(j)) : undefined;
  const job = forJob ?? saved ?? jobsInScope(ctx)[0];
  if (!job) {
    ctx.convo.pending = null;
    reply(ctx, S.noBillYet, undefined, { tone: 'info' });
    return;
  }
  const to = whatsappNumber(number, ctx.db) as string;
  // The number is the customer's: kept on the job, so the bill and records show it.
  job.customer = { ...(job.customer ?? { name: '' }), phone: to };
  const f = fmtOf(ctx);
  const what = jobLabel(ctx.lang, f, job);
  const request = billRequest(ctx, job, to);
  const shown = prettyNumber(to);
  if (!ctx.turn.messaging) {
    ctx.convo.pending = null;
    reply(ctx, S.toNumberNotSetUp, { number: shown, what }, {
      tone: 'warning',
      card: { type: 'send', jobId: job.id, to: '', toNumber: shown, status: 'not_set_up', text: request.text, share: `https://wa.me/${to}?text=${encodeURIComponent(request.text)}` },
    });
    return;
  }
  ctx.convo.pending = { kind: 'confirm_send', send: { toNumber: to, jobId: job.id, receipt: true } };
  // Said again (a retry, a repeat): it already went, so it is sent again only if asked again.
  const before = (job.sent ?? []).filter((s) => s.to === to && s.status !== 'failed').at(-1);
  if (before) {
    const time = new Date(before.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
    reply(ctx, S.sentBefore, { who: shown, bill: job.billNo ?? job.id, time }, { tone: 'question', choices: yesNoChoices(), card: { type: 'send', jobId: job.id, to: '', toNumber: shown, status: 'confirm', text: request.text } });
    return;
  }
  reply(ctx, S.confirm, { who: shown, what, amount: job.amount, bill: job.billNo ?? job.id }, {
    tone: 'question',
    choices: yesNoChoices(),
    card: { type: 'send', jobId: job.id, to: '', toNumber: shown, status: 'confirm', text: request.text },
  });
}

/** After a job, a line the app cannot place: say what can be done next, like a person would. */
export function sayWhatNext(ctx: Ctx): boolean {
  const save = ctx.convo.lastSave;
  if (!save || ctx.now - save.at > 60 * 60_000) return false;
  reply(ctx, S.whatNext, undefined, { tone: 'info' });
  return true;
}

/** The machine, after "which machine was it?". */
export function onSendWhichJob(ctx: Ctx, pending: Extract<TechPending, { kind: 'send_which_job' }>, parsed: Parsed): boolean {
  if (!parsed.machine) return false;
  startSend(ctx, { ...pending.send, machine: parsed.machine, brand: parsed.brand ?? pending.send.brand });
  return true;
}

/** "Yes" sends; "no" sends nothing. */
export function onConfirmSend(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_send' }>, parsed: Parsed): 'cancelled' | 'asked' | 'sending' {
  if (parsed.no) {
    ctx.convo.pending = null;
    return 'cancelled';
  }
  if (!parsed.yes) return 'asked';
  const job = ctx.db.jobs.find((j) => j.id === pending.send.jobId);
  // The customer's bill to the number that was said.
  if (job && pending.send.toNumber) {
    const request = billRequest(ctx, job, pending.send.toNumber);
    const shown = prettyNumber(pending.send.toNumber);
    ctx.convo.pending = { kind: 'sending', id: newId(ctx.db, 'send', 'S'), key: `${job.id}-${ctx.now.toString(36)}`, send: { ...pending.send, jobId: job.id }, request };
    reply(ctx, S.sending, { who: shown }, { tone: 'info', card: { type: 'send', jobId: job.id, to: '', toNumber: shown, status: 'sending', text: request.text } });
    return 'sending';
  }
  const recipient = ctx.db.users.find((u) => u.id === pending.send.to);
  const to = recipient && whatsappNumber(phoneOf(ctx.db, recipient), ctx.db);
  if (!job || !recipient || !to) {
    ctx.convo.pending = null;
    return 'cancelled';
  }
  const request = sendRequestFor(ctx.db, job, ctx.user, recipient, to);
  ctx.convo.pending = { kind: 'sending', id: newId(ctx.db, 'send', 'S'), key: `${job.id}-${ctx.now.toString(36)}`, send: { ...pending.send, jobId: job.id }, request };
  reply(ctx, S.sending, { who: recipient.name }, { tone: 'info', card: { type: 'send', jobId: job.id, to: recipient.id, status: 'sending', text: request.text } });
  return 'sending';
}

export function sayStillSending(ctx: Ctx): void {
  reply(ctx, S.stillSending, undefined, { tone: 'info' });
}

/** What WhatsApp answered. Only an accepted send is called sent. */
export function technicianSendResult(source: DB, userId: string, sendId: string, result: SendResult, now: number): DB {
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  const pending = ctx?.convo.pending as TechPending | null | undefined;
  if (!ctx || pending?.kind !== 'sending' || pending.id !== sendId) return source;
  ctx.convo.pending = null;
  const job = ctx.db.jobs.find((j) => j.id === pending.send.jobId);
  const recipient = ctx.db.users.find((u) => u.id === pending.send.to);
  const toNumber = pending.send.toNumber ? prettyNumber(pending.send.toNumber) : undefined;
  const who = recipient?.name ?? toNumber ?? '';
  if (result.status === 'ok' && job) {
    // "Accepted": WhatsApp took it for delivery. Delivered and read come later, only by webhook.
    job.sent = [...(job.sent ?? []), { to: (pending.send.to ?? pending.send.toNumber) as string, by: ctx.user.id, at: now, channel: 'whatsapp', messages: result.messageIds.length, ids: [...result.messageIds], status: 'accepted', statusAt: now }];
    delete job.sendFailed;
    reply(ctx, S.sent, { who, count: result.messageIds.length }, {
      tone: 'success',
      card: { type: 'send', jobId: job.id, to: pending.send.to ?? '', toNumber, status: 'sent', text: pending.request.text },
    });
    return ctx.db;
  }
  const reason = result.status === 'error' ? result.reason : 'error';
  const partial = result.status === 'error' && result.sent > 0;
  // Kept on the job: its records show that the bill did not go, and why.
  if (job) job.sendFailed = { to: (pending.send.to ?? pending.send.toNumber) as string, at: now, reason };
  const tpl = reason === 'interrupted' ? S.unknown : S.failed;
  reply(ctx, tpl, { why: per((lang) => WHY[reason][lang](who)), partial }, {
    tone: 'warning',
    card: job ? { type: 'send', jobId: job.id, to: pending.send.to ?? '', toNumber, status: 'failed', text: pending.request.text } : undefined,
  });
  return ctx.db;
}

/** "Make the receipt", "bill bana do", "show the invoice": a bill asked for, with no number to send it to. */
const BILL_ASK = /\b(make|create|generate|prepare|show|give|print|get|need|want|bana|banao|bana do|banado|nikalo|nikal do|dikhao|de do)\b[^.?!]*\b(receipt|reciept|bill|invoice|rasid|raseed|parchi|pavti)\b|\b(receipt|reciept|bill|invoice|rasid|raseed|parchi|pavti)\b[^.?!]*\b(make|create|generate|prepare|show|give|print|bana|banao|bana do|banado|nikalo|dikhao|de do|chahiye)\b|रसीद|बिल बना|બિલ બનાવ|पावती|ರಸೀದಿ|ಬಿಲ್ ಮಾಡ/i;
/** A send to someone ("…to the owner", "मालकांना पाठवा") is the send flow's, not a bill to show. */
const SEND_WORD = /\b(send|bhejo|bhej|bhejna|forward|whatsapp|owner|malik|maalik)\b|भेज|पाठव|मालक|મોકલ|માલિક|ಕಳುಹಿಸ|ಮಾಲೀಕ/i;
export const asksForBill = (text: string): boolean => BILL_ASK.test(text) && !SEND_WORD.test(text);

/** The bill of the job just done (or this person's latest finished job), shown with how to send it. */
export function showLastBill(ctx: Ctx): void {
  const saved = ctx.convo.lastSave ? ctx.db.jobs.find((j) => j.id === ctx.convo.lastSave?.jobId && isDone(j)) : undefined;
  const job = saved ?? jobsInScope(ctx)[0];
  ctx.convo.pending = null;
  if (!job) {
    reply(ctx, S.noBillYet, undefined, { tone: 'info' });
    return;
  }
  reply(ctx, S.billReady, { what: jobLabel(ctx.lang, fmtOf(ctx), job), bill: job.billNo ?? job.id, amount: job.amount }, { tone: 'success', card: { type: 'job_done', jobId: job.id } });
}
