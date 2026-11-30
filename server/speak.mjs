// @ts-check
/**
 * Spoken replies in natural Indian voices, through Sarvam AI's Bulbul.
 *
 * Off unless the shop sets its own Sarvam key on the server (SARVAM_API_KEY,
 * the same key as speech to text; SARVAM_TTS=off keeps listening on and this
 * off). With no key the page speaks with the phone's own voices.
 *
 * Each language gets a native, conversational voice of that language, so a
 * Gujarati reply sounds Gujarati, a Marathi one Marathi, a Kannada one Kannada,
 * and English is Indian English. Hindi gets an everyday spoken-Hindi voice and
 * Hinglish a Hindi-English code-mixing one. Sarvam's catalogue names each
 * voice by language and style, not by city, so "a Delhi accent" is the closest
 * conversational Hindi voice, not a promise; any voice can be changed in .env.
 *
 * Request and reply follow Sarvam's official SDK (npm "sarvamai" 1.1.23):
 *   POST {base}/text-to-speech, JSON, header api-subscription-key
 *   { text (up to 2,500 characters), language_code (hi-IN, en-IN, gu-IN, mr-IN,
 *     kn-IN, …), speaker (lowercase; must match the model), model ("bulbul:v3"
 *     or "bulbul:v4-flash"), pace 0.5–2.0, output_audio_codec ("mp3", …),
 *     enable_preprocessing (normalises English words and numbers) }
 *   → { request_id, audios: [base64 audio] }
 * What is said is never logged; only how long it was and why a request failed.
 */

export const DEFAULT_MODEL = 'bulbul:v4-flash';
const MODELS = new Set(['bulbul:v4-flash', 'bulbul:v3']);
export const MAX_TEXT = 2500;
const TIMEOUT_MS = 20_000;

/** The app's languages and the language code Sarvam takes for each. */
export const LANGUAGE_CODE = /** @type {const} */ ({ hinglish: 'hi-IN', hi: 'hi-IN', en: 'en-IN', gu: 'gu-IN', mr: 'mr-IN', kn: 'kn-IN' });

/**
 * Default voices for bulbul:v4-flash: one conversational persona per language,
 * all from Sarvam's catalogue (persona names are `<name>_<language>_<style>`).
 * bulbul:v3 uses plain names; its default is the same speaker for every language.
 */
export const DEFAULT_VOICES = /** @type {const} */ ({
  'bulbul:v4-flash': {
    hi: 'amit_hi_conversational',
    hinglish: 'shubh_enhi_companion',
    en: 'dev_en_conversational',
    gu: 'bhavik_gu_conversation',
    mr: 'nilesh_mr_conversation',
    kn: 'chetan_kn_conversation',
  },
  'bulbul:v3': { hi: 'amit', hinglish: 'amit', en: 'dev', gu: 'amit', mr: 'amit', kn: 'amit' },
});

export class SpeakError extends Error {
  /** @param {string} reason @param {number} status @param {string} [detail] */
  constructor(reason, status, detail) {
    super(detail ?? reason);
    this.reason = reason;
    this.status = status;
  }
}

/** @param {string | undefined} value @param {number} fallback @param {number} max */
const positive = (value, fallback, max) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), max) : fallback;
};

/** @param {string | undefined} value */
function safeBase(value) {
  const text = (value ?? '').trim().replace(/\/+$/, '');
  if (!text) return 'https://api.sarvam.ai';
  try {
    const url = new URL(text);
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return text;
  } catch {
    /* fall through */
  }
  return 'https://api.sarvam.ai';
}

/** A speaker name as Sarvam spells them: lowercase letters, digits and underscores. */
const VOICE = /^[a-z][a-z0-9_]{1,60}$/;

/**
 * @typedef {object} SpeakSettings
 * @property {boolean} enabled
 * @property {string} model
 * @property {string} baseURL
 * @property {Record<keyof typeof LANGUAGE_CODE, string>} voices
 * @property {number} pace
 * @property {number} dailyLimit
 * @property {number} timeoutMs
 */

/**
 * @param {Record<string, string | undefined>} env
 * @returns {SpeakSettings}
 */
export function speakSettings(env) {
  const asked = (env.SARVAM_TTS_MODEL ?? '').trim();
  if (asked && !MODELS.has(asked)) console.warn(`SARVAM_TTS_MODEL "${asked}" is not a voice model this app knows. Using ${DEFAULT_MODEL}.`);
  const model = MODELS.has(asked) ? asked : DEFAULT_MODEL;
  const defaults = DEFAULT_VOICES[/** @type {keyof typeof DEFAULT_VOICES} */ (model)];
  /** @type {Record<string, string>} */
  const voices = {};
  for (const lang of /** @type {Array<keyof typeof LANGUAGE_CODE>} */ (Object.keys(LANGUAGE_CODE))) {
    const own = (env[`SARVAM_VOICE_${lang.toUpperCase()}`] ?? '').trim().toLowerCase();
    if (own && !VOICE.test(own)) console.warn(`SARVAM_VOICE_${lang.toUpperCase()} is not a voice name. Using ${defaults[lang]}.`);
    voices[lang] = own && VOICE.test(own) ? own : defaults[lang];
  }
  const pace = Number(env.SARVAM_TTS_PACE);
  const off = /^(off|0|false|no)$/i.test((env.SARVAM_TTS ?? '').trim());
  return {
    enabled: !!env.SARVAM_API_KEY?.trim() && !off,
    model,
    baseURL: safeBase(env.SARVAM_BASE_URL),
    voices: /** @type {SpeakSettings['voices']} */ (voices),
    pace: Number.isFinite(pace) && pace >= 0.5 && pace <= 2 ? pace : 1,
    dailyLimit: positive(env.SPEAK_DAILY_LIMIT, 3000, 1_000_000),
    timeoutMs: TIMEOUT_MS,
  };
}

/**
 * Check what the page sent.
 * @param {any} body
 * @returns {{ text: string, lang: keyof typeof LANGUAGE_CODE }}
 */
export function validateSpeak(body) {
  if (!body || typeof body !== 'object') throw new SpeakError('bad_request', 400);
  const lang = String(body.lang ?? '');
  if (!(lang in LANGUAGE_CODE)) throw new SpeakError('bad_request', 400, 'Unknown language.');
  const text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
  if (!text) throw new SpeakError('bad_request', 400, 'Nothing to say.');
  if (text.length > MAX_TEXT) throw new SpeakError('too_large', 413);
  return { text, lang: /** @type {keyof typeof LANGUAGE_CODE} */ (lang) };
}

/**
 * @param {{ apiKey: string, settings: SpeakSettings, fetchImpl?: typeof fetch, log?: (line: string) => void }} deps
 */
export function createSpeaker({ apiKey, settings, fetchImpl = fetch, log = () => {} }) {
  /**
   * The same line in the same voice is made once and kept for a while: the
   * demo and common replies ("Kaam bane toh batao") cost one request, not one
   * per hearing. At most 300 clips, about 60 KB each.
   * @type {Map<string, Buffer>}
   */
  const cache = new Map();

  /**
   * @param {{ text: string, lang: keyof typeof LANGUAGE_CODE }} request
   * @param {AbortSignal} [signal]
   * @param {() => void} [beforeNew] Called just before a new clip is asked for (not for a kept one); may throw to refuse.
   * @returns {Promise<{ audio: Buffer, type: string, cached: boolean }>}
   */
  return async function speak(request, signal, beforeNew) {
    const speaker = settings.voices[request.lang];
    const key = `${settings.model}|${speaker}|${settings.pace}|${request.lang}|${request.text}`;
    const kept = cache.get(key);
    if (kept) {
      // Most recently used goes to the back.
      cache.delete(key);
      cache.set(key, kept);
      return { audio: kept, type: 'audio/mpeg', cached: true };
    }
    beforeNew?.();
    const timeout = AbortSignal.timeout(settings.timeoutMs);
    const both = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const started = Date.now();
    let response;
    try {
      response = await fetchImpl(`${settings.baseURL}/text-to-speech`, {
        method: 'POST',
        headers: { 'api-subscription-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: request.text,
          language_code: LANGUAGE_CODE[request.lang],
          speaker,
          model: settings.model,
          pace: settings.pace,
          output_audio_codec: 'mp3',
          enable_preprocessing: true,
        }),
        signal: both,
      });
    } catch (error) {
      if (signal?.aborted) throw new SpeakError('cancelled', 499);
      if (timeout.aborted) throw new SpeakError('timeout', 504, `Sarvam did not answer within ${settings.timeoutMs / 1000} s.`);
      throw new SpeakError('unreachable', 502, `Could not reach Sarvam: ${error instanceof Error ? error.message : String(error)}`);
    }
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) {
      const detail = body?.error?.message ?? body?.message ?? body?.detail;
      const reason = response.status === 401 || response.status === 403 ? 'key_rejected' : response.status === 429 ? 'busy' : response.status >= 500 ? 'unavailable' : 'refused';
      throw new SpeakError(reason, response.status === 429 ? 429 : 502, `Sarvam error ${response.status}${detail ? `: ${String(detail).slice(0, 200)}` : ''}`);
    }
    const clip = Array.isArray(body?.audios) && typeof body.audios[0] === 'string' ? body.audios[0] : '';
    if (!clip) throw new SpeakError('empty', 502, 'Sarvam sent no audio.');
    const audio = Buffer.from(clip, 'base64');
    if (!audio.length) throw new SpeakError('empty', 502, 'Sarvam sent no audio.');
    cache.set(key, audio);
    if (cache.size > 300) cache.delete(/** @type {string} */ (cache.keys().next().value));
    log(`Voice: ${request.text.length} characters, ${request.lang}, ${speaker} → ${(audio.length / 1024).toFixed(0)} KB in ${Date.now() - started} ms`);
    return { audio, type: 'audio/mpeg', cached: false };
  };
}

/** @param {unknown} error */
export function toSpeakError(error) {
  if (error instanceof SpeakError) return error;
  return new SpeakError('unavailable', 503, error instanceof Error ? error.message : String(error));
}
