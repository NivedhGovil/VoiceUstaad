import type { AudioReport } from '../audio/analyse';
import type { CaptureSettings, Recording } from '../audio/recorder';

/**
 * Speech-to-text provider contract.
 *
 * The app talks to speech recognition only through this interface, so the
 * engine behind the "Bolo" button can be swapped (a cloud API, an on-device
 * model) by adding one file and registering it in `registry.ts`.
 *
 * Every failure has its own code, so the person is told what really went
 * wrong: a missing permission is not "speak louder", and a service that is
 * down is not "bring the phone closer".
 */

export type SttErrorCode =
  // The browser or the device
  | 'not-supported'
  | 'insecure-context'
  | 'permission-denied'
  | 'no-microphone'
  | 'mic-busy'
  | 'language-not-supported'
  // The recording
  | 'no-speech'
  | 'bad-audio'
  | 'unsupported-format'
  // The network and the speech service
  | 'offline'
  | 'network'
  | 'timeout'
  | 'service-unavailable'
  | 'service-busy'
  | 'key-rejected'
  | 'quota'
  | 'daily-limit'
  | 'not-configured'
  | 'aborted'
  | 'unknown';

/** What an engine heard, exactly as it said it. Nothing here is made up. */
export interface SttResult {
  /** The provider's own transcript, unedited. */
  raw: string;
  /** Provider id, e.g. "sarvam" or "browser-speech". */
  engine: string;
  /** The model, where the provider names one. */
  model?: string;
  /** What the microphone level showed, when the app could measure it. */
  audio?: AudioReport;
  /** The engine's own confidence for the whole text, 0..1, only if the engine gave one. */
  confidence?: number;
  /** The language the engine said it heard, only if it said. */
  language?: string | null;
  /** How long the service took to transcribe, when it is a separate step. */
  ms?: number;
  /** Why the recording stopped, for recorded engines. */
  ended?: Recording['ended'];
}

export interface SttHandlers {
  /** Audio is flowing: permission given and the engine listening. */
  onStart?(): void;
  /** Words heard so far, for engines that stream. `final` is true once the engine will not revise them. */
  onText?(text: string, final: boolean): void;
  /**
   * Input level 0..1, about twenty times a second, for the meter. `speaking` is sound above the background.
   * `quietMs`: once speech has been heard, how long it has been quiet since (0 while speaking or before any speech).
   */
  onLevel?(level: number, elapsedMs: number, speaking: boolean, quietMs?: number): void;
  /** Recording finished; the audio is on its way to the service. */
  onProcessing?(): void;
  /** The finished result, once. An empty `raw` means no words were made out. */
  onResult?(result: SttResult): void;
  onError?(code: SttErrorCode, detail?: string, audio?: AudioReport): void;
  onEnd?(): void;
}

export interface SttSession {
  /** Finish and deliver what was heard. */
  stop(): void;
  /** Stop and discard. */
  abort(): void;
}

export interface SttAvailability {
  available: boolean;
  reason?: Extract<SttErrorCode, 'not-supported' | 'insecure-context' | 'not-configured'>;
}

export interface SttStartOptions {
  /** BCP-47 language to listen in, e.g. "hi-IN", or "auto" to let an engine that can detect it. */
  lang: string;
  /**
   * Given the engine's guesses for a finished stretch of speech, best first,
   * return the index to keep. Lets the app prefer the guess its own word
   * lists understand. Engines that offer one guess never call it.
   *
   * `alone` is true when the stretch is, so far, the whole of what was said.
   * A stretch is asked about again when more speech joins it.
   */
  choose?(alternatives: string[], info: { alone: boolean }): number;
  /** Words to lean towards (machines, brands, parts, the shop's own terms), most important first. */
  phrases?: string[];
  /** Microphone processing, for engines the app records for. */
  capture?: CaptureSettings;
  /** Longest recording. */
  maxMs?: number;
}

export interface SttProvider {
  id: string;
  /** Shown to people, e.g. on the Voice status sheet. */
  label: string;
  /** browser = built into the browser, cloud = a hosted API, local = an on-device model. */
  kind: 'browser' | 'cloud' | 'local';
  /** True when the provider needs an API key (kept on the server). */
  requiresKey: boolean;
  /** primary = the engine chosen for Indian workshop speech; fallback = used when that one is not set up. */
  role: 'primary' | 'fallback';
  /** True when words appear while the person is still speaking. */
  streams: boolean;
  /** True when the engine can detect the language by itself ("auto"). */
  detectsLanguage: boolean;
  availability(): SttAvailability;
  start(options: SttStartOptions, handlers: SttHandlers): SttSession;
}

/**
 * After speech, this long with no speech ends the recording and sends it on.
 * The countdown starts only once speech was heard, and starts again whenever
 * the person speaks. Three seconds, so a technician can pause to look at the
 * machine or think mid-sentence without being cut off; the words then wait on
 * the send button (REVIEW_MS) before going, so there is still time to correct them.
 */
export const END_OF_SPEECH_MS = 3000;
