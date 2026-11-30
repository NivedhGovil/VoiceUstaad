import { expect, test } from '@playwright/test';
import { login, replies, say } from './helpers';

/*
 * Spoken replies with Sarvam's natural voices: the app at :4177 has a Sarvam
 * key and points at the stand-in at :4176, which records what it was asked
 * to say. Checks that each reply goes to the voice for its language, said the
 * way a person would say it, not read out as written.
 */
const APP = process.env.E2E_SARVAM_URL ?? 'http://localhost:4177';
const FAKE = process.env.E2E_FAKE_SARVAM_URL ?? 'http://127.0.0.1:4176';
test.skip(!!process.env.E2E_BASE_URL && !process.env.E2E_SARVAM_URL, 'needs a copy of the app started with SARVAM_API_KEY and the stand-in API');
test.describe.configure({ mode: 'serial' });

type Spoken = { key: string | null; text: string; language_code: string; speaker: string; model: string };
const spoken = async (): Promise<Spoken[]> => (await fetch(`${FAKE}/__spoken`)).json();

// The stand-in is shared with the speech tests, which may run at the same time, so it is
// never reset here: each test reads only what was spoken after it began.
let from = 0;
test.beforeEach(async () => {
  from = (await spoken()).length;
});
const spokenSince = async (): Promise<Spoken[]> => (await spoken()).slice(from);

test('a reply is spoken by the natural voice for its language, conversationally, not read out as written', async ({ page }) => {
  await page.goto(APP);
  await page.evaluate(() => localStorage.clear());
  await page.goto(APP);
  await login(page, 'u_rohan');
  await say(page, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
  await expect(replies(page).last()).toContainText('HV diode');
  await expect.poll(async () => (await spokenSince()).length, { timeout: 10_000 }).toBeGreaterThan(0);
  const said = (await spokenSince()).at(-1) as Spoken;
  expect(said.key).toBe('e2e-test-key-not-real');
  // Hinglish goes to the Hindi-English voice, written in Devanagari as Sarvam asks for Indic words.
  expect(said).toMatchObject({ language_code: 'hi-IN', speaker: 'shubh_enhi_companion', model: 'bulbul:v4-flash' });
  expect(said.text).toContain('डायोड');
  // Said like a person: an opener before the answer, an invitation after it, and no written-only marks.
  expect(said.text).toMatch(/^(अच्छा|हाँ|ठीक है|चलो)/);
  expect(said.text).toMatch(/करके देखो, फिर बताना।$/);
  expect(said.text).not.toMatch(/[₹()]|\d\)/);
});

test('in Gujarati, the Gujarati voice says it, in Gujarati words', async ({ page }) => {
  await page.goto(APP);
  await page.evaluate(() => localStorage.clear());
  await page.goto(APP);
  await page.getByTestId('welcome-lang').selectOption('gu');
  await login(page, 'u_rohan');
  await say(page, 'Daikin AC U4 error code');
  await expect(replies(page).last()).toContainText('U4');
  await expect.poll(async () => (await spokenSince()).some((s) => s.language_code === 'gu-IN'), { timeout: 10_000 }).toBe(true);
  const said = (await spokenSince()).filter((s) => s.language_code === 'gu-IN').at(-1) as Spoken;
  expect(said.speaker).toBe('bhavik_gu_conversation');
  expect(said.text).toContain('પહેલી વાત,');
  expect(said.text).not.toMatch(/\d\)/);
});
