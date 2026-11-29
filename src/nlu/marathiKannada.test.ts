import { describe, expect, it } from 'vitest';
import { buildLexicon } from './lexindex';
import { foldKey, tokenize } from './normalize';
import { readNumber } from './numbers';
import { parse } from './parse';
import { transliterate } from './translit';

/**
 * Marathi and Kannada as Sarvam speech-to-text returns them: native script,
 * code-mixed with English technical words, sometimes typed in Roman letters.
 */

const lex = buildLexicon('appliance', []);
const p = (text: string) => parse(text, lex);
const job = (text: string) => parse(text, lex, { allowBareAmount: true });
const num = (text: string) => readNumber(tokenize(text), 0)?.value;

describe('Kannada script', () => {
  it('is transliterated with its vowels kept', () => {
    expect(transliterate('ಇಲ್ಲ')).toBe('illa');
    expect(transliterate('ಬಿಸಿ')).toBe('bisi');
    expect(transliterate('ಮೈಕ್ರೋವೇವ್')).toBe('maikrovev');
    expect(transliterate('ಬದಲಾಯಿಸಿದೆ')).toBe('badalaayiside');
    // A joiner inside a word (ಎಲ್‌ಜಿ) does not split it.
    expect(transliterate('ಎಲ್‌ಜಿ')).toBe('elji');
  });
  it('folds to the same key as the Hindi and Roman spellings', () => {
    expect(foldKey('ಮೈಕ್ರೋವೇವ್')).toBe(foldKey('माइक्रोवेव'));
    expect(foldKey('ಟಿವಿ')).toBe(foldKey('टीवी'));
    expect(foldKey('ಡಯೋಡ್')).toBe(foldKey('dayod'));
    expect(foldKey('ಇಲ್ಲ')).toBe(foldKey('illa'));
  });
  it('reads Kannada digits', () => {
    expect(p('HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, ೩೫೦ ರೂಪಾಯಿ').amount).toBe(350);
  });
  it('leaves Devanagari and Gujarati as they were', () => {
    expect(transliterate('गरम')).toBe('garam');
    expect(transliterate('बदला')).toBe('badlaa');
    expect(transliterate('ગરમ')).toBe('garam');
  });
});

describe('Marathi lines', () => {
  it.each([
    ['LG मायक्रोवेव्ह गरम होत नाही', { machine: 'microwave', brand: 'lg', symptoms: ['not_heating'] }],
    [
      'LG सोलो मायक्रोवेव्हमध्ये लाईट चालू आहे, प्लेट फिरत आहे, पण गरम होत नाही.',
      { machine: 'microwave', brand: 'lg', symptoms: ['light_on', 'plate_rotating', 'not_heating'] },
    ],
    ['लाईट चालू आहे पण गरम होत नाही', { symptoms: ['light_on', 'not_heating'] }],
    ['IFB मायक्रोवेव्हमध्ये स्पार्किंग होत आहे', { machine: 'microwave', brand: 'ifb', symptoms: ['sparking'] }],
    ['मायक्रोवेव्हची प्लेट फिरत नाही', { machine: 'microwave', symptoms: ['plate_not_rotating'] }],
    ['डिस्प्ले बंद आहे', { symptoms: ['display_off'] }],
    ['फ्रिज थंड होत नाही', { machine: 'fridge', symptoms: ['not_cooling'] }],
    ['एसी थंड करत नाही', { machine: 'ac', symptoms: ['not_cooling'] }],
    ['वॉशिंग मशीनचं पाणी निघत नाही', { machine: 'washing_machine', symptoms: ['not_draining'] }],
    ['वॉशिंग मशीनमधून पाणी बाहेर जात नाही', { machine: 'washing_machine', symptoms: ['not_draining'] }],
    ['टीव्हीमध्ये आवाज येत नाही', { machine: 'tv', symptoms: ['no_sound'] }],
    ['आरओ मध्ये पाणी कमी येत आहे', { machine: 'ro', symptoms: ['low_flow'] }],
    ['मिक्सरमधून जळण्याचा वास येतोय', { machine: 'mixer', symptoms: ['burning_smell'] }],
    ['फॅन हळू चालतो', { machine: 'fan', symptoms: ['slow_speed'] }],
    ['गिझर गरम होत नाही', { machine: 'geyser', symptoms: ['not_heating'] }],
    ['फ्रिजमध्ये बर्फ जमा होत आहे', { machine: 'fridge', symptoms: ['ice_forming'] }],
  ])('"%s"', (line, expected) => {
    expect(p(line)).toMatchObject(expected);
  });

  it('"होत" (happening) is never "hot"', () => {
    // Read as "hot", the negation would land on heat: "the fan does not heat".
    expect(p('फॅन चालू होत नाही')).toMatchObject({ machine: 'fan', symptoms: ['no_power'] });
    expect(p('मायक्रोवेव्हमध्ये प्रॉब्लेम होत आहे').symptoms).toEqual([]);
    expect(p('आवाज कमी होत आहे').symptoms).toEqual(['noise']);
    // Hinglish "hot nahi" still means "not hot".
    expect(p('LG microwave hot nahi ho raha').symptoms).toEqual(['not_heating']);
  });

  it('"झाला" (it happened) is not "jala" (burnt), and "करा" (do it) is not "khara" (salty)', () => {
    expect(p('मायक्रोवेव्ह बंद झाला').symptoms).toEqual(['no_power']);
    expect(p('कॉम्प्रेसर खराब झाला').partStatus).toEqual([{ part: 'compressor', ok: false }]);
    expect(p('पाणी चेक करा').symptoms).toEqual([]);
    expect(p('काम झालं')).toMatchObject({ worked: true, bare: true });
  });

  it('reads a finished job, advice and how a part is', () => {
    expect(p('HV डायोड बदलला, 350 रुपये')).toMatchObject({ fix: { action: 'replace', part: 'hv_diode' }, amount: 350 });
    expect(p('LG मायक्रोवेव्ह, हीटिंगचा प्रॉब्लेम, HV डायोड बदलला, 350 रुपये.')).toMatchObject({
      machine: 'microwave', brand: 'lg', symptoms: ['not_heating'], fix: { key: 'replace:hv_diode' }, amount: 350,
    });
    expect(p('फॅनचा कॅपॅसिटर बदलून टाकला')).toMatchObject({ machine: 'fan', fix: { key: 'replace:capacitor' } });
    expect(p('मोटार नवीन बसवली')).toMatchObject({ fix: { key: 'replace:motor' } });
    expect(p('डायोड ठीक आहे.').partStatus).toEqual([{ part: 'hv_diode', ok: true }]);
    expect(p('फ्यूज उडाला').partStatus).toEqual([{ part: 'fuse', ok: false }]);
    const advice = p('मायका शीट जळली असेल, बदलून टाका');
    expect(advice.fix).toBeUndefined();
    expect(advice.advice?.key).toBe('replace:mica_sheet');
    expect(advice.partStatus).toEqual([{ part: 'mica_sheet', ok: false }]);
    const tip = p('HV फ्यूज पण चेक करा');
    expect(tip.parts).toEqual(['hv_fuse']);
    expect(tip.fix ?? tip.advice).toBeUndefined();
    expect(p('कॅपॅसिटर बदलला 450 रुपये, तीन महिन्यांची वॉरंटी')).toMatchObject({ fix: { key: 'replace:capacitor' }, amount: 450, warrantyMonths: 3 });
  });

  it('reads romanised Marathi', () => {
    expect(p('HV diode badalla, 350 rupaye')).toMatchObject({ fix: { key: 'replace:hv_diode' }, amount: 350 });
  });
});

describe('Kannada lines', () => {
  it.each([
    ['LG ಮೈಕ್ರೋವೇವ್ ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ', { machine: 'microwave', brand: 'lg', symptoms: ['not_heating'] }],
    ['ವಾಷಿಂಗ್ ಮೆಷಿನ್ ಡ್ರಮ್ ತಿರುಗುತ್ತಿಲ್ಲ', { machine: 'washing_machine', symptoms: ['not_spinning'] }],
    [
      'LG ಸೋಲೋ ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ ಲೈಟ್ ಆನ್ ಆಗಿದೆ, ಪ್ಲೇಟ್ ತಿರುಗುತ್ತಿದೆ, ಆದರೆ ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ.',
      { machine: 'microwave', brand: 'lg', symptoms: ['light_on', 'plate_rotating', 'not_heating'] },
    ],
    ['ಪ್ಲೇಟ್ ತಿರುಗುತ್ತಿಲ್ಲ', { symptoms: ['plate_not_rotating'] }],
    ['ಫ್ಯಾನ್ ತಿರುಗುತ್ತಿಲ್ಲ', { machine: 'fan', symptoms: ['not_rotating'] }],
    ['ಫ್ಯಾನ್ ನಿಧಾನವಾಗಿ ತಿರುಗುತ್ತಿದೆ', { machine: 'fan', symptoms: ['slow_speed'] }],
    ['ಸ್ಯಾಮ್‌ಸಂಗ್ ಫ್ರಿಜ್ ತಣ್ಣಗಾಗ್ತಿಲ್ಲ', { machine: 'fridge', brand: 'samsung', symptoms: ['not_cooling'] }],
    ['ಎಸಿ ಕೂಲಿಂಗ್ ಆಗುತ್ತಿಲ್ಲ', { machine: 'ac', symptoms: ['not_cooling'] }],
    ['ವಾಷಿಂಗ್ ಮೆಷಿನ್‌ನಲ್ಲಿ ನೀರು ಹೋಗುತ್ತಿಲ್ಲ', { machine: 'washing_machine', symptoms: ['not_draining'] }],
    // "ನಲ್ಲಿ" (in) said apart is not the Hindi "naali" (drain pipe).
    ['ಆರ್‌ಓ ನಲ್ಲಿ ನೀರು ಬರ್ತಿಲ್ಲ', { machine: 'ro', symptoms: ['no_water'], parts: [] }],
    ['ಟಿವಿಯಲ್ಲಿ ಸೌಂಡ್ ಬರ್ತಿಲ್ಲ', { machine: 'tv', symptoms: ['no_sound'] }],
    ['ಗೀಸರ್ ಬಿಸಿ ಆಗ್ತಿಲ್ಲ', { machine: 'geyser', symptoms: ['not_heating'] }],
    ['ಫ್ರಿಜ್‌ನಿಂದ ನೀರು ಸೋರುತ್ತಿದೆ', { machine: 'fridge', symptoms: ['water_leak'] }],
    ['ಫ್ರಿಜ್ಜಿನಲ್ಲಿ ಐಸ್ ಜಾಸ್ತಿ ಆಗಿದೆ', { machine: 'fridge', symptoms: ['ice_forming'] }],
    ['ಮಿಕ್ಸಿಯಿಂದ ಸುಟ್ಟ ವಾಸನೆ ಬರುತ್ತಿದೆ', { machine: 'mixer', symptoms: ['burning_smell'] }],
    ['ಮೈಕ್ರೋವೇವ್ ಪೂರ್ತಿ ಬಂದ್ ಆಗಿದೆ', { machine: 'microwave', symptoms: ['no_power'] }],
    ['ಡಿಸ್ಪ್ಲೇ ಆಫ್ ಆಗಿದೆ', { symptoms: ['display_off'] }],
    ['IFB ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ ಸ್ಪಾರ್ಕಿಂಗ್ ಆಗುತ್ತಿದೆ', { machine: 'microwave', brand: 'ifb', symptoms: ['sparking'] }],
    // Code-mixed: English words in Roman letters, Kannada verbs in Kannada script.
    ['LG microwave ಬಿಸಿ ಆಗುತ್ತಿಲ್ಲ', { machine: 'microwave', brand: 'lg', symptoms: ['not_heating'] }],
    ['washing machine drum ತಿರುಗ್ತಿಲ್ಲ', { machine: 'washing_machine', symptoms: ['not_spinning'] }],
    // Romanised Kannada.
    ['LG microwave bisi aagtilla', { machine: 'microwave', brand: 'lg', symptoms: ['not_heating'] }],
    ['washing machine drum tirugtilla', { machine: 'washing_machine', symptoms: ['not_spinning'] }],
  ])('"%s"', (line, expected) => {
    expect(p(line)).toMatchObject(expected);
  });

  it('a vague "not working" names no fault', () => {
    expect(p('ಮೈಕ್ರೋವೇವ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ')).toMatchObject({ machine: 'microwave', symptoms: [] });
  });

  it('reads a finished job, advice and how a part is', () => {
    expect(p('HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, 350 ರೂಪಾಯಿ')).toMatchObject({ fix: { action: 'replace', part: 'hv_diode' }, amount: 350 });
    expect(p('HV diode ಬದಲಿಸಿದೆ 350 ರೂ')).toMatchObject({ fix: { key: 'replace:hv_diode' }, amount: 350 });
    expect(p('hv diode badalaayiside 350 rupayi')).toMatchObject({ fix: { key: 'replace:hv_diode' }, amount: 350 });
    expect(p('ಡಯೋಡನ್ನು ಬದಲಾಯಿಸಿದೆ').fix?.key).toBe('replace:hv_diode');
    expect(p('ಕೆಪಾಸಿಟರ್ ಹಾಕಿದೆ')).toMatchObject({ fix: { key: 'replace:capacitor' } });
    expect(p('ಡಯೋಡ್ ಸರಿ ಇದೆ.').partStatus).toEqual([{ part: 'hv_diode', ok: true }]);
    expect(p('ಕಂಪ್ರೆಸರ್ ಕೆಟ್ಟಿದೆ').partStatus).toEqual([{ part: 'compressor', ok: false }]);
    expect(p('ಫ್ಯೂಸ್ ಹಾರಿದೆ').partStatus).toEqual([{ part: 'fuse', ok: false }]);
    const advice = p('ಮೈಕಾ ಶೀಟ್ ಸುಟ್ಟು ಹೋಗಿರಬಹುದು, ಬದಲಾಯಿಸಿ');
    expect(advice.fix).toBeUndefined();
    expect(advice.advice?.key).toBe('replace:mica_sheet');
    expect(advice.partStatus).toEqual([{ part: 'mica_sheet', ok: false }]);
    const tip = p('HV ಫ್ಯೂಸ್ ಕೂಡ ಚೆಕ್ ಮಾಡಿ');
    expect(tip.parts).toEqual(['hv_fuse']);
    expect(tip.fix ?? tip.advice).toBeUndefined();
    expect(p('HV ಡಯೋಡ್ ಬದಲಿಸಿದೆ 350 ರೂ, ಮೂರು ತಿಂಗಳ ವಾರಂಟಿ')).toMatchObject({ amount: 350, warrantyMonths: 3 });
    expect(p('ಸರ್ವೀಸ್ ಮಾಡಿದೆ').fix?.key).toBe('clean:service');
  });
});

describe('yes, no and cancel in Marathi and Kannada', () => {
  it('only "yes" saves; "होय" and "ಹೌದು" are asked again', () => {
    for (const t of ['होय', 'ಹೌದು', 'ಸರಿ', 'ಚೆನ್ನಾಗಿದೆ', 'ठीक आहे', 'बरोबर आहे', 'ಸರಿ ಇದೆ', 'चालेल']) {
      expect(p(t), t).toMatchObject({ yes: false, soft: true });
    }
    for (const t of ['नाही', 'ಇಲ್ಲ', 'ಬೇಡ', 'नको']) {
      expect(p(t), t).toMatchObject({ no: false, soft: true, negated: true });
    }
    expect(p('Yes').yes).toBe(true);
    expect(p('No').no).toBe(true);
  });
  it('cancel and next', () => {
    for (const t of ['राहू द्या', 'सोडून द्या', 'ಬಿಡಿ', 'ಬೇಡ ಬಿಡಿ', 'ಕ್ಯಾನ್ಸಲ್', 'कॅन्सल']) expect(p(t).cancel, t).toBe(true);
    for (const t of ['पुढे', 'ಮುಂದೆ']) expect(p(t).next, t).toBe(true);
  });
  it('answers to "machine, part or amount?"', () => {
    expect(p('पैसे').field).toBe('amount');
    expect(p('ಹಣ').field).toBe('amount');
    expect(p('पार्ट').field).toBe('part');
    expect(p('ಪಾರ್ಟ್').field).toBe('part');
    expect(p('ಮೆಷಿನ್').field).toBe('machine');
  });
  it('teaches a word', () => {
    for (const t of ['नवीन शब्द: pankho म्हणजे fan', 'ಹೊಸ ಪದ: pankho ಅಂದರೆ fan']) {
      expect(p(t).newWord, t).toMatchObject({ phrase: 'pankho', target: { kind: 'machine', id: 'fan' } });
    }
  });
});

describe('amounts in Marathi and Kannada words', () => {
  it.each([
    ['तीनशे पन्नास', 350], ['साडेतीनशे', 350], ['साडेतीन हजार', 3500], ['साडे तीन हजार', 3500],
    ['दोन हजार पाचशे', 2500], ['अडीच हजार', 2500], ['दीडशे', 150], ['शंभर', 100], ['पन्नास', 50],
    ['एक हजार आठशे', 1800], ['सव्वाशे', 125],
    ['ಮುನ್ನೂರ ಐವತ್ತು', 350], ['ಮುನ್ನೂರೈವತ್ತು', 350], ['ಮುನ್ನೂರು', 300], ['ನೂರ ಐವತ್ತು', 150],
    ['ಮೂರು ಸಾವಿರದ ಐನೂರು', 3500], ['ಎರಡು ಸಾವಿರ', 2000], ['ಎರಡು ಸಾವಿರದ ನಾನೂರು', 2400], ['ಮೂರೂವರೆ ಸಾವಿರ', 3500],
    ['ಇಪ್ಪತ್ತೈದು', 25], ['ಐವತ್ತು', 50], ['ಸಾವಿರ', 1000],
  ])('%s → %d', (text, value) => {
    expect(num(text as string)).toBe(value);
  });

  it('reads the bill in a job line', () => {
    expect(job('HV डायोड बदलला, तीनशे पन्नास रुपये').amount).toBe(350);
    expect(job('HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, ಮುನ್ನೂರ ಐವತ್ತು ರೂಪಾಯಿ').amount).toBe(350);
    expect(job('ಮೂರು ಸಾವಿರದ ಐನೂರು ರೂಪಾಯಿ').bareNumber).toBe(3500);
    expect(job('दोन हजार पाचशे').bareNumber).toBe(2500);
    expect(job('HV डायोड बदलला, फुकट').amount).toBe(0);
    expect(job('HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, ಉಚಿತ').amount).toBe(0);
  });

  it('number words never turn ordinary words into numbers', () => {
    // Kannada ಹತ್ತು (ten) folds like the Gujarati "hatu" (was).
    expect(p('microwave garam hatu').numbers).toEqual([]);
    // Kannada "ಕೂಡ" (also) is said in every other line; it is no number.
    expect(p('HV ಫ್ಯೂಸ್ ಕೂಡ ಚೆಕ್ ಮಾಡಿ').numbers).toEqual([]);
  });
});

describe('Marathi and Kannada words do not change Hindi, Gujarati or English', () => {
  it('"saari" (all) is not the Kannada "sari" (fine)', () => {
    expect(p('saari wiring check ki').partStatus).toEqual([]);
  });
  it('"galti" (mistake) and "shak" (doubt) are not a leak or a shock', () => {
    expect(p('meri galti thi, fridge thanda kar raha hai').symptoms).toEqual([]);
    expect(p('गलती हो गई').symptoms).toEqual([]);
    expect(p('mujhe shak hai capacitor kharab hai').symptoms).toEqual([]);
  });
  it('Marathi "पाणी गळत आहे" is a leak, while "galat" stays "wrong"', () => {
    expect(p('फ्रिजमधून पाणी गळत आहे')).toMatchObject({ machine: 'fridge', symptoms: ['water_leak'] });
    expect(p('galat hai').saysWrong).toBe(true);
  });
  it('the scripted Hinglish, Hindi and Gujarati lines read as before', () => {
    expect(p('LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.').symptoms).toEqual(['light_on', 'plate_rotating', 'not_heating']);
    expect(p('एलजी सोलो माइक्रोवेव में लाइट चालू है प्लेट घूम रही है लेकिन गरम नहीं हो रहा').symptoms).toEqual(['light_on', 'plate_rotating', 'not_heating']);
    expect(p('LG microwave garam nathi thatu').symptoms).toEqual(['not_heating']);
    expect(p('ગરમ નથી થતું').symptoms).toEqual(['not_heating']);
  });
});
