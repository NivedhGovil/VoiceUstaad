import type { Choice, DB, PhotoResult, Question, TechPending } from '../domain/types';
import type { Tpl } from '../i18n/messages';
import type { Parsed } from '../nlu/parse';
import { nameOf, newId, openCtx, reply, type Ctx } from './core';

/**
 * After the Ustaad has answered and his answer did not fix it.
 *
 *  1. The technician is asked for photos of the machine and the faulty part.
 *  2. With photos, and with the server able to look at them (it has the key
 *     for internet answers), the photos are examined (/api/photos) and what
 *     they show is said, marked as an AI reading of the photos, not the shop's
 *     record.
 *  3. Either way the question goes back to the Ustaad, with the photos, the
 *     note that his answer did not fix it, and what the photos showed, so he
 *     decides the next step. Nothing is decided for him.
 */

const L = <P>(t: Tpl<P>) => t;

export const PHOTO = {
  didItWork: L<{ ustaad: string }>({
    hinglish: (_f, p) => `${p.ustaad} ki baat se kaam bana?`,
    hi: (_f, p) => `${p.ustaad} की बात से काम बना?`,
    en: (_f, p) => `Did ${p.ustaad}'s answer fix it?`,
    gu: (_f, p) => `${p.ustaad} ની વાતથી કામ થયું?`,
    mr: (_f, p) => `${p.ustaad} यांच्या उत्तराने काम झाले का?`,
    kn: (_f, p) => `${p.ustaad} ಅವರ ಉತ್ತರದಿಂದ ಕೆಲಸ ಆಯಿತೇ?`,
  }),
  ask: L<{ ustaad: string }>({
    hinglish: (_f, p) => `Theek hai. Machine aur kharab hisse ki 2-3 saaf photo lo: upar card mein "Photo jodo" dabao, phir "Photo bhej di". Photo ke saath ${p.ustaad} ko dobara bhejunga.`,
    hi: (_f, p) => `ठीक है। मशीन और ख़राब हिस्से की 2-3 साफ़ फ़ोटो लो: ऊपर कार्ड में "फ़ोटो जोड़ो" दबाओ, फिर "फ़ोटो भेज दी"। फ़ोटो के साथ ${p.ustaad} को दोबारा भेजूँगा।`,
    en: (_f, p) => `All right. Take 2–3 clear photos of the machine and the faulty part: tap "Add photo" on the card above, then "Photos added". I will send it back to ${p.ustaad} with the photos.`,
    gu: (_f, p) => `બરાબર. મશીન અને ખરાબ ભાગના 2-3 સાફ ફોટા લો: ઉપર કાર્ડમાં "ફોટો ઉમેરો" દબાવો, પછી "ફોટો મોકલી દીધા". ફોટા સાથે ${p.ustaad} ને ફરી મોકલીશ.`,
    mr: (_f, p) => `ठीक आहे. मशीन आणि खराब भागाचे 2-3 स्पष्ट फोटो घ्या: वरच्या कार्डमध्ये "फोटो जोडा" दाबा, मग "फोटो पाठवले". फोटोसह ${p.ustaad} यांना पुन्हा पाठवतो.`,
    kn: (_f, p) => `ಸರಿ. ಯಂತ್ರ ಮತ್ತು ಕೆಟ್ಟ ಭಾಗದ 2-3 ಸ್ಪಷ್ಟ ಫೋಟೋ ತೆಗೆಯಿರಿ: ಮೇಲಿನ ಕಾರ್ಡ್‌ನಲ್ಲಿ "ಫೋಟೋ ಸೇರಿಸಿ" ಒತ್ತಿ, ನಂತರ "ಫೋಟೋ ಸೇರಿಸಿದೆ". ಫೋಟೋಗಳೊಂದಿಗೆ ${p.ustaad} ಅವರಿಗೆ ಮತ್ತೆ ಕಳುಹಿಸುತ್ತೇನೆ.`,
  }),
  checking: L<void>({
    hinglish: () => 'Photo dekh raha hoon…',
    hi: () => 'फ़ोटो देख रहा हूँ…',
    en: () => 'Looking at the photos…',
    gu: () => 'ફોટા જોઉં છું…',
    mr: () => 'फोटो पाहत आहे…',
    kn: () => 'ಫೋಟೋಗಳನ್ನು ನೋಡುತ್ತಿದ್ದೇನೆ…',
  }),
  analysis: L<{ text: string }>({
    hinglish: (_f, p) => `Photo dekh kar (AI ki jaanch, shop ka record nahi): ${p.text}`,
    hi: (_f, p) => `फ़ोटो देखकर (AI की जाँच, दुकान का रिकॉर्ड नहीं): ${p.text}`,
    en: (_f, p) => `From the photos (an AI reading, not the shop's record): ${p.text}`,
    gu: (_f, p) => `ફોટા જોઈને (AI ની તપાસ, દુકાનનો રેકોર્ડ નહીં): ${p.text}`,
    mr: (_f, p) => `फोटो पाहून (AI ची तपासणी, दुकानाची नोंद नाही): ${p.text}`,
    kn: (_f, p) => `ಫೋಟೋ ನೋಡಿ (AI ಪರಿಶೀಲನೆ, ಅಂಗಡಿಯ ದಾಖಲೆ ಅಲ್ಲ): ${p.text}`,
  }),
  reopened: L<{ ustaad: string; photos: number }>({
    hinglish: (_f, p) => `${p.ustaad} ko dobara bhej diya${p.photos ? `, ${p.photos} photo ke saath` : ''}, aur ye bhi ki unki baat se kaam nahi bana. Jawab aane tak part mat badlo.`,
    hi: (_f, p) => `${p.ustaad} को दोबारा भेज दिया${p.photos ? `, ${p.photos} फ़ोटो के साथ` : ''}, और यह भी कि उनकी बात से काम नहीं बना। जवाब आने तक पार्ट मत बदलो।`,
    en: (_f, p) => `Sent back to ${p.ustaad}${p.photos ? ` with ${p.photos} photo${p.photos === 1 ? '' : 's'}` : ''}, saying his answer did not fix it. Do not replace any part until he answers.`,
    gu: (_f, p) => `${p.ustaad} ને ફરી મોકલી દીધું${p.photos ? `, ${p.photos} ફોટા સાથે` : ''}, અને એ પણ કે તેમની વાતથી કામ ન થયું. જવાબ આવે ત્યાં સુધી પાર્ટ ન બદલો.`,
    mr: (_f, p) => `${p.ustaad} यांना पुन्हा पाठवले${p.photos ? `, ${p.photos} फोटोसह` : ''}, आणि हेही की त्यांच्या उत्तराने काम झाले नाही. उत्तर येईपर्यंत पार्ट बदलू नका.`,
    kn: (_f, p) => `${p.ustaad} ಅವರಿಗೆ ಮತ್ತೆ ಕಳುಹಿಸಿದೆ${p.photos ? `, ${p.photos} ಫೋಟೋಗಳೊಂದಿಗೆ` : ''}, ಮತ್ತು ಅವರ ಉತ್ತರದಿಂದ ಕೆಲಸ ಆಗಲಿಲ್ಲ ಎಂದೂ. ಉತ್ತರ ಬರುವವರೆಗೆ ಪಾರ್ಟ್ ಬದಲಿಸಬೇಡಿ.`,
  }),
  noAnalysis: L<void>({
    hinglish: () => 'Photo ki AI jaanch is app mein chalu nahi hai (server par key nahi), isliye photo seedhe Ustaad ko jaayengi.',
    hi: () => 'फ़ोटो की AI जाँच इस ऐप में चालू नहीं है (सर्वर पर key नहीं), इसलिए फ़ोटो सीधे उस्ताद को जाएँगी।',
    en: () => 'Photo analysis is not switched on in this app (no key on the server), so the photos go straight to the Ustaad.',
    gu: () => 'ફોટાની AI તપાસ આ એપમાં ચાલુ નથી (સર્વર પર key નથી), એટલે ફોટા સીધા ઉસ્તાદને જશે.',
    mr: () => 'फोटोची AI तपासणी या अ‍ॅपमध्ये चालू नाही (सर्व्हरवर key नाही), म्हणून फोटो थेट उस्तादांकडे जातील.',
    kn: () => 'ಫೋಟೋದ AI ಪರಿಶೀಲನೆ ಈ ಆ್ಯಪ್‌ನಲ್ಲಿ ಚಾಲೂ ಇಲ್ಲ (ಸರ್ವರ್‌ನಲ್ಲಿ key ಇಲ್ಲ), ಆದ್ದರಿಂದ ಫೋಟೋಗಳು ನೇರವಾಗಿ ಉಸ್ತಾದ್‌ಗೆ ಹೋಗುತ್ತವೆ.',
  }),
  analysisFailed: L<void>({
    hinglish: () => 'Photo ki jaanch abhi nahi ho payi, isliye photo seedhe Ustaad ko jaayengi.',
    hi: () => 'फ़ोटो की जाँच अभी नहीं हो पाई, इसलिए फ़ोटो सीधे उस्ताद को जाएँगी।',
    en: () => 'The photos could not be looked at just now, so they go straight to the Ustaad.',
    gu: () => 'ફોટાની તપાસ હમણાં ન થઈ શકી, એટલે ફોટા સીધા ઉસ્તાદને જશે.',
    mr: () => 'फोटोची तपासणी आत्ता होऊ शकली नाही, म्हणून फोटो थेट उस्तादांकडे जातील.',
    kn: () => 'ಫೋಟೋ ಪರಿಶೀಲನೆ ಈಗ ಆಗಲಿಲ್ಲ, ಆದ್ದರಿಂದ ಫೋಟೋಗಳು ನೇರವಾಗಿ ಉಸ್ತಾದ್‌ಗೆ ಹೋಗುತ್ತವೆ.',
  }),
  stillWaiting: L<void>({
    hinglish: () => 'Abhi photo dekh raha hoon. Ek pal ruko.',
    hi: () => 'अभी फ़ोटो देख रहा हूँ। एक पल रुको।',
    en: () => 'Still looking at the photos. One moment.',
    gu: () => 'હજી ફોટા જોઉં છું. એક પળ રોકાઓ.',
    mr: () => 'अजून फोटो पाहत आहे. एक क्षण थांबा.',
    kn: () => 'ಇನ್ನೂ ಫೋಟೋ ನೋಡುತ್ತಿದ್ದೇನೆ. ಒಂದು ಕ್ಷಣ ತಾಳಿ.',
  }),
  worked: L<void>({
    hinglish: () => 'Badhiya! Ab job likhwao: kya badla aur kitna paisa.',
    hi: () => 'बढ़िया! अब जॉब लिखवाओ: क्या बदला और कितना पैसा।',
    en: () => 'Good. Now log the job: what you replaced and the amount.',
    gu: () => 'સરસ! હવે જોબ લખાવો: શું બદલ્યું અને કેટલા પૈસા.',
    mr: () => 'छान! आता काम नोंदवा: काय बदलले आणि किती पैसे.',
    kn: () => 'ಒಳ್ಳೆಯದು! ಈಗ ಕೆಲಸ ದಾಖಲಿಸಿ: ಏನು ಬದಲಿಸಿದಿರಿ ಮತ್ತು ಎಷ್ಟು ಹಣ.',
  }),
};

const LABEL = {
  worked: { hinglish: 'Kaam ban gaya', hi: 'काम बन गया', en: 'It worked', gu: 'કામ થઈ ગયું', mr: 'काम झाले', kn: 'ಕೆಲಸ ಆಯಿತು' },
  failed: { hinglish: 'Nahi bana', hi: 'नहीं बना', en: 'It did not work', gu: 'ન થયું', mr: 'झाले नाही', kn: 'ಆಗಲಿಲ್ಲ' },
  added: { hinglish: 'Photo bhej di', hi: 'फ़ोटो भेज दी', en: 'Photos added', gu: 'ફોટો મોકલી દીધા', mr: 'फोटो पाठवले', kn: 'ಫೋಟೋ ಸೇರಿಸಿದೆ' },
  without: { hinglish: 'Bina photo ke bhejo', hi: 'बिना फ़ोटो के भेजो', en: 'Send without photos', gu: 'ફોટા વગર મોકલો', mr: 'फोटोशिवाय पाठवा', kn: 'ಫೋಟೋ ಇಲ್ಲದೆ ಕಳುಹಿಸಿ' },
} as const;

export const workedChoices = (ctx: Ctx): Choice[] => [
  { label: LABEL.worked[ctx.lang], payload: { kind: 'web_worked' }, tone: 'yes' },
  { label: LABEL.failed[ctx.lang], payload: { kind: 'web_failed' }, tone: 'no' },
];
const photoChoices = (ctx: Ctx): Choice[] => [
  { label: LABEL.added[ctx.lang], payload: { kind: 'photos_added' }, tone: 'yes' },
  { label: LABEL.without[ctx.lang], payload: { kind: 'escalate' }, tone: 'plain' },
];

/** The question goes back to its Ustaad, with what is known now. */
function reopen(ctx: Ctx, q: Question, analysis?: string): void {
  q.followUps = [...(q.followUps ?? []), { at: ctx.now, kind: analysis ? 'photo_check' : 'not_fixed', text: analysis ?? '', answer: q.answer?.text }];
  q.status = 'pending';
  ctx.convo.pending = null;
  reply(ctx, PHOTO.reopened, { ustaad: nameOf(ctx.db, q.ustaadId), photos: q.photos?.length ?? 0 }, {
    tone: 'success',
    card: { type: 'escalated', questionId: q.id },
  });
}

/** Photos in hand: look at them if the server can, else send them on as they are. */
function photosIn(ctx: Ctx, q: Question): void {
  if (ctx.turn.photos) {
    ctx.convo.pending = { kind: 'photo_check', id: newId(ctx.db, 'photo', 'P'), questionId: q.id };
    reply(ctx, PHOTO.checking, undefined, { tone: 'info' });
    return;
  }
  reply(ctx, PHOTO.noAnalysis, undefined, { tone: 'info' });
  reopen(ctx, q);
}

/** The answer to "did the Ustaad's answer fix it?", and what follows. */
export function onAfterAnswer(ctx: Ctx, pending: Extract<TechPending, { kind: 'after_answer' }>, parsed: Parsed): 'handled' | 'other' | 'worked' {
  const q = ctx.db.questions.find((item) => item.id === pending.questionId);
  const tapped = ctx.turn.payload?.kind;
  if (!q) {
    ctx.convo.pending = null;
    return 'other';
  }
  if (!pending.needPhotos && (tapped === 'web_worked' || parsed.worked || (parsed.yes && !parsed.negated))) {
    // The record is saved by the technician's side (solved.ts).
    ctx.convo.pending = null;
    return 'worked';
  }
  if (pending.needPhotos) {
    if (tapped === 'escalate') {
      reopen(ctx, q);
      return 'handled';
    }
    if (tapped === 'photos_added' || parsed.yes) {
      if (q.photos?.length) photosIn(ctx, q);
      else reply(ctx, PHOTO.ask, { ustaad: nameOf(ctx.db, q.ustaadId) }, { tone: 'question', card: { type: 'escalated', questionId: q.id }, choices: photoChoices(ctx) });
      return 'handled';
    }
    return 'other';
  }
  if (tapped === 'web_failed' || parsed.no || (parsed.negated && parsed.bare) || parsed.still) {
    if (q.photos?.length) {
      photosIn(ctx, q);
      return 'handled';
    }
    ctx.convo.pending = { kind: 'after_answer', questionId: q.id, needPhotos: true };
    reply(ctx, PHOTO.ask, { ustaad: nameOf(ctx.db, q.ustaadId) }, { tone: 'question', card: { type: 'escalated', questionId: q.id }, choices: photoChoices(ctx) });
    return 'handled';
  }
  // Anything else is a new line: the question stays answered, and the line is taken as it is.
  ctx.convo.pending = null;
  return 'other';
}

/** What the server made of the photos; a late result for an older check is dropped. */
export function technicianPhotoResult(source: DB, userId: string, checkId: string, result: PhotoResult, now: number): DB {
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  const pending = ctx?.convo.pending as TechPending | null | undefined;
  if (!ctx || pending?.kind !== 'photo_check' || pending.id !== checkId) return source;
  const q = ctx.db.questions.find((item) => item.id === pending.questionId);
  if (!q) {
    ctx.convo.pending = null;
    return ctx.db;
  }
  if (result.status === 'ok' && result.text.trim()) {
    reply(ctx, PHOTO.analysis, { text: result.text.trim() }, { tone: 'web' });
    reopen(ctx, q, result.text.trim());
  } else {
    reply(ctx, PHOTO.analysisFailed, undefined, { tone: 'info' });
    reopen(ctx, q);
  }
  return ctx.db;
}
