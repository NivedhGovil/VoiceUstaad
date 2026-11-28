/**
 * Grammar words shared by every trade: negations, joining words, the one
 * confirm word, money and duration markers, and the commands people speak.
 * Each list mixes Hinglish, Hindi (Devanagari), Gujarati and English because
 * that is how people actually talk.
 */

/** Negations. A negation is always attached to its concept before any keyword is read. */
export const NEG = [
  'nahi', 'nahin', 'nai', 'nhi', 'nahee', 'na', 'mat', 'not', 'no', 'isnt', 'doesnt', 'dont',
  'wont', 'cant', 'never', 'without', 'bina', 'nathi', 'नहीं', 'नही', 'ना', 'न', 'मत', 'बिना',
  'નથી', 'ના', 'નહીં',
];

/** Words that start a new clause. */
export const CONJ = [
  'lekin', 'magar', 'par', 'parantu', 'but', 'aur', 'and', 'jabki', 'although', 'though',
  'however', 'pan', 'ane', 'ya', 'or', 'tatha', 'toh', 'tab', 'jab', 'phir', 'fir', 'then',
  'लेकिन', 'मगर', 'पर', 'परंतु', 'और', 'या', 'तो', 'तब', 'जब', 'फिर', 'પણ', 'અને', 'કે',
];

/** Sentence-final "is" words. A clause ends after one of these. */
export const COPULA = ['hai', 'hain', 'he', 'h', 'che', 'chhe', 'chhe', 'tha', 'thi', 'है', 'हैं', 'था', 'थी', 'છે'];

/**
 * The one confirm word. In every language only "yes" saves; it is the word
 * least likely to be misheard for something else in a noisy kitchen.
 */
export const YES = ['yes', 'yess', 'yes yes', 'यस', 'येस', 'यैस', 'एस', 'એસ', 'યસ'];
export const NO = ['no', 'no no', 'नो', 'નો'];

/** Things people say instead of "yes" / "no". They never save; they get "Yes ya no boliye." */
export const SOFT_YES = [
  'haan', 'han', 'haa', 'ha', 'haanji', 'hanji', 'ji', 'hmm', 'hm', 'hmmm', 'mm', 'mmm', 'ok',
  'okay', 'theek', 'thik', 'sahi', 'correct', 'right', 'done', 'bilkul', 'yeah', 'yep', 'yup',
  'yah', 'sure', 'kar do', 'हाँ', 'हां', 'हा', 'जी', 'ठीक', 'सही', 'ओके', 'હા', 'હમ્મ',
];
export const SOFT_NO = ['nahi', 'nahin', 'na', 'nope', 'nah', 'mat', 'galat', 'wrong', 'नहीं', 'ना', 'ग़लत', 'गलत', 'ના'];

/** "350 rupaye" */
export const MONEY_AFTER = [
  'rupaye', 'rupay', 'rupaya', 'rupiya', 'rupiye', 'rupye', 'rupees', 'rupee', 'rupia', 'rs',
  'inr', 'bucks', 'rupaiye', 'रुपये', 'रुपए', 'रुपया', 'रुपिया', 'रूपये', 'रू', 'રૂપિયા',
  'રુપિયા',
];
/** "bill 350", "₹350" */
export const MONEY_BEFORE = [
  '₹', 'rs', 'inr', 'bill', 'paisa', 'paise', 'amount', 'charge', 'charges', 'total', 'kharcha',
  'daam', 'kimat', 'keemat', 'बिल', 'पैसा', 'पैसे', 'चार्ज', 'टोटल', 'પૈસા', 'બિલ',
];

/** A job done without charge: "free mein", "muft". */
export const FREE = [
  'free', 'free mein', 'free of cost', 'free of charge', 'muft', 'mufat', 'muft mein', 'mufat mein', 'bina paise',
  'no charge', 'फ्री', 'फ़्री', 'मुफ़्त', 'मुफ्त', 'મફત',
];

export const DURATION: Array<{ months: number; words: string[] }> = [
  { months: 1, words: ['mahine', 'mahina', 'mahino', 'month', 'months', 'maas', 'महीने', 'महीना', 'माह', 'મહિના', 'મહિનો'] },
  { months: 12, words: ['saal', 'sal', 'year', 'years', 'varsh', 'baras', 'साल', 'वर्ष', 'વર્ષ'] },
];
export const WARRANTY = ['warranty', 'warrenty', 'waranty', 'guarantee', 'garanti', 'guaranty', 'वारंटी', 'वॉरंटी', 'गारंटी', 'વોરંટી', 'ગેરંટી'];

/** "Naya shabd: pankho matlab fan" */
export const NEW_WORD_FIRST = ['naya', 'nayi', 'new', 'navo', 'navu', 'nava', 'नया', 'नयी', 'नई', 'નવો', 'નવું'];
export const NEW_WORD_SECOND = ['shabd', 'sabd', 'shabdh', 'word', 'lafz', 'शब्द', 'वर्ड', 'શબ્દ'];
export const MEANS = ['matlab', 'matlb', 'means', 'meaning', 'mane', 'yaani', 'yani', 'etle', 'मतलब', 'यानी', 'माने', 'એટલે'];

/** Answers to "Kya galat hai: machine, part ya paisa?" */
export const FIELD_WORDS: Array<{ field: 'machine' | 'part' | 'amount'; words: string[] }> = [
  { field: 'machine', words: ['machine', 'masin', 'mashin', 'masheen', 'मशीन', 'મશીન'] },
  { field: 'part', words: ['part', 'parts', 'paart', 'saman', 'saamaan', 'पार्ट', 'सामान', 'પાર્ટ'] },
  { field: 'amount', words: ['paisa', 'paise', 'amount', 'bill', 'rupaye', 'daam', 'rate', 'price', 'पैसा', 'पैसे', 'बिल', 'રૂપિયા', 'પૈસા'] },
];

/** Leave the question that is open, without saving anything. */
export const CANCEL = [
  'cancel', 'rehne do', 'rehne de', 'rehne dijiye', 'jaane do', 'jane do', 'chhod do', 'chod do', 'never mind',
  'कैंसल', 'रहने दो', 'रहने दीजिए', 'जाने दो', 'छोड़ दो', 'રહેવા દો',
];

/** "Something else": none of the offered answers fits. */
export const OTHER = [
  'kuch aur', 'aur kuch', 'kuchh aur', 'koi aur', 'doosra', 'dusra', 'doosri', 'dusri', 'something else',
  'none of these', 'other', 'कुछ और', 'कोई और', 'दूसरा', 'दूसरी', 'બીજું',
];

export const NEXT = ['next', 'agla', 'agli', 'aagla', 'aage', 'skip', 'chhodo', 'chodo', 'अगला', 'आगे', 'छोड़ो', 'આગળ'];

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
  'का', 'की', 'के', 'को', 'से', 'में', 'मे', 'ये', 'यह', 'वो', 'वह', 'इस', 'उस', 'कुछ',
  'भी', 'ही', 'बहुत', 'अभी', 'क्या', 'हो', 'होता', 'होती', 'हुआ', 'हुई', 'कर', 'करता',
  'करती', 'करो', 'करना', 'किया', 'रहा', 'रही', 'रहे', 'गया', 'गयी', 'गई', 'दिया', 'दी',
  // Gujarati
  'nu', 'ni', 'ne', 'ma', 'thi', 'thay', 'thatu', 'thati', 'thato', 'kare', 'karu',
  'karyu', 'gayu', 'gayo', 'hatu', 'hati', 'su', 'shu', 'kem', 'pela', 'to',
  'નું', 'ની', 'નો', 'ને', 'માં', 'થી', 'થાય', 'થતું', 'થતી', 'થતો', 'કરે', 'શું', 'કેમ',
];
