import { runtimeConfig } from '../../store/config';
import { worthSending } from '../audio/analyse';
import { canRecord, startRecorder, type RecorderFailure } from '../audio/recorder';
import { END_OF_SPEECH_MS, type SttErrorCode, type SttProvider, type SttSession } from './types';

/**
 * Sarvam AI speech to text (Saaras v4), through this app's server.
 *
 * Chosen as the primary engine for an Indian workshop: one model for Hindi,
 * Gujarati, English and 19 more Indian languages, a "codemix" mode that keeps
 * English words in English and Hindi or Gujarati words in their own script
 * (how technicians actually speak), language detection, and up to 50 of the
 * shop's own terms as hints.
 *
 * The page records the audio itself (see audio/recorder.ts), measures its
 * level, and POSTs the finished recording to /api/transcribe. The Sarvam key
 * is on the server; the page never sees it. On with SARVAM_API_KEY only.
 */

export const SARVAM_MAX_MS = 28_000;
/** Keep the header well under the server's header limit; most terms are short Latin words. */
const MAX_KEYTERM_HEADER = 6000;

const RECORDER_ERRORS: Record<RecorderFailure, SttErrorCode> = {
  'not-supported': 'not-supported',
  'insecure-context': 'insecure-context',
  'permission-denied': 'permission-denied',
  'no-microphone': 'no-microphone',
  'mic-busy': 'mic-busy',
  'bad-audio': 'bad-audio',
  unknown: 'unknown',
};

/** The server's reason, as the page's error code. */
export const SERVER_ERRORS: Record<string, SttErrorCode> = {
  disabled: 'not-configured',
  key_rejected: 'key-rejected',
  quota: 'quota',
  busy: 'service-busy',
  daily_limit: 'daily-limit',
  timeout: 'timeout',
  unreachable: 'service-unavailable',
  unavailable: 'service-unavailable',
  bad_reply: 'service-unavailable',
  bad_audio: 'bad-audio',
  empty_audio: 'bad-audio',
  too_large: 'bad-audio',
  unsupported_format: 'unsupported-format',
  forbidden: 'unknown',
  bad_request: 'unknown',
};

/** The shop's terms, as many as fit, in the order given (most important first). */
export function keytermHeader(phrases: string[] | undefined): string | undefined {
  const terms: string[] = [];
  for (const phrase of phrases ?? []) {
    const term = phrase.trim();
    if (!term || term.length > 64 || terms.length >= 50) continue;
    const next = encodeURIComponent(JSON.stringify([...terms, term]));
    if (next.length > MAX_KEYTERM_HEADER) break;
    terms.push(term);
  }
  return terms.length ? encodeURIComponent(JSON.stringify(terms)) : undefined;
}

export const sarvamSpeech: SttProvider = {
  id: 'sarvam',
  label: 'Sarvam AI (Saaras v4)',
  kind: 'cloud',
  requiresKey: true,
  role: 'primary',
  streams: false,
  detectsLanguage: true,

  availability() {
    if (!runtimeConfig().stt) return { available: false, reason: 'not-configured' };
    if (typeof window !== 'undefined' && window.isSecureContext === false) return { available: false, reason: 'insecure-context' };
    if (!canRecord()) return { available: false, reason: 'not-supported' };
    return { available: true };
  },

  start(options, handlers): SttSession {
    const abort = new AbortController();
    let cancelled = false;
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      handlers.onEnd?.();
    };
    const recorder = startRecorder({
      record: true,
      maxMs: Math.min(options.maxMs ?? SARVAM_MAX_MS, SARVAM_MAX_MS),
      pauseMs: END_OF_SPEECH_MS,
      settings: options.capture,
      onLevel: handlers.onLevel,
      onStart: handlers.onStart,
    });

    void (async () => {
      let recording;
      try {
        recording = await recorder.done;
      } catch (failure) {
        handlers.onError?.(RECORDER_ERRORS[failure as RecorderFailure] ?? 'unknown');
        end();
        return;
      }
      if (cancelled || recording.ended === 'cancelled') return end();
      const { report } = recording;
      // Nothing above the background, or no sound at all: no words to send, and none are made up.
      if (!worthSending(report) || !recording.blob) {
        handlers.onResult?.({ raw: '', engine: 'sarvam', audio: report, ended: recording.ended });
        return end();
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        handlers.onError?.('offline', undefined, report);
        return end();
      }

      handlers.onProcessing?.();
      const headers: Record<string, string> = {
        'Content-Type': recording.type.split(';')[0] ? recording.type : 'audio/webm',
        'X-Speech-Language': options.lang === 'auto' ? 'unknown' : options.lang,
        'X-Speech-Mode': 'codemix',
      };
      const terms = keytermHeader(options.phrases);
      if (terms) headers['X-Speech-Keyterms'] = terms;
      try {
        const response = await fetch('./api/transcribe', { method: 'POST', headers, body: recording.blob, signal: abort.signal });
        const body = (await response.json().catch(() => null)) as
          | { status: 'ok'; transcript: string; language: string | null; model: string; ms: number }
          | { status: 'error'; reason: string }
          | null;
        if (cancelled) return end();
        if (!response.ok || !body || body.status !== 'ok') {
          const reason = body && body.status === 'error' ? body.reason : '';
          handlers.onError?.(SERVER_ERRORS[reason] ?? (response.status >= 500 ? 'service-unavailable' : 'unknown'), reason, report);
          return end();
        }
        handlers.onText?.(body.transcript, true);
        handlers.onResult?.({
          raw: body.transcript,
          engine: 'sarvam',
          model: body.model,
          audio: report,
          language: body.language,
          ms: body.ms,
          ended: recording.ended,
        });
      } catch (error) {
        if (!cancelled) handlers.onError?.(navigator.onLine === false ? 'offline' : 'network', String(error), report);
      }
      end();
    })();

    return {
      stop: () => recorder.stop(),
      abort: () => {
        cancelled = true;
        recorder.cancel();
        abort.abort();
        end();
      },
    };
  },
};
