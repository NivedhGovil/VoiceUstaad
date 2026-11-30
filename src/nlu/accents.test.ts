import { describe, expect, it } from 'vitest';
import { buildLexicon } from './lexindex';
import { fold } from './normalize';
import { parse } from './parse';

/*
 * The same language said in different accents: Gujarati, Marathi, Bengali and
 * Odia, Bihari, Punjabi, South Indian and Indian English habits, as speech
 * engines and people spell them. Each is understood outright, or, when it is
 * only close, the app asks "did you mean …?" rather than guess.
 */
const general = buildLexicon('general', []);
const electrical = buildLexicon('electrical', []);

describe('accents of the same language', () => {
  it.each([
    ['frij thanda nahi kar raha', 'fridge', 'not_cooling'],
    ['fridz thanda nai karta', 'fridge', 'not_cooling'],
    ['phrij thanda nahi', 'fridge', 'not_cooling'],
    ['maikrowev garam nahi hota', 'microwave', 'not_heating'],
    ['vasing masin se pani nahi nikal raha', 'washing_machine', undefined],
    ['washing mashin chal nahi rahi', 'washing_machine', undefined],
    ['gijar garam pani nahi de raha', 'geyser', undefined],
    ['gizer garam nahi', 'geyser', undefined],
    ['e si thanda nahi kar raha', 'ac', 'not_cooling'],
    ['eyesee chalu nahi', 'ac', undefined],
    ['kular pani nahi feka', 'cooler', undefined],
    ['phan slow chal raha hai', 'fan', undefined],
    ['tibi chalu nahi hota', 'tv', undefined],
    ['teevee mein picture nahi aa rahi', 'tv', undefined],
    ['aar o mein pani kam aata hai', 'ro', undefined],
    ['mobail charj nahi hota', 'mobile', undefined],
    ['fan mein awaz aati hai', 'fan', 'noise'],
  ])('%s', (text, machine, symptom) => {
    const r = parse(text, general);
    expect(r.machine).toBe(machine);
    if (symptom) expect(r.symptoms).toContain(symptom);
  });

  it.each([
    ['ishtabilizer kharab hai', 'stabilizer'],
    ['istabilizer kharab hai', 'stabilizer'],
    ['invertor kharab hai', 'inverter_ups'],
    ['moter garam ho raha hai', 'electric_motor'],
  ])('%s (an electrical shop)', (text, machine) => {
    expect(parse(text, electrical).machine).toBe(machine);
  });

  it('only close, not the same: the app asks rather than guess', () => {
    expect(parse('inbertar kharab hai', electrical).unsure).toMatchObject({ said: 'inbertar', target: { kind: 'machine', id: 'inverter_ups' } });
    expect(parse('laptap on nahi hota', general).unsure).toMatchObject({ target: { kind: 'machine', id: 'laptop' } });
  });

  it('the folding behind it', () => {
    expect(fold('inbertar')).toBe(fold('invertar'));
    expect(fold('istabilizer')).toBe(fold('stabilizer'));
    expect(fold('ishtabilizer')).toBe(fold('stabilizer'));
    expect(fold('moter')).toBe(fold('motor'));
    // Short words keep their ending, and a word that only starts with "is" keeps it.
    expect(fold('isko')).toBe('isko');
    expect(fold('magnetron')).not.toBe(fold('megnetron'));
  });
});
