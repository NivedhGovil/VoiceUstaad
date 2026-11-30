import type { FixAction, FixKey, Lang } from '../domain/types';
import type { Tpl } from '../i18n/messages';
import type { FixKind } from '../kb/guideText';

/**
 * When a problem is solved it goes into the shop's records by itself.
 *
 * "Kaam ban gaya" after a shop answer, a guide step, an internet answer or
 * the Ustaad's answer is the confirmation: the job is saved at once with the
 * machine, the fault, what fixed it, who fixed it and where the answer came
 * from. If more than one fix was suggested, the technician first taps which
 * one it was. Then the app asks the amount, which updates the same record;
 * skipping leaves it "not given", to fill in later from Records.
 */

/** Where the answer that fixed it came from. */
export type SolvedWith = 'shop' | 'guide' | 'web' | 'ustaad' | 'self';

/** A guide step's kind of fix, as the action a job records. */
const ACTION: Record<FixKind, FixAction> = {
  replace: 'replace',
  clean: 'clean',
  reseat: 'repair',
  tighten: 'repair',
  regas: 'refill',
  repair: 'repair',
  level: 'repair',
};
export const guideFix = (part: string, kind: FixKind): FixKey => `${ACTION[kind]}:${part}`;

const L = <P>(t: Tpl<P>) => t;

export const SOLVED = {
  which: L<void>({
    hinglish: () => 'Badhiya! Kis cheez se kaam bana? Record mein wahi likhunga.',
    hi: () => 'बढ़िया! किस चीज़ से काम बना? रिकॉर्ड में वही लिखूँगा।',
    en: () => 'Good. Which one fixed it? That is what goes in the record.',
    gu: () => 'સરસ! કઈ વસ્તુથી કામ થયું? રેકોર્ડમાં એ જ લખીશ.',
    mr: () => 'छान! कशामुळे काम झाले? नोंदीत तेच लिहीन.',
    kn: () => 'ಒಳ್ಳೆಯದು! ಯಾವುದರಿಂದ ಕೆಲಸ ಆಯಿತು? ದಾಖಲೆಯಲ್ಲಿ ಅದನ್ನೇ ಬರೆಯುತ್ತೇನೆ.',
  }),
  sayWhich: L<void>({
    hinglish: () => 'Kya kiya, bolo: jaise "motor badla" ya "coupler theek kiya".',
    hi: () => 'क्या किया, बोलो: जैसे "मोटर बदला" या "कपलर ठीक किया"।',
    en: () => 'Say what you did, like "replaced the motor" or "fixed the coupler".',
    gu: () => 'શું કર્યું, બોલો: જેમ કે "મોટર બદલી" કે "કપલર ઠીક કર્યું".',
    mr: () => 'काय केले ते सांगा: जसे "मोटर बदलली" किंवा "कपलर दुरुस्त केला".',
    kn: () => 'ಏನು ಮಾಡಿದಿರಿ ಹೇಳಿ: ಉದಾ. "ಮೋಟಾರ್ ಬದಲಿಸಿದೆ" ಅಥವಾ "ಕಪ್ಲರ್ ಸರಿಪಡಿಸಿದೆ".',
  }),
  saved: L<{ how: string }>({
    hinglish: () => `Record mein daal diya. Kitna paisa liya? Baad mein bhi daal sakte ho.`,
    hi: () => `रिकॉर्ड में डाल दिया। कितना पैसा लिया? बाद में भी डाल सकते हो।`,
    en: () => `Saved to the records. How much did you charge? You can also add it later.`,
    gu: () => `રેકોર્ડમાં નાખી દીધું. કેટલા પૈસા લીધા? પછી પણ નાખી શકો છો.`,
    mr: () => `नोंदीत टाकले. किती पैसे घेतले? नंतरही टाकू शकता.`,
    kn: () => `ದಾಖಲೆಗೆ ಸೇರಿಸಿದೆ. ಎಷ್ಟು ಹಣ ತೆಗೆದುಕೊಂಡಿರಿ? ನಂತರವೂ ಸೇರಿಸಬಹುದು.`,
  }),
  savedAll: L<{ how: string; amount: string }>({
    hinglish: (_f, p) => `Record mein daal diya, ${p.amount} ke saath. Bill tayyar hai.`,
    hi: (_f, p) => `रिकॉर्ड में डाल दिया, ${p.amount} के साथ। बिल तैयार है।`,
    en: (_f, p) => `Saved to the records, with ${p.amount}. The bill is ready.`,
    gu: (_f, p) => `રેકોર્ડમાં નાખી દીધું, ${p.amount} સાથે. બિલ તૈયાર છે.`,
    mr: (_f, p) => `नोंदीत टाकले, ${p.amount} सह. बिल तयार आहे.`,
    kn: (_f, p) => `ದಾಖಲೆಗೆ ಸೇರಿಸಿದೆ, ${p.amount} ಜೊತೆಗೆ. ಬಿಲ್ ಸಿದ್ಧವಾಗಿದೆ.`,
  }),
  /** Saved with words the app did not know: they go to the Ustaad; nothing is asked about them. */
  savedReview: L<{ words: string; ustaad: string; amount?: string }>({
    hinglish: (_f, p) => `Record mein daal diya${p.amount ? `, ${p.amount} ke saath` : ''}. "${p.words}" ${p.ustaad} ko bhej diya, wo app ke shabdon mein jod denge.${p.amount ? ' Bill tayyar hai.' : ' Kitna paisa liya? Baad mein bhi daal sakte ho.'}`,
    hi: (_f, p) => `रिकॉर्ड में डाल दिया${p.amount ? `, ${p.amount} के साथ` : ''}। "${p.words}" ${p.ustaad} को भेज दिया, वो ऐप के शब्दों में जोड़ देंगे।${p.amount ? ' बिल तैयार है।' : ' कितना पैसा लिया? बाद में भी डाल सकते हो।'}`,
    en: (_f, p) => `Saved to the records${p.amount ? `, with ${p.amount}` : ''}. "${p.words}" goes to ${p.ustaad} to add to the app's words.${p.amount ? ' The bill is ready.' : ' How much did you charge? You can also add it later.'}`,
    gu: (_f, p) => `રેકોર્ડમાં નાખી દીધું${p.amount ? `, ${p.amount} સાથે` : ''}. "${p.words}" ${p.ustaad} ને મોકલ્યું, તેઓ એપના શબ્દોમાં ઉમેરશે.${p.amount ? ' બિલ તૈયાર છે.' : ' કેટલા પૈસા લીધા? પછી પણ નાખી શકો છો.'}`,
    mr: (_f, p) => `नोंदीत टाकले${p.amount ? `, ${p.amount} सह` : ''}. "${p.words}" ${p.ustaad} यांना पाठवले, ते अ‍ॅपच्या शब्दांत जोडतील.${p.amount ? ' बिल तयार आहे.' : ' किती पैसे घेतले? नंतरही टाकू शकता.'}`,
    kn: (_f, p) => `ದಾಖಲೆಗೆ ಸೇರಿಸಿದೆ${p.amount ? `, ${p.amount} ಜೊತೆಗೆ` : ''}. "${p.words}" ಅನ್ನು ${p.ustaad} ಅವರಿಗೆ ಕಳುಹಿಸಿದೆ, ಅವರು ಆ್ಯಪ್ ಪದಗಳಿಗೆ ಸೇರಿಸುತ್ತಾರೆ.${p.amount ? ' ಬಿಲ್ ಸಿದ್ಧವಾಗಿದೆ.' : ' ಎಷ್ಟು ಹಣ ತೆಗೆದುಕೊಂಡಿರಿ? ನಂತರವೂ ಸೇರಿಸಬಹುದು.'}`,
  }),
  amountSaved: L<{ amount: string }>({
    hinglish: (_f, p) => `${p.amount} record mein jod diya. Bill tayyar hai.`,
    hi: (_f, p) => `${p.amount} रिकॉर्ड में जोड़ दिया। बिल तैयार है।`,
    en: (_f, p) => `${p.amount} added to the record. The bill is ready.`,
    gu: (_f, p) => `${p.amount} રેકોર્ડમાં ઉમેરી દીધા. બિલ તૈયાર છે.`,
    mr: (_f, p) => `${p.amount} नोंदीत जोडले. बिल तयार आहे.`,
    kn: (_f, p) => `${p.amount} ದಾಖಲೆಗೆ ಸೇರಿಸಿದೆ. ಬಿಲ್ ಸಿದ್ಧವಾಗಿದೆ.`,
  }),
  amountLater: L<void>({
    hinglish: () => 'Theek hai. Paisa baad mein Records mein daal sakte ho.',
    hi: () => 'ठीक है। पैसा बाद में रिकॉर्ड में डाल सकते हो।',
    en: () => 'All right. You can add the amount later in Records.',
    gu: () => 'બરાબર. પૈસા પછી રેકોર્ડમાં નાખી શકો છો.',
    mr: () => 'ठीक आहे. पैसे नंतर नोंदीत टाकू शकता.',
    kn: () => 'ಸರಿ. ಹಣವನ್ನು ನಂತರ ದಾಖಲೆಗಳಲ್ಲಿ ಸೇರಿಸಬಹುದು.',
  }),
};

/** How the record says it was solved, in a few words. */
export const SOLVED_HOW: Record<SolvedWith, Record<Lang, string>> = {
  shop: { hinglish: 'shop ke record se', hi: 'दुकान के रिकॉर्ड से', en: "from the shop's record", gu: 'દુકાનના રેકોર્ડથી', mr: 'दुकानाच्या नोंदीतून', kn: 'ಅಂಗಡಿಯ ದಾಖಲೆಯಿಂದ' },
  guide: { hinglish: 'troubleshooting guide se', hi: 'ट्रबलशूटिंग गाइड से', en: 'with the troubleshooting guide', gu: 'ટ્રબલશૂટિંગ ગાઇડથી', mr: 'ट्रबलशूटिंग गाइडने', kn: 'ಟ್ರಬಲ್‌ಶೂಟಿಂಗ್ ಮಾರ್ಗದರ್ಶಿಯಿಂದ' },
  web: { hinglish: 'internet ki salah se', hi: 'इंटरनेट की सलाह से', en: 'with the internet answer', gu: 'ઇન્ટરનેટની સલાહથી', mr: 'इंटरनेटच्या सल्ल्याने', kn: 'ಇಂಟರ್ನೆಟ್ ಸಲಹೆಯಿಂದ' },
  ustaad: { hinglish: 'Ustaad ke jawab se', hi: 'उस्ताद के जवाब से', en: "with the Ustaad's answer", gu: 'ઉસ્તાદના જવાબથી', mr: 'उस्तादांच्या उत्तराने', kn: 'ಉಸ್ತಾದ್ ಉತ್ತರದಿಂದ' },
  self: { hinglish: 'khud dhoondh kar', hi: 'ख़ुद ढूँढकर', en: 'found by the technician', gu: 'જાતે શોધીને', mr: 'स्वतः शोधून', kn: 'ತಾವೇ ಕಂಡುಹಿಡಿದು' },
};

export const SOLVED_LABEL = {
  other: { hinglish: 'Kuch aur kiya', hi: 'कुछ और किया', en: 'Something else', gu: 'બીજું કંઈ કર્યું', mr: 'दुसरे काही केले', kn: 'ಬೇರೆ ಏನೋ ಮಾಡಿದೆ' },
  later: { hinglish: 'Baad mein', hi: 'बाद में', en: 'Later', gu: 'પછી', mr: 'नंतर', kn: 'ನಂತರ' },
  noFix: { hinglish: 'Bina part ke likho', hi: 'बिना पार्ट के लिखो', en: 'Save without a part', gu: 'પાર્ટ વગર લખો', mr: 'पार्टशिवाय लिहा', kn: 'ಪಾರ್ಟ್ ಇಲ್ಲದೆ ಬರೆಯಿರಿ' },
} as const;
