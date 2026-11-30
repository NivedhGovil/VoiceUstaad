import { expect, test } from '@playwright/test';
import { captureSpeech, expectReply, openMenu, open, say, spokenLines } from './helpers';

/**
 * Prompt 12: the app language and the answer language are chosen separately,
 * and replies are spoken a little quicker (1.08×), at a speed each phone can set.
 */

test('the app in English, the answers in Hindi', async ({ page }) => {
  await captureSpeech(page);
  await open(page);
  await openMenu(page, 'profile');
  await page.getByTestId('lang-en').click();
  await page.getByTestId('answer-hi').click();
  await page.getByTestId('profile-save').click();
  // The screen is in English...
  await expect(page.getByTestId('nav-records')).toContainText('Records');
  await expect(page.getByTestId('composer-input')).toHaveAttribute('placeholder', 'Speak or type here…');
  // ...and the answer is in Hindi, spoken by a Hindi voice.
  await say(page, 'LG microwave garam nahi ho raha');
  await expectReply(page, /^LG माइक्रोवेव, गरम नहीं हो रहा।/);
  await expect.poll(async () => (await spokenLines(page)).some((line) => line.lang === 'hi-IN')).toBe(true);
  // "Same as app" brings the answers back to English.
  await openMenu(page, 'profile');
  await page.getByTestId('answer-same').click();
  await page.getByTestId('profile-save').click();
  await say(page, 'Samsung fridge thanda nahi kar raha');
  await expect(page.getByTestId('reply-text').last()).toHaveText(/^[A-Za-z]/);
});

test('replies are spoken at 1.19× by default (10% quicker than 1.08), and the speed can be set from 0.90 to 1.30', async ({ page }) => {
  await captureSpeech(page);
  await open(page);
  await say(page, 'LG microwave garam nahi ho raha');
  await expect.poll(async () => (await spokenLines(page)).length).toBeGreaterThan(0);
  expect((await spokenLines(page)).every((line) => Math.abs(line.rate - 1.19) < 0.001)).toBe(true);

  await openMenu(page, 'profile');
  const rates = page.getByTestId(/^rate-/);
  await expect(rates).toHaveCount(9);
  await page.getByTestId('rate-1.25').click();
  await page.getByTestId('profile-save').click();
  const before = (await spokenLines(page)).length;
  await say(page, 'Samsung fridge thanda nahi kar raha');
  await expect.poll(async () => (await spokenLines(page)).length).toBeGreaterThan(before + 1);
  expect((await spokenLines(page)).slice(before + 1).every((line) => Math.abs(line.rate - 1.25) < 0.001)).toBe(true);
});
