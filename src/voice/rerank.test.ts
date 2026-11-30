import { describe, expect, it } from 'vitest';
import { buildLexicon } from '../nlu/lexindex';
import { parse } from '../nlu/parse';
import { biasPhrases } from './phrases';
import { expectFrom, pickHeard, type Expect, type HeardContext } from './rerank';

const lex = buildLexicon('appliance', []);
const pick = (alternatives: string[], expect: Expect = 'any', more: Partial<HeardContext> = {}) =>
  alternatives[pickHeard(alternatives, { lex, expect, ...more })];
const p = (text: string) => parse(text, lex);

describe("choosing among the recogniser's guesses", () => {
  it('keeps the guess that says the same thing in words the shop knows', () => {
    expect(pick(['magnet run theek hai', 'magnetron theek hai'])).toBe('magnetron theek hai');
    expect(pick(['algae microwave garam nahin ho raha', 'LG microwave garam nahi ho raha'])).toBe('LG microwave garam nahi ho raha');
    // "HP died" is itself read as the HV diode now (speech often hears HV as HP), so either guess says the same.
    expect(p(pick(['HP died badla 350 rupaye', 'HV diode badla 350 rupaye'])).parts).toEqual(p('HV diode badla 350 rupaye').parts);
    expect(pick(['XY died badla 350 rupaye', 'HV diode badla 350 rupaye'])).toBe('HV diode badla 350 rupaye');
    expect(pick(['आई एफ बी माइक्रोवेव में पार्किंग', 'आई एफ बी माइक्रोवेव में स्पार्किंग'])).toBe('आई एफ बी माइक्रोवेव में स्पार्किंग');
    // At "Kitna paisa liya?": the part of the amount that was heard is kept, and the rest filled in.
    expect(pick(['dinner so pachas', 'teen sau pachaas'], 'amount')).toBe('teen sau pachaas');
  });

  it("leaves the recogniser's first choice alone when it is made of words the app knows", () => {
    expect(pick(['LG microwave garam nahi ho raha', 'LG microwave garam nahin ho raha hai'])).toBe('LG microwave garam nahi ho raha');
    expect(pick(['teen so pachas', 'teen sau pachaas'], 'amount')).toBe('teen so pachas');
    expect(pick(['kal aana', 'kal ana'])).toBe('kal aana');
    expect(pick(['only one'])).toBe('only one');
    expect(pickHeard([], { lex, expect: 'any' })).toBe(0);
  });

  it('never changes an amount for a guess that names a part', () => {
    // A part name scores nothing against an amount that was heard whole.
    expect(pick(['paanch sau', 'pump sau'], 'amount')).toBe('paanch sau');
    expect(pick(['das hazaar', 'gas hazaar'], 'amount')).toBe('das hazaar');
    expect(pick(['teen sau', 'tv sau'], 'amount')).toBe('teen sau');
    expect(pick(['dhai sau', 'diode sau'], 'amount')).toBe('dhai sau');
    expect(pick(['umm paanch sau', 'pump sau'], 'amount')).toBe('umm paanch sau');
    expect(pick(['xyz 350 rupaye', 'LG 3500 rupaye'], 'amount')).toBe('xyz 350 rupaye');
  });

  it('never drops or adds a "nahi"', () => {
    expect(pick(['HV diode nahi badla', 'HV diode badla'])).toBe('HV diode nahi badla');
    expect(pick(['magnetron mat badlo', 'magnetron badlo'])).toBe('magnetron mat badlo');
    expect(pick(['arre yaar HV diode nahi badla', 'HV diode badla'])).toBe('arre yaar HV diode nahi badla');
    expect(pick(['xyz diode badla', 'diode nahi badla'])).toBe('xyz diode badla');
    expect(pick(['xyz microwave garam nahi ho raha', 'LG microwave garam ho raha'])).toBe('xyz microwave garam nahi ho raha');
  });

  it('never adds a part the first guess did not name', () => {
    expect(pick(['diode theek hai', 'diode magnetron theek hai'])).toBe('diode theek hai');
    // "Magnet on" said "on": the app asks "Magnetron bola?" rather than deciding by itself.
    expect(pick(['magnet on', 'magnetron'], 'part')).toBe('magnet on');
  });

  it('guesses that fill the gap differently settle nothing', () => {
    expect(pick(['blah microwave garam nahi ho raha', 'LG microwave garam nahi ho raha', 'IFB microwave garam nahi ho raha'])).toBe(
      'blah microwave garam nahi ho raha',
    );
    // The same reading twice is still one reading.
    expect(pick(['blah microwave garam nahi ho raha', 'LG microwave garam nahi ho raha', 'LG microwave garam nahin ho raha'])).toBe(
      'LG microwave garam nahi ho raha',
    );
  });
});

describe('"yes" is recovered only from a sound-alike that stands alone', () => {
  it('a stray syllable or sound-alike with a plain "yes" behind it is a yes', () => {
    expect(pick(['यश', 'yes', 'यस'], 'yesno')).toBe('yes');
    expect(pick(['s', 'yes'], 'yesno')).toBe('yes');
    expect(pick(['know', 'no'], 'yesno')).toBe('no');
  });

  it('a real word is never turned into "yes" or "no", whatever the other guesses say', () => {
    const real = [
      'ruko', 'roko', 'ye', 'is', 'ek minute', 'wait', 'stop', 'kya bola', 'bhej do', 'ho gaya', 'next', 'kuch aur', 'free', 'haan', 'हां', 'hmm',
      'nahi', 'theek hai', 'ji', 'galat hai', 'wo', 'lo', 'nau', 'now', 'accha', 'yaar', 'Shah',
    ];
    for (const first of real) {
      expect(pick([first, 'yes', 'यस'], 'yesno'), first).toBe(first);
      expect(pick([first, 'roko', 'yes'], 'yesno'), first).toBe(first);
      expect(pick([first, 'no'], 'yesno'), first).toBe(first);
    }
  });

  it('not when more was said with it', () => {
    // The stretch is only part of what was said.
    expect(pick(['यश', 'yes'], 'yesno', { alone: false })).toBe('यश');
    expect(pick(['yash bhai', 'yes bhai'], 'yesno')).toBe('yash bhai');
    expect(pick(['ye capacitor nahi hota isme', 'yes capacitor nahi hota isme'], 'yesno')).toBe('ye capacitor nahi hota isme');
    expect(pick(['s capacitor theek hai', 'yes capacitor theek hai'], 'yesno')).toBe('s capacitor theek hai');
  });

  it('not when it is the name of someone in the shop or of a customer', () => {
    expect(pick(['Yash', 'yes'], 'yesno', { names: new Set(['yash', 'rohan']) })).toBe('Yash');
    expect(pick(['Yash', 'yes'], 'yesno', { names: new Set(['rohan']) })).toBe('yes');
  });

  it('only at a question that wants a yes or a no', () => {
    expect(pick(['यश', 'yes'], 'any')).toBe('यश');
    expect(pick(['s', 'yes'], 'amount')).toBe('s');
    expect(pick(['know', 'no'], 'part')).toBe('know');
  });

  it('a correction or an amount is not turned into a yes', () => {
    expect(pick(['400 rupaye', 'yes'], 'yesno')).toBe('400 rupaye');
    expect(pick(['magnetron', 'yes'], 'yesno')).toBe('magnetron');
    expect(pick(['paisa', 'yes'], 'yesno')).toBe('paisa');
    expect(pick(['rehne do', 'yes'], 'yesno')).toBe('rehne do');
  });

  it('guesses that disagree between yes and no change nothing', () => {
    expect(pick(['yaas', 'yes', 'no'], 'yesno')).toBe('yaas');
    expect(pick(['yaas', 'yes haan theek hai'], 'yesno')).toBe('yaas');
  });

  it('knows which questions want a yes or a no', () => {
    expect(expectFrom(null)).toBe('any');
    expect(expectFrom({ kind: 'review_fix', fixRecordId: 'F-001' })).toBe('yesno');
    expect(expectFrom({ kind: 'tip_window', fixRecordId: 'F-001' })).toBe('any');
    expect(expectFrom({ kind: 'job_missing', draft: { technicianId: 'u', symptoms: [], statement: '', source: 'mic' }, field: 'amount' })).toBe('amount');
  });
});

describe('words a recogniser split, joined or spelt out', () => {
  it.each([
    ['micro wave garam nahi ho raha', 'microwave'],
    ['wash ing machine paani nahi nikal raha', 'washing_machine'],
    ['washingmachine paani nahi nikal raha', 'washing_machine'],
    ['A C thanda nahi kar raha', 'ac'],
    ['R O se paani kam aa raha hai', 'ro'],
  ])('"%s" names the %s', (line, machine) => {
    expect(p(line).machine).toBe(machine);
  });

  it.each([
    ['magnet ron theek hai', 'magnetron'],
    ['magne tron badla', 'magnetron'],
    ['thermo stat kharab hai', 'thermostat'],
    ['com pressor kharab hai', 'compressor'],
    ['doorswitch badla', 'door_switch'],
    ['h v diode badla', 'hv_diode'],
    ['HV died badla', 'hv_diode'],
    ['hv diet badla', 'hv_diode'],
  ])('"%s" names the %s', (line, part) => {
    expect(p(line).parts).toEqual([part]);
  });

  it('spelt-out brands are read as the brand', () => {
    expect(p('L G microwave garam nahi ho raha').brand).toBe('lg');
    expect(p('I F B microwave mein sparking').brand).toBe('ifb');
  });

  it('ordinary neighbours are left alone', () => {
    // "ho" + "se" is not "hose"; "diet" and "died" alone are not a diode.
    expect(p('paani ho se nahi aa raha').parts).toEqual([]);
    expect(p('customer died last year').parts).toEqual([]);
    expect(p('door switch badla').parts).toEqual(['door_switch']);
    // "megnet ron" is still not on any list: it gets the "… bola?" question, not a silent match.
    expect(p('megnet ron badla').parts).toEqual([]);
  });

  it('"wash" is not a smell', () => {
    expect(p('wash nahi ho raha machine mein').symptoms).not.toContain('burning_smell');
  });
});

describe('words offered to the recogniser', () => {
  it('are in the script the microphone language writes, plus Latin names', () => {
    const hindi = biasPhrases({ trade: 'appliance' }, 'hi-IN');
    expect(hindi).toEqual(expect.arrayContaining(['माइक्रोवेव', 'डायोड', 'एलजी', 'LG', 'magnetron', 'yes', 'no']));
    const gujarati = biasPhrases({ trade: 'appliance' }, 'gu-IN');
    expect(gujarati).toEqual(expect.arrayContaining(['માઇક્રોવેવ', 'એલજી', 'LG']));
    const english = biasPhrases({ trade: 'appliance' }, 'en-IN');
    expect(english).toEqual(expect.arrayContaining(['microwave', 'HV diode', 'Samsung']));
    expect(english.some((phrase) => /[ऀ-૿]/.test(phrase))).toBe(false);
  });

  it('include what the shop has taught, and stay a modest list', () => {
    const phrases = biasPhrases({ trade: 'appliance' }, 'hi-IN', [
      { id: 'W-001', phrase: 'megnetron', key: 'megnetron', target: { kind: 'part', id: 'magnetron' }, origin: 'confirmed', addedBy: 'u', addedAt: 0 },
    ]);
    expect(phrases.slice(0, 3)).toEqual(['yes', 'no', 'megnetron']);
    expect(phrases.length).toBeLessThanOrEqual(160);
  });
});
