/**
 * Speech-to-text provider contract.
 *
 * The app talks to speech recognition only through this interface, so the
 * engine behind the "Bolo" button can be swapped (a cloud API, an on-device
 * model) by adding one file and registering it in `registry.ts`.
 */

export type SttErrorCode =
  | 'not-supported'
  | 'insecure-context'
  | 'permission-denied'
  | 'no-microphone'
  | 'no-speech'
  | 'network'
  | 'language-not-supported'
  | 'aborted'
  | 'unknown';

export interface SttHandlers {
  onStart?(): void;
  /** Words heard so far. `final` is true once the engine will not revise them. */
  onText?(text: string, final: boolean): void;
  onError?(code: SttErrorCode, detail?: string): void;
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
  reason?: Extract<SttErrorCode, 'not-supported' | 'insecure-context'>;
}

export interface SttStartOptions {
  /** BCP-47 language the microphone listens in, e.g. "hi-IN". */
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
  /** Words to lean towards (machines, brands, parts), where the engine supports that. */
  phrases?: string[];
}

export interface SttProvider {
  id: string;
  /** Shown to people, e.g. on the Voice status sheet. */
  label: string;
  /** browser = built into the browser, cloud = a hosted API, local = an on-device model. */
  kind: 'browser' | 'cloud' | 'local';
  /** True when the provider needs an API key. The shipped provider needs none. */
  requiresKey: boolean;
  availability(): SttAvailability;
  start(options: SttStartOptions, handlers: SttHandlers): SttSession;
}
