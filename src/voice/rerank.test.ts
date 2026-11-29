import { describe, expect, it } from 'vitest';
import { buildLexicon } from '../nlu/lexindex';
import { parse } from '../nlu/parse';
import { biasPhrases } from './phrases';
import { expectFrom, pickHeard, type Expect } from './rerank';

const lex = buildLexicon('appliance', []);
const pick = (alternatives: string[], expect: Expect = 'any') => alternatives[pickHeard(alternatives, { lex, expect })];
const p = (text: string) => parse(text, lex);

describe("choosing among the recogniser's guesses", () => {
  it('keeps the guess the shop understands', () => {
    expect(pick(['magnet run theek hai', 'magnetron theek hai'])).toBe('magnetron theek hai');
    expect(pick(['algae microwave garam nahin ho raha', 'LG microwave garam nahi ho raha'])).toBe('LG microwave garam nahi ho raha');
    expect(pick(['HP died badla 350 rupaye', 'HV diode badla 350 rupaye'])).toBe('HV diode badla 350 rupaye');
    expect(pick(['आई एफ बी माइक्रोवेव में पार्किंग', 'आई एफ बी माइक्रोवेव में स्पार्किंग'])).toBe('आई एफ बी माइक्रोवेव में स्पार्किंग');
  });

  it("stays with the recogniser's first choice when nothing is clearly better", () => {
    expect(pick(['LG microwave garam nahi ho raha', 'LG microwave garam nahin ho raha hai'])).toBe('LG microwave garam nahi ho raha');
    expect(pick(['kal aana', 'kal ana'])).toBe('kal aana');
    expect(pick(['only one'])).toBe('only one');
    expect(pickHeard([], { lex, expect: 'any' })).toBe(0);
  });

  it('reads an answer in the light of the question: an amount, a part', () => {
    expect(pick(['dinner so pachas', 'teen sau pachaas'], 'amount')).toBe('teen sau pachaas');
    // Two guesses that both read as ₹350 are the same answer: the first one stays.
    expect(pick(['teen so pachas', 'teen sau pachaas'], 'amount')).toBe('teen so pachas');
    expect(pick(['magnet on', 'magnetron'], 'part')).toBe('magnetron');
  });
});

describe('"yes" is recovered only from noise', () => {
  it('a stray syllable or a name with "yes" behind it is a yes', () => {
    expect(pick(['यश', 'yes', 'यस'], 'yesno')).toBe('yes');
    expect(pick(['s', 'yes'], 'yesno')).toBe('yes');
    expect(pick(['know', 'no'], 'yesno')).toBe('no');
  });

  it('"haan", "hmm", "nahi" and "theek hai" stay what they are, whatever the other guesses say', () => {
    for (const first of ['haan', 'हां', 'hmm', 'nahi', 'theek hai', 'ji', 'galat hai']) {
      expect(pick([first, 'yes', 'यस'], 'yesno'), first).toBe(first);
    }
  });

  it('a correction or an amount is not turned into a yes', () => {
    expect(pick(['400 rupaye', 'yes'], 'yesno')).toBe('400 rupaye');
    expect(pick(['magnetron', 'yes'], 'yesno')).toBe('magnetron');
    expect(pick(['paisa', 'yes'], 'yesno')).toBe('paisa');
    expect(pick(['rehne do', 'yes'], 'yesno')).toBe('rehne do');
  });

  it('guesses that disagree between yes and no change nothing', () => {
    expect(pick(['yaas', 'yes', 'no'], 'yesno')).toBe('yaas');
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
    const hindi = biasPhrases('appliance', 'hi-IN');
    expect(hindi).toEqual(expect.arrayContaining(['माइक्रोवेव', 'डायोड', 'एलजी', 'LG', 'magnetron', 'yes', 'no']));
    const gujarati = biasPhrases('appliance', 'gu-IN');
    expect(gujarati).toEqual(expect.arrayContaining(['માઇક્રોવેવ', 'એલજી', 'LG']));
    const english = biasPhrases('appliance', 'en-IN');
    expect(english).toEqual(expect.arrayContaining(['microwave', 'HV diode', 'Samsung']));
    expect(english.some((phrase) => /[ऀ-૿]/.test(phrase))).toBe(false);
  });

  it('include what the shop has taught, and stay a modest list', () => {
    const phrases = biasPhrases('appliance', 'hi-IN', [
      { id: 'W-001', phrase: 'megnetron', key: 'megnetron', target: { kind: 'part', id: 'magnetron' }, origin: 'confirmed', addedBy: 'u', addedAt: 0 },
    ]);
    expect(phrases.slice(0, 3)).toEqual(['yes', 'no', 'megnetron']);
    expect(phrases.length).toBeLessThanOrEqual(160);
  });
});
