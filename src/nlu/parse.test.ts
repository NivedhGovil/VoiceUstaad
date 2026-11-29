import { describe, expect, it } from 'vitest';
import { buildLexicon } from './lexindex';
import { fold, tokenize } from './normalize';
import { readNumber } from './numbers';
import { parse } from './parse';
import { transliterate } from './translit';

const lex = buildLexicon('appliance', []);
const p = (text: string) => parse(text, lex);
const num = (text: string) => readNumber(tokenize(text), 0)?.value;

describe('transliteration and folding', () => {
  it('reads Devanagari the way Hinglish is spelt', () => {
    expect(transliterate('गरम')).toBe('garam');
    expect(transliterate('बदला')).toBe('badlaa');
    expect(transliterate('निकला')).toBe('niklaa');
    expect(transliterate('मतलब')).toBe('matlab');
    expect(transliterate('लगभग')).toBe('lagbhag');
  });
  it('folds accent and spelling variants together', () => {
    expect(fold('phuse')).toBe(fold('fuse'));
    expect(fold('woltage')).toBe(fold('voltage'));
    expect(fold('theek')).toBe(fold('thik'));
    expect(fold('ghoom')).toBe(fold('ghum'));
    expect(fold('awaaz')).toBe(fold('awaj'));
    expect(fold('megnetron')).not.toBe(fold('magnetron'));
  });
});

describe('number words', () => {
  it.each([
    ['350', 350], ['teen sau pachaas', 350], ['saade teen sau', 350], ['dhai sau', 250],
    ['ek hazaar aath sau', 1800], ['atharah sau', 1800], ['three hundred and fifty', 350],
    ['three fifty', 350], ['twenty five hundred', 2500], ['do hazaar', 2000], ['sau', 100],
    ['तीन सौ पचास', 350], ['साढ़े तीन सौ', 350], ['paune do sau', 175], ['3k', 3000],
    ['ek lakh bees hazaar', 120000], ['pandrah sau pachaas', 1550],
  ])('%s → %d', (text, value) => {
    expect(num(text as string)).toBe(value);
  });
});

describe('scripted lines', () => {
  it('step 1: the LG microwave question', () => {
    const r = p('LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    expect(r.machine).toBe('microwave');
    expect(r.brand).toBe('lg');
    expect(r.symptoms).toEqual(['light_on', 'plate_rotating', 'not_heating']);
    expect(r.fix).toBeUndefined();
    expect(r.amount).toBeUndefined();
    expect(r.unsure).toBeUndefined();
  });
  it('step 1 without any punctuation, as speech recognition returns it', () => {
    const r = p('LG solo microwave mein light chalu hai plate ghoom rahi hai lekin garam nahi ho raha');
    expect(r.symptoms).toEqual(['light_on', 'plate_rotating', 'not_heating']);
  });
  it('step 1 in Devanagari, as Hindi speech recognition returns it', () => {
    const r = p('एलजी सोलो माइक्रोवेव में लाइट चालू है प्लेट घूम रही है लेकिन गरम नहीं हो रहा');
    expect(r.machine).toBe('microwave');
    expect(r.brand).toBe('lg');
    expect(r.symptoms).toEqual(['light_on', 'plate_rotating', 'not_heating']);
  });
  it('step 3: Diode theek hai', () => {
    const r = p('Diode theek hai.');
    expect(r.partStatus).toEqual([{ part: 'hv_diode', ok: true }]);
    expect(r.symptoms).toEqual([]);
  });
  it('step 4: no symptom named', () => {
    const r = p('Microwave nahi chal raha');
    expect(r.machine).toBe('microwave');
    expect(r.symptoms).toEqual([]);
  });
  it('step 5: the job line', () => {
    const r = p('LG microwave, heating issue, HV diode badla, 350 rupaye.');
    expect(r.machine).toBe('microwave');
    expect(r.brand).toBe('lg');
    expect(r.symptoms).toEqual(['not_heating']);
    expect(r.fix).toEqual({ action: 'replace', part: 'hv_diode', key: 'replace:hv_diode' });
    expect(r.amount).toBe(350);
  });
  it('the English job line from the concept note', () => {
    const r = p('LG microwave, heating issue, replaced HV diode, ₹350.');
    expect(r.fix?.key).toBe('replace:hv_diode');
    expect(r.amount).toBe(350);
    expect(r.symptoms).toEqual(['not_heating']);
  });
  it('sparking', () => {
    const r = p('IFB microwave mein sparking');
    expect(r).toMatchObject({ machine: 'microwave', brand: 'ifb', symptoms: ['sparking'] });
  });
  it('the Ustaad answer is advice, not a finished job', () => {
    const r = p('Mica sheet jal gayi hogi, badal do');
    expect(r.fix).toBeUndefined();
    expect(r.advice).toEqual({ action: 'replace', part: 'mica_sheet', key: 'replace:mica_sheet' });
    expect(r.partStatus).toEqual([{ part: 'mica_sheet', ok: false }]);
  });
  it('a tip is not a fix', () => {
    const r = p('HV fuse bhi check karna');
    expect(r.fix).toBeUndefined();
    expect(r.advice).toBeUndefined();
    expect(r.parts).toEqual(['hv_fuse']);
  });
});

describe('mixed languages are one symptom', () => {
  it.each([
    'garam nathi thatu', 'garam nahi ho raha', 'not heating', 'गरम नहीं हो रहा', 'ગરમ નથી થતું',
    'heating nahi ho rahi', 'heating problem hai', "it doesn't heat", 'garam nahin hota',
  ])('%s', (text) => {
    expect(p(`LG microwave ${text}`).symptoms).toEqual(['not_heating']);
  });
  it('a negation is caught before the keyword', () => {
    expect(p('microwave garam ho raha hai').symptoms).toEqual([]);
    expect(p('light nahi jal rahi').symptoms).toEqual(['light_off']);
    expect(p('light chalu hai').symptoms).toEqual(['light_on']);
    expect(p('light chalu nahi ho rahi').symptoms).toEqual(['light_off']);
    expect(p('plate nahi ghoom rahi').symptoms).toEqual(['plate_not_rotating']);
    expect(p('display band hai').symptoms).toEqual(['display_off']);
    expect(p('AC thanda nahi kar raha').symptoms).toEqual(['not_cooling']);
    expect(p('fridge chalu nahi ho raha').symptoms).toEqual(['no_power']);
    expect(p('washing machine ka paani nahi nikal raha').symptoms).toEqual(['not_draining']);
    expect(p('RO mein paani kam aa raha hai').symptoms).toEqual(['low_flow']);
    expect(p('RO mein paani nahi aa raha').symptoms).toEqual(['no_water']);
    expect(p('TV mein awaaz nahi aa rahi').symptoms).toEqual(['no_sound']);
    expect(p('fan dheere chal raha hai').symptoms).toEqual(['slow_speed']);
    expect(p('geyser ka paani garam nahi ho raha').symptoms).toEqual(['not_heating']);
  });
});

describe('accents and mispronunciations', () => {
  it('knows the built-in mispronunciations', () => {
    expect(p('phuse ud gaya').parts).toEqual(['fuse']);
    expect(p('high woltage diode badla').fix?.key).toBe('replace:hv_diode');
    expect(p('kapasitor badla').fix?.key).toBe('replace:capacitor');
    expect(p('kampressor kharab hai').partStatus).toEqual([{ part: 'compressor', ok: false }]);
  });
  it('is unsure about megnetron', () => {
    const r = p('Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye');
    expect(r.unsure).toEqual({ said: 'megnetron', target: { kind: 'part', id: 'magnetron' } });
  });
  it('does not second-guess ordinary speech', () => {
    for (const line of [
      'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.',
      'customer ke kitchen mein fridge bilkul thanda nahi kar raha',
      'Mica sheet jal gayi hogi, badal do', 'HV fuse bhi check karna', 'Microwave nahi chal raha',
    ]) {
      expect(p(line).unsure, line).toBeUndefined();
    }
  });
});

describe('yes / no', () => {
  it('only yes is yes', () => {
    for (const t of ['yes', 'Yes.', 'YES', 'यस', 'yes yes', 'yes ji']) expect(p(t).yes, t).toBe(true);
    for (const t of ['haan', 'hmm', 'ok', 'theek hai', 'ha', 'हाँ', 'ji', 'bilkul', 'sahi hai']) {
      expect(p(t).yes, t).toBe(false);
      expect(p(t).soft, t).toBe(true);
    }
  });
  it('only no is no', () => {
    for (const t of ['no', 'No.', 'नो']) expect(p(t).no, t).toBe(true);
    for (const t of ['nahi', 'na', 'नहीं']) {
      expect(p(t).no, t).toBe(false);
      expect(p(t).soft, t).toBe(true);
    }
  });
  it('reads a leading yes with a tip', () => {
    const r = p('Yes, HV fuse bhi check karna');
    expect(r.leading).toBe('yes');
    expect(r.rest).toBe('HV fuse bhi check karna');
    expect(r.yes).toBe(false);
  });
});

describe('teaching a word', () => {
  it('Naya shabd: pankho matlab fan', () => {
    const r = p('Naya shabd: pankho matlab fan');
    expect(r.newWord).toEqual({ phrase: 'pankho', target: { kind: 'machine', id: 'fan' }, targetText: 'fan', known: false });
  });
  it('uses a learned word afterwards', () => {
    const taught = buildLexicon('appliance', [
      { id: 'w1', phrase: 'pankho', key: 'panko', target: { kind: 'machine', id: 'fan' }, origin: 'taught', addedBy: 'u', addedAt: 0 },
    ]);
    expect(parse('pankho dheere chal raha hai', taught).machine).toBe('fan');
  });
});

describe('words the list already knows keep their meaning', () => {
  it('flags a built-in word, a filler word and a number word', () => {
    expect(p('Naya shabd: diode matlab magnetron').newWord?.known).toBe(true);
    expect(p('Naya shabd: wala matlab fan').newWord?.known).toBe(true);
    expect(p('Naya shabd: pachaas matlab fan').newWord?.known).toBe(true);
    expect(p('Naya shabd: garam matlab fan').newWord?.known).toBe(true);
  });
});

describe('the machine decides what a word means', () => {
  it('"stays cold" is not heating on a microwave, and nothing on an AC', () => {
    expect(p('LG microwave ka khana thanda hi rehta hai').symptoms).toEqual(['not_heating']);
    expect(p("Customer's LG microwave turns on and the plate spins but the food stays cold").symptoms).toEqual(['plate_rotating', 'not_heating']);
    expect(p('geyser ka paani thanda aa raha hai').symptoms).toEqual(['not_heating']);
    expect(p('AC thanda kar raha hai').symptoms).toEqual([]);
    // With no machine in the line, the one under discussion is used.
    expect(parse('thanda hi rehta hai', lex, { machineHint: 'microwave' }).symptoms).toEqual(['not_heating']);
    expect(parse('thanda hi rehta hai', lex).symptoms).toEqual([]);
  });
});

describe('amounts and warranty', () => {
  it('a free job is zero rupees, said outright', () => {
    expect(p('gas bhari, free mein').amount).toBe(0);
    expect(p('HV diode badla, 0 rupaye').amount).toBe(0);
    expect(p('HV diode badla, muft').amount).toBe(0);
    expect(p('HV diode badla').amount).toBeUndefined();
  });
  it('reads amounts however they are said', () => {
    expect(p('HV diode badla teen sau pachaas rupaye').amount).toBe(350);
    expect(p('HV diode badla, bill 350').amount).toBe(350);
    expect(p('HV diode badla 350').amount).toBe(350);
    expect(p('capacitor badal do, 350 rupaye').amount).toBe(350);
    expect(p('LG microwave, heating issue, HV diode badla, 3500 rupaye').amount).toBe(3500);
    expect(p('HV diode badla ₹3,500').amount).toBe(3500);
  });
  it('does not mistake other numbers for money', () => {
    expect(p('1.5 ton AC thanda nahi kar raha').amount).toBeUndefined();
    expect(p('LG microwave garam nahi ho raha').amount).toBeUndefined();
  });
  it('reads a warranty only when the word is said', () => {
    const r = p('HV diode badla, 350 rupaye, 3 mahine ki warranty');
    expect(r.amount).toBe(350);
    expect(r.warrantyMonths).toBe(3);
    expect(p('2 saal purana fridge thanda nahi kar raha').warrantyMonths).toBeUndefined();
  });
});

describe('"it worked", "it did not", "send it on"', () => {
  it.each(['kaam ban gaya', 'ho gaya', 'theek ho gaya', 'chalu ho gaya', 'start ho gaya', 'chal gaya', 'it worked', 'solved', 'काम बन गया', 'चालू हो गया', 'ચાલુ થઈ ગયું'])(
    '"%s" says it worked',
    (line) => {
      expect(p(line)).toMatchObject({ worked: true, bare: true, negated: false });
    },
  );
  it.each(['nahi bana', 'kaam nahi bana', 'theek nahi hua', 'chalu nahi hua', 'abhi bhi nahi chal raha', 'samajh nahi aaya', 'nahi ho gaya', 'काम नहीं बना'])(
    '"%s" says it did not, and names nothing',
    (line) => {
      expect(p(line)).toMatchObject({ worked: false, bare: true, negated: true });
    },
  );
  it('"ho gaya" after a fault or a part is not "it worked"', () => {
    for (const line of ['band ho gaya', 'kharab ho gaya', 'microwave garam ho gaya', 'fuse ud gaya, ho gaya', 'HV diode badla, ho gaya, 350 rupaye']) {
      expect(p(line).worked, line).toBe(false);
    }
  });
  it('these phrases take nothing away from a symptom or a job', () => {
    // "Chalu ho gayi" is still "the light is on".
    expect(p('LG microwave mein light chalu ho gayi par garam nahi ho raha').symptoms).toEqual(['light_on', 'not_heating']);
    expect(p('microwave band ho gaya').symptoms).toEqual(['no_power']);
    // "Fixed" still starts a job.
    expect(p('microwave fixed it').doneAction).toBe('repair');
    expect(p('HV diode badla, kaam ho gaya, 350 rupaye')).toMatchObject({ fix: { action: 'replace', part: 'hv_diode' }, amount: 350 });
  });
  it('"bhej do" and "Ustaad se poochho" ask for the Ustaad; neither is a yes', () => {
    for (const line of ['bhej do', 'Rameshbhai ko bhejo', 'ustaad se poochho', 'send to ustaad', 'उस्ताद से पूछो']) {
      expect(p(line), line).toMatchObject({ toUstaad: true, yes: false });
    }
    expect(p('abhi mat bhejo')).toMatchObject({ toUstaad: true, negated: true });
  });
});
