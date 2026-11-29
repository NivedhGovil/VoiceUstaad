import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Choice, InputSource, Payload } from '../domain/types';
import { activeSttProvider, STT_PROVIDERS } from './stt/registry';
import type { SttErrorCode, SttSession } from './stt/types';
import { stopSpeaking } from './tts/browserTts';

/** The box sends this long after the text stops changing. */
export const SEND_DELAY_MS = 2000;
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
/** Listening, but nothing heard for this long: treat it as an unclear try. */
const MIC_SILENCE_TIMEOUT_MS = 10000;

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

export type ComposerPhase = 'idle' | 'listening' | 'countdown' | 'thinking';

export interface ComposerOptions {
  micLang: string;
  /** Picks among the speech engine's guesses; see `voice/rerank.ts`. */
  chooseHeard?(alternatives: string[], info: { alone: boolean }): number;
  /** Words the speech engine should lean towards, where it can. */
  phrases?: string[];
  /** `replyTo` is set for a tap: the message whose button was pressed. */
  onSend(text: string, source: InputSource, payload?: Payload, replyTo?: string): void;
  /** Called the moment the person starts to speak or type, so the app stops talking. */
  onActivity?(): void;
}

/**
 * One input, four ways in: Wispr Flow (or any dictation) typing into the box,
 * the Bolo microphone button, plain typing, and sample buttons. Whatever the
 * source, the line is sent two seconds after the text stops.
 */
export function useComposer({ micLang, onSend, onActivity, chooseHeard, phrases }: ComposerOptions) {
  const [text, setTextState] = useState('');
  const [source, setSourceState] = useState<InputSource>('typed');
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  /** Changes every time the countdown restarts, so the ring animation restarts too. */
  const [countdownKey, setCountdownKey] = useState(0);
  const [countdownMs, setCountdownMs] = useState<number | null>(null);
  const [micError, setMicError] = useState<SttErrorCode | null>(null);

  const textRef = useRef('');
  const sourceRef = useRef<InputSource>('typed');
  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef<SttSession | null>(null);
  /** Identifies the live microphone session; results from an older one are ignored. */
  const micTokenRef = useRef<symbol | null>(null);
  /** Guards against a speech engine that never answers. */
  const watchdogRef = useRef<number | null>(null);
  const heardRef = useRef(false);
  const userStoppedRef = useRef(false);
  const failedRef = useRef(false);
  const composingRef = useRef(false);
  /** A tap is on its way: a second tap must not answer the question that comes next. */
  const tapBusyRef = useRef(false);
  const onSendRef = useRef(onSend);
  const onActivityRef = useRef(onActivity);
  const chooseRef = useRef(chooseHeard);
  const phrasesRef = useRef(phrases);
  onSendRef.current = onSend;
  onActivityRef.current = onActivity;
  chooseRef.current = chooseHeard;
  phrasesRef.current = phrases;

  const setText = useCallback((value: string, from: InputSource) => {
    textRef.current = value;
    sourceRef.current = from;
    setTextState(value);
    setSourceState(from);
  }, []);

  const cancelTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setCountdownMs(null);
  }, []);

  const dispatch = useCallback((value: string, from: InputSource, payload?: Payload, replyTo?: string) => {
    setThinking(true);
    if (from === 'tap') tapBusyRef.current = true;
    window.setTimeout(() => {
      setThinking(false);
      if (from === 'tap') tapBusyRef.current = false;
      onSendRef.current(value, from, payload, replyTo);
    }, THINK_MS);
  }, []);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) window.clearTimeout(watchdogRef.current);
    watchdogRef.current = null;
  }, []);

  const endMic = useCallback((discard: boolean) => {
    const session = sessionRef.current;
    if (!session) return;
    clearWatchdog();
    sessionRef.current = null;
    userStoppedRef.current = true;
    setListening(false);
    if (discard) {
      micTokenRef.current = null;
      session.abort();
    } else {
      // Keep the token: the engine may still deliver its final words.
      session.stop();
    }
  }, [clearWatchdog]);

  const sendNow = useCallback(() => {
    cancelTimer();
    const value = textRef.current.trim();
    const from = sourceRef.current;
    endMic(true);
    setText('', 'typed');
    if (value) dispatch(value, from);
  }, [cancelTimer, dispatch, endMic, setText]);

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
      const previous = textRef.current.length ? sourceRef.current : 'typed';
      const from: InputSource = !value ? 'typed' : burst ? 'dictation' : previous === 'dictation' ? 'dictation' : 'typed';
      if (sessionRef.current) endMic(true);
      stopSpeaking();
      onActivityRef.current?.();
      setMicError(null);
      setText(value, from);
      arm();
    },
    [arm, endMic, setText],
  );

  const onCompositionStart = useCallback(() => {
    composingRef.current = true;
    cancelTimer();
  }, [cancelTimer]);
  const onCompositionEnd = useCallback(() => {
    composingRef.current = false;
    arm();
  }, [arm]);

  const clear = useCallback(() => {
    cancelTimer();
    endMic(true);
    setText('', 'typed');
  }, [cancelTimer, endMic, setText]);

  const startMic = useCallback(() => {
    const provider = activeSttProvider();
    if (!provider) {
      setMicError(STT_PROVIDERS[0]?.availability().reason ?? 'not-supported');
      return;
    }
    stopSpeaking();
    onActivityRef.current?.();
    cancelTimer();
    setMicError(null);
    setText('', 'mic');
    heardRef.current = false;
    userStoppedRef.current = false;
    failedRef.current = false;
    setListening(true);

    const token = Symbol('mic');
    micTokenRef.current = token;

    /** The engine went quiet: stop waiting and say what happened. */
    const giveUp = (outcome: 'never-started' | 'silence') => {
      if (micTokenRef.current !== token) return;
      micTokenRef.current = null;
      const stuck = sessionRef.current;
      sessionRef.current = null;
      watchdogRef.current = null;
      stuck?.abort();
      setListening(false);
      if (outcome === 'silence') dispatch('', 'mic');
      else setMicError('unknown');
    };
    const watch = (ms: number, outcome: 'never-started' | 'silence') => {
      clearWatchdog();
      watchdogRef.current = window.setTimeout(() => giveUp(outcome), ms);
    };
    const startedRef = { current: false };
    // Wait longer while the browser may be asking for permission.
    watch(MIC_PROMPT_TIMEOUT_MS, 'never-started');
    void micAlreadyGranted().then((granted) => {
      if (granted && micTokenRef.current === token && !startedRef.current) watch(MIC_START_TIMEOUT_MS, 'never-started');
    });

    const session = provider.start(
      {
        lang: micLang,
        // Read at the moment of choosing, so the guess is judged against the question now on screen.
        choose: (alternatives, info) => chooseRef.current?.(alternatives, info) ?? 0,
        phrases: phrasesRef.current,
      },
      {
        onStart: () => {
          if (micTokenRef.current !== token) return;
          startedRef.current = true;
          watch(MIC_SILENCE_TIMEOUT_MS, 'silence');
        },
        onText: (heard) => {
          if (micTokenRef.current !== token) return;
          startedRef.current = true;
          clearWatchdog();
          if (heard) heardRef.current = true;
          setText(heard, 'mic');
          arm();
        },
        onError: (code) => {
          if (micTokenRef.current !== token || code === 'no-speech') return;
          // "no-speech" is handled as an empty line when the session ends.
          clearWatchdog();
          failedRef.current = true;
          setMicError(code);
        },
        onEnd: () => {
          if (micTokenRef.current !== token) return;
          clearWatchdog();
          micTokenRef.current = null;
          sessionRef.current = null;
          setListening(false);
          // Nothing was heard and nobody cancelled: that is an empty question,
          // which gets "Awaaz saaf nahi aayi…" and counts towards the two tries.
          if (!heardRef.current && !userStoppedRef.current && !failedRef.current) dispatch('', 'mic');
        },
      },
    );
    if (micTokenRef.current !== token) return;
    sessionRef.current = session;
  }, [arm, cancelTimer, clearWatchdog, dispatch, micLang, setText]);

  const toggleMic = useCallback(() => {
    if (sessionRef.current) {
      // Stop listening; whatever was heard is sent by the usual two-second rule.
      const hadText = !!textRef.current.trim();
      endMic(false);
      if (hadText) arm(600);
      return;
    }
    startMic();
  }, [arm, endMic, startMic]);

  /** A demo sample: shown in the box for a moment, marked as a sample, then sent. */
  const runSample = useCallback(
    (line: string) => {
      endMic(true);
      stopSpeaking();
      onActivityRef.current?.();
      setMicError(null);
      setText(line, 'sample');
      arm(SAMPLE_DELAY_MS);
    },
    [arm, endMic, setText],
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
      dispatch(choice.label, 'tap', choice.payload, replyTo);
    },
    [cancelTimer, dispatch, endMic, setText],
  );

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (watchdogRef.current !== null) window.clearTimeout(watchdogRef.current);
      micTokenRef.current = null;
      sessionRef.current?.abort();
    },
    [],
  );

  const phase: ComposerPhase = thinking ? 'thinking' : listening ? 'listening' : countdownMs !== null ? 'countdown' : 'idle';

  return {
    text, source, phase, listening, thinking, countdownKey, countdownMs, micError,
    onChange, onCompositionStart, onCompositionEnd, sendNow, clear, toggleMic, runSample, tap,
    dismissMicError: () => setMicError(null),
  };
}

export type Composer = ReturnType<typeof useComposer>;
