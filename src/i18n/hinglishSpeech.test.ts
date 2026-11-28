import { describe, expect, it } from 'vitest';
import { makeFmt } from './format';
import { hinglishForHindiVoice, nameForHindiVoice } from './hinglishSpeech';
import * as M from './messages';

describe('Roman-script Hinglish for a Hindi voice', () => {
  it('respells everyday Hindi words and leaves English ones alone', () => {
    expect(hinglishForHindiVoice('Mica sheet jal gayi hogi, badal do')).toBe('Mica sheet जल गयी होगी, बदल दो');
    expect(hinglishForHindiVoice('HV fuse bhi check karna')).toBe('HV fuse भी चेक करना');
    expect(hinglishForHindiVoice('Gas bharne se pehle leak dhoondho.')).toBe('गैस भरने से पहले लीक ढूँढो.');
  });
  it('does not touch English sentences or Devanagari', () => {
    expect(hinglishForHindiVoice('The mica sheet must have burnt, replace it')).toBe('The mica sheet must have burnt, replace it');
    expect(hinglishForHindiVoice('The capacitor is bad')).toBe('The capacitor is bad');
    expect(hinglishForHindiVoice('माइका शीट बदल दो')).toBe('माइका शीट बदल दो');
  });
  it('says the shop’s people by name', () => {
    expect(nameForHindiVoice('Rameshbhai')).toBe('रमेशभाई');
    expect(nameForHindiVoice('Farhan')).toBe('Farhan');
  });
  it('is used for speech only, never for what is shown', () => {
    const params = { machine: 'microwave', brand: 'ifb', symptoms: ['sparking'], ustaad: 'Rameshbhai', answer: 'Mica sheet jal gayi hogi, badal do' };
    const rendered = M.render(M.ustaadAnswer, 'hinglish', params);
    expect(rendered.text).toBe('IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.');
    expect(rendered.say.hi).toBe('आई एफ़ बी माइक्रोवेव, स्पार्किंग। प्लग निकालो, कैपेसिटर डिस्चार्ज करो। रमेशभाई का जवाब: Mica sheet जल गयी होगी, बदल दो।');
    expect(makeFmt('hi', 'show').free('badal do')).toBe('badal do');
  });
});
