import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Choice, Heard, InputSource, Payload } from '../domain/types';
import type { CaptureSettings } from './audio/recorder';
import { SARVAM_MAX_MS } from './stt/sarvam';
import { activeSttProvider, STT_PROVIDERS } from './stt/registry';
import { END_OF_SPEECH_MS, type SttErrorCode, type SttResult, type SttSession } from './stt/types';
import { stopSpeaking } from './tts/browserTts';
import { earcon, primeEarcons } from './earcon';
import { setVoiceBusy } from '../app/uiState';

/** Typed text sends this long after the keys stop, as the brief asks. */
export const SEND_DELAY_MS = 2000;
/**
 * A transcript waits this long on screen before it is sent, so it can be read
 * and corrected first. Touching the text stops the countdown.
 */
export const REVIEW_MS = 4000;
/** A sample button shows its line briefly, then sends. */
const SAMPLE_DELAY_MS = 550;
/** Long enough to see "working it out", short enough to feel instant. */
const THINK_MS = 260;
/** Text that lands this many characters at once came from dictation or paste, not keystrokes. */
const BURST_CHARS = 12;
/** If the speech engine has not even started by now, it never will. */
const MIC_START_TIMEOUT_MS = 5000;
/** The same, when the browser may still be showing its "allow microphone?" prompt. */
const MIC_PROMPT_TIMEOUT_MS = 30000;
/** For an engine that streams words: after words, this long with no new words and no speech ends the recording. */
export const WORDS_PAUSE_MS = END_OF_SPEECH_MS;
/** Below this, the engine's own confidence means "check the words": the transcript is not sent by itself. */
export const LOW_CONFIDENCE = 0.55;
/** Longest the browser fallback listens. */
const BROWSER_MAX_MS = 60_000;

/** Has the person already allowed the microphone? Unknown counts as "maybe still deciding". */
async function micAlreadyGranted(): Promise<boolean> {
  try {
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return status.state === 'granted';
  } catch {
    return false;
  }
}

const BURST_INPUT_TYPES = new Set([
  'insertFromPaste', 'insertFromDrop', 'insertFromDictation', 'insertDictationResult', 'insertReplacementText',
]);

/**
 * idle → listening → (processing, for a recorded engine) → review → thinking.
 * `countdown` is typed or dictated text about to send.
 */
export type ComposerPhase = 'idle' | 'listening' | 'processing' | 'review' | 'countdown' | 'thinking';

export interface ComposerOptions {
  micLang: string;
  /** Picks among the speech engine's guesses; see `voice/rerank.ts`. */
  chooseHeard?(alternatives: string[], info: { alone: boolean }): number;
  /** Words the speech engine should lean towards, most important first. */
  phrases?: string[];
  /** Turns the engine's raw text into the text shown for review; the raw text is kept as well. */
  normalize?(raw: string): string;
  capture?: CaptureSettings;
  /** `replyTo` is set for a tap: the message whose button was pressed. `heard` is set for speech. */
  onSend(text: string, source: InputSource, payload?: Payload, replyTo?: string, heard?: Heard): void;
  /** Called the moment the person starts to speak or type, so the app stops talking. */
  onActivity?(): void;
}

/**
 * One input, four ways in: Wispr Flow (or any dictation) typing into the box,
 * the Bolo microphone button, plain typing, and sample buttons.
 *
 * Speech: tap Bolo, speak, tap Stop (or pause). The words are shown for review
 * with a short countdown, and can be corrected, sent at once, or recorded
 * again. Nothing heard is ever sent as something else, and nothing is sent
 * that the engine did not return.
 */
export function useComposer({ micLang, onSend, onActivity, chooseHeard, phrases, normalize, capture }: ComposerOptions) {
  const [text, setTextState] = useState('');
  const [source, setSourceState] = useState<InputSource>('typed');
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [thinking, setThinking] = useState(false);
  /** Changes every time the countdown restarts, so the ring animation restarts too. */
  const [countdownKey, setCountdownKey] = useState(0);
  const [countdownMs, setCountdownMs] = useState<number | null>(null);
  const [micError, setMicError] = useState<SttErrorCode | null>(null);
  const [level, setLevel] = useState(0);
  /** While listening, after speech: how long until the recording ends and is sent on. Null while speaking. */
  const [sendInMs, setSendInMs] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [maxMs, setMaxMs] = useState(0);
  /** What the engine returned for the text now in the box. Null for typed text. */
  const [heard, setHeardState] = useState<Heard | null>(null);
  /** The transcript needs a look before it goes (the engine was unsure, or it was edited). */
  const [hold, setHold] = useState<'unsure' | 'edited' | null>(null);

  // Going to the main page asks first while a recording is running or being transcribed.
  useEffect(() => {
    setVoiceBusy(listening || processing);
    return () => setVoiceBusy(false);
  }, [listening, processing]);

  const textRef = useRef('');
  const sourceRef = useRef<InputSource>('typed');
  const heardRef = useRef<Heard | null>(null);
  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef<SttSession | null>(null);
  /** Identifies the live microphone session; results from an older one are ignored. */
  const micTokenRef = useRef<symbol | null>(null);
  /** Guards against a speech engine that never answers. */
  const watchdogRef = useRef<number | null>(null);
  const pauseRef = useRef<number | null>(null);
  const clockRef = useRef<number | null>(null);
  const composingRef = useRef(false);
  /** A tap is on its way: a second tap must not answer the question that comes next. */
  const tapBusyRef = useRef(false);
  const onSendRef = useRef(onSend);
  const onActivityRef = useRef(onActivity);
  const chooseRef = useRef(chooseHeard);
  const phrasesRef = useRef(phrases);
  const normalizeRef = useRef(normalize);
  const captureRef = useRef(capture);
  onSendRef.current = onSend;
  onActivityRef.current = onActivity;
  chooseRef.current = chooseHeard;
  phrasesRef.current = phrases;
  normalizeRef.current = normalize;
  captureRef.current = capture;

  const setText = useCallback((value: string, from: InputSource) => {
    textRef.current = value;
    sourceRef.current = from;
    setTextState(value);
    setSourceState(from);
  }, []);

  const setHeard = useCallback((value: Heard | null) => {
    heardRef.current = value;
    setHeardState(value);
  }, []);

  const cancelTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setCountdownMs(null);
  }, []);

  const dispatch = useCallback((value: string, from: InputSource, payload?: Payload, replyTo?: string, heardNow?: Heard) => {
    setThinking(true);
    if (from === 'tap') tapBusyRef.current = true;
    window.setTimeout(() => {
      setThinking(false);
      if (from === 'tap') tapBusyRef.current = false;
      onSendRef.current(value, from, payload, replyTo, heardNow);
    }, THINK_MS);
  }, []);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) window.clearTimeout(watchdogRef.current);
    watchdogRef.current = null;
  }, []);
  const clearPause = useCallback(() => {
    if (pauseRef.current !== null) window.clearInterval(pauseRef.current);
    pauseRef.current = null;
    setSendInMs(null);
  }, []);
  const stopClock = useCallback(() => {
    if (clockRef.current !== null) window.clearInterval(clockRef.current);
    clockRef.current = null;
  }, []);

  /** End the microphone. `discard` throws away what it heard; otherwise the engine delivers its result. */
  const endMic = useCallback(
    (discard: boolean) => {
      const session = sessionRef.current;
      clearWatchdog();
      clearPause();
      if (!session) return;
      sessionRef.current = null;
      setListening(false);
      stopClock();
      setLevel(0);
      if (discard) {
        micTokenRef.current = null;
        setProcessing(false);
        session.abort();
      } else {
        session.stop();
      }
    },
    [clearPause, clearWatchdog, stopClock],
  );

  const sendNow = useCallback(() => {
    cancelTimer();
    const value = textRef.current.trim();
    const from = sourceRef.current;
    const heardNow = heardRef.current;
    endMic(true);
    setText('', 'typed');
    setHeard(null);
    setHold(null);
    if (!value) return;
    // The raw transcript goes along with what is sent, so both are kept.
    const sentHeard = heardNow && from === 'mic' ? { ...heardNow, edited: value !== heardNow.shown.trim() } : undefined;
    dispatch(value, from, undefined, undefined, sentHeard);
  }, [cancelTimer, dispatch, endMic, setHeard, setText]);

  const arm = useCallback(
    (delay: number = SEND_DELAY_MS) => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = null;
      if (!textRef.current.trim() || composingRef.current) {
        setCountdownMs(null);
        return;
      }
      setCountdownMs(delay);
      setCountdownKey((k) => k + 1);
      timerRef.current = window.setTimeout(sendNow, delay);
    },
    [sendNow],
  );

  /** Typing, paste, and dictation tools all arrive here. */
  const onChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      const value = event.target.value;
      const inputType = (event.nativeEvent as InputEvent).inputType ?? '';
      const added = value.length - textRef.current.length;
      const burst = BURST_INPUT_TYPES.has(inputType) || added >= BURST_CHARS;
      if (sessionRef.current) endMic(true);
      stopSpeaking();
      onActivityRef.current?.();
      setMicError(null);
      // Correcting a transcript: it stays what was heard, now edited, and waits for Send.
      if (sourceRef.current === 'mic' && heardRef.current && value) {
        cancelTimer();
        setHold('edited');
        setText(value, 'mic');
        return;
      }
      const previous = textRef.current.length ? sourceRef.current : 'typed';
      const from: InputSource = !value ? 'typed' : burst ? 'dictation' : previous === 'dictation' ? 'dictation' : 'typed';
      if (!value) {
        setHeard(null);
        setHold(null);
      }
      setText(value, from);
      // Voice typing and dictation tools wait the same 3 s of quiet as the microphone, so a
      // pause to think never sends half a sentence; typed text keeps the brief's 2 s.
      arm(from === 'dictation' ? END_OF_SPEECH_MS : SEND_DELAY_MS);
    },
    [arm, cancelTimer, endMic, setHeard, setText],
  );

  /** Touching a transcript under review stops its countdown, so it can be read and corrected. */
  const pauseReview = useCallback(() => {
    if (sourceRef.current === 'mic' && heardRef.current && timerRef.current !== null) {
      cancelTimer();
      setHold((h) => h ?? 'edited');
    }
  }, [cancelTimer]);

  const onCompositionStart = useCallback(() => {
    composingRef.current = true;
    cancelTimer();
  }, [cancelTimer]);
  const onCompositionEnd = useCallback(() => {
    composingRef.current = false;
    // A phone keyboard's voice typing arrives as composition: it waits 3 s, like the microphone.
    if (sourceRef.current !== 'mic') arm(END_OF_SPEECH_MS);
  }, [arm]);

  const clear = useCallback(() => {
    cancelTimer();
    endMic(true);
    setText('', 'typed');
    setHeard(null);
    setHold(null);
  }, [cancelTimer, endMic, setHeard, setText]);

  /** The engine's finished result: show it for review, or say why there are no words. */
  const takeResult = useCallback(
    (result: SttResult, engineLabel: string) => {
      setProcessing(false);
      const raw = result.raw.trim();
      const shown = raw ? (normalizeRef.current?.(raw) ?? raw) : '';
      const note: Heard = {
        engine: result.engine,
        engineLabel,
        model: result.model,
        raw: result.raw,
        shown,
        audio: result.audio?.verdict,
        level: result.audio ? { speechDb: result.audio.speechDb, noiseDb: result.audio.noiseDb, activeMs: result.audio.activeMs } : undefined,
        confidence: result.confidence,
        language: result.language ?? undefined,
        ms: result.ms,
        cut: result.ended === 'limit',
      };
      if (!raw) {
        // No words: the conversation says why, from what was measured, and offers buttons after two tries.
        setText('', 'typed');
        setHeard(null);
        setHold(null);
        dispatch('', 'mic', undefined, undefined, note);
        return;
      }
      setHeard(note);
      setText(shown, 'mic');
      const unsure = typeof result.confidence === 'number' && result.confidence < LOW_CONFIDENCE;
      setHold(unsure ? 'unsure' : null);
      if (unsure) cancelTimer();
      else arm(REVIEW_MS);
    },
    [arm, cancelTimer, dispatch, setHeard, setText],
  );

  const startMic = useCallback(() => {
    const provider = activeSttProvider();
    if (!provider) {
      // The first engine that could be used says why it is not.
      const reason = STT_PROVIDERS.map((p) => p.availability().reason).find((r) => r && r !== 'not-configured') ?? 'not-supported';
      setMicError(reason);
      return;
    }
    stopSpeaking();
    // Wake the audio from the tap itself, so the "listening" sound is allowed to play.
    primeEarcons();
    onActivityRef.current?.();
    cancelTimer();
    setMicError(null);
    setText('', 'mic');
    setHeard(null);
    setHold(null);
    setLevel(0);
    setElapsedMs(0);
    const limit = provider.id === 'sarvam' ? SARVAM_MAX_MS : BROWSER_MAX_MS;
    setMaxMs(limit);
    setListening(true);

    const token = Symbol('mic');
    micTokenRef.current = token;
    let gotResult = false;
    let failed = false;
    // A rising sound the moment the microphone is really listening, a falling one when it stops.
    let chimed = false;
    let chimedOff = false;
    const chimeOn = () => {
      if (chimed) return;
      chimed = true;
      earcon('start');
    };
    const chimeOff = () => {
      if (!chimed || chimedOff) return;
      chimedOff = true;
      earcon('stop');
    };

    const startClock = () => {
      stopClock();
      const began = Date.now();
      clockRef.current = window.setInterval(() => {
        if (micTokenRef.current === token) setElapsedMs(Date.now() - began);
      }, 200);
    };

    /** The engine never began: say so, rather than wait for ever. */
    const giveUp = () => {
      if (micTokenRef.current !== token) return;
      micTokenRef.current = null;
      const stuck = sessionRef.current;
      sessionRef.current = null;
      watchdogRef.current = null;
      stuck?.abort();
      stopClock();
      setListening(false);
      setMicError('unknown');
    };
    const watch = (ms: number) => {
      clearWatchdog();
      watchdogRef.current = window.setTimeout(giveUp, ms);
    };
    const startedRef = { current: false };
    // Wait longer while the browser may be asking for permission.
    watch(MIC_PROMPT_TIMEOUT_MS);
    void micAlreadyGranted().then((granted) => {
      if (granted && micTokenRef.current === token && !startedRef.current) watch(MIC_START_TIMEOUT_MS);
    });

    /** After the last words, wait for quiet; any speech starts the wait again. Shown as a countdown. */
    const armPause = () => {
      clearPause();
      const until = Date.now() + WORDS_PAUSE_MS;
      setSendInMs(WORDS_PAUSE_MS);
      pauseRef.current = window.setInterval(() => {
        if (micTokenRef.current !== token || !sessionRef.current) return clearPause();
        const left = until - Date.now();
        setSendInMs(Math.max(0, left));
        if (left <= 0) {
          clearPause();
          endMic(false);
        }
      }, 100);
    };

    const session = provider.start(
      {
        lang: micLang,
        // Read at the moment of choosing, so the guess is judged against the question now on screen.
        choose: (alternatives, info) => chooseRef.current?.(alternatives, info) ?? 0,
        phrases: phrasesRef.current,
        capture: captureRef.current,
        maxMs: limit,
      },
      {
        onStart: () => {
          if (micTokenRef.current !== token) return;
          setSendInMs(null);
          startedRef.current = true;
          clearWatchdog();
          startClock();
          chimeOn();
        },
        onLevel: (value, _elapsed, speaking, quietMs) => {
          if (micTokenRef.current !== token) return;
          setLevel(value);
          if (provider.streams) {
            // The browser engine: speech heard again restarts the wait after the last words.
            if (speaking && pauseRef.current !== null) armPause();
            return;
          }
          // A recorded engine: the recorder measures the quiet after speech and stops by itself at the limit.
          setSendInMs(quietMs ? Math.max(0, END_OF_SPEECH_MS - quietMs) : null);
        },
        onText: (words, final) => {
          if (micTokenRef.current !== token || !provider.streams) return;
          if (!startedRef.current) {
            startedRef.current = true;
            clearWatchdog();
            startClock();
            chimeOn();
          }
          // Live words, shown as they come. Nothing is sent while the person is speaking.
          setText(words, 'mic');
          clearPause();
          if (words.trim() && final) armPause();
        },
        onProcessing: () => {
          if (micTokenRef.current !== token) return;
          chimeOff();
          setSendInMs(null);
          setListening(false);
          stopClock();
          setLevel(0);
          setProcessing(true);
        },
        onResult: (result) => {
          if (micTokenRef.current !== token || gotResult) return;
          gotResult = true;
          takeResult(result, provider.label);
        },
        onError: (code) => {
          if (micTokenRef.current !== token) return;
          clearWatchdog();
          failed = true;
          setProcessing(false);
          setMicError(code);
        },
        onEnd: () => {
          if (micTokenRef.current !== token) return;
          chimeOff();
          clearWatchdog();
          clearPause();
          stopClock();
          micTokenRef.current = null;
          sessionRef.current = null;
          setListening(false);
          setProcessing(false);
          setLevel(0);
          // An engine that ended without a result or an error heard nothing.
          if (!gotResult && !failed) takeResult({ raw: textRef.current, engine: provider.id }, provider.label);
        },
      },
    );
    if (micTokenRef.current !== token) return;
    sessionRef.current = session;
  }, [cancelTimer, clearPause, clearWatchdog, endMic, micLang, setHeard, setText, stopClock, takeResult]);

  const toggleMic = useCallback(() => {
    if (sessionRef.current) {
      // Stop: the engine finishes, and the words come up for review.
      endMic(false);
      return;
    }
    startMic();
  }, [endMic, startMic]);

  /** Record again: drop what is in the box and listen afresh. */
  const retry = useCallback(() => {
    clear();
    startMic();
  }, [clear, startMic]);

  /** A demo sample: shown in the box for a moment, marked as a sample, then sent. */
  const runSample = useCallback(
    (line: string) => {
      endMic(true);
      stopSpeaking();
      onActivityRef.current?.();
      setMicError(null);
      setHeard(null);
      setHold(null);
      setText(line, 'sample');
      arm(SAMPLE_DELAY_MS);
    },
    [arm, endMic, setHeard, setText],
  );

  /**
   * A tap on an answer button. `replyTo` is the message the button belongs to;
   * a tap that lands after the conversation has moved on is dropped.
   */
  const tap = useCallback(
    (choice: Choice, replyTo?: string) => {
      if (tapBusyRef.current) return;
      cancelTimer();
      endMic(true);
      stopSpeaking();
      onActivityRef.current?.();
      setText('', 'typed');
      setHeard(null);
      setHold(null);
      dispatch(choice.label, 'tap', choice.payload, replyTo);
    },
    [cancelTimer, dispatch, endMic, setHeard, setText],
  );

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (watchdogRef.current !== null) window.clearTimeout(watchdogRef.current);
      if (pauseRef.current !== null) window.clearTimeout(pauseRef.current);
      if (clockRef.current !== null) window.clearInterval(clockRef.current);
      micTokenRef.current = null;
      sessionRef.current?.abort();
    },
    [],
  );

  const inReview = !!heard && source === 'mic' && !!text;
  const phase: ComposerPhase = thinking
    ? 'thinking'
    : listening
      ? 'listening'
      : processing
        ? 'processing'
        : inReview
          ? 'review'
          : countdownMs !== null
            ? 'countdown'
            : 'idle';

  /** Words put in the box from elsewhere (a machine tapped on Home), to finish and send. */
  const draft = useCallback((value: string) => setText(value, 'typed'), [setText]);

  return {
    draft,
    text, source, phase, listening, processing, thinking, countdownKey, countdownMs, micError,
    level, elapsedMs, maxMs, heard, hold, sendInMs,
    onChange, onCompositionStart, onCompositionEnd, pauseReview, sendNow, clear, toggleMic, retry, runSample, tap,
    dismissMicError: () => setMicError(null),
  };
}

export type Composer = ReturnType<typeof useComposer>;
