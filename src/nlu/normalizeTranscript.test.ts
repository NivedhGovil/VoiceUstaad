import { describe, expect, it } from 'vitest';
import type { LearnedWord } from '../domain/types';
import { buildLexicon } from './lexindex';
import { normalizeTranscript } from './normalizeTranscript';

const lex = buildLexicon('appliance', []);
const confirmed: LearnedWord = {
  id: 'w1', phrase: 'megnetron', key: 'megnetron', target: { kind: 'part', id: 'magnetron' }, origin: 'confirmed', addedBy: 'u', addedAt: 1,
};
const taught: LearnedWord = { id: 'w2', phrase: 'pankho', key: 'pankho', target: { kind: 'part', id: 'fan' }, origin: 'taught', addedBy: 'u', addedAt: 1 };

describe('the text shown for review, made from the raw transcript', () => {
  it('joins names the engine split, only when the result is on the shop\'s lists', () => {
    const r = normalizeTranscript('L G micro wave garam nahi ho raha, h v diode check kiya', lex);
    expect(r.text).toBe('LG microwave garam nahi ho raha, HV diode check kiya');
    expect(r.changes.map((c) => c.why)).toEqual(['joined', 'joined', 'joined']);
    // Two ordinary words are left alone.
    expect(normalizeTranscript('light chalu hai', lex).text).toBe('light chalu hai');
  });

  it('applies spelling corrections the shop confirmed, and nothing it merely taught', () => {
    expect(normalizeTranscript('megnetron badla', lex, [confirmed]).text).toBe('magnetron badla');
    expect(normalizeTranscript('pankho nahi chal raha', lex, [taught]).text).toBe('pankho nahi chal raha');
  });

  it('never translates, and keeps Hindi and Gujarati script as they were', () => {
    expect(normalizeTranscript('एलजी microwave गरम नहीं हो रहा', lex).text).toBe('एलजी microwave गरम नहीं हो रहा');
    expect(normalizeTranscript('આ મશીન ચાલુ થાય છે પણ ગરમ થતું નથી', lex).text).toBe('આ મશીન ચાલુ થાય છે પણ ગરમ થતું નથી');
  });

  it('writes Indian digits as 0-9 and adds nothing that was not said', () => {
    expect(normalizeTranscript('बिल ३५० रुपये', lex).text).toBe('बिल 350 रुपये');
    expect(normalizeTranscript('', lex).text).toBe('');
    const r = normalizeTranscript('kuch samajh nahi aa raha', lex);
    expect(r.text).toBe('kuch samajh nahi aa raha');
    expect(r.changes).toEqual([]);
  });
});
