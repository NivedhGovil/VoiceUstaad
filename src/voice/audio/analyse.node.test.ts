import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyseLevels, frameOf, worthSending, type AudioVerdict } from './analyse';

/**
 * The level analysis against real sound: the clips in test-audio/, made by
 * scripts/make-test-audio.sh (synthetic voices, real audio). Each clip is cut
 * into 50 ms frames exactly as the recorder does in the browser.
 */

function readWav(name: string): Float32Array {
  const buf = readFileSync(new URL(`../../../test-audio/${name}`, import.meta.url));
  // Find the "data" chunk; the clips are 16-bit PCM mono.
  let at = 12;
  while (at < buf.length - 8) {
    const id = buf.toString('ascii', at, at + 4);
    const size = buf.readUInt32LE(at + 4);
    if (id === 'data') {
      const samples = new Float32Array(size / 2);
      for (let i = 0; i < samples.length; i++) samples[i] = buf.readInt16LE(at + 8 + i * 2) / 32768;
      return samples;
    }
    at += 8 + size + (size % 2);
  }
  throw new Error(`no data chunk in ${name}`);
}

const FRAME = 0.05 * 16000;

function report(name: string) {
  const samples = readWav(name);
  const frames = [];
  for (let i = 0; i + FRAME <= samples.length; i += FRAME) frames.push(frameOf(samples.subarray(i, i + FRAME)));
  return analyseLevels(frames, 50);
}

describe('what the microphone level says, on real audio', () => {
  it.each<[string, AudioVerdict]>([
    ['hindi-normal.wav', 'ok'],
    ['gujarati-normal.wav', 'ok'],
    ['english-normal.wav', 'ok'],
    ['pauses.wav', 'ok'],
    // A phone lying on the bench: quieter, but speech all the same. It must never be called weak.
    ['hindi-bench.wav', 'ok'],
    ['hindi-over-hum.wav', 'ok'],
    ['hindi-faint.wav', 'weak'],
    ['hindi-in-noise.wav', 'noisy'],
    ['silence.wav', 'silent'],
    ['too-short.wav', 'too-short'],
  ])('%s → %s', (name, verdict) => {
    expect(report(name).verdict).toBe(verdict);
  });

  it('a quiet room with nobody speaking is "no speech", and is not sent', () => {
    const r = report('room-tone.wav');
    expect(r.verdict).toBe('no-speech');
    expect(worthSending(r)).toBe(false);
  });

  it('loud noise with nobody speaking is called noise, not a weak voice', () => {
    expect(['noisy', 'no-speech']).toContain(report('noise-only.wav').verdict);
    expect(report('noise-only.wav').verdict).not.toBe('weak');
  });

  it('everything with speech in it is sent to the speech service, weak and noisy included', () => {
    for (const name of ['hindi-normal.wav', 'hindi-bench.wav', 'hindi-faint.wav', 'hindi-in-noise.wav', 'pauses.wav']) {
      expect(worthSending(report(name)), name).toBe(true);
    }
    expect(worthSending(report('silence.wav'))).toBe(false);
    expect(worthSending(report('too-short.wav'))).toBe(false);
  });

  it('pauses inside a sentence do not hide the speech on either side', () => {
    const r = report('pauses.wav');
    // Both halves count as active sound: well over a second of it.
    expect(r.activeMs).toBeGreaterThan(1500);
  });
});
