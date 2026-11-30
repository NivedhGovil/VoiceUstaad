import { analyseLevels, AUDIO_LIMITS, frameOf, meterOf, type AudioReport, type LevelFrame } from './analyse';
import { END_OF_SPEECH_MS } from '../stt/types';

/**
 * The microphone, recorded by the page itself: for a speech service that
 * takes a recording (Sarvam), and to measure the input level for any engine.
 *
 * - Mono, with the browser's echo cancellation (the app talks back through the
 *   same phone) and automatic gain control (a phone held at arm's length).
 *   Noise suppression is a setting: it helps a person listening, and can
 *   smear the consonants a speech engine needs. See `captureDefaults`.
 * - The container is chosen from what this browser can really record
 *   (Opus in WebM or Ogg; AAC in MP4 on Safari). Nothing is converted.
 * - The recording is finished properly: MediaRecorder is stopped and its last
 *   chunk awaited before the blob is made, so the end of a sentence is never cut.
 * - A recording stops when the person taps Stop, after a long pause that
 *   follows speech, when nothing at all is said, or at the length limit.
 * - The stream and the audio graph are released every time, whatever happened.
 */

export interface CaptureSettings {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
}

/**
 * Defaults. Echo cancellation and gain control stay on: without them the
 * app's own spoken reply is recorded, and a phone on the bench is too quiet.
 * Noise suppression starts off, because browser noise suppression is tuned
 * for calls and can remove parts of speech; a shop with a loud compressor or
 * grinder can switch it on (Voice status). This choice was not measured with
 * real workshop recordings: see the README.
 */
export const captureDefaults: CaptureSettings = { echoCancellation: true, noiseSuppression: false, autoGainControl: true };

export type RecorderFailure =
  | 'not-supported'
  | 'insecure-context'
  | 'permission-denied'
  | 'no-microphone'
  | 'mic-busy'
  | 'bad-audio'
  | 'unknown';

export interface Recording {
  blob: Blob | null;
  type: string;
  report: AudioReport;
  /** Why it stopped. */
  ended: 'user' | 'pause' | 'nothing-said' | 'limit' | 'cancelled';
}

export interface RecorderOptions {
  settings?: CaptureSettings;
  /** Record audio (true) or only measure the level (false, for engines that hear for themselves). */
  record: boolean;
  /** Stop on its own after this long. */
  maxMs: number;
  /** After speech, a pause this long ends the recording. Natural pauses between words and sentences are shorter. */
  pauseMs?: number;
  /** With nothing said at all, stop after this long. */
  nothingMs?: number;
  /** `quietMs`: after speech, how long it has been quiet (0 while speaking, or before any speech). */
  onLevel?(level: number, elapsedMs: number, speaking: boolean, quietMs: number): void;
  /** Recording has really begun (permission granted, audio flowing). */
  onStart?(): void;
}

export const FRAME_MS = 50;
const AUDIO_TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm'];

/** The first container this browser can record in, or '' when it cannot record audio. */
export function recordingType(): string {
  const MR = typeof window === 'undefined' ? undefined : (window as unknown as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  if (!MR) return '';
  if (typeof MR.isTypeSupported !== 'function') return 'audio/webm';
  return AUDIO_TYPES.find((type) => MR.isTypeSupported(type)) ?? '';
}

export function canMeasure(): boolean {
  if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return false;
  const w = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
  return !!(w.AudioContext ?? w.webkitAudioContext);
}

export function canRecord(): boolean {
  return canMeasure() && !!recordingType();
}

function failureOf(error: unknown): RecorderFailure {
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'permission-denied';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'no-microphone';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'mic-busy';
  return 'unknown';
}

export interface RecorderSession {
  /** Finish and hand over the recording. */
  stop(): void;
  /** Stop and throw the audio away. */
  cancel(): void;
  /** Resolves once the recording is finished and the microphone is released. Rejects with a RecorderFailure. */
  done: Promise<Recording>;
}

export function startRecorder(options: RecorderOptions): RecorderSession {
  const settings = options.settings ?? captureDefaults;
  const pauseMs = options.pauseMs ?? END_OF_SPEECH_MS;
  const nothingMs = options.nothingMs ?? 8000;
  let stopReason: Recording['ended'] | null = null;
  let stopNow: (() => void) | null = null;
  const requestStop = (reason: Recording['ended']) => {
    if (stopReason) return;
    stopReason = reason;
    stopNow?.();
  };

  const done = (async (): Promise<Recording> => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) throw 'insecure-context' satisfies RecorderFailure;
    if (!canMeasure()) throw 'not-supported' satisfies RecorderFailure;
    const type = options.record ? recordingType() : '';
    if (options.record && !type) throw 'not-supported' satisfies RecorderFailure;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          echoCancellation: settings.echoCancellation,
          noiseSuppression: settings.noiseSuppression,
          autoGainControl: settings.autoGainControl,
        },
      });
    } catch (error) {
      throw failureOf(error);
    }

    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctx = (w.AudioContext ?? w.webkitAudioContext) as typeof AudioContext;
    const context = new Ctx();
    const frames: LevelFrame[] = [];
    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    let meterTimer: number | null = null;
    let release = () => {};

    try {
      if (context.state === 'suspended') await context.resume().catch(() => undefined);
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);

      release = () => {
        if (meterTimer !== null) window.clearInterval(meterTimer);
        meterTimer = null;
        for (const track of stream.getTracks()) track.stop();
        try {
          source.disconnect();
        } catch {
          /* already gone */
        }
        void context.close().catch(() => undefined);
      };

      if (cancelledEarly()) {
        release();
        return { blob: null, type, report: analyseLevels(frames, FRAME_MS), ended: 'cancelled' };
      }

      if (options.record) {
        recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 });
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) chunks.push(event.data);
        };
      }

      recorder?.start(1000);
      options.onStart?.();
      const started = Date.now();
      let spokeMs = 0;
      let lastActive = 0;
      const finished = new Promise<void>((resolve) => {
        stopNow = () => {
          if (recorder && recorder.state !== 'inactive') {
            // The last chunk arrives before "stop": wait for it, or the end of the sentence is lost.
            recorder.onstop = () => resolve();
            try {
              recorder.requestData();
            } catch {
              /* not every browser allows it here */
            }
            recorder.stop();
          } else resolve();
        };
        if (stopReason) stopNow();
      });

      meterTimer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        const frame = frameOf(buffer);
        frames.push(frame);
        const elapsed = Date.now() - started;
        // Active against the background heard so far, the same rule the final report uses.
        const sorted = frames.map((f) => f.rms).sort((a, b) => a - b);
        const noise = sorted[Math.floor((sorted.length - 1) * 0.1)];
        const active = frame.rms >= Math.max(noise + AUDIO_LIMITS.activeAboveNoiseDb, AUDIO_LIMITS.activeFloorDb) && frames.length > 4;
        if (active) {
          spokeMs += FRAME_MS;
          lastActive = elapsed;
        }
        // The quiet that counts towards sending: only after real speech (not a click or a cough).
        const heardSpeech = spokeMs >= AUDIO_LIMITS.minActiveMs * 2;
        options.onLevel?.(meterOf(frame.rms), elapsed, active, heardSpeech && !active ? elapsed - lastActive : 0);
        if (elapsed >= options.maxMs) requestStop('limit');
        else if (spokeMs >= AUDIO_LIMITS.minActiveMs * 2 && elapsed - lastActive >= pauseMs) requestStop('pause');
        else if (spokeMs < AUDIO_LIMITS.minActiveMs && elapsed >= nothingMs) requestStop('nothing-said');
      }, FRAME_MS);

      await finished;
      release();

      const report = analyseLevels(frames, FRAME_MS);
      if (stopReason === 'cancelled') return { blob: null, type, report, ended: 'cancelled' };
      const blob = options.record ? new Blob(chunks, { type: recorder?.mimeType || type }) : null;
      if (options.record && (!blob || blob.size === 0) && report.verdict !== 'too-short') throw 'bad-audio' satisfies RecorderFailure;
      return { blob, type: recorder?.mimeType || type, report, ended: stopReason ?? 'user' };
    } catch (error) {
      release();
      if (typeof error === 'string') throw error;
      throw 'unknown' satisfies RecorderFailure;
    }
  })();

  function cancelledEarly(): boolean {
    return stopReason === 'cancelled';
  }

  return {
    stop: () => requestStop('user'),
    cancel: () => requestStop('cancelled'),
    done,
  };
}
