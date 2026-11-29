import type { AudioReport } from '../audio/analyse';
import { canMeasure, startRecorder, type RecorderSession } from '../audio/recorder';
import type { SttAvailability, SttErrorCode, SttHandlers, SttProvider, SttSession } from './types';

/**
 * Browser-native speech recognition (the Web Speech API).
 *
 * No API key and nothing to install. Chrome and Edge send the audio to the
 * browser vendor's speech service, so it needs a network connection; Safari
 * uses Apple's dictation. Hindi mode ("hi-IN") returns Devanagari with
 * English words mixed in, which the parser transliterates.
 *
 * This is the fallback, used when no Sarvam key is set on the server. It
 * listens in one language per recording, its accuracy on workshop Hinglish
 * and Gujarati is lower, and it is run by the browser vendor, not this app.
 *
 * Where it is safe to open the microphone twice (not on Android, where the
 * second stream can take the microphone from the engine), the level is
 * measured alongside, so a weak input can be told apart from a failed
 * transcript. Without a measurement the app never says the input was weak.
 */

interface RecognitionAlternative {
  transcript: string;
  confidence?: number;
}
interface RecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternative;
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
  /** Contextual biasing, in browsers that have it. */
  phrases?: unknown;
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

/** How many guesses to ask the engine for when the app can choose among them. */
const GUESSES = 5;
/** How strongly to lean towards the shop's own words (the scale runs 0 to 10). */
const PHRASE_BOOST = 3;

type PhraseCtor = new (phrase: string, boost?: number) => unknown;
const phraseCtor = (): PhraseCtor | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as { SpeechRecognitionPhrase?: PhraseCtor }).SpeechRecognitionPhrase;

/** Set once an engine has refused a phrase list, so it is not offered one again. */
let phrasesRefused = false;

/** Longest the fallback listens for in one go. */
const MAX_LISTEN_MS = 60_000;
/** Android stops the engine at every pause; it is started again this many times without new words before giving up. */
const MAX_IDLE_RESTARTS = 2;

export const browserSpeech: SttProvider = {
  id: 'browser-speech',
  label: 'Browser speech recognition',
  kind: 'browser',
  requiresKey: false,
  role: 'fallback',
  streams: true,
  detectsLanguage: false,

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
    let ended = false;
    let retrying = false;
    /** The person tapped Stop (or the app cancelled): do not start the engine again. */
    let stopping = false;
    const startedAt = Date.now();
    /** Text from earlier runs of the engine in this recording (Android ends it at every pause). */
    let committed = '';
    /** Latest text of the current run. */
    let currentText = '';
    let idleRestarts = 0;
    let gotSpeech = false;
    let reportedError = false;
    const confidences: number[] = [];

    // The level, measured alongside where that is safe.
    let meter: RecorderSession | null = null;
    let audio: AudioReport | undefined;
    if (!isAndroid() && canMeasure()) {
      meter = startRecorder({ record: false, maxMs: MAX_LISTEN_MS + 5000, pauseMs: 1e9, nothingMs: 1e9, settings: options.capture, onLevel: handlers.onLevel });
      meter.done.then((r) => (audio = r.report)).catch(() => undefined);
    }

    const joined = () => `${committed} ${currentText}`.replace(/\s+/g, ' ').trim();
    const finish = () => {
      if (ended) return;
      ended = true;
      const deliver = () => {
        const raw = joined();
        const confidence = confidences.length ? Math.min(...confidences) : undefined;
        if (!reportedError) handlers.onResult?.({ raw, engine: 'browser-speech', audio, confidence });
        handlers.onEnd?.();
      };
      if (meter) {
        const m = meter;
        meter = null;
        m.stop();
        // The report is ready a moment after the stream closes. The words never
        // wait on the meter: if it is slow or never got the microphone, they go without it.
        let sent = false;
        const once = () => {
          if (sent) return;
          sent = true;
          deliver();
        };
        void m.done.then(once, once);
        window.setTimeout(() => {
          m.cancel();
          once();
        }, 300);
      } else deliver();
    };

    /** Guesses already chosen for a stretch of speech, so the text does not flicker between events. */
    const chosen = new Map<string, number>();
    /** `alone`: this stretch is, so far, everything that was said. The choice is made afresh once it is not. */
    const best = (result: RecognitionResult, alone: boolean): string => {
      if (!options.choose || !result.isFinal || result.length < 2) return result[0]?.transcript ?? '';
      const alternatives: string[] = [];
      for (let j = 0; j < result.length; j++) alternatives.push(result[j]?.transcript ?? '');
      const key = `${alone ? 1 : 0}\u0001${alternatives.join('\u0001')}`;
      let index = chosen.get(key);
      if (index === undefined) {
        try {
          index = options.choose(alternatives, { alone });
        } catch {
          index = 0;
        }
        if (!(index >= 0 && index < alternatives.length)) index = 0;
        chosen.set(key, index);
      }
      return alternatives[index];
    };

    const make = (withPhrases: boolean): Recognition => {
      const recognition = new Ctor();
      recognition.lang = options.lang;
      recognition.interimResults = true;
      recognition.maxAlternatives = options.choose ? GUESSES : 1;
      // Desktop: keep listening through short pauses; the composer stops it two
      // seconds after the words stop. Android ignores this and ends by itself.
      recognition.continuous = !isAndroid();

      // Lean towards the shop's own words where the browser can. A browser
      // that cannot simply ignores this, or says so and is asked again without.
      const Phrase = phraseCtor();
      if (withPhrases && Phrase && options.phrases?.length && 'phrases' in recognition) {
        try {
          recognition.phrases = options.phrases.map((phrase) => new Phrase(phrase, PHRASE_BOOST));
        } catch {
          phrasesRefused = true;
        }
      }

      let announced = false;
      recognition.onstart = () => {
        if (announced || committed) return;
        announced = true;
        handlers.onStart?.();
      };
      recognition.onresult = (event) => {
        // Rebuild from the start every time: some Android builds re-send earlier
        // text as "final" again, and appending would duplicate it.
        let finalText = '';
        let interim = '';
        const alone = event.results.length === 1 && !committed;
        const runConfidences: number[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const piece = best(result, alone);
          if (result.isFinal) {
            finalText += piece.endsWith(' ') ? piece : `${piece} `;
            // Only the engine's own figure, and only when it gave one (Chrome reports 0 when it has none).
            let chosen: RecognitionAlternative | undefined;
            for (let j = 0; j < result.length; j++) if (result[j]?.transcript === piece) chosen = chosen ?? result[j];
            if (chosen && typeof chosen.confidence === 'number' && chosen.confidence > 0) runConfidences.push(chosen.confidence);
          } else interim += piece;
        }
        currentText = `${finalText}${interim}`.replace(/\s+/g, ' ').trim();
        if (currentText) {
          gotSpeech = true;
          idleRestarts = 0;
        }
        if (interim.trim().length === 0) confidences.splice(0, confidences.length, ...runConfidences);
        handlers.onText?.(joined(), interim.trim().length === 0);
      };
      recognition.onerror = (event) => {
        if (event.error === 'phrases-not-supported' && withPhrases) {
          // This engine takes no phrase list: start again without one.
          phrasesRefused = true;
          retrying = true;
          return;
        }
        const code = ERRORS[event.error] ?? 'unknown';
        // "No speech" is not a fault: the recording ends with no words, and the app says so.
        if (code === 'aborted' || code === 'no-speech') return;
        reportedError = true;
        handlers.onError?.(code, event.message || event.error, audio);
      };
      recognition.onend = () => {
        if (retrying && !ended) {
          retrying = false;
          current = make(false);
          begin();
          return;
        }
        // Android ends the engine at the first pause. Unless the person tapped
        // Stop, listen on, keeping what was said, so a sentence with a pause in
        // it is not cut in two.
        const mayContinue = !recognition.continuous && !stopping && !reportedError && Date.now() - startedAt < MAX_LISTEN_MS;
        if (mayContinue && gotSpeech && idleRestarts < MAX_IDLE_RESTARTS) {
          committed = joined();
          currentText = '';
          idleRestarts += 1;
          current = make(!phrasesRefused);
          begin();
          return;
        }
        finish();
      };
      return recognition;
    };

    const begin = () => {
      try {
        current.start();
      } catch (error) {
        handlers.onError?.('unknown', error instanceof Error ? error.message : String(error));
        finish();
      }
    };

    let current = make(!phrasesRefused);
    begin();

    return {
      stop() {
        stopping = true;
        try {
          current.stop();
        } catch {
          finish();
        }
      },
      abort() {
        stopping = true;
        reportedError = true;
        retrying = false;
        try {
          current.abort();
        } catch {
          /* already stopped */
        }
        finish();
      },
    };
  },
};
