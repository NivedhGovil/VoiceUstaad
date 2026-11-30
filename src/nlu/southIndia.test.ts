import { describe, expect, it } from 'vitest';
import { buildLexicon } from './lexindex';
import { parse } from './parse';

/*
 * Bengaluru and the rest of Karnataka: Kanglish (Kannada and English mixed, in
 * Roman letters or in Kannada script, as Sarvam writes it), written Kannada as
 * in Mysuru, North Karnataka speech (Dharwad, Hubballi: "aagakattilla",
 * "-kattaiti"), Mangaluru ("untu"), and English as it is spoken across South
 * India ("is not cooling only", "is giving sound", "hot water is not coming").
 */
const lex = buildLexicon('general', []);

describe('South India: Kannada dialects, Kanglish and South Indian English', () => {
  it.each([
    // Bengaluru Kanglish
    ['fridge cooling aagtilla', 'fridge', 'not_cooling'],
    ['fridge cooling aagta illa', 'fridge', 'not_cooling'],
    ['AC on aagtilla', 'ac', 'no_power'],
    ['AC cooling barta illa', 'ac', 'not_cooling'],
    ['washing machine spin aagtilla', 'washing_machine', 'not_spinning'],
    ['washing machine alli neeru hogtilla', 'washing_machine', 'not_draining'],
    ['fan tumba slow aagide', 'fan', 'slow_speed'],
    ['geyser bisi neeru barta illa', 'geyser', 'not_heating'],
    ['fan sound bartide', 'fan', 'noise'],
    ['AC inda neeru leak aagtide', 'ac', 'water_leak'],
    ['microwave bisi aagtilla', 'microwave', 'not_heating'],
    ['ಫ್ರಿಜ್ ಕೂಲಿಂಗ್ ಆಗ್ತಿಲ್ಲ', 'fridge', 'not_cooling'],
    // Written Kannada (Mysuru)
    ['ಫ್ರಿಜ್ ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ', 'fridge', 'not_cooling'],
    ['ಎಸಿ ಆನ್ ಆಗುತ್ತಿಲ್ಲ', 'ac', 'no_power'],
    ['ಫ್ಯಾನ್ ಶಬ್ದ ಮಾಡುತ್ತಿದೆ', 'fan', 'noise'],
    ['ಗೀಸರ್ ಬಿಸಿ ನೀರು ಬರುತ್ತಿಲ್ಲ', 'geyser', 'not_heating'],
    // North Karnataka
    ['ಫ್ರಿಜ್ ತಣ್ಣಗ ಆಗಾಕತ್ತಿಲ್ಲ', 'fridge', 'not_cooling'],
    ['fridge thanda aagakattilla', 'fridge', 'not_cooling'],
    ['AC chalu aagakattilla', 'ac', 'no_power'],
    ['ಫ್ಯಾನ್ ಸದ್ದು ಮಾಡಾಕತ್ತೈತಿ', 'fan', 'noise'],
    // Mangaluru
    ['AC dalli neeru leak untu', 'ac', 'water_leak'],
    // English as spoken across South India
    ['fridge is not cooling only', 'fridge', 'not_cooling'],
    ['AC is not coming on itself', 'ac', 'no_power'],
    ['washing machine is giving sound', 'washing_machine', 'noise'],
    ['fan is going very slow', 'fan', 'slow_speed'],
    ['geyser hot water is not coming', 'geyser', 'not_heating'],
    ['fridj not kooling', 'fridge', 'not_cooling'],
  ])('%s', (text, machine, symptom) => {
    const r = parse(text, lex);
    expect(r.machine).toBe(machine);
    expect(r.symptoms).toContain(symptom);
  });

  it('a line that says it works is not read as a fault', () => {
    for (const text of ['AC cooling aagta ide', 'fridge cooling chennagi aagtide']) expect(parse(text, lex).symptoms, text).toEqual([]);
  });
});
