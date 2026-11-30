import { describe, expect, it } from 'vitest';
import { clearPlaceholderSecrets, isPlaceholder, keyNotSet } from './env.mjs';

describe('keys: empty or a placeholder is "Key not set", never an error', () => {
  it('a placeholder from .env.example counts as no key', () => {
    for (const v of ['', '   ', 'your-anthropic-api-key-here', 'your_sarvam_key', '<your key>', 'changeme', 'xxxx', 'placeholder', 'your-whatsapp-phone-number-id-here'])
      expect(isPlaceholder(v), v).toBe(true);
    for (const v of ['sk-ant-api03-abcdefghijklmnop', '123456789012345', 'a-long-random-review-key-2026']) expect(isPlaceholder(v), v).toBe(false);
  });

  it('placeholders are cleared from the environment before any feature reads it; real values stay', () => {
    const env: Record<string, string> = {
      INTERNET_ANSWERS_API_KEY: 'your-anthropic-api-key-here',
      SARVAM_API_KEY: '',
      WHATSAPP_TOKEN: 'real-looking-token-value-1234567890',
      PORT: '8080',
    };
    expect(clearPlaceholderSecrets(env).sort()).toEqual(['INTERNET_ANSWERS_API_KEY', 'SARVAM_API_KEY']);
    expect(env).toEqual({ WHATSAPP_TOKEN: 'real-looking-token-value-1234567890', PORT: '8080' });
  });

  it('a feature without its key answers "Key not set" with the name of the key', () => {
    expect(keyNotSet('INTERNET_ANSWERS_API_KEY')).toEqual({ status: 'error', reason: 'disabled', message: 'Key not set: INTERNET_ANSWERS_API_KEY', key: 'INTERNET_ANSWERS_API_KEY' });
  });
});
