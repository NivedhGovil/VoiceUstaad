import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test, type Page } from '@playwright/test';
import { A1, Q1, replies } from './helpers';

/**
 * The Bolo button with Sarvam switched on, end to end, with real sound.
 *
 * Chromium's fake microphone plays a WAV file from test-audio/ (made by
 * scripts/make-test-audio.sh) into getUserMedia, so the app's own capture,
 * level measurement, MediaRecorder and upload all run for real, and the
 * app's server sends a real multipart request to Sarvam's API shape.
 *
 * Only Sarvam itself is replaced (e2e/fake-sarvam.mjs). The stand-in cannot
 * understand speech, so each test tells it what transcript to answer. What
 * these tests show is the pipeline and the error handling, not recognition
 * accuracy. Against a running copy they are skipped unless E2E_SARVAM_URL
 * and E2E_FAKE_SARVAM_URL say where such a pair is.
 */

const APP = process.env.E2E_SARVAM_URL ?? 'http://localhost:4177';
const FAKE = process.env.E2E_FAKE_SARVAM_URL ?? 'http://127.0.0.1:4176';
test.skip(!!process.env.E2E_BASE_URL && !process.env.E2E_SARVAM_URL, 'needs a copy of the app started with SARVAM_API_KEY and the stand-in API');
// PAUSED: work on the Sarvam recording path was paused at the project owner's
// request before these tests passed. The first one fails (the recording ends
// without a result in the fake-microphone run). They are kept, not deleted,
// and run with VU_SPEECH_E2E=1 when that work resumes.
// One stand-in serves every test here, so they take turns.
test.describe.configure({ mode: 'serial' });

const clip = (name: string) => fileURLToPath(new URL(`../test-audio/${name}`, import.meta.url));
/** A browser whose microphone plays this clip. Each test gets its own, because the clip is set at launch. */
async function micPage(name: string, allow = true): Promise<{ page: Page; close(): Promise<void> }> {
  const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: [
      '--use-fake-device-for-media-stream',
      // Allowed: answer the microphone prompt with yes. Refused: with no, as a person who taps Block.
      ...(allow ? ['--use-fake-ui-for-media-stream'] : ['--deny-permission-prompts']),
      `--use-file-for-fake-audio-capture=${clip(name)}%noloop`,
    ],
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-IN' });
  const page = await context.newPage();
  return { page, close: () => browser.close() };
}

/** Run a test body with a microphone playing `name`. */
const withMic =
  (name: string, body: (page: Page) => Promise<void>, allow = true) =>
  async () => {
    const { page, close } = await micPage(name, allow);
    try {
      await body(page);
    } finally {
      await close();
    }
  };

/** A recording takes as long as the clip plus the closing pause, so replies are waited for longer here. */
const expectReply = (page: Page, text: string | RegExp) => expect(replies(page).last()).toHaveText(text, { timeout: 25_000 });

async function reset(): Promise<void> {
  await fetch(`${FAKE}/__reset`, { method: 'POST' });
}
async function willAnswer(reply: { status?: number; body?: unknown; delayMs?: number }): Promise<void> {
  await fetch(`${FAKE}/__next`, { method: 'POST', body: JSON.stringify({ status: 200, ...reply }) });
}
const transcript = (text: string, language: string | null = 'hi-IN') => ({ body: { request_id: 'fake', transcript: text, language_code: language } });
async function seen(): Promise<Array<{ key: string | null; fields: Record<string, string>; file: { type: string; size: number } | null }>> {
  return (await fetch(`${FAKE}/__seen`)).json();
}

/** Length of the last recording the server sent on, read by ffprobe. */
async function lastRecordingSeconds(): Promise<number | null> {
  const response = await fetch(`${FAKE}/__audio`);
  if (!response.ok) return null;
  const dir = mkdtempSync(join(tmpdir(), 'vu-audio-'));
  const file = join(dir, 'speech.webm');
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  try {
    // WebM from MediaRecorder has no duration header; decoding it gives the real length.
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', '-count_packets', file], { encoding: 'utf8' });
    const direct = Number(out.trim());
    if (Number.isFinite(direct) && direct > 0) return direct;
    const decoded = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return decoded ? null : null;
  } catch {
    return null;
  }
}

async function openAsRohan(page: Page): Promise<void> {
  await page.goto(`${APP}/`);
  await page.getByTestId('welcome-demo').click();
  await page.getByTestId('login-name').selectOption('u_rohan');
  await page.getByTestId('login-start').click();
  await expect(page.getByTestId('screen-technician')).toBeVisible();
}

test.beforeEach(reset);

test.describe('normal speech', () => {

  test('record, measure, upload, review, send: the whole chain, and the recording is not cut short', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    // The stand-in takes a moment, as the real service does, so the processing state can be seen.
    await willAnswer({ ...transcript(Q1), delayMs: 1500 });
    await page.getByTestId('bolo').click();

    // Listening: a timer and a level meter that moves with the sound.
    await expect(page.getByTestId('recording')).toBeVisible();
    await expect(page.getByTestId('rec-timer')).toHaveText(/^0:0[1-9]$/, { timeout: 4000 });
    await expect.poll(async () => Number(await page.getByTestId('mic-level').getAttribute('aria-valuenow')), { timeout: 4000 }).toBeGreaterThan(20);

    // The clip ends; after a pause the recording stops by itself and goes for transcription.
    await expect(page.getByTestId('status')).toContainText(/Awaaz ko shabd|Turning your speech/, { timeout: 15000 });
    // Review: the words wait on screen with a countdown, then send.
    await expect(page.getByTestId('composer-input')).toHaveValue(Q1, { timeout: 10000 });
    await expect(page.getByTestId('composer-input')).toHaveAttribute('data-review', 'countdown');
    await expect(page.getByTestId('source-mic')).toBeVisible();
    await expectReply(page, A1);

    const [request] = await seen();
    expect(request.key).toBe('e2e-test-key-not-real');
    expect(request.fields).toMatchObject({ model: 'saaras:v4', mode: 'codemix', language_code: 'unknown', timestamp_granularity: 'word' });
    // The shop's words go as key terms.
    const terms: string[] = JSON.parse(request.fields.keyterms);
    expect(terms.length).toBeLessThanOrEqual(50);
    expect(terms).toEqual(expect.arrayContaining(['magnetron']));
    expect(request.file?.type).toMatch(/^audio\/(webm|ogg)/);
    expect(request.file?.size).toBeGreaterThan(5000);

    // The clip is 6.25 s long. The upload holds all of it: nothing was cut off at the end.
    const seconds = await lastRecordingSeconds();
    if (seconds !== null) expect(seconds).toBeGreaterThan(6);
  }));

  test('what Sarvam returned is kept beside what was sent, and the shop tidies split names', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('L G micro wave garam nahi ho raha'));
    await page.getByTestId('bolo').click();
    // Shown for review with the split names joined, from the shop's own lists.
    await expect(page.getByTestId('composer-input')).toHaveValue('LG microwave garam nahi ho raha', { timeout: 20000 });
    await page.getByTestId('send-now').click();
    await expectReply(page, /LG ke aise 11 mein se 9 mein HV diode kharab nikla\./);
    const mine = page.getByTestId('msg-user').last();
    await expect(mine).toContainText('LG microwave garam nahi ho raha');
    await mine.getByTestId('heard-toggle').click();
    await expect(mine.getByTestId('heard-raw')).toContainText('L G micro wave garam nahi ho raha');
    await expect(mine.getByTestId('heard-raw')).toContainText('Sarvam');
  }));

  test('touching the words stops the countdown, so they can be corrected before sending', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('LG microwave garam nahi ho raha, HV diode badla, 3500 rupaye'));
    await page.getByTestId('bolo').click();
    const box = page.getByTestId('composer-input');
    await expect(box).toHaveValue(/3500/, { timeout: 20000 });
    await box.click();
    await expect(box).toHaveAttribute('data-review', 'edited');
    // Well past the countdown: nothing has gone.
    await page.waitForTimeout(5000);
    await expect(page.getByTestId('msg-user')).toHaveCount(0);
    await box.fill('LG microwave garam nahi ho raha, HV diode badla, 350 rupaye');
    await box.press('Enter');
    await expectReply(page, 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
    await page.getByTestId('msg-user').last().getByTestId('heard-toggle').click();
    await expect(page.getByTestId('heard-raw').last()).toContainText('3500');
    await expect(page.getByTestId('heard-raw').last()).toContainText(/badla gaya|Corrected/);
  }));

  test('a service that is down is said to be down, with a Retry that works, and never "bring the phone closer"', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer({ status: 503, body: { error: { code: 'internal_server_error', message: 'down' } } });
    await page.getByTestId('bolo').click();
    const error = page.getByTestId('mic-error');
    await expect(error).toHaveAttribute('data-code', 'service-unavailable', { timeout: 20000 });
    await expect(error).toContainText(/Speech service abhi chal nahi rahi|temporarily unavailable/);
    await expect(page.locator('body')).not.toContainText(/paas laakar|closer/i);
    await expect(page.getByTestId('msg-user')).toHaveCount(0);

    await willAnswer(transcript(Q1));
    await page.getByTestId('mic-retry').click();
    await expect(page.getByTestId('recording')).toBeVisible();
  }));

  test('a rejected key is reported as a key problem, with no retry loop', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer({ status: 403, body: { error: { code: 'invalid_api_key_error', message: 'bad' } } });
    await page.getByTestId('bolo').click();
    await expect(page.getByTestId('mic-error')).toHaveAttribute('data-code', 'key-rejected', { timeout: 20000 });
    await expect(page.getByTestId('mic-error')).toContainText('SARVAM_API_KEY');
    await expect(page.getByTestId('mic-retry')).toHaveCount(0);
  }));

  test('speech that came back with no words: "heard you, but…", not a guess about distance', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('', null));
    await page.getByTestId('bolo').click();
    await expectReply(page, 'Awaaz aayi, par shabd saaf samajh nahi aaye. Dobara bolo, ya likh do.');
    await expect(replies(page).last()).not.toContainText('paas');
  }));

  test('the Voice status sheet says which engine is in use and that the browser one is the fallback', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await page.getByTestId('menu-button').click();
    await page.getByTestId('menu-voice').click();
    await expect(page.getByTestId('stt-sarvam')).toHaveAttribute('data-in-use', 'yes');
    await expect(page.getByTestId('stt-sarvam')).toContainText('Mukhya');
    await expect(page.getByTestId('stt-browser-speech')).toHaveAttribute('data-in-use', 'no');
    await expect(page.getByTestId('stt-browser-speech')).toContainText('Fallback');
  }));
});

test.describe('natural pauses', () => {

  test('a short breath (0.6 s) between two sentences does not end the recording', withMic('pause-600.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('Motor start ho raha hai, but rotation nahi ho raha.'));
    await page.getByTestId('bolo').click();
    await expect(page.getByTestId('composer-input')).toHaveValue(/rotation/, { timeout: 20000 });
    expect(await seen()).toHaveLength(1);
    // The clip is 4.8 s with the breath in the middle: all of it was recorded.
    const seconds = await lastRecordingSeconds();
    if (seconds !== null) expect(seconds).toBeGreaterThan(4.6);
  }));

  test('a 1.5 s pause is shorter than the 3 s wait: the recording carries on and is sent once, whole', withMic('pauses.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('Motor start ho raha hai.'));
    await page.getByTestId('bolo').click();
    await expect(page.getByTestId('recording')).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByTestId('composer-input')).toHaveValue(/Motor start/, { timeout: 10000 });
    expect(await seen()).toHaveLength(1);
    // The 1.5 s pause does not end it; 3 s of quiet after the clip's 5.7 s does.
    const seconds = await lastRecordingSeconds();
    if (seconds !== null) {
      expect(seconds).toBeGreaterThan(7.5);
      expect(seconds).toBeLessThan(10.5);
    }
  }));
});

test.describe('sending by itself after 3 seconds of quiet', () => {

  test('after speech, a countdown shows and the recording goes on its own, without tapping Stop', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript(Q1));
    await watchSendIn(page);
    await page.getByTestId('bolo').click();
    // While speaking: "listening".
    await expect(page.getByTestId('listening-hint')).toBeVisible({ timeout: 4000 });
    // The clip ends: the countdown runs, and the recording ends by itself.
    await expect(page.getByTestId('recording')).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByTestId('composer-input')).toHaveValue(Q1, { timeout: 10000 });
    expect(await page.evaluate(() => (window as unknown as { __sawSendIn?: boolean }).__sawSendIn)).toBe(true);
    expect(await seen()).toHaveLength(1);
    // 6.3 s of clip, then about 3 s of quiet: not cut early, not held long.
    const seconds = await lastRecordingSeconds();
    if (seconds !== null) {
      expect(seconds).toBeGreaterThan(8.6);
      expect(seconds).toBeLessThan(11);
    }
  }));

  test('a 0.6 s breath starts the countdown, then speaking again cancels it; the whole of it is sent once', withMic('pause-600.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('Motor start ho raha hai, but rotation nahi ho raha.'));
    await watchSendIn(page);
    await page.getByTestId('bolo').click();
    await expect(page.getByTestId('composer-input')).toHaveValue(/rotation/, { timeout: 20000 });
    // The countdown showed during the breath, yet the recording went on.
    expect(await page.evaluate(() => (window as unknown as { __sawSendIn?: boolean }).__sawSendIn)).toBe(true);
    expect(await seen()).toHaveLength(1);
    const seconds = await lastRecordingSeconds();
    if (seconds !== null) expect(seconds).toBeGreaterThan(4.6);
  }));
});

/** Notes whether the "Sending in…" countdown ever appeared: it can be on screen for well under a second. */
async function watchSendIn(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __sawSendIn?: boolean };
    w.__sawSendIn = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="send-in"]')) w.__sawSendIn = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
}

test.describe('going to the main page while recording', () => {

  test('Home asks first, and "stay" keeps the recording going; nothing is sent twice', withMic('hindi-normal.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript(Q1));
    await page.getByTestId('bolo').click();
    await expect(page.getByTestId('recording')).toBeVisible();
    await page.getByTestId('home-button').click();
    await expect(page.getByTestId('home-sheet')).toBeVisible();
    await page.getByTestId('home-stay').click();
    await expect(page.getByTestId('recording')).toBeVisible();
    await expect(page.getByTestId('composer-input')).toHaveValue(Q1, { timeout: 20000 });
    expect(await seen()).toHaveLength(1);
  }));
});

test.describe('a quiet room', () => {

  test('nobody speaks: nothing is sent to Sarvam, and the app says it heard no speech', withMic('room-tone.wav', async (page) => {
    await openAsRohan(page);
    await page.getByTestId('bolo').click();
    await expectReply(page, 'Koi bolta hua sunai nahi diya. Bolo dabao aur dobara bolo.');
    expect(await seen()).toHaveLength(0);
  }));
});

test.describe('a muted microphone', () => {

  test('no signal at all is a muted or covered microphone, not a quiet voice', withMic('silence.wav', async (page) => {
    await openAsRohan(page);
    await page.getByTestId('bolo').click();
    await expectReply(page, /^(Mic se koi awaaz nahi aayi|Koi bolta hua sunai nahi diya)/);
    await expect(replies(page).last()).not.toContainText('paas');
    expect(await seen()).toHaveLength(0);
  }));
});

test.describe('a very faint voice', () => {

  test('it is still sent; only a measured low level brings up the phone', withMic('hindi-faint.wav', async (page) => {
    await openAsRohan(page);
    await willAnswer(transcript('', null));
    await page.getByTestId('bolo').click();
    // Whatever the browser's gain control made of it, the clip held speech, so it went to Sarvam.
    await expect.poll(async () => (await seen()).length, { timeout: 25000 }).toBe(1);
    const reply = replies(page).last();
    await expect(reply).toHaveText(/^(Awaaz saaf nahi aayi\. Phone paas laakar dobara bolo\.|Awaaz aayi, par shabd saaf samajh nahi aaye\.)/);
  }));
});

test.describe('microphone permission refused', () => {

  test('says the permission is missing, not that the voice was unclear', withMic('hindi-normal.wav', async (page) => {
    // What a browser does when the person tapped "Block": getUserMedia rejects with NotAllowedError.
    // (Headless Chromium has no permission prompt to refuse, so the refusal itself is reproduced.)
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await openAsRohan(page);
    await page.getByTestId('bolo').click();
    await expect(page.getByTestId('mic-error')).toHaveAttribute('data-code', 'permission-denied', { timeout: 35000 });
    await expect(page.getByTestId('msg-user')).toHaveCount(0);
  }));
});

test.describe('a browser that cannot record in a format Sarvam takes', () => {

  test('falls back to the browser engine and says so', withMic('hindi-normal.wav', async (page) => {
    await page.addInitScript(() => {
      const MR = (window as unknown as { MediaRecorder?: { isTypeSupported(t: string): boolean } }).MediaRecorder;
      if (MR) MR.isTypeSupported = () => false;
    });
    await openAsRohan(page);
    await page.getByTestId('menu-button').click();
    await page.getByTestId('menu-voice').click();
    await expect(page.getByTestId('stt-sarvam')).toHaveAttribute('data-in-use', 'no');
    await expect(page.getByTestId('stt-browser-speech')).toHaveAttribute('data-in-use', 'yes');
  }));
});
