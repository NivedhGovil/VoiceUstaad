import { getPrefs } from '../store/prefs';

/**
 * The short sounds that say the microphone is on and that it has stopped, as
 * in WhatsApp's voice notes: two quick rising notes when listening starts, two
 * falling notes when it ends, and a light buzz on phones that can. Made with
 * Web Audio, so there are no sound files.
 *
 * They are soft and short (under a quarter of a second), and played only when
 * the person has not turned them off in Voice status.
 */

type Cue = 'start' | 'stop' | 'cancel';

let ctx: AudioContext | null = null;

/** Make (or wake) the audio context. Called from the tap itself, so browsers allow sound. */
export function primeEarcons(): void {
  if (typeof window === 'undefined') return;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  try {
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** Notes (Hz) and the buzz for each cue. */
const CUES: Record<Cue, { notes: number[]; buzz: number | number[] }> = {
  // Rising: "I am listening".
  start: { notes: [740, 1110], buzz: 20 },
  // Falling: "done, I have it".
  stop: { notes: [988, 659], buzz: [12, 40, 12] },
  // One low note: stopped without anything to send.
  cancel: { notes: [523], buzz: 12 },
};

/** The cues played, newest last (kept for the browser tests, as window.__vuEarcons). */
export const earconLog: Cue[] = [];
if (typeof window !== 'undefined') (window as unknown as { __vuEarcons?: Cue[] }).__vuEarcons = earconLog;

export function earcon(cue: Cue): void {
  if (!getPrefs().micSounds) return;
  earconLog.push(cue);
  if (earconLog.length > 50) earconLog.shift();
  const { notes, buzz } = CUES[cue];
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(buzz);
  } catch {
    /* no vibration */
  }
  primeEarcons();
  if (!ctx) return;
  const now = ctx.currentTime + 0.01;
  const step = 0.09;
  notes.forEach((freq, i) => {
    const osc = (ctx as AudioContext).createOscillator();
    const gain = (ctx as AudioContext).createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const at = now + i * step;
    // A soft attack and a quick fade: a "blip", not a beep.
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + step);
    osc.connect(gain).connect((ctx as AudioContext).destination);
    osc.start(at);
    osc.stop(at + step + 0.02);
  });
}
