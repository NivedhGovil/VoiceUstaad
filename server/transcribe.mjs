// @ts-check
/**
 * Speech to text through Sarvam AI (Saaras v4), for the Bolo button.
 *
 * Off unless the shop sets its own Sarvam key on the server
 * (SARVAM_API_KEY). With no key the page uses the browser's own speech
 * recognition, and says that it is the less accurate fallback.
 *
 * The page records the audio itself and POSTs it here. This module sends it
 * to Sarvam's REST endpoint and hands back exactly what Sarvam returned: the
 * transcript is never edited, filled in or guessed here. Corrections the shop
 * has taught are applied later, in the page, and kept apart from this raw text.
 *
 * Request and reply follow Sarvam's official SDK (npm "sarvamai" 1.1.23):
 *   POST {base}/speech-to-text, multipart/form-data, header api-subscription-key
 *   file, model=saaras:v4, mode, language_code ("unknown" = detect),
 *   keyterms (JSON array, up to 50 terms of up to 64 characters, saaras:v4 only),
 *   timestamp_granularity=word (saaras:v4 only)
 *   → { request_id, transcript, language_code, language_probability, words: [{ text, start, end }] }
 * The REST endpoint is for audio under 30 seconds.
 */

/**
 * @typedef {object} TranscribeSettings
 * @property {boolean} enabled
 * @property {string} model
 * @property {string} baseURL
 * @property {number} timeoutMs
 * @property {number} dailyLimit Most recordings a day, from everyone together.
 */
/**
 * @typedef {object} TranscribeRequest
 * @property {Buffer} audio
 * @property {string} type MIME type of the recording, e.g. "audio/webm;codecs=opus".
 * @property {string} language BCP-47 code, or "unknown" to let Sarvam detect it.
 * @property {'codemix' | 'transcribe'} mode
 * @property {string[]} keyterms The shop's own words, to lean towards.
 */
/**
 * @typedef {object} TranscribeResult
 * @property {'ok'} status
 * @property {string} transcript Exactly what the provider returned.
 * @property {string | null} language The language Sarvam heard, if it said.
 * @property {number | null} languageProbability Sarvam's confidence in that language, only when it detected it.
 * @property {Array<{ text: string, start: number | null, end: number | null }>} words
 * @property {string} provider
 * @property {string} model
 * @property {number} ms How long Sarvam took.
 */

export const DEFAULT_MODEL = 'saaras:v4';
export const DEFAULT_BASE_URL = 'https://api.sarvam.ai';
/** Sarvam's REST endpoint takes audio under 30 seconds; a webm/opus clip that long is far smaller than this. */
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 25_000;
const MODELS = new Set(['saaras:v4', 'saaras:v3']);
/** The languages Sarvam's speech-to-text lists, plus "unknown" for detection. */
export const LANGUAGES = new Set([
  'unknown', 'hi-IN', 'bn-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN', 'en-IN', 'gu-IN', 'as-IN', 'ur-IN',
  'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN',
]);
const MAX_KEYTERMS = 50;
const MAX_KEYTERM_CHARS = 64;
/** Containers the browser can record in and Sarvam accepts. */
const AUDIO_TYPES = /^audio\/(webm|ogg|mp4|aac|mpeg|wav|x-wav|wave|flac|x-m4a)\b/i;
/** @type {Record<string, string>} */
const EXT = { webm: 'webm', ogg: 'ogg', mp4: 'm4a', aac: 'aac', mpeg: 'mp3', wav: 'wav', 'x-wav': 'wav', wave: 'wav', flac: 'flac', 'x-m4a': 'm4a' };

export class TranscribeError extends Error {
  /**
   * @param {string} reason Short, machine-readable: the page turns it into a message.
   * @param {number} status HTTP status to answer with.
   * @param {string} [detail] For the server log only.
   */
  constructor(reason, status, detail) {
    super(detail ?? reason);
    this.reason = reason;
    this.status = status;
  }
}

/** @param {unknown} value @param {number} fallback @param {number} max */
const positive = (value, fallback, max) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), max) : fallback;
};

/**
 * Only https, or plain http to this machine for a local stand-in.
 * @param {string | undefined} value
 */
function safeBase(value) {
  const text = typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
  if (!text) return DEFAULT_BASE_URL;
  try {
    const url = new URL(text);
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return text;
  } catch {
    /* fall through */
  }
  console.warn('SARVAM_BASE_URL must be an https:// address. Using https://api.sarvam.ai.');
  return DEFAULT_BASE_URL;
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {TranscribeSettings}
 */
export function transcribeSettings(env) {
  const model = (env.SARVAM_STT_MODEL ?? '').trim() || DEFAULT_MODEL;
  if (!MODELS.has(model)) console.warn(`SARVAM_STT_MODEL "${model}" is not a speech-to-text model this app knows. Using ${DEFAULT_MODEL}.`);
  return {
    enabled: !!env.SARVAM_API_KEY?.trim(),
    model: MODELS.has(model) ? model : DEFAULT_MODEL,
    baseURL: safeBase(env.SARVAM_BASE_URL),
    timeoutMs: TIMEOUT_MS,
    dailyLimit: positive(env.SPEECH_DAILY_LIMIT, 2000, 1_000_000),
  };
}

/**
 * Check what the page sent. The audio arrives as the raw body; the options in headers.
 * @param {{ audio: Buffer, type: string, language?: string, mode?: string, keyterms?: string }} input
 * @returns {TranscribeRequest}
 */
export function validateRequest(input) {
  if (!input.audio?.length) throw new TranscribeError('empty_audio', 400);
  if (input.audio.length > MAX_AUDIO_BYTES) throw new TranscribeError('too_large', 413);
  const type = String(input.type ?? '').trim();
  if (!AUDIO_TYPES.test(type)) throw new TranscribeError('unsupported_format', 415, `Audio type ${type || '(none)'} is not accepted.`);
  const language = LANGUAGES.has(String(input.language ?? '')) ? String(input.language) : 'unknown';
  const mode = input.mode === 'transcribe' ? 'transcribe' : 'codemix';
  let keyterms = [];
  if (input.keyterms) {
    try {
      const parsed = JSON.parse(decodeURIComponent(input.keyterms));
      if (Array.isArray(parsed)) keyterms = parsed;
    } catch {
      throw new TranscribeError('bad_request', 400, 'keyterms is not a JSON list.');
    }
  }
  const seen = new Set();
  keyterms = keyterms
    .filter((term) => typeof term === 'string')
    .map((term) => term.trim().replace(/\s+/g, ' '))
    .filter((term) => term && term.length <= MAX_KEYTERM_CHARS && !seen.has(term.toLowerCase()) && seen.add(term.toLowerCase()))
    .slice(0, MAX_KEYTERMS);
  return { audio: input.audio, type, language, mode, keyterms };
}

/**
 * Sarvam's reply, reduced to what the page needs. Nothing is added that Sarvam did not say.
 * @param {any} body
 * @param {string} model
 * @param {number} ms
 * @returns {TranscribeResult}
 */
function readReply(body, model, ms) {
  if (!body || typeof body.transcript !== 'string') throw new TranscribeError('bad_reply', 502, 'Sarvam replied without a transcript.');
  const words = Array.isArray(body.words)
    ? body.words
        .filter((/** @type {any} */ w) => w && typeof w.text === 'string')
        .map((/** @type {any} */ w) => ({ text: w.text, start: typeof w.start === 'number' ? w.start : null, end: typeof w.end === 'number' ? w.end : null }))
    : [];
  return {
    status: /** @type {const} */ ('ok'),
    transcript: body.transcript,
    language: typeof body.language_code === 'string' ? body.language_code : null,
    languageProbability: typeof body.language_probability === 'number' ? body.language_probability : null,
    words,
    provider: 'sarvam',
    model,
    ms,
  };
}

/**
 * Sarvam's error answer, as a reason the page can explain honestly.
 * @param {number} status
 * @param {any} body
 */
function failureOf(status, body) {
  const code = String(body?.error?.code ?? '');
  const message = String(body?.error?.message ?? '').slice(0, 300);
  if (status === 401 || status === 403 || code === 'invalid_api_key_error' || code === 'authentication_error') {
    return new TranscribeError('key_rejected', 502, `Sarvam refused the key (${status} ${code}). Check SARVAM_API_KEY.`);
  }
  if (code === 'insufficient_quota_error' || status === 402) return new TranscribeError('quota', 502, `Sarvam account has no credit left (${status} ${code}).`);
  if (status === 429) return new TranscribeError('busy', 429, `Sarvam rate limit (${code}).`);
  if (status === 400 || status === 415 || status === 422) return new TranscribeError('bad_audio', 422, `Sarvam could not use the audio (${status} ${code}: ${message}).`);
  return new TranscribeError('unavailable', 503, `Sarvam error ${status} ${code}: ${message}`);
}

/**
 * @param {{ apiKey: string, settings: TranscribeSettings, fetchImpl?: typeof fetch, log?: (line: string) => void }} deps
 */
export function createTranscriber({ apiKey, settings, fetchImpl = fetch, log = () => {} }) {
  /**
   * @param {TranscribeRequest} request
   * @param {AbortSignal} [signal]
   * @returns {Promise<TranscribeResult>}
   */
  return async function transcribe(request, signal) {
    const form = new FormData();
    const sub = request.type.split(';')[0].split('/')[1]?.toLowerCase() ?? 'webm';
    form.append('file', new Blob([new Uint8Array(request.audio)], { type: request.type }), `speech.${EXT[sub] ?? 'webm'}`);
    form.append('model', settings.model);
    form.append('mode', request.mode);
    form.append('language_code', request.language);
    // Key terms and word timings exist only in saaras:v4; sending them to another model is a 400.
    if (settings.model === 'saaras:v4') {
      if (request.keyterms.length) form.append('keyterms', JSON.stringify(request.keyterms));
      form.append('timestamp_granularity', 'word');
    }

    const timeout = AbortSignal.timeout(settings.timeoutMs);
    const both = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const started = Date.now();
    let response;
    try {
      response = await fetchImpl(`${settings.baseURL}/speech-to-text`, {
        method: 'POST',
        headers: { 'api-subscription-key': apiKey },
        body: form,
        signal: both,
      });
    } catch (error) {
      if (signal?.aborted) throw new TranscribeError('cancelled', 499);
      if (timeout.aborted) throw new TranscribeError('timeout', 504, `Sarvam did not answer within ${settings.timeoutMs / 1000} s.`);
      throw new TranscribeError('unreachable', 502, `Could not reach Sarvam: ${error instanceof Error ? error.message : String(error)}`);
    }
    const ms = Date.now() - started;
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) throw failureOf(response.status, body);
    const result = readReply(body, settings.model, ms);
    log(
      `Speech: ${(request.audio.length / 1024).toFixed(0)} KB ${request.type.split(';')[0]}, asked ${request.language}/${request.mode}, ` +
        `${request.keyterms.length} key terms → ${result.transcript ? `${result.transcript.length} characters` : 'no words'}` +
        `${result.language ? `, ${result.language}` : ''} in ${ms} ms`,
    );
    return result;
  };
}

/**
 * Any error, as a TranscribeError.
 * @param {unknown} error
 */
export function toTranscribeError(error) {
  if (error instanceof TranscribeError) return error;
  return new TranscribeError('unavailable', 503, error instanceof Error ? error.message : String(error));
}
