#!/usr/bin/env bash
# Builds the audio clips used by the voice tests (test-audio/*.wav).
#
# The voices are synthetic (espeak-ng), not human recordings: they test the
# microphone path (capture, level measurement, recording, upload) with real
# sound, not how well a speech engine recognises a real technician. Each
# clip is 16 kHz mono 16-bit PCM.
#
# Needs espeak-ng and ffmpeg:  apt-get install -y espeak-ng ffmpeg
set -euo pipefail
cd "$(dirname "$0")/../test-audio"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

say() { # voice, text, out
  espeak-ng -v "$1" -s 150 -w "$tmp/raw.wav" "$2"
  # Speech at a normal level: loudness-normalised to about -20 dBFS RMS.
  ffmpeg -loglevel error -y -i "$tmp/raw.wav" -af "loudnorm=I=-20:TP=-3:LRA=7,aresample=16000" -ac 1 -c:a pcm_s16le "$3"
}

say hi "एलजी माइक्रोवेव चालू होता है, लाइट भी जलती है, लेकिन हीटिंग नहीं हो रही" hindi-normal.wav
say gu "આ મશીન ચાલુ થાય છે પણ ગરમ થતું નથી" gujarati-normal.wav
say en "Check the capacitor, but first verify the power supply." english-normal.wav

# Two sentences with 1.5 s of silence between them: past the 1 s, so the first is sent on its own.
say hi "मोटर स्टार्ट हो रहा है" "$tmp/a.wav"
say en "but rotation is not happening" "$tmp/b.wav"
ffmpeg -loglevel error -y -i "$tmp/a.wav" -f lavfi -t 1.5 -i "anullsrc=r=16000:cl=mono" -i "$tmp/b.wav" \
  -filter_complex "[0][1][2]concat=n=3:v=0:a=1" -ac 1 -ar 16000 -c:a pcm_s16le pauses.wav

# A longer pause (2.5 s), well past the 1 s of quiet that ends a recording.
ffmpeg -loglevel error -y -i "$tmp/a.wav" -f lavfi -t 2.5 -i "anullsrc=r=16000:cl=mono" -i "$tmp/b.wav" \
  -filter_complex "[0][1][2]concat=n=3:v=0:a=1" -ac 1 -ar 16000 -c:a pcm_s16le pause-2500.wav

# A short breath (0.6 s), under the 1 s that ends a recording: the countdown shows
# during it and starts again when the second sentence begins.
ffmpeg -loglevel error -y -i "$tmp/a.wav" -f lavfi -t 0.6 -i "anullsrc=r=16000:cl=mono" -i "$tmp/b.wav" \
  -filter_complex "[0][1][2]concat=n=3:v=0:a=1" -ac 1 -ar 16000 -c:a pcm_s16le pause-600.wav

# A little quieter, as from a phone on the bench (-14 dB): must still count as fine.
ffmpeg -loglevel error -y -i hindi-normal.wav -af "volume=-14dB" -c:a pcm_s16le hindi-bench.wav
# Very quiet, as from across the room with no gain control (-34 dB): weak.
ffmpeg -loglevel error -y -i hindi-normal.wav -af "volume=-34dB" -c:a pcm_s16le hindi-faint.wav

# Workshop-like noise: low rumble plus a 100 Hz motor hum.
ffmpeg -loglevel error -y -f lavfi -t 5 -i "anoisesrc=r=16000:color=brown:amplitude=0.25:seed=7" \
  -f lavfi -t 5 -i "sine=frequency=100:sample_rate=16000" \
  -filter_complex "[1]volume=0.08[h];[0][h]amix=inputs=2:normalize=0,volume=1.0" -ac 1 -c:a pcm_s16le "$tmp/noise.wav"
# Noise alone, loud: no speech.
cp "$tmp/noise.wav" noise-only.wav
# Speech buried in loud noise.
ffmpeg -loglevel error -y -i "$tmp/noise.wav" -i hindi-normal.wav -filter_complex "[0]volume=1.6[n];[n][1]amix=inputs=2:duration=shortest:normalize=0" \
  -ac 1 -c:a pcm_s16le hindi-in-noise.wav
# Speech over moderate noise: should still be fine.
ffmpeg -loglevel error -y -i "$tmp/noise.wav" -i hindi-normal.wav -filter_complex "[0]volume=0.25[n];[n][1]amix=inputs=2:duration=shortest:normalize=0" \
  -ac 1 -c:a pcm_s16le hindi-over-hum.wav
# Quiet room tone (no speech, not silent).
ffmpeg -loglevel error -y -f lavfi -t 4 -i "anoisesrc=r=16000:color=pink:amplitude=0.003:seed=3" -ac 1 -c:a pcm_s16le room-tone.wav
# Digital silence: a muted microphone.
ffmpeg -loglevel error -y -f lavfi -t 3 -i "anullsrc=r=16000:cl=mono" -c:a pcm_s16le silence.wav
# A tap and an immediate stop.
ffmpeg -loglevel error -y -i hindi-normal.wav -t 0.25 -c:a pcm_s16le too-short.wav

ls -l *.wav
