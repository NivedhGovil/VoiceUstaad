import { describe, expect, it } from 'vitest';
import { spokenShape, talk, talkForm } from './talk';

const answer = (id: string, card?: 'diagnosis' | 'guide') => ({ id, tone: 'answer' as const, card: card ? ({ type: card } as never) : undefined });

describe('replies are said the way a person says them', () => {
  it('lists become "pehli baat… doosri baat…", brackets and "1)" are not read out, ranges and slashes are words', () => {
    const said = spokenShape('Pehle ye do cheezein dekho: 1) Reset: MCB se 1–5 minute band karo (chhoti gadbad saaf hoti hai). 2) Fan/motor dekho; phir batao.', 'latin');
    expect(said).toBe('Pehle ye do cheezein dekho. Pehli baat, Reset, MCB se 1 se 5 minute band karo. Doosri baat, Fan ya motor dekho. phir batao.');
    expect(spokenShape('Check these two first: 1) Reset. 2) Breaker.', 'en')).toBe('Check these two first. First, Reset. Second, Breaker.');
    expect(spokenShape('पहले ये दो चीज़ें देखो: 1) रीसेट। 2) फ़्यूज़।', 'deva')).toBe('पहले ये दो चीज़ें देखो। पहली बात, रीसेट। दूसरी बात, फ़्यूज़।');
  });

  it('an answer opens like a person would, sometimes with the name, and the same reply always sounds the same', () => {
    const lines = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].map((id) => talk(answer(id, 'diagnosis'), 'LG microwave, garam nahi ho raha.', 'latin', { name: 'Rohan Patel' }));
    for (const line of lines) expect(line).toMatch(/^(Achha|Haan|Theek hai|Chalo)\b.*LG microwave, garam nahi ho raha\. Karke dekho, phir batana\.$/);
    // Not every reply starts alike, and the name comes now and then, first name only.
    expect(new Set(lines.map((l) => l.split(',')[0])).size).toBeGreaterThan(1);
    expect(lines.some((l) => l.includes('Rohan,'))).toBe(true);
    expect(lines.some((l) => !l.includes('Rohan'))).toBe(true);
    expect(lines.join(' ')).not.toContain('Patel');
    expect(talk(answer('m1', 'diagnosis'), 'LG microwave, garam nahi ho raha.', 'latin', { name: 'Rohan' })).toBe(lines[0].replace('Rohan Patel', 'Rohan'));
  });

  it('each language speaks in its own words', () => {
    const say = (form: Parameters<typeof talk>[2]) => talk(answer('x', 'diagnosis'), 'ok.', form);
    expect(say('en')).toMatch(/Try it and tell me how it goes\.$/);
    expect(say('deva')).toMatch(/करके देखो, फिर बताना।$/);
    expect(say('gu')).toMatch(/કરી જુઓ, પછી કહેજો\.$/);
    expect(say('mr')).toMatch(/करून बघा, मग सांगा\.$/);
    expect(say('kn')).toMatch(/ಮಾಡಿ ನೋಡಿ, ಆಮೇಲೆ ಹೇಳಿ\.$/);
    expect(talkForm('hinglish', 'native')).toBe('deva');
    expect(talkForm('hinglish', 'latin')).toBe('latin');
    expect(talkForm('mr', 'latin')).toBe('mr');
  });

  it('a question or a short acknowledgement is said as it is, without an opener; a guide answer keeps its own close', () => {
    expect(talk({ id: 'q', tone: 'question' } as never, 'Kaunsi machine?', 'latin')).toBe('Kaunsi machine?');
    const guide = talk(answer('g', 'guide'), 'Kaam bane toh batao; na bane toh bolo.', 'latin');
    expect(guide).toMatch(/Kaam bane toh batao\. na bane toh bolo\.$/);
    expect(guide).not.toContain('Karke dekho');
  });
});
