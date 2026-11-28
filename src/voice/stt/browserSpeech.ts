import type { SttAvailability, SttErrorCode, SttHandlers, SttProvider, SttSession } from './types';

/**
 * Browser-native speech recognition (the Web Speech API).
 *
 * No API key and nothing to install. Chrome and Edge send the audio to the
 * browser vendor's speech service, so it needs a network connection; Safari
 * uses Apple's dictation. Hindi mode ("hi-IN") returns Devanagari with
 * English words mixed in, which the parser transliterates.
 */

interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
  length: number;
}
interface RecognitionEvent {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
}
interface RecognitionErrorEvent {
  error: string;
  message?: string;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const ERRORS: Record<string, SttErrorCode> = {
  'not-allowed': 'permission-denied',
  'service-not-allowed': 'permission-denied',
  'audio-capture': 'no-microphone',
  'no-speech': 'no-speech',
  network: 'network',
  'language-not-supported': 'language-not-supported',
  aborted: 'aborted',
};

const isAndroid = (): boolean => typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

export const browserSpeech: SttProvider = {
  id: 'browser-speech',
  label: 'Browser speech recognition',
  kind: 'browser',
  requiresKey: false,

  availability(): SttAvailability {
    if (!ctor()) return { available: false, reason: 'not-supported' };
    // Microphones are only offered to pages on https:// or http://localhost.
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return { available: false, reason: 'insecure-context' };
    }
    return { available: true };
  },

  start(options, handlers: SttHandlers): SttSession {
    const Ctor = ctor();
    if (!Ctor) {
      handlers.onError?.('not-supported');
      handlers.onEnd?.();
      return { stop() {}, abort() {} };
    }
    const recognition = new Ctor();
    recognition.lang = options.lang;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    // Desktop: keep listening through short pauses; the composer stops it two
    // seconds after the words stop. Android ignores this and ends by itself.
    recognition.continuous = !isAndroid();

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      handlers.onEnd?.();
    };

    recognition.onstart = () => handlers.onStart?.();
    recognition.onresult = (event) => {
      // Rebuild from the start every time: some Android builds re-send earlier
      // text as "final" again, and appending would duplicate it.
      let finalText = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) finalText += piece.endsWith(' ') ? piece : `${piece} `;
        else interim += piece;
      }
      const text = `${finalText}${interim}`.replace(/\s+/g, ' ').trim();
      handlers.onText?.(text, interim.trim().length === 0);
    };
    recognition.onerror = (event) => {
      const code = ERRORS[event.error] ?? 'unknown';
      if (code !== 'aborted') handlers.onError?.(code, event.message || event.error);
    };
    recognition.onend = finish;

    try {
      recognition.start();
    } catch (error) {
      handlers.onError?.('unknown', error instanceof Error ? error.message : String(error));
      finish();
    }

    return {
      stop() {
        try {
          recognition.stop();
        } catch {
          finish();
        }
      },
      abort() {
        try {
          recognition.abort();
        } catch {
          /* already stopped */
        }
        finish();
      },
    };
  },
};
