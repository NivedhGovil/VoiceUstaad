import { expect, test } from '@playwright/test';
import { A1, captureSpeech, expectReply, fakeMic, login, open, openMenu, Q1, replies, sample, say, sendHeard, spokenLines } from './helpers';

/**
 * The voice layer: microphone, dictation, typing, spoken replies, and every
 * way they can fail. The scripted microphone stands in for the browser's
 * speech engine so these tests behave the same on every machine.
 */

test('mic: live transcription; after a pause the words are shown for review, then sent', async ({ page }) => {
  await fakeMic(page, {
    steps: [
      { text: 'एलजी सोलो माइक्रोवेव' },
      { text: 'एलजी सोलो माइक्रोवेव में लाइट चालू है प्लेट घूम रही है' },
      { text: 'एलजी सोलो माइक्रोवेव में लाइट चालू है प्लेट घूम रही है लेकिन गरम नहीं हो रहा', final: true },
    ],
  });
  await open(page);
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('dock')).toHaveAttribute('data-phase', 'listening');
  await expect(page.getByTestId('status')).toContainText('Sun raha hoon');
  await expect(page.getByTestId('rec-timer')).toBeVisible();
  // Words appear in the box while the person is still speaking.
  await expect(page.getByTestId('composer-input')).toHaveValue(/एलजी सोलो माइक्रोवेव/);
  const heardAt = Date.now();
  // A pause ends the recording; the words then wait on screen with a countdown before they go.
  await expect(page.getByTestId('composer-input')).toHaveAttribute('data-review', 'countdown', { timeout: 6000 });
  await expect(page.getByTestId('status')).toContainText('Shabd dekh lo');
  await expect(page.getByTestId('rec-retry')).toBeVisible();
  await expect(replies(page).last()).toHaveText(A1, { timeout: 12000 });
  expect(Date.now() - heardAt).toBeGreaterThan(5000);
  // The line is labelled as real microphone input, and Hinglish listens in Hindi mode.
  await expect(page.getByTestId('source-mic')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __micStarts: string[] }).__micStarts)).toEqual(['hi-IN']);
});

test('mic: nothing heard counts as an unclear try, and never says to bring the phone closer', async ({ page }) => {
  await fakeMic(page, { error: 'no-speech' });
  await open(page);
  await page.getByTestId('bolo').click();
  // The level could not be measured here, so the app says only that no words came.
  await expectReply(page, 'Koi shabd nahi mila. Dobara bolo, ya likh do.');
  await expect(page.getByTestId('msg-user').last()).toContainText('(kuch sunai nahi diya)');
  await page.getByTestId('bolo').click();
  await expectReply(page, 'Abhi bhi samajh nahi aaya. Button dabakar batao: kaunsi machine hai?');
  await expect(page.locator('body')).not.toContainText('paas laakar');
  await expect(page.getByTestId('answers').getByRole('button', { name: 'Microwave' })).toBeVisible();
});

test('mic permission denied: a clear message, nothing saved, typing still works', async ({ page }) => {
  await fakeMic(page, { error: 'not-allowed' });
  await open(page);
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('mic-error')).toContainText('Mic ki ijazat nahi mili');
  await expect(page.getByTestId('msg-user')).toHaveCount(0);
  await say(page, Q1);
  await expectReply(page, A1);
});

test('speech service unreachable: says so and offers the other ways in', async ({ page }) => {
  await fakeMic(page, { error: 'network' });
  await open(page);
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('mic-error')).toContainText('Speech service tak nahi pahunch paya');
  await say(page, Q1);
  await expectReply(page, A1);
});

test('no speech recognition in this browser: the app still works by typing and tapping', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
  });
  await open(page);
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('mic-error')).toContainText('Is browser mein bolkar likhna nahi chalta');
  await openMenu(page, 'voice');
  await expect(page.getByTestId('stt-browser-speech')).toContainText('Is browser mein nahi hai');
  await expect(page.getByTestId('voice-sheet')).toContainText('Bina key ke chalta hai');
  await page.keyboard.press('Escape');
  await say(page, Q1);
  await expectReply(page, A1);
});

test('the real browser engine: a silent engine is caught, and Stop always works', async ({ page, context }) => {
  // No fake here: this is whatever speech engine the browser under test really has.
  // (A headless test browser has no speech service, so it never answers.)
  await open(page);
  // 1. Permission not yet given: the person can always stop listening and carry on.
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('bolo')).toContainText('Ruko');
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('bolo')).toContainText('Bolo');
  await expect(page.getByTestId('msg-user')).toHaveCount(0);

  // 2. Permission given: the engine must start within five seconds or the app says so.
  await context.grantPermissions(['microphone']);
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('mic-error').or(page.getByTestId('reply-text')).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('bolo')).toContainText('Bolo');
  await expect(page.getByTestId('job-done-card')).toHaveCount(0);

  // 3. Whatever happened, the other ways in still work.
  await say(page, Q1);
  await expectReply(page, A1);
});

test('one box, four ways in: each line shows how it arrived', async ({ page }) => {
  await open(page);
  // Dictation tools (Wispr Flow, a keyboard mic) put the whole sentence in at once.
  await page.getByTestId('composer-input').fill('Microwave nahi chal raha');
  await expect(page.getByTestId('status')).toContainText('Dictation');
  await page.getByTestId('composer-input').press('Enter');
  await expect(page.getByTestId('source-dictation')).toBeVisible();
  // A tap on an answer button.
  await page.getByTestId('answers').getByRole('button', { name: 'Display band hai' }).click();
  await expect(page.getByTestId('source-tap')).toBeVisible();
  // Keystrokes.
  await page.getByTestId('composer-input').pressSequentially('fridge thanda nahi kar raha', { delay: 5 });
  await page.getByTestId('composer-input').press('Enter');
  await expect(page.getByTestId('source-typed')).toBeVisible();
  // A demo sample is always labelled as a sample.
  await sample(page, 'IFB microwave mein sparking');
  await expect(page.getByTestId('source-sample').last()).toContainText('Sample');
});

test('dictated text (it lands all at once, as voice typing does) is sent by itself 3 seconds after it stops', async ({ page }) => {
  await open(page);
  const started = Date.now();
  await page.getByTestId('composer-input').fill(Q1);
  await expect(page.getByTestId('dock')).toHaveAttribute('data-phase', 'countdown');
  await expectReply(page, A1);
  const waited = Date.now() - started;
  // The same 3 s of quiet as the microphone, so a pause to think never sends half a sentence.
  expect(waited).toBeGreaterThan(2900);
  expect(waited).toBeLessThan(5500);
});

test('replies are spoken with numbers as words, what to do first, and can be silenced', async ({ page }) => {
  await captureSpeech(page);
  await open(page);
  await say(page, Q1);
  await expectReply(page, A1);
  await expect.poll(async () => (await spokenLines(page)).length).toBeGreaterThan(3);
  const spoken = await spokenLines(page);
  expect(spoken.every((u) => u.lang === 'hi-IN')).toBe(true);
  const text = spoken.map((u) => u.text).join(' ');
  // What to do first, then how often it was the cause; the likely bill is shown, not spoken.
  expect(text).toContain('एच वी डायोड चेक करो। ग्यारह में से नौ बार वही निकला।');
  expect(text).not.toContain('रुपये');
  // The safety warning is spoken before the guidance.
  expect(text.indexOf('प्लग निकालो')).toBeLessThan(text.indexOf('एच वी डायोड चेक करो'));

  // Sound off: the next reply is shown but not spoken.
  await openMenu(page, 'voice');
  await page.keyboard.press('Escape');
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-sound').click();
  await page.keyboard.press('Escape');
  const before = (await spokenLines(page)).length;
  await say(page, 'Diode theek hai.');
  await expectReply(page, 'Toh magnetron check karo. 11 mein se 2 baar wahi nikla.');
  expect((await spokenLines(page)).length).toBe(before);
});

test('offline: the status is visible and tap buttons take over', async ({ page, context }) => {
  await open(page);
  await context.setOffline(true);
  await expect(page.getByTestId('offline-banner')).toBeVisible();
  await expect(page.getByTestId('bolo')).toBeDisabled();
  const panel = page.getByTestId('tap-panel');
  await panel.getByRole('button', { name: 'Microwave' }).click();
  await expectReply(page, 'Display band hai, ya light chalu hai par garam nahi ho raha?');
  await page.getByTestId('answers').getByRole('button', { name: 'Light chalu, garam nahi' }).click();
  // The shop record is on the device, so the verified answer still comes.
  await expectReply(page, /Microwave ke aise 15 mein se 12 mein HV diode kharab nikla\./);
  await context.setOffline(false);
  await expect(page.getByTestId('offline-banner')).toBeHidden();
});

test('mic: of the engine\'s guesses, the one the shop\'s word list understands is kept', async ({ page }) => {
  await fakeMic(page, {
    steps: [
      {
        text: 'LG micro wave garam nahin ho raha magnet run theek hai',
        alternatives: ['LG microwave garam nahi ho raha magnetron theek hai', 'algae microwave garam nahi'],
        final: true,
      },
    ],
  });
  await open(page);
  await page.getByTestId('bolo').click();
  await sendHeard(page, 'LG microwave garam nahi ho raha magnetron theek hai');
  // Magnetron was ruled out in the same breath, so the diode is still the first thing to check.
  await expectReply(page, /LG ke aise 11 mein se 9 mein HV diode kharab nikla\./);
});

test('mic: a "yes" the engine wrote as a name is recovered; "haan" is still not a yes', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'यश', alternatives: ['yes', 'यस'], final: true }] });
  await open(page);
  await say(page, 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
  await expectReply(page, 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
  await page.getByTestId('bolo').click();
  await sendHeard(page);
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');
});

test('mic: when the engine heard "haan", a guess of "yes" further down does not save', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'हां', alternatives: ['yes', 'han'], final: true }] });
  await open(page);
  await say(page, 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
  await page.getByTestId('bolo').click();
  await sendHeard(page);
  await expectReply(page, 'Yes ya no boliye.');
  await expect(page.getByTestId('job-done-card')).toHaveCount(0);
});

test('mic: a real word is never turned into "yes", even when the engine lists "yes" lower down', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'ruko', alternatives: ['roko', 'yes'], final: true }] });
  await open(page);
  await say(page, 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
  await expectReply(page, 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
  await page.getByTestId('bolo').click();
  await sendHeard(page);
  await expect(page.locator('.msg--user').last()).toContainText('ruko');
  await expectReply(page, 'Yes ya no boliye.');
  await expect(page.getByTestId('job-done-card')).toHaveCount(0);
});

test('mic: a sound-alike at the start of a longer line does not approve a fix', async ({ page }) => {
  // Two stretches of speech. The engine offers "yes" for the first; then the Ustaad goes on talking.
  await fakeMic(page, {
    steps: [
      { text: 'यश', alternatives: ['yes'], final: true, delay: 400 },
      { text: 'capacitor nahi hota isme', final: true },
    ],
  });
  await page.goto('./');
  await login(page, 'u_ramesh', 'ustaad');
  await expectReply(page, 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
  await page.getByTestId('bolo').click();
  // While it stood alone the stretch read as "yes"; once more was said, it is what the engine heard.
  await sendHeard(page, 'यश capacitor nahi hota isme');
  await expectReply(page, 'Yes ya no boliye.');
  // Nothing was approved: the fix is still waiting.
  await expect(page.getByTestId('queue')).toContainText('1 baaki');
  await expect(page.getByTestId('queue')).toContainText('Samsung microwave');
});

test('mic: an amount heard whole is not swapped for a guess that names a part', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'paanch sau', alternatives: ['pump sau', 'punch so'], final: true }] });
  await open(page);
  await say(page, 'Voltas AC, thanda nahi kar raha, capacitor badla');
  await expectReply(page, 'Kitna paisa liya?');
  await page.getByTestId('bolo').click();
  await sendHeard(page);
  await expectReply(page, /bill ₹500\. Yes ya no\?$/);
});

test('mic: one tap changes the language it listens in', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'माइक्रोवेव नहीं चल रहा', final: true }] });
  await open(page);
  const chip = page.getByTestId('mic-lang');
  await expect(chip).toHaveText('Mic: हिंदी');
  await chip.click();
  await expect(chip).toHaveText('Mic: English');
  await chip.click();
  await expect(chip).toHaveText('Mic: ગુજરાતી');
  await page.getByTestId('bolo').click();
  await sendHeard(page);
  await expectReply(page, 'Display band hai, ya light chalu hai par garam nahi ho raha?');
  expect(await page.evaluate(() => (window as unknown as { __micStarts: string[] }).__micStarts)).toEqual(['gu-IN']);
  // The choice is kept with the person, after a refresh too.
  await page.reload();
  await login(page, 'u_rohan');
  await expect(page.getByTestId('mic-lang')).toHaveText('Mic: ગુજરાતી');
});

test('mic: the shop\'s words are offered to engines that take them, and an engine that refuses still works', async ({ page, browser }) => {
  await fakeMic(page, { phrases: 'accept', steps: [{ text: 'माइक्रोवेव नहीं चल रहा', final: true }] });
  await open(page);
  await page.getByTestId('bolo').click();
  await sendHeard(page);
  await expectReply(page, 'Display band hai, ya light chalu hai par garam nahi ho raha?');
  const offered = await page.evaluate(() => (window as unknown as { __micPhrases: string[][] }).__micPhrases);
  expect(offered).toHaveLength(1);
  expect(offered[0]).toEqual(expect.arrayContaining(['माइक्रोवेव', 'magnetron', 'LG', 'HV diode', 'yes']));

  // A separate device whose engine has the phrase API but refuses the list.
  const device = await browser.newContext({ baseURL: new URL('./', page.url()).href });
  const older = await device.newPage();
  await fakeMic(older, { phrases: 'refuse', steps: [{ text: 'माइक्रोवेव नहीं चल रहा', final: true }] });
  await open(older);
  await older.getByTestId('bolo').click();
  await sendHeard(older);
  await expectReply(older, 'Display band hai, ya light chalu hai par garam nahi ho raha?');
  // Asked once with the list, refused, asked again without it. No error is shown.
  const tries = await older.evaluate(() => (window as unknown as { __micPhrases: string[][] }).__micPhrases);
  expect(tries.map((list) => list.length > 0)).toEqual([true, false]);
  await expect(older.getByTestId('mic-error')).toHaveCount(0);
  await device.close();
});

test('mic: the raw transcript is kept beside the tidied one, and can be edited or recorded again', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'L G micro wave garam nahi ho raha', final: true }] });
  await open(page);
  await page.getByTestId('bolo').click();
  const box = page.getByTestId('composer-input');
  // Split names are joined from the shop's lists for review.
  await expect(box).toHaveValue('LG microwave garam nahi ho raha', { timeout: 8000 });
  // Record again: the words are dropped and the microphone listens afresh.
  await page.getByTestId('rec-retry').click();
  await expect(page.getByTestId('dock')).toHaveAttribute('data-phase', /listening|review/);
  await expect(box).toHaveValue('LG microwave garam nahi ho raha', { timeout: 8000 });
  // Touching the words stops the countdown; nothing goes until Send.
  await box.click();
  await expect(box).toHaveAttribute('data-review', 'edited');
  await page.waitForTimeout(4500);
  await expect(page.getByTestId('msg-user')).toHaveCount(0);
  await page.getByTestId('send-now').click();
  await expectReply(page, /LG ke aise 11 mein se 9 mein HV diode kharab nikla\./);
  const mine = page.getByTestId('msg-user').last();
  await mine.getByTestId('heard-toggle').click();
  await expect(mine.getByTestId('heard-raw')).toContainText('L G micro wave garam nahi ho raha');
  await expect(mine.getByTestId('heard-raw')).toContainText('Browser speech recognition');
  expect(await page.evaluate(() => (window as unknown as { __micStarts: string[] }).__micStarts)).toHaveLength(2);
});

test('speech terms: the owner adds a term for the speech engine, and it is offered first', async ({ page }) => {
  await fakeMic(page, { phrases: 'accept', steps: [{ text: 'thermistor kharab hai', final: true }] });
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-dictionary').click();
  await page.getByTestId('speech-term-input').fill('thermistor');
  await page.getByTestId('speech-term-add').click();
  await expect(page.getByTestId('speech-term')).toHaveText(/thermistor/);
  await page.getByTestId('speech-term-input').fill('Thermistor');
  await page.getByTestId('speech-term-add').click();
  await expect(page.getByTestId('speech-terms')).toContainText('pehle se list mein');
  await page.getByTestId('nav-technician').click();
  await page.getByTestId('bolo').click();
  await expect(page.getByTestId('composer-input')).toHaveValue('thermistor kharab hai', { timeout: 8000 });
  const offered = await page.evaluate(() => (window as unknown as { __micPhrases: string[][] }).__micPhrases);
  expect(offered[0].slice(0, 3)).toEqual(['yes', 'no', 'thermistor']);
});

test('a rising sound when the microphone starts listening and a falling one when it stops, as in WhatsApp; they can be turned off', async ({ page }) => {
  await fakeMic(page, { steps: [{ text: 'LG microwave garam nahi ho raha', final: true }] });
  await open(page);
  const cues = () => page.evaluate(() => [...((window as unknown as { __vuEarcons?: string[] }).__vuEarcons ?? [])]);
  await page.getByTestId('bolo').click();
  await expect.poll(cues).toContain('start');
  // After the words and the pause, listening ends: the "done" sound, once, after the start.
  await expect.poll(cues, { timeout: 10_000 }).toEqual(['start', 'stop']);

  // Turned off in Voice status: no sound next time.
  await openMenu(page, 'voice');
  await page.getByTestId('mic-sounds').locator('input').uncheck();
  await page.keyboard.press('Escape');
  await page.getByTestId('bolo').click();
  await page.waitForTimeout(1500);
  expect(await cues()).toEqual(['start', 'stop']);
});

