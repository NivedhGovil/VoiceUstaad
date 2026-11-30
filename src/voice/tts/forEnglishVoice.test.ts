import { describe, expect, it } from 'vitest';
import { forEnglishVoice } from './browserTts';

describe('an English voice says "Ustaad" the Indian way', () => {
  it.each([
    ['Shall I send it to the Ustaad?', 'Shall I send it to the Oostaad?'],
    ["The Ustaad's answer", "The Oostaad's answer"],
    ['Ask the ustad', 'Ask the Oostaad'],
    ['Voice Ustaad helps', 'Voice Oostaad helps'],
  ])('"%s"', (text, spoken) => {
    expect(forEnglishVoice(text)).toBe(spoken);
  });
  it('leaves other words alone', () => {
    expect(forEnglishVoice('Rameshbhai checked the stand')).toBe('Rameshbhai checked the stand');
  });
});
