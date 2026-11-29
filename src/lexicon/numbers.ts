/**
 * Number words in Hinglish, Hindi and English, so "teen sau pachaas",
 * "साढ़े तीन सौ", "three fifty" and "350" all become 350. Marathi and Kannada
 * ("तीनशे पन्नास", "ಮುನ್ನೂರ ಐವತ್ತು") are at the end of the file.
 *
 * Each row: value, then every spelling. Devanagari spellings go through the
 * same normaliser as speech, so they need no separate handling.
 */
export const SMALL_NUMBERS: Array<[number, string[]]> = [
  [0, ['zero', 'shunya', 'शून्य']],
  [1, ['ek', 'one', 'एक']],
  [2, ['do', 'two', 'दो']],
  [3, ['teen', 'tin', 'three', 'तीन']],
  [4, ['char', 'chaar', 'four', 'चार']],
  [5, ['paanch', 'panch', 'five', 'पाँच', 'पांच']],
  [6, ['chhe', 'cheh', 'chhah', 'chah', 'six', 'छह', 'छः', 'छे']],
  [7, ['saat', 'seven', 'सात']],
  [8, ['aath', 'eight', 'आठ']],
  [9, ['nau', 'nine', 'नौ']],
  [10, ['das', 'dus', 'ten', 'दस']],
  [11, ['gyarah', 'gyaarah', 'gyara', 'eleven', 'ग्यारह']],
  [12, ['barah', 'baarah', 'bara', 'twelve', 'बारह']],
  [13, ['terah', 'tera', 'thirteen', 'तेरह']],
  [14, ['chaudah', 'chauda', 'fourteen', 'चौदह']],
  [15, ['pandrah', 'pandra', 'fifteen', 'पंद्रह', 'पन्द्रह']],
  [16, ['solah', 'sola', 'sixteen', 'सोलह']],
  [17, ['satrah', 'satra', 'seventeen', 'सत्रह']],
  [18, ['atharah', 'athaarah', 'athara', 'eighteen', 'अठारह']],
  [19, ['unnis', 'unnees', 'nineteen', 'उन्नीस']],
  [20, ['bees', 'bis', 'twenty', 'बीस']],
  [21, ['ikkis', 'ikkees', 'इक्कीस']],
  [22, ['bais', 'baais', 'बाईस']],
  [23, ['teis', 'teyis', 'तेईस']],
  [24, ['chaubis', 'chaubees', 'चौबीस']],
  [25, ['pachchis', 'pachis', 'pachees', 'pacchis', 'पच्चीस']],
  [26, ['chhabbis', 'chabbis', 'छब्बीस']],
  [27, ['sattais', 'sattaais', 'सत्ताईस']],
  [28, ['atthais', 'atthaais', 'अट्ठाईस']],
  [29, ['untis', 'unatis', 'उनतीस']],
  [30, ['tees', 'tis', 'thirty', 'तीस']],
  [31, ['ikattis', 'iktis', 'इकतीस']],
  [32, ['battis', 'batis', 'बत्तीस']],
  [33, ['taintis', 'tentis', 'तैंतीस']],
  [34, ['chauntis', 'chautis', 'चौंतीस']],
  [35, ['paintis', 'pentis', 'पैंतीस']],
  [36, ['chhattis', 'chattis', 'छत्तीस']],
  [37, ['saintis', 'sentis', 'सैंतीस']],
  [38, ['adtis', 'artis', 'अड़तीस']],
  [39, ['untalis', 'unchalis', 'उनतालीस']],
  [40, ['chalis', 'chaalis', 'chalees', 'forty', 'चालीस']],
  [41, ['iktalis', 'ektalis', 'इकतालीस']],
  [42, ['bayalis', 'byalis', 'बयालीस']],
  [43, ['taintalis', 'tentalis', 'तैंतालीस']],
  [44, ['chavalis', 'chauvalis', 'चौवालीस']],
  [45, ['paintalis', 'pentalis', 'पैंतालीस']],
  [46, ['chhiyalis', 'chiyalis', 'छियालीस']],
  [47, ['saintalis', 'sentalis', 'सैंतालीस']],
  [48, ['adtalis', 'artalis', 'अड़तालीस']],
  [49, ['unchas', 'unanchas', 'उनचास']],
  [50, ['pachas', 'pachaas', 'fifty', 'पचास']],
  [51, ['ikyavan', 'ikyawan', 'इक्यावन']],
  [52, ['bavan', 'baawan', 'बावन']],
  [53, ['tirpan', 'तिरपन']],
  [54, ['chauvan', 'chauwan', 'चौवन']],
  [55, ['pachpan', 'पचपन']],
  [56, ['chhappan', 'chappan', 'छप्पन']],
  [57, ['sattavan', 'sattawan', 'सत्तावन']],
  [58, ['atthavan', 'atthawan', 'अट्ठावन']],
  [59, ['unsath', 'उनसठ']],
  [60, ['saath', 'sath', 'sixty', 'साठ']],
  [61, ['iksath', 'इकसठ']],
  [62, ['basath', 'बासठ']],
  [63, ['tirsath', 'तिरसठ']],
  [64, ['chaunsath', 'chausath', 'चौंसठ']],
  [65, ['painsath', 'pensath', 'पैंसठ']],
  [66, ['chhiyasath', 'chiyasath', 'छियासठ']],
  [67, ['sadsath', 'sarsath', 'सड़सठ']],
  [68, ['adsath', 'arsath', 'अड़सठ']],
  [69, ['unhattar', 'उनहत्तर']],
  [70, ['sattar', 'seventy', 'सत्तर']],
  [71, ['ikhattar', 'इकहत्तर']],
  [72, ['bahattar', 'बहत्तर']],
  [73, ['tihattar', 'तिहत्तर']],
  [74, ['chauhattar', 'चौहत्तर']],
  [75, ['pachhattar', 'pichhattar', 'पचहत्तर']],
  [76, ['chhihattar', 'chihattar', 'छिहत्तर']],
  [77, ['satahattar', 'sathattar', 'सतहत्तर']],
  [78, ['athhattar', 'athattar', 'अठहत्तर']],
  [79, ['unasi', 'unyasi', 'उनासी']],
  [80, ['assi', 'asi', 'eighty', 'अस्सी']],
  [81, ['ikyasi', 'इक्यासी']],
  [82, ['bayasi', 'बयासी']],
  [83, ['tirasi', 'तिरासी']],
  [84, ['chaurasi', 'चौरासी']],
  [85, ['pachasi', 'पचासी']],
  [86, ['chhiyasi', 'chiyasi', 'छियासी']],
  [87, ['sattasi', 'satasi', 'सत्तासी']],
  [88, ['atthasi', 'athasi', 'अट्ठासी']],
  [89, ['navasi', 'nawasi', 'नवासी']],
  [90, ['nabbe', 'nabe', 'ninety', 'नब्बे']],
  [91, ['ikyanve', 'ikyanave', 'इक्यानवे']],
  [92, ['banve', 'banave', 'बानवे']],
  [93, ['tiranve', 'tiranave', 'तिरानवे']],
  [94, ['chauranve', 'chauranave', 'चौरानवे']],
  [95, ['pachanve', 'panchanve', 'पंचानवे', 'पचानवे']],
  [96, ['chhiyanve', 'chiyanve', 'छियानवे']],
  [97, ['sattanve', 'satanve', 'सत्तानवे']],
  [98, ['atthanve', 'athanve', 'अट्ठानवे']],
  [99, ['ninyanve', 'ninyanave', 'निन्यानवे']],
];

/** English-only spellings, used for the colloquial "three fifty" = 350. */
export const ENGLISH_NUMBER_WORDS = new Set([
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
  'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
]);

export const MULTIPLIERS: Array<[number, string[]]> = [
  [100, ['sau', 'so', 'hundred', 'सौ', 'સો']],
  [1000, ['hazaar', 'hazar', 'hajar', 'hajaar', 'thousand', 'हज़ार', 'हजार', 'હજાર']],
  [100000, ['lakh', 'laakh', 'lac', 'लाख', 'લાખ']],
];

/** "saade teen sau" = 350, "sava do sau" = 225, "paune do sau" = 175. */
export const FRACTION_PREFIX: Array<[number, string[]]> = [
  [0.5, ['saade', 'sade', 'sadhe', 'saadhe', 'साढ़े', 'साढे', 'સાડા']],
  [0.25, ['sava', 'sawa', 'सवा', 'સવા']],
  [-0.25, ['paune', 'pone', 'पौने', 'પોણા']],
];

/** "dhai sau" = 250, "dedh hazaar" = 1500. */
export const FRACTION_WHOLE: Array<[number, string[]]> = [
  [1.5, ['dedh', 'derh', 'dedhh', 'डेढ़', 'डेढ', 'દોઢ']],
  [2.5, ['dhai', 'adhai', 'dhaai', 'ढाई', 'अढ़ाई', 'અઢી']],
];

/** Hindi number names in Devanagari, 0–99, for speech. */
export const HINDI_0_99 = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह',
  'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस', 'इक्कीस', 'बाईस', 'तेईस',
  'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस',
  'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस', 'इकतालीस', 'बयालीस',
  'तैंतालीस', 'चौवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी',
  'नवासी', 'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पंचानवे', 'छियानवे', 'सत्तानवे',
  'अट्ठानवे', 'निन्यानवे',
];

/* ------------------------------------------------------------------ */
/* Marathi and Kannada                                                 */
/* ------------------------------------------------------------------ */

/**
 * Marathi and Kannada number words, as speech recognition writes them. They
 * are matched by spelling only: once transliterated and folded, short ones
 * would meet everyday Hindi and Gujarati words (Kannada ಹತ್ತು, ten, folds
 * like the Gujarati "hatu", was).
 */

/** Marathi 0–99. Every number up to a hundred has its own name. */
const MARATHI_0_99 = [
  'शून्य', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ', 'दहा', 'अकरा', 'बारा', 'तेरा',
  'चौदा', 'पंधरा', 'सोळा', 'सतरा', 'अठरा', 'एकोणीस', 'वीस', 'एकवीस', 'बावीस', 'तेवीस', 'चोवीस',
  'पंचवीस', 'सव्वीस', 'सत्तावीस', 'अठ्ठावीस', 'एकोणतीस', 'तीस', 'एकतीस', 'बत्तीस', 'तेहेतीस', 'चौतीस',
  'पस्तीस', 'छत्तीस', 'सदतीस', 'अडतीस', 'एकोणचाळीस', 'चाळीस', 'एक्केचाळीस', 'बेचाळीस', 'त्रेचाळीस',
  'चव्वेचाळीस', 'पंचेचाळीस', 'सेहेचाळीस', 'सत्तेचाळीस', 'अठ्ठेचाळीस', 'एकोणपन्नास', 'पन्नास', 'एक्कावन्न',
  'बावन्न', 'त्रेपन्न', 'चोपन्न', 'पंचावन्न', 'छप्पन्न', 'सत्तावन्न', 'अठ्ठावन्न', 'एकोणसाठ', 'साठ',
  'एकसष्ठ', 'बासष्ठ', 'त्रेसष्ठ', 'चौसष्ठ', 'पासष्ठ', 'सहासष्ठ', 'सदुसष्ठ', 'अडुसष्ठ', 'एकोणसत्तर',
  'सत्तर', 'एक्काहत्तर', 'बाहत्तर', 'त्र्याहत्तर', 'चौऱ्याहत्तर', 'पंचाहत्तर', 'शहात्तर', 'सत्याहत्तर',
  'अठ्ठ्याहत्तर', 'एकोणऐंशी', 'ऐंशी', 'एक्क्याऐंशी', 'ब्याऐंशी', 'त्र्याऐंशी', 'चौऱ्याऐंशी', 'पंच्याऐंशी',
  'शहाऐंशी', 'सत्त्याऐंशी', 'अठ्ठ्याऐंशी', 'एकोणनव्वद', 'नव्वद', 'एक्क्याण्णव', 'ब्याण्णव', 'त्र्याण्णव',
  'चौऱ्याण्णव', 'पंच्याण्णव', 'शहाण्णव', 'सत्त्याण्णव', 'अठ्ठ्याण्णव', 'नव्व्याण्णव',
];

const KANNADA_UNITS = ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'];
const KANNADA_TEENS = [
  'ಹತ್ತು', 'ಹನ್ನೊಂದು', 'ಹನ್ನೆರಡು', 'ಹದಿಮೂರು', 'ಹದಿನಾಲ್ಕು', 'ಹದಿನೈದು', 'ಹದಿನಾರು', 'ಹದಿನೇಳು', 'ಹದಿನೆಂಟು',
  'ಹತ್ತೊಂಬತ್ತು',
];
/** 20, 30 … 90. */
const KANNADA_TENS = ['ಇಪ್ಪತ್ತು', 'ಮೂವತ್ತು', 'ನಲವತ್ತು', 'ಐವತ್ತು', 'ಅರವತ್ತು', 'ಎಪ್ಪತ್ತು', 'ಎಂಬತ್ತು', 'ತೊಂಬತ್ತು'];
/**
 * How a unit joins a ten: ಇಪ್ಪತ್ತ + ೈದು = ಇಪ್ಪತ್ತೈದು (25), ಇಪ್ಪತ್ತ + ಮೂರು = ಇಪ್ಪತ್ತಮೂರು (23).
 * A vowel sign replaces the ten's last vowel; a consonant follows it.
 */
const KANNADA_JOINED_UNITS = ['', 'ೊಂದು', 'ೆರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ೈದು', 'ಾರು', 'ೇಳು', 'ೆಂಟು', 'ೊಂಬತ್ತು'];
const dropU = (word: string): string => word.replace(/ು$/, '');

function kannada0to99(): Array<[number, string[]]> {
  const rows: Array<[number, string[]]> = [];
  KANNADA_UNITS.forEach((word, n) => rows.push([n, [word]]));
  KANNADA_TEENS.forEach((word, n) => rows.push([10 + n, [word]]));
  KANNADA_TENS.forEach((ten, t) => {
    rows.push([(t + 2) * 10, [ten]]);
    for (let u = 1; u <= 9; u++) rows.push([(t + 2) * 10 + u, [dropU(ten) + KANNADA_JOINED_UNITS[u]]]);
  });
  return rows;
}

/** Kannada hundreds are one word each: ಮುನ್ನೂರು (300), also said ಮುನ್ನೂರ / ಮುನ್ನೂರ್ before more ("ಮುನ್ನೂರ ಐವತ್ತು"). */
const KANNADA_HUNDREDS: Array<[number, string[]]> = [
  [200, ['ಇನ್ನೂರು']],
  [300, ['ಮುನ್ನೂರು']],
  [400, ['ನಾನೂರು', 'ನಾನ್ನೂರು', 'ನಾಲ್ನೂರು']],
  [500, ['ಐನೂರು']],
  [600, ['ಆರುನೂರು', 'ಆರ್ನೂರು']],
  [700, ['ಏಳುನೂರು', 'ಏಳ್ನೂರು']],
  [800, ['ಎಂಟುನೂರು', 'ಎಂಟ್ನೂರು']],
  [900, ['ಒಂಬೈನೂರು', 'ಒಂಬತ್ತುನೂರು']],
];

function kannadaHundreds(): Array<[number, string[]]> {
  const rows: Array<[number, string[]]> = [];
  for (const [value, words] of [[100, ['ನೂರು']] as [number, string[]], ...KANNADA_HUNDREDS]) {
    const forms = words.flatMap((w) => [w, dropU(w), `${dropU(w)}್`]);
    // Hundreds are words of their own; "ನೂರು" itself is the multiplier below.
    if (value !== 100) rows.push([value, forms]);
    // "ಮುನ್ನೂರೈವತ್ತು": 350 in one word, the way prices are said.
    rows.push([value + 50, words.map((w) => `${dropU(w)}ೈವತ್ತು`)]);
  }
  return rows;
}

/** Marathi hundreds are one word each too: तीनशे (300), साडेतीनशे (350). */
const MARATHI_HUNDRED_COUNTS = ['एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ'];
function marathiHundreds(): Array<[number, string[]]> {
  const rows: Array<[number, string[]]> = MARATHI_HUNDRED_COUNTS.map((count, i) => [(i + 1) * 100, [`${count}शे`]]);
  rows.push([150, ['दीडशे']], [250, ['अडीचशे']], [125, ['सव्वाशे']]);
  MARATHI_HUNDRED_COUNTS.slice(2).forEach((count, i) => rows.push([(i + 3) * 100 + 50, [`साडे${count}शे`]]));
  return rows;
}

export const SPELT_NUMBERS: {
  small: Array<[number, string[]]>;
  hundreds: Array<[number, string[]]>;
  mult: Array<[number, string[]]>;
  fracPrefix: Array<[number, string[]]>;
  fracWhole: Array<[number, string[]]>;
} = {
  small: [...MARATHI_0_99.map((word, n): [number, string[]] => [n, [word]]), ...kannada0to99()],
  hundreds: [...marathiHundreds(), ...kannadaHundreds()],
  mult: [
    [100, ['शंभर', 'ನೂರು', 'ನೂರ', 'ನೂರ್']],
    [1000, ['ಸಾವಿರ', 'ಸಾವಿರದ']],
    [100000, ['ಲಕ್ಷ', 'ಲಕ್ಷದ']],
  ],
  fracPrefix: [[-0.25, ['पावणे']]],
  fracWhole: [
    [1.5, ['दीड', 'ಒಂದೂವರೆ', 'ಒಂದುವರೆ']],
    [2.5, ['अडीच', 'ಎರಡೂವರೆ', 'ಎರಡುವರೆ']],
    // Marathi joins "saade" to the count: साडेतीन हजार = 3500. Kannada adds "-ವರೆ": ಮೂರೂವರೆ ಸಾವಿರ.
    ...MARATHI_HUNDRED_COUNTS.slice(2).map((count, i): [number, string[]] => [i + 3.5, [`साडे${count}`]]),
    [3.5, ['ಮೂರೂವರೆ', 'ಮೂರುವರೆ']],
    [4.5, ['ನಾಲ್ಕೂವರೆ', 'ನಾಲ್ಕುವರೆ']],
    [5.5, ['ಐದೂವರೆ', 'ಐದುವರೆ']],
  ],
};
