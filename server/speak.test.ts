import { describe, expect, it } from 'vitest';
import { createSpeaker, DEFAULT_VOICES, SpeakError, speakSettings, validateSpeak } from './speak.mjs';

const KEY = { SARVAM_API_KEY: 'sk_test_0000' };

describe('spoken replies in natural voices (Sarvam Bulbul)', () => {
  it('is off without a key, or with SARVAM_TTS=off; on with the key, with a voice of its own for each language', () => {
    expect(speakSettings({}).enabled).toBe(false);
    expect(speakSettings({ ...KEY, SARVAM_TTS: 'off' }).enabled).toBe(false);
    const s = speakSettings(KEY);
    expect(s.enabled).toBe(true);
    expect(s.model).toBe('bulbul:v4-flash');
    expect(s.voices).toEqual(DEFAULT_VOICES['bulbul:v4-flash']);
    // Gujarati, Marathi and Kannada each get a voice of that language; English an Indian English one.
    expect(s.voices.gu).toMatch(/_gu_/);
    expect(s.voices.mr).toMatch(/_mr_/);
    expect(s.voices.kn).toMatch(/_kn_/);
    expect(s.voices.hi).toMatch(/_hi_conversational$/);
    expect(s.voices.en).toMatch(/_en_/);
  });

  it('takes a voice, model and pace from .env, and ignores ones that are not valid', () => {
    const s = speakSettings({ ...KEY, SARVAM_VOICE_HI: 'Rahul_Hi_Conversational', SARVAM_TTS_MODEL: 'bulbul:v3', SARVAM_TTS_PACE: '1.1', SARVAM_VOICE_GU: 'not a name!' });
    expect(s.voices.hi).toBe('rahul_hi_conversational');
    expect(s.model).toBe('bulbul:v3');
    expect(s.voices.gu).toBe(DEFAULT_VOICES['bulbul:v3'].gu);
    expect(s.pace).toBe(1.1);
    expect(speakSettings({ ...KEY, SARVAM_TTS_PACE: '5', SARVAM_TTS_MODEL: 'nope' })).toMatchObject({ pace: 1, model: 'bulbul:v4-flash' });
  });

  it('checks what the page sends', () => {
    expect(validateSpeak({ text: '  Achha,   suno. ', lang: 'hinglish' })).toEqual({ text: 'Achha, suno.', lang: 'hinglish' });
    expect(() => validateSpeak({ text: 'x', lang: 'fr' })).toThrow(SpeakError);
    expect(() => validateSpeak({ text: '   ', lang: 'hi' })).toThrow(SpeakError);
    expect(() => validateSpeak({ text: 'x'.repeat(2501), lang: 'hi' })).toThrow(expect.objectContaining({ reason: 'too_large' }));
  });

  it('asks Sarvam as its SDK documents, returns the audio, and makes the same line only once', async () => {
    const calls: Array<{ url: string; headers: Record<string, string>; body: any }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify({ request_id: 'r1', audios: [Buffer.from('ID3-fake-mp3').toString('base64')] }), { status: 200 });
    }) as unknown as typeof fetch;
    const speak = createSpeaker({ apiKey: 'sk_test_0000', settings: speakSettings(KEY), fetchImpl });
    let counted = 0;
    const first = await speak({ text: 'સારું, સાંભળો.', lang: 'gu' }, undefined, () => counted++);
    expect(first).toMatchObject({ type: 'audio/mpeg', cached: false });
    expect(first.audio.toString()).toBe('ID3-fake-mp3');
    expect(calls[0].url).toBe('https://api.sarvam.ai/text-to-speech');
    expect(calls[0].headers['api-subscription-key']).toBe('sk_test_0000');
    expect(calls[0].body).toEqual({
      text: 'સારું, સાંભળો.', language_code: 'gu-IN', speaker: 'bhavik_gu_conversation', model: 'bulbul:v4-flash', pace: 1, output_audio_codec: 'mp3', enable_preprocessing: true,
    });
    const again = await speak({ text: 'સારું, સાંભળો.', lang: 'gu' }, undefined, () => counted++);
    expect(again.cached).toBe(true);
    expect(calls).toHaveLength(1);
    expect(counted).toBe(1);
    // Hinglish is said by the Hindi-English voice, in Hindi's language code.
    await speak({ text: 'अच्छा, सुनो।', lang: 'hinglish' });
    expect(calls[1].body).toMatchObject({ language_code: 'hi-IN', speaker: 'shubh_enhi_companion' });
  });

  it('a refused key, a busy service or no audio is an error the page falls back from', async () => {
    const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    const make = (fetchImpl: typeof fetch) => createSpeaker({ apiKey: 'k', settings: speakSettings(KEY), fetchImpl });
    await expect(make(reply(403, { error: { message: 'invalid key' } }))({ text: 'a', lang: 'en' })).rejects.toMatchObject({ reason: 'key_rejected' });
    await expect(make(reply(429, {}))({ text: 'a', lang: 'en' })).rejects.toMatchObject({ reason: 'busy', status: 429 });
    await expect(make(reply(200, { audios: [] }))({ text: 'a', lang: 'en' })).rejects.toMatchObject({ reason: 'empty' });
    const refuse = () => {
      throw new SpeakError('daily_limit', 429);
    };
    await expect(make(reply(200, { audios: ['AA=='] }))({ text: 'b', lang: 'en' }, undefined, refuse)).rejects.toMatchObject({ reason: 'daily_limit' });
  });
});
