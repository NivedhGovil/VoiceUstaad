import { describe, expect, it } from 'vitest';
import { createTranscriber, TranscribeError, transcribeSettings, validateRequest } from './transcribe.mjs';

/**
 * The server's side of Sarvam speech to text, with Sarvam replaced by a
 * stub `fetch` that reads the multipart request the way Sarvam would.
 */

const AUDIO = Buffer.from('GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKChHdlYm0', 'base64');

type Seen = { url: string; key: string | null; fields: Record<string, string>; file?: { type: string; name: string; size: number } };

function stub(reply: { status: number; body: unknown } | Error) {
  const seen: Seen[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const form = init.body as FormData;
    const fields: Record<string, string> = {};
    let file: Seen['file'];
    for (const [name, value] of form.entries()) {
      if (typeof value === 'string') fields[name] = value;
      else file = { type: value.type, name: (value as File).name, size: value.size };
    }
    seen.push({ url, key: new Headers(init.headers).get('api-subscription-key'), fields, file });
    if (reply instanceof Error) throw reply;
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { fetchImpl, seen };
}

const settings = transcribeSettings({ SARVAM_API_KEY: 'test-key' });
const request = (over: Partial<Parameters<typeof validateRequest>[0]> = {}) =>
  validateRequest({ audio: AUDIO, type: 'audio/webm;codecs=opus', language: 'unknown', mode: 'codemix', ...over });

describe('settings', () => {
  it('is off without a key, on with one, and defaults to saaras:v4 on api.sarvam.ai', () => {
    expect(transcribeSettings({}).enabled).toBe(false);
    expect(transcribeSettings({ SARVAM_API_KEY: '  ' }).enabled).toBe(false);
    expect(settings).toMatchObject({ enabled: true, model: 'saaras:v4', baseURL: 'https://api.sarvam.ai' });
  });

  it('refuses a plain-http address that is not this machine', () => {
    expect(transcribeSettings({ SARVAM_API_KEY: 'k', SARVAM_BASE_URL: 'http://evil.example' }).baseURL).toBe('https://api.sarvam.ai');
    expect(transcribeSettings({ SARVAM_API_KEY: 'k', SARVAM_BASE_URL: 'http://127.0.0.1:4176' }).baseURL).toBe('http://127.0.0.1:4176');
  });
});

describe('what the page may send', () => {
  it('needs audio, of a type Sarvam accepts, within the size limit', () => {
    expect(() => validateRequest({ audio: Buffer.alloc(0), type: 'audio/webm' })).toThrow(TranscribeError);
    expect(() => validateRequest({ audio: AUDIO, type: 'text/plain' })).toThrow(/not accepted/);
    expect(() => validateRequest({ audio: Buffer.alloc(4 * 1024 * 1024), type: 'audio/webm' })).toThrow(TranscribeError);
    for (const type of ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/wav']) {
      expect(validateRequest({ audio: AUDIO, type }).type).toBe(type);
    }
  });

  it('an unknown language means "detect it"; the mode is codemix unless plain transcription is asked', () => {
    expect(request({ language: 'xx-YY' }).language).toBe('unknown');
    expect(request({ language: 'gu-IN' }).language).toBe('gu-IN');
    expect(request({ mode: 'translate' }).mode).toBe('codemix');
    expect(request({ mode: 'transcribe' }).mode).toBe('transcribe');
  });

  it('keeps at most 50 distinct key terms of up to 64 characters', () => {
    const many = Array.from({ length: 80 }, (_, i) => `term ${i}`);
    const terms = request({ keyterms: encodeURIComponent(JSON.stringify(['HV diode', 'hv diode', 'x'.repeat(65), 'कैपेसिटर', ...many])) }).keyterms;
    expect(terms).toHaveLength(50);
    expect(terms.slice(0, 3)).toEqual(['HV diode', 'कैपेसिटर', 'term 0']);
    expect(() => request({ keyterms: 'not json' })).toThrow(TranscribeError);
  });
});

describe('the request to Sarvam', () => {
  it('sends the recording, the key in its header, codemix, the language and the shop terms', async () => {
    const { fetchImpl, seen } = stub({
      status: 200,
      body: { request_id: 'r1', transcript: 'LG microwave garam नहीं हो रहा', language_code: 'hi-IN', language_probability: 0.91, words: [{ text: 'LG', start: 0.1, end: 0.3 }] },
    });
    const transcribe = createTranscriber({ apiKey: 'test-key', settings, fetchImpl });
    const result = await transcribe(request({ keyterms: encodeURIComponent(JSON.stringify(['HV diode', 'magnetron'])) }));
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('https://api.sarvam.ai/speech-to-text');
    expect(seen[0].key).toBe('test-key');
    expect(seen[0].fields).toMatchObject({ model: 'saaras:v4', mode: 'codemix', language_code: 'unknown', timestamp_granularity: 'word' });
    expect(JSON.parse(seen[0].fields.keyterms)).toEqual(['HV diode', 'magnetron']);
    expect(seen[0].file).toMatchObject({ type: 'audio/webm;codecs=opus', name: 'speech.webm', size: AUDIO.length });
    // Exactly what Sarvam said, nothing added.
    expect(result).toMatchObject({
      status: 'ok', transcript: 'LG microwave garam नहीं हो रहा', language: 'hi-IN', languageProbability: 0.91, provider: 'sarvam', model: 'saaras:v4',
      words: [{ text: 'LG', start: 0.1, end: 0.3 }],
    });
  });

  it('sends no key terms and no word timings to a model that does not take them', async () => {
    const { fetchImpl, seen } = stub({ status: 200, body: { transcript: 'ok' } });
    const v3 = transcribeSettings({ SARVAM_API_KEY: 'k', SARVAM_STT_MODEL: 'saaras:v3' });
    await createTranscriber({ apiKey: 'k', settings: v3, fetchImpl })(request({ keyterms: encodeURIComponent(JSON.stringify(['HV diode'])) }));
    expect(seen[0].fields.model).toBe('saaras:v3');
    expect(seen[0].fields.keyterms).toBeUndefined();
    expect(seen[0].fields.timestamp_granularity).toBeUndefined();
  });

  it('an empty transcript is returned as empty, never filled in', async () => {
    const { fetchImpl } = stub({ status: 200, body: { transcript: '', language_code: null } });
    const result = await createTranscriber({ apiKey: 'k', settings, fetchImpl })(request());
    expect(result.transcript).toBe('');
    expect(result.language).toBeNull();
  });

  it.each<[number, unknown, string]>([
    [403, { error: { code: 'invalid_api_key_error', message: 'bad key' } }, 'key_rejected'],
    [401, { error: { code: 'authentication_error', message: 'no' } }, 'key_rejected'],
    [429, { error: { code: 'insufficient_quota_error', message: 'no credit' } }, 'quota'],
    [429, { error: { code: 'rate_limit_exceeded_error', message: 'slow down' } }, 'busy'],
    [400, { error: { code: 'invalid_request_error', message: 'audio' } }, 'bad_audio'],
    [422, { error: { code: 'unprocessable_entity_error', message: 'audio' } }, 'bad_audio'],
    [500, { error: { code: 'internal_server_error', message: 'oops' } }, 'unavailable'],
    [503, null, 'unavailable'],
  ])('Sarvam %i is reported as %s', async (status, body, reason) => {
    const { fetchImpl } = stub({ status, body });
    await expect(createTranscriber({ apiKey: 'k', settings, fetchImpl })(request())).rejects.toMatchObject({ reason });
  });

  it('a network failure is "unreachable", a slow answer is "timeout"', async () => {
    const down = stub(new TypeError('fetch failed'));
    await expect(createTranscriber({ apiKey: 'k', settings, fetchImpl: down.fetchImpl })(request())).rejects.toMatchObject({ reason: 'unreachable' });

    const slow = (async (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))) as unknown as typeof fetch;
    const quick = { ...settings, timeoutMs: 50 };
    await expect(createTranscriber({ apiKey: 'k', settings: quick, fetchImpl: slow })(request())).rejects.toMatchObject({ reason: 'timeout' });
  });

  it('a reply without a transcript is not taken as one', async () => {
    const { fetchImpl } = stub({ status: 200, body: { text: 'something else' } });
    await expect(createTranscriber({ apiKey: 'k', settings, fetchImpl })(request())).rejects.toMatchObject({ reason: 'bad_reply' });
  });
});
