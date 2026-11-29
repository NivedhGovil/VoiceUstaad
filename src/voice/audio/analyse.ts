/**
 * What the microphone actually picked up, measured from the samples.
 *
 * The recorder hands over one frame every ~50 ms: its RMS and peak level in
 * dBFS (0 dB is the loudest a sample can be). From those frames this module
 * finds the background level, the stretches that stand clearly above it
 * (speech, or at least sound that is not the room), and how loud they were.
 *
 * The verdict decides only which message to show when the words could not be
 * used, and whether a recording is worth sending at all. It never throws away
 * a recording that holds sound above the background, and it is the only place
 * that may say "the input was weak": a transcript that failed, a word nobody
 * knows, or an error from the speech service is never read as distance from
 * the phone.
 *
 * Levels are measured after the browser's automatic gain control, so a quiet
 * voice that the browser raised counts as fine. That is deliberate: it is the
 * level the speech engine receives.
 */

export interface LevelFrame {
  /** RMS level of the frame, dBFS (−100 for digital silence). */
  rms: number;
  /** Highest absolute sample in the frame, dBFS. */
  peak: number;
}

export type { AudioVerdict } from '../../domain/types';
import type { AudioVerdict } from '../../domain/types';
// ok: clear sound above the background, at a usable level.
// weak: sound above the background, but very quiet even after the browser's gain control.
// noisy: sound, but hardly above a loud background.
// no-speech: only the room; nothing stood out from the background.
// silent: no signal at all (a muted, covered or dead microphone).
// too-short: too short to hold a word.

export interface AudioReport {
  verdict: AudioVerdict;
  durationMs: number;
  /** How long sound stood clearly above the background. */
  activeMs: number;
  /** Background level (10th percentile of the frames), dBFS. */
  noiseDb: number;
  /** Typical level of the active frames (median), dBFS. Null with no active frames. */
  speechDb: number | null;
  /** speechDb − noiseDb. Null with no active frames. */
  snrDb: number | null;
  /** Share of frames whose peak touched full scale (distortion). */
  clipped: number;
}

/** Thresholds, in one place so the tests and the README can name them. */
export const AUDIO_LIMITS = {
  /** A frame is "active" when it is this far above the background… */
  activeAboveNoiseDb: 9,
  /** …and at least this loud in absolute terms. */
  activeFloorDb: -62,
  /** Shorter than this in total: nothing to send. */
  minDurationMs: 350,
  /** Less active sound than this: no word was said. */
  minActiveMs: 200,
  /** Whole recording below this level: the microphone delivered nothing. */
  silentDb: -85,
  /** Active sound this quiet, after gain control, is weak. Normal speech is about −30 to −15 dBFS. */
  weakSpeechDb: -48,
  /** Active sound less than this far above the background is buried in noise. */
  noisySnrDb: 7,
  /** A background this loud is a noisy room. */
  loudBackgroundDb: -32,
} as const;

const percentile = (sorted: number[], p: number): number => {
  if (!sorted.length) return -100;
  const at = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)));
  return sorted[at];
};

export function analyseLevels(frames: LevelFrame[], frameMs: number): AudioReport {
  const L = AUDIO_LIMITS;
  const durationMs = frames.length * frameMs;
  const rms = frames.map((f) => f.rms).sort((a, b) => a - b);
  const noiseDb = percentile(rms, 0.1);
  const loudest = rms.length ? rms[rms.length - 1] : -100;
  const threshold = Math.max(noiseDb + L.activeAboveNoiseDb, L.activeFloorDb);
  const active = frames.filter((f) => f.rms >= threshold).map((f) => f.rms).sort((a, b) => a - b);
  const activeMs = active.length * frameMs;
  const speechDb = active.length ? percentile(active, 0.5) : null;
  const snrDb = speechDb === null ? null : speechDb - noiseDb;
  const clipped = frames.length ? frames.filter((f) => f.peak >= -0.1).length / frames.length : 0;

  let verdict: AudioVerdict;
  if (durationMs < L.minDurationMs) verdict = 'too-short';
  else if (loudest < L.silentDb) verdict = 'silent';
  else if (activeMs < L.minActiveMs) verdict = noiseDb >= L.loudBackgroundDb ? 'noisy' : 'no-speech';
  else if ((snrDb as number) < L.noisySnrDb) verdict = 'noisy';
  else if ((speechDb as number) < L.weakSpeechDb) verdict = 'weak';
  else verdict = 'ok';

  return { verdict, durationMs, activeMs, noiseDb, speechDb, snrDb, clipped };
}

/**
 * Worth sending to the speech service? Everything with sound above the
 * background is sent, weak or noisy included: the service may still make out
 * the words, and it is not the app's place to throw them away.
 */
export const worthSending = (report: AudioReport): boolean =>
  report.verdict !== 'too-short' && report.verdict !== 'silent' && report.activeMs > 0;

/** Level of a block of samples, for one frame. */
export function frameOf(samples: Float32Array): LevelFrame {
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    sum += s * s;
    const a = s < 0 ? -s : s;
    if (a > peak) peak = a;
  }
  const toDb = (v: number) => (v > 1e-5 ? 20 * Math.log10(v) : -100);
  return { rms: toDb(Math.sqrt(sum / Math.max(1, samples.length))), peak: toDb(peak) };
}

/** 0..1 for a level meter: −60 dBFS and below is empty, −10 dBFS and above is full. */
export const meterOf = (rmsDb: number): number => Math.max(0, Math.min(1, (rmsDb + 60) / 50));
