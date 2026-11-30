/**
 * Grammar words shared by every trade: negations, joining words, the one
 * confirm word, money and duration markers, and the commands people speak.
 * Each list mixes Hinglish, Hindi (Devanagari), Gujarati, Marathi, Kannada
 * and English because that is how people actually talk. Marathi and Kannada
 * are listed in their own script, as speech recognition returns them, plus
 * the Roman spellings technicians type.
 */

/**
 * Negations. A negation is always attached to its concept before any keyword is read.
 * A bare "no" is deliberately not one: in Gujarati "fan no avaj" means "the fan's
 * noise". English "no cooling", "no display" and the like are listed as symptoms.
 */
export const NEG = [
  'nahi', 'nahin', 'nai', 'nhi', 'nahee', 'na', 'mat', 'not', 'isnt', 'doesnt', 'dont',
  'wont', 'cant', 'never', 'without', 'bina', 'nathi', 'नहीं', 'नही', 'ना', 'न', 'मत', 'बिना',
  'નથી', 'ના', 'નહીં',
  // Marathi. "होत नाही" is in SPELT_ONLY.
  'नाही', 'नाहीये', 'नाहीय', 'नव्हता', 'नव्हती', 'नव्हतं', 'नव्हते', 'नको', 'नका',
  'nahiye', 'navhta', 'navhti', 'nako', 'naka',
  // Kannada: "illa", and the verbs that carry it ("aagtilla" is "nahi ho raha").
  'ಇಲ್ಲ', 'ಇಲ್ಲಾ', 'ಇಲ್ಲದೆ', 'ಆಗುತ್ತಿಲ್ಲ', 'ಆಗ್ತಿಲ್ಲ', 'ಆಗ್ತಾಯಿಲ್ಲ', 'ಆಗಲ್ಲ', 'ಆಗೋದಿಲ್ಲ', 'ಆಗುವುದಿಲ್ಲ',
  'ಆಗಿಲ್ಲ', 'ಬರುತ್ತಿಲ್ಲ', 'ಬರ್ತಿಲ್ಲ', 'ಬರಲ್ಲ', 'ಬರೋದಿಲ್ಲ', 'ಬರುವುದಿಲ್ಲ', 'ಮಾಡುತ್ತಿಲ್ಲ', 'ಮಾಡ್ತಿಲ್ಲ',
  'ಮಾಡಲ್ಲ', 'ಬೇಡ', 'illa', 'aagtilla', 'agtilla', 'aaguttilla', 'aagalla', 'bartilla', 'baruttilla',
  'madtilla', 'maadtilla', 'beda',
  // North Karnataka (Dharwad, Hubballi, Belagavi): "-aakattilla" is "isn't …-ing" ("aagakattilla", "it isn't happening").
  'ಆಗಾಕತ್ತಿಲ್ಲ', 'ಬರಾಕತ್ತಿಲ್ಲ', 'ಮಾಡಾಕತ್ತಿಲ್ಲ', 'ಹೋಗಾಕತ್ತಿಲ್ಲ', 'ತಿರುಗಾಕತ್ತಿಲ್ಲ',
  'aagakattilla', 'agakattilla', 'barakattilla', 'madakattilla', 'maadakattilla', 'hogakattilla', 'tirugakattilla',
];

/** Words that start a new clause. */
export const CONJ = [
  'lekin', 'magar', 'par', 'parantu', 'but', 'aur', 'and', 'jabki', 'although', 'though',
  'however', 'pan', 'ane', 'ya', 'or', 'tatha', 'toh', 'tab', 'jab', 'phir', 'fir', 'then',
  'लेकिन', 'मगर', 'पर', 'परंतु', 'और', 'या', 'तो', 'तब', 'जब', 'फिर', 'પણ', 'અને', 'કે',
  // Marathi
  'पण', 'आणि', 'किंवा', 'मग', 'नंतर', 'aani', 'kinva',
  // Kannada
  'ಆದರೆ', 'ಆದ್ರೆ', 'ಮತ್ತು', 'ಅಥವಾ', 'ಆಮೇಲೆ', 'ನಂತರ', 'aadare', 'aadre', 'mattu',
];

/** Sentence-final "is" words. A clause ends after one of these. */
export const COPULA = [
  'hai', 'hain', 'he', 'h', 'che', 'chhe', 'chhe', 'tha', 'thi', 'है', 'हैं', 'था', 'थी', 'છે',
  'आहे', 'आहेत', 'aahe', 'ahe',
  'ಇದೆ', 'ಇವೆ', 'ಇತ್ತು', 'ಆಗಿದೆ', 'ಆಗಿತ್ತು', 'ide', 'aagide',
];

/**
 * The one confirm word. In every language only "yes" saves; it is the word
 * least likely to be misheard for something else in a noisy kitchen.
 */
export const YES = ['yes', 'yess', 'yes yes', 'यस', 'येस', 'यैस', 'યસ'];
export const NO = ['no', 'no no', 'नो', 'નો'];

/** Things people say instead of "yes" / "no". They never save; they get "Yes ya no boliye." */
export const SOFT_YES = [
  'haan', 'han', 'haa', 'ha', 'haanji', 'hanji', 'ji', 'hmm', 'hm', 'hmmm', 'mm', 'mmm', 'ok',
  'okay', 'theek', 'thik', 'sahi', 'correct', 'right', 'done', 'bilkul', 'yeah', 'yep', 'yup',
  'yah', 'sure', 'kar do', 'pakka', 'pakki', 'no problem', 'no issue', 'no issues', 'no doubt',
  'no tension', 'koi baat nahi', 'koi dikkat nahi', 'koi problem nahi', 'हाँ', 'हां', 'हा', 'जी',
  'ठीक', 'सही', 'ओके', 'पक्का', 'હા', 'હમ્મ', 'પાકું',
  // Marathi. A bare "हो" is left out: it is also the Hindi "हो" (be) in every other line.
  'होय', 'हो हो', 'बरोबर', 'चालेल', 'hoy', 'barobar', 'chalel',
  'ಹೌದು', 'ಹೌದು ಹೌದು', 'ಸರಿ', 'ಓಕೆ', 'ಚೆನ್ನಾಗಿದೆ', 'haudu', 'sari',
];
export const SOFT_NO = [
  'nahi', 'nahin', 'na', 'nope', 'nah', 'mat', 'galat', 'wrong', 'नहीं', 'ना', 'ग़लत', 'गलत', 'ના',
  'नाही', 'नको', 'nako', 'ಇಲ್ಲ', 'ಇಲ್ಲಾ', 'ಬೇಡ', 'ಬೇಡಾ', 'illa', 'beda',
];

/** Polite words that may sit next to a "no" without contradicting it: "no ji". */
export const POLITE = ['ji', 'जी'];

/** Said next to "yes", these contradict it: "yes, ye galat hai" is neither yes nor no. */
export const WRONG = [
  'galat', 'ghalat', 'wrong', 'incorrect', 'khotu', 'ग़लत', 'गलत', 'ખોટું',
  'चूक', 'चुकीचं', 'चुकीचे', 'चुकीचा', 'ತಪ್ಪು', 'ತಪ್ಪಾಗಿದೆ', 'tappu',
];

/**
 * After an internet answer: it worked. "Ho gaya" also ends "band ho gaya" and
 * "kharab ho gaya", so the app only takes it as "it worked" when nothing else
 * in the line says otherwise (see `Parsed.worked`).
 *
 * A phrase here is read as one piece, so none of them may contain a word that
 * means something by itself elsewhere: "chalu ho gaya" is left out because
 * "light chalu ho gayi" names a symptom, and "fixed it" because "fixed" starts
 * a job. Both are still understood as "it worked" through "ho gaya" and the
 * job flow.
 */
export const WORKED = [
  'kaam ho gaya', 'kaam ban gaya', 'ban gaya', 'chal gaya', 'chal gayi', 'fix ho gaya',
  'ho gaya', 'ho gayi', 'it worked', 'working now', 'solved', 'काम हो गया', 'काम बन गया', 'बन गया', 'चल गया',
  'हो गया', 'हो गई', 'થઈ ગયું', 'થઈ ગઈ',
  // Marathi "झालं" (it happened) is in SPELT_ONLY: it sounds like "jala" (burnt).
  'काम झालं', 'जमलं', 'ಆಯ್ತು', 'ಕೆಲಸ ಆಯ್ತು', 'ಆಯಿತು', 'ಕೆಲಸ ಆಯಿತು', 'aaytu', 'aaithu',
];

/** After an internet answer: hand it to the Ustaad. Never a "yes": the question is still asked. */
export const TO_USTAAD = [
  'bhej do', 'bhejo', 'bhej dijiye', 'bhej dena', 'ustaad ko bhejo', 'ustaad se poochho', 'ustaad se pucho', 'ustaad ko poochho',
  'ustaad', 'ustad', 'send it', 'send to ustaad', 'ask ustaad', 'भेज दो', 'भेजो', 'भेज दीजिए', 'उस्ताद', 'उस्ताद से पूछो',
  'મોકલો', 'ઉસ્તાદ', 'उस्तादांना', 'उस्तादांना विचारा', 'ಉಸ್ತಾದ್', 'ಉಸ್ತಾದ್‌ಗೆ', 'ಉಸ್ತಾದ್‌ಗೆ ಕೇಳಿ',
];

/**
 * After an internet answer: words that ask for more ("aur batao", "ab kya
 * dekhun", "kaise", "wo bhi dekh liya"). They are not part of the word lists
 * the parser reads, so they change nothing about how a line is understood;
 * the internet conversation alone looks for them, to tell a follow-up from a
 * stray remark.
 */
export const ASK_MORE = [
  'aur', 'aage', 'ab', 'phir', 'next', 'more', 'else', 'kya', 'kaise', 'kahan', 'kidhar', 'kaun', 'kaunsa', 'kyun', 'kyon',
  'batao', 'bataiye', 'bolo', 'samjhao', 'dikhao', 'dekh', 'dekha', 'dekhun', 'dekhu', 'dekhna', 'karun', 'karu', 'karna', 'check', 'checked',
  'what', 'how', 'where', 'why', 'which', 'then', 'explain',
  'और', 'आगे', 'अब', 'फिर', 'क्या', 'कैसे', 'कहाँ', 'कहां', 'किधर', 'कौन', 'क्यों', 'बताओ', 'बताइए', 'समझाओ', 'देख', 'देखा', 'देखूँ', 'करूँ',
  'હવે', 'શું', 'કેવી', 'ક્યાં', 'કેમ', 'બતાવો', 'જોયું',
];

/** "Dono theek hain": both of the fixes just named. Also ordinary filler words. */
export const BOTH = ['dono', 'donon', 'both', 'banne', 'दोनों', 'दोनो', 'બંને', 'दोन्ही'];

/** What was tried did not cure the fault: "diode badal diya phir bhi garam nahi ho raha". */
export const STILL = [
  'phir bhi', 'fir bhi', 'abhi bhi', 'ab bhi', 'tab bhi', 'toh bhi', 'to bhi', 'still', 'haju', 'toy pan',
  'फिर भी', 'अभी भी', 'अब भी', 'तब भी', 'तो भी', 'હજુ', 'તોય',
  'तरीही', 'तरी पण', 'अजूनही', 'अजून', 'ಇನ್ನೂ', 'ಆದರೂ', 'ಆದ್ರೂ',
  // "Adapter badla lekin tabhi (tab bhi) issue aa raha hai", "abhi issue resolve hua hi nahi",
  // "even after changing the adapter it is still not working": the fault is still there.
  'lekin tabhi', 'par tabhi', 'magar tabhi', 'लेकिन तभी', 'पर तभी', 'मगर तभी',
  'issue aa raha', 'issue aa rahi', 'problem aa raha', 'problem aa rahi', 'dikkat aa rahi', 'dikkat aa raha',
  'इशू आ रहा', 'इशू आ रही', 'इश्यू आ रहा', 'इश्यू आ रही', 'प्रॉब्लम आ रहा', 'प्रॉब्लम आ रही', 'प्रोब्लम आ रही', 'दिक्कत आ रही', 'दिक्कत आ रहा',
  'resolve nahi', 'resolve nahin', 'solve nahi', 'hua hi nahi', 'hui hi nahi', 'abhi tak',
  'रिजॉल्व नहीं', 'रिज़ॉल्व नहीं', 'रिजल्ट तो हुआ ही नहीं', 'सॉल्व नहीं', 'हुआ ही नहीं', 'हुई ही नहीं', 'अभी तक',
  'even after', 'still not', 'not resolved', 'not yet resolved', 'same problem',
  'इवन आफ्टर', 'स्टिल नॉट', 'स्टिल', 'नॉट येत', 'नॉट यट', 'नॉट रिजॉल्व', 'सेम प्रॉब्लम',
  // "I checked the motor, but that didn't solve it": tried, and the fault is still there.
  "didn't solve", 'did not solve', "didn't help", 'did not help', "didn't fix", 'did not fix',
  "doesn't help", 'no use', 'no difference', 'no change', 'nothing happened', 'nothing changed',
  'koi fark nahi', 'fark nahi pada', 'farak nahi pada', 'koi fayda nahi', 'fayda nahi hua', 'kuch nahi hua',
  'कोई फ़र्क नहीं', 'फ़र्क नहीं पड़ा', 'फर्क नहीं पड़ा', 'कोई फ़ायदा नहीं', 'फ़ायदा नहीं हुआ', 'कुछ नहीं हुआ',
  'કોઈ ફરક નહીં', 'ફરક ન પડ્યો', 'કંઈ ન થયું', 'काही फरक नाही', 'फरक पडला नाही', 'काही झाले नाही',
  'ಏನೂ ವ್ಯತ್ಯಾಸ ಇಲ್ಲ', 'ಏನೂ ಆಗಲಿಲ್ಲ', 'ಪ್ರಯೋಜನ ಆಗಲಿಲ್ಲ',
];

/** "350 rupaye" */
export const MONEY_AFTER = [
  'rupaye', 'rupay', 'rupaya', 'rupiya', 'rupiye', 'rupye', 'rupees', 'rupee', 'rupia', 'rs',
  'inr', 'bucks', 'rupaiye', 'रुपये', 'रुपए', 'रुपया', 'रुपिया', 'रूपये', 'रू', 'રૂપિયા',
  'રુપિયા', 'रु', 'ರೂಪಾಯಿ', 'ರುಪಾಯಿ', 'ರೂಪಾಯಿಗಳು', 'ರೂಪಾಯ್', 'ರೂ', 'rupayi', 'roopayi',
  // Shops that work in another currency.
  'taka', 'dirham', 'dirhams', 'dollar', 'dollars', 'टका', 'दिरहम', 'डॉलर',
];
/** "bill 350", "₹350" */
export const MONEY_BEFORE = [
  '₹', 'rs', 'inr', 'bill', 'paisa', 'paise', 'amount', 'charge', 'charges', 'total', 'kharcha',
  'daam', 'kimat', 'keemat', 'बिल', 'पैसा', 'पैसे', 'चार्ज', 'टोटल', 'પૈસા', 'બિલ',
  'किंमत', 'एकूण', 'ಬಿಲ್', 'ಚಾರ್ಜ್', 'ಟೋಟಲ್', 'ಒಟ್ಟು', 'ದುಡ್ಡು', 'ಹಣ',
];

/** A job done without charge: "free mein", "muft". */
export const FREE = [
  'free', 'free mein', 'free of cost', 'free of charge', 'muft', 'mufat', 'muft mein', 'mufat mein', 'bina paise',
  'no charge', 'फ्री', 'फ़्री', 'मुफ़्त', 'मुफ्त', 'મફત', 'मोफत', 'फुकट', 'ಫ್ರೀ', 'ಉಚಿತ', 'mofat',
];

export const DURATION: Array<{ months: number; words: string[] }> = [
  {
    months: 1,
    words: [
      'mahine', 'mahina', 'mahino', 'month', 'months', 'maas', 'महीने', 'महीना', 'माह', 'મહિના', 'મહિનો',
      // Marathi joins "of" to the word: "तीन महिन्यांची वॉरंटी".
      'महिने', 'महिना', 'महिन्यांची', 'महिन्याची', 'महिन्यांचा', 'महिन्यांचे', 'ತಿಂಗಳು', 'ತಿಂಗಳ', 'tingalu',
    ],
  },
  {
    months: 12,
    words: ['saal', 'sal', 'year', 'years', 'varsh', 'baras', 'साल', 'वर्ष', 'વર્ષ', 'वर्षाची', 'वर्षांची', 'वर्षाचा', 'ವರ್ಷ', 'ವರ್ಷದ'],
  },
];
export const WARRANTY = [
  'warranty', 'warrenty', 'waranty', 'guarantee', 'garanti', 'guaranty', 'वारंटी', 'वॉरंटी', 'गारंटी', 'વોરંટી', 'ગેરંટી',
  'गॅरंटी', 'ವಾರಂಟಿ', 'ಗ್ಯಾರಂಟಿ',
];
/** "Warranty khatam", "warranty expired": the opposite of giving one. */
export const ENDED = [
  'khatam', 'khatm', 'khattam', 'expire', 'expired', 'over', 'nikal gayi', 'nikal gaya', 'ho chuki', 'chali gayi',
  'puri ho gayi', 'poori ho gayi', 'खत्म', 'ख़त्म', 'समाप्त', 'निकल गई', 'निकल गयी', 'પૂરી', 'ખતમ',
  'संपली', 'संपला', 'संपलेली', 'ಮುಗಿದಿದೆ', 'ಮುಗಿದು ಹೋಗಿದೆ',
];

/** "Naya shabd: pankho matlab fan" */
export const NEW_WORD_FIRST = ['naya', 'nayi', 'new', 'navo', 'navu', 'nava', 'नया', 'नयी', 'नई', 'નવો', 'નવું', 'नवीन', 'नवा', 'ಹೊಸ'];
export const NEW_WORD_SECOND = ['shabd', 'sabd', 'shabdh', 'word', 'lafz', 'शब्द', 'वर्ड', 'શબ્દ', 'ಪದ'];
export const MEANS = [
  'matlab', 'matlb', 'means', 'meaning', 'mane', 'yaani', 'yani', 'etle', 'मतलब', 'यानी', 'माने', 'એટલે',
  'म्हणजे', 'ಅಂದರೆ', 'ಅಂದ್ರೆ', 'ಎಂದರೆ',
];

/** Answers to "Kya galat hai: machine, part ya paisa?" */
export const FIELD_WORDS: Array<{ field: 'machine' | 'part' | 'amount'; words: string[] }> = [
  { field: 'machine', words: ['machine', 'masin', 'mashin', 'masheen', 'मशीन', 'મશીન', 'ಮೆಷಿನ್', 'ಮಷೀನ್', 'ಮಷಿನ್'] },
  { field: 'part', words: ['part', 'parts', 'paart', 'saman', 'saamaan', 'पार्ट', 'सामान', 'પાર્ટ', 'ಪಾರ್ಟ್', 'ಪಾರ್ಟ್ಸ್'] },
  {
    field: 'amount',
    words: ['paisa', 'paise', 'amount', 'bill', 'rupaye', 'daam', 'rate', 'price', 'पैसा', 'पैसे', 'बिल', 'રૂપિયા', 'પૈસા', 'ಬಿಲ್', 'ದುಡ್ಡು', 'ಹಣ', 'ರೂಪಾಯಿ'],
  },
];

/** Leave the question that is open, without saving anything. */
export const CANCEL = [
  'cancel', 'rehne do', 'rehne de', 'rehne dijiye', 'jaane do', 'jane do', 'chhod do', 'chod do', 'never mind',
  'कैंसल', 'रहने दो', 'रहने दीजिए', 'जाने दो', 'छोड़ दो', 'રહેવા દો',
  'कॅन्सल', 'राहू द्या', 'राहू दे', 'राहूदे', 'सोडा', 'सोडून द्या', 'जाऊ द्या', 'rahu dya', 'sodun dya',
  'ಕ್ಯಾನ್ಸಲ್', 'ಬಿಡಿ', 'ಬಿಡು', 'ಬಿಟ್ಟುಬಿಡಿ', 'ಬಿಟ್ಟು ಬಿಡಿ', 'ಬೇಡ ಬಿಡಿ', 'bidi', 'bittubidi',
];

/** "Something else": none of the offered answers fits. */
export const OTHER = [
  'kuch aur', 'aur kuch', 'kuchh aur', 'koi aur', 'doosra', 'dusra', 'doosri', 'dusri', 'something else',
  'none of these', 'other', 'कुछ और', 'कोई और', 'दूसरा', 'दूसरी', 'બીજું',
  'दुसरं काही', 'दुसरे काही', 'आणखी काही', 'अजून काही', 'दुसरा', 'दुसरी', 'ಬೇರೆ', 'ಬೇರೆ ಏನೋ', 'ಬೇರೆ ಏನಾದರೂ',
];

export const NEXT = [
  'next', 'agla', 'agli', 'aagla', 'aage', 'skip', 'chhodo', 'chodo', 'अगला', 'आगे', 'छोड़ो', 'આગળ',
  'पुढे', 'पुढचा', 'पुढील', 'ನೆಕ್ಸ್ಟ್', 'ಮುಂದೆ', 'ಮುಂದಿನದು',
];

/**
 * Ordinary words that are never a machine, part or brand. They stop the
 * "… bola?" check from firing on everyday speech.
 */
export const FILLER = [
  // English
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'it', 'its', 'this', 'that', 'there', 'here',
  'of', 'in', 'at', 'to', 'for', 'from', 'with', 'by', 'has', 'have', 'had', 'be', 'been',
  'will', 'would', 'can', 'could', 'should', 'do', 'does', 'did', 'my', 'your', 'his', 'her',
  'our', 'their', 'me', 'you', 'we', 'they', 'i', 'when', 'what', 'which', 'who', 'how', 'why',
  'also', 'very', 'too', 'just', 'only', 'after', 'before', 'inside', 'outside', 'again',
  'please', 'customer', 'kitchen', 'house', 'home', 'model', 'number', 'still', 'getting',
  'making', 'makes', 'make', 'gets', 'remove', 'removed', 'open', 'opened', 'close', 'closed',
  'properly', 'sometimes', 'always', 'today', 'yesterday', 'since', 'about', 'think', 'maybe',
  'machine', 'solo', 'convection', 'grill', 'liter', 'litre', 'star', 'old', 'years',
  // Asking for the bill or the record: "create a bill and send it to the owner".
  'create', 'created', 'generate', 'generated', 'prepare', 'prepared', 'send', 'sent', 'owner', 'copy', 'receipt', 'invoice', 'and', 'then', 'with', 'via',
  // Everyday words one letter away from a part or a brand: never ask "… bola?" about these.
  'senior', 'junior', 'really', 'actually', 'time', 'times', 'volts', 'market', 'shop', 'both', 'all',
  // A kind of fridge, not ice and not a free job.
  'frost free', 'frostfree', 'no frost', 'nofrost',
  // Hinglish / Hindi
  'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'main', 'mai', 'pe', 'ye', 'yeh', 'wo', 'woh',
  'is', 'us', 'isme', 'usme', 'iska', 'uska', 'iski', 'uski', 'mera', 'meri', 'apna', 'apni',
  'kuch', 'kuchh', 'bhi', 'hi', 'bahut', 'bohot', 'zyada', 'jyada', 'abhi', 'kal', 'aaj',
  'kya', 'kyun', 'kyu', 'kaise', 'kaisa', 'kab', 'kahan', 'kaun', 'kaunsa', 'kaunsi', 'ho',
  'hota', 'hoti', 'hote', 'hua', 'hui', 'hue', 'hoga', 'hogi', 'honge', 'kar', 'karta',
  'karti', 'karte', 'karo', 'karna', 'karu', 'karun', 'kiya', 'kiye', 'kari', 'raha', 'rahi',
  'rahe', 'rha', 'rhi', 'gaya', 'gayi', 'gaye', 'gai', 'diya', 'diye', 'di', 'liya', 'liye',
  'li', 'wala', 'wali', 'wale', 'sir', 'bhai', 'bhaiya', 'saab', 'sahab', 'madam', 'andar',
  'bahar', 'upar', 'neeche', 'niche', 'pehle', 'pahle', 'baad', 'saath', 'dobara', 'wapas',
  'bolo', 'bola', 'boli', 'batao', 'bataiye', 'suno', 'dekha', 'laga', 'lagta', 'lagti',
  'sakta', 'sakti', 'chahiye', 'padega', 'hoon', 'hu', 'ghar', 'sheher', 'purana', 'purani',
  'naya', 'nayi', 'bilkul', 'ekdum', 'ekdam', 'poora', 'pura', 'thoda', 'kabhi', 'hamesha',
  'jaise', 'aise', 'aisa', 'waise', 'matlab', 'yaani', 'shayad', 'lagbhag', 'sirf', 'bas',
  // Pronouns and quantity words. Listed outright so "ise" is never heard as "ice"
  // and "bhaari" (heavy) is never heard as "bhari" (refilled).
  'ise', 'isse', 'isey', 'isko', 'use', 'usse', 'usko', 'inko', 'unko', 'inse', 'unse', 'koi', 'sab',
  'dono', 'donon', 'bhaari', 'bazaar', 'bazar', 'dukaan', 'dukan', 'laya', 'laaya', 'layi',
  // "Wash" sounds like Gujarati "vaas" (smell) once folded; it is just a word.
  'wash', 'washing', 'washer',
  // "Kaam nahi bana", "samajh nahi aaya": said after trying something.
  'bana', 'bani', 'banta', 'banti', 'samajh', 'samaj', 'samjha', 'samjhi', 'samjhe', 'paya', 'payi', 'paa', 'mushkil',
  'बना', 'बनी', 'समझ', 'समझा', 'पाया',
  'इसे', 'इससे', 'इसको', 'उसे', 'उससे', 'उसको', 'कोई', 'सब', 'दोनों', 'भारी', 'बाज़ार', 'बाजार',
  'का', 'की', 'के', 'को', 'से', 'में', 'मे', 'ये', 'यह', 'वो', 'वह', 'इस', 'उस', 'कुछ',
  'भी', 'ही', 'बहुत', 'अभी', 'क्या', 'हो', 'होता', 'होती', 'हुआ', 'हुई', 'कर', 'करता',
  'करती', 'करो', 'करना', 'किया', 'रहा', 'रही', 'रहे', 'गया', 'गयी', 'गई', 'दिया', 'दी',
  // Gujarati
  'nu', 'ni', 'ne', 'ma', 'thi', 'thay', 'thatu', 'thati', 'thato', 'kare', 'karu',
  'karyu', 'gayu', 'gayo', 'hatu', 'hati', 'su', 'shu', 'kem', 'pela', 'to', 'kartu', 'karti', 'karto',
  'mathi', 'manthi', 'કરતું', 'કરતી', 'કરતો', 'માંથી',
  'નું', 'ની', 'નો', 'ને', 'માં', 'થી', 'થાય', 'થતું', 'થતી', 'થતો', 'કરે', 'શું', 'કેમ',
  // Marathi. "करा" (do it) is in SPELT_ONLY: it sounds like "khara" (salty).
  'मध्ये', 'मधे', 'मधील', 'केला', 'केली', 'केले', 'केलं', 'करतो', 'करते', 'करत', 'होतो', 'होतोय', 'होतेय', 'होणार',
  'खूप', 'जास्त', 'अजिबात', 'सगळं', 'माझा', 'माझी', 'आता', 'साहेब', 'काय', 'कसं', 'च्या', 'चा', 'ची', 'चं', 'ला', 'वर',
  'असेल', 'kela', 'keli', 'kele',
  // Kannada
  'ಮಾಡಿದೆ', 'ಮಾಡಿದ್ದೇನೆ', 'ಮಾಡಿ', 'ಮಾಡು', 'ಆಗ್ತಾ', 'ಆಗುತ್ತಾ', 'ಆಗುತ್ತೆ', 'ಆಗುತ್ತಿದೆ', 'ಆಗ್ತಿದೆ', 'ತುಂಬಾ', 'ಜಾಸ್ತಿ', 'ಸ್ವಲ್ಪ',
  'ಈಗ', 'ಇವತ್ತು', 'ಸರ್', 'ಅಣ್ಣ', 'ಏನು', 'ಯಾಕೆ', 'ಹೇಗೆ', 'ಇದು', 'ಅದು', 'ನನ್ನ', 'ಒಳಗೆ', 'ಹೊರಗೆ', 'ಕೂಡ',
  'ಅಲ್ಲಿ', 'ಇಲ್ಲಿ', 'ಕಸ್ಟಮರ್',
  // "ನಲ್ಲಿ" (in) said apart from its word, never the Hindi "naali" (drain pipe).
  'ನಲ್ಲಿ',
  // Hindi "saari" (all), so it is never heard as the Kannada "sari" (fine).
  'saari', 'सारी', 'सारा',
];

/**
 * Words matched by their spelling only. Once transliterated they sound like
 * a word with another meaning, so their sound must never be used:
 *   Marathi "होत नाही" (does not happen) reads "hot nahi", and "hot" is heat;
 *   Marathi "झाला" (it happened) folds to "jala" (burnt);
 *   Marathi "करा" (do it) folds to "khara" (salty).
 * Typed Hinglish "hot nahi" keeps its meaning ("not hot").
 */
export const SPELT_ONLY: Record<'neg' | 'filler' | 'worked', string[]> = {
  neg: ['होत नाही', 'होत नाहीये', 'होत नाहीय', 'होत नव्हता', 'होत नव्हती', 'होत नव्हतं', 'होत नव्हते'],
  filler: ['होत आहे', 'होत आहेत', 'होत होता', 'होत होती', 'होत होतं', 'होत असतो', 'होत असते', 'होतं', 'करा', 'करून'],
  worked: ['झाला', 'झाली', 'झाले', 'झालं', 'झालाय', 'झालेय', 'झालंय', 'झालेला', 'झालेली'],
};
