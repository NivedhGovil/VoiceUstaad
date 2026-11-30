import { describe, expect, it } from 'vitest';
import { joinPhone, splitPhone } from './PhoneInput';

describe('phone numbers start with +91', () => {
  it('a number with no code is an Indian number; the code is never typed twice', () => {
    expect(splitPhone('')).toEqual({ code: '+91', number: '' });
    expect(splitPhone('98765 43210')).toEqual({ code: '+91', number: '9876543210' });
    expect(splitPhone('919876543210')).toEqual({ code: '+91', number: '9876543210' });
    expect(splitPhone('91 98765 00000')).toEqual({ code: '+91', number: '9876500000' });
    expect(splitPhone('09876543210')).toEqual({ code: '+91', number: '9876543210' });
    expect(splitPhone('+919876543210')).toEqual({ code: '+91', number: '9876543210' });
  });

  it('another country keeps its own code', () => {
    expect(splitPhone('+971 50 123 4567')).toEqual({ code: '+971', number: '501234567' });
    expect(splitPhone('+44 7700 900123')).toEqual({ code: '+44', number: '7700900123' });
  });

  it('the whole number is given back with its code, or nothing at all', () => {
    expect(joinPhone('+91', '98765 43210')).toBe('+919876543210');
    expect(joinPhone('+91', '')).toBe('');
    expect(joinPhone('+971', '501234567')).toBe('+971501234567');
  });
});
