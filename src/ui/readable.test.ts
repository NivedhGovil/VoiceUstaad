import { describe, expect, it } from 'vitest';
import { readable } from './readable';

describe('a reply shown as short lines, not a paragraph', () => {
  it('puts each sentence and each numbered check on its own line', () => {
    expect(
      readable('Washing machine, not spinning. Unplug it and close the water tap. Check these two first: 1) Belt: look closely at the belt; replace it if it is faulty. 2) Capacitor: check its value. Tell me if it works; if it does not, say so.'),
    ).toBe(
      'Washing machine, not spinning.\nUnplug it and close the water tap.\nCheck these two first:\n1) Belt: look closely at the belt; replace it if it is faulty.\n2) Capacitor: check its value.\nTell me if it works; if it does not, say so.',
    );
  });
  it('works in Hindi and Hinglish, and keeps the bullet lines of an internet answer', () => {
    expect(readable('IFB माइक्रोवेव, स्पार्किंग। प्लग निकालो।\n• माइका शीट देखो।')).toBe('IFB माइक्रोवेव, स्पार्किंग।\nप्लग निकालो।\n• माइका शीट देखो।');
    expect(readable('LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla.')).toBe(
      'LG microwave, garam nahi ho raha.\nPlug nikaalo, capacitor discharge karo.\nLG ke aise 11 mein se 9 mein HV diode kharab nikla.',
    );
  });
  it('does not break at "Rs." or inside amounts and decimals', () => {
    expect(readable('Bill is Rs. 350 for 1.5 ton AC.')).toBe('Bill is Rs. 350 for 1.5 ton AC.');
    expect(readable('Saved. Bill ₹2,800.')).toBe('Saved.\nBill ₹2,800.');
  });
  it('leaves a one-line reply alone', () => {
    expect(readable('Yes or no?')).toBe('Yes or no?');
  });
});
