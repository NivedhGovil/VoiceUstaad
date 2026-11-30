import { expect, test } from '@playwright/test';
import { expectReply, login, open, replies, say } from './helpers';

/**
 * Prompt 16: the Home tab, the four-tab bar, and a language change that
 * changes the whole conversation at once.
 */

test('the bar has Home, Technician, Ustaad and Records; Home shows the shop at a glance', async ({ page }) => {
  await open(page);
  const tabs = page.getByRole('navigation', { name: 'Screens' }).getByRole('button');
  await expect(tabs).toHaveCount(4);
  await page.getByTestId('nav-home').click();
  const home = page.getByTestId('screen-home');
  await expect(home).toBeVisible();
  await expect(home).toContainText('Namaste, Rohan');
  // The demo's people have their portraits (an initial only where a file is missing).
  await expect(page.getByTestId('home-person-u_rohan').locator('[data-face="rohan"] img')).toHaveCount(1);
  // Moving machine clips, and the phone-call message with the shop's own counts.
  await expect(page.getByTestId('home-clips').getByRole('button')).not.toHaveCount(0);
  await expect(page.getByTestId('home-calls')).toContainText('Ek baar poochho, poori team ke kaam aaye.');
  await expect(page.getByTestId('count-kept')).toContainText(/\d+/);
  // A machine tile opens the conversation with the machine already in the box.
  await page.getByTestId('home-machine-microwave').click();
  await expect(page.getByTestId('screen-technician')).toBeVisible();
  await expect(page.getByTestId('composer-input')).toHaveValue(/^Microwave /);
});

test('an answer from the records counts on Home', async ({ page }) => {
  await open(page);
  await say(page, 'LG microwave garam nahi ho raha');
  await expect(replies(page).last()).toContainText('HV diode');
  await page.getByTestId('nav-home').click();
  await expect(page.getByTestId('count-records')).toContainText('1');
});

test('changing the language in the middle of a job changes the whole conversation at once', async ({ page }) => {
  await open(page);
  await say(page, 'LG microwave garam nahi ho raha');
  await expectReply(page, /^LG microwave, garam nahi ho raha\./);
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-lang').click();
  await page.getByTestId('lang-en').click();
  if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
  // The reply already on screen is now in English, without asking again.
  await expect(replies(page).last()).toHaveText(/^LG microwave, not heating\./);
  // And back: Gujarati.
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-lang').click();
  await page.getByTestId('lang-gu').click();
  if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
  await expect(replies(page).last()).toHaveText(/[઀-૿]/);
});

test('the founders are shown with their photos', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('founder-nivedh-photo')).toBeVisible();
  await expect(page.getByTestId('founder-jivesh-photo')).toBeVisible();
  await expect(page.getByTestId('lp-calls')).toContainText('Ustaad ko har phone ek job theek karta hai. Phir jawab kho jaata hai.');
});

test('an error code is understood: "Daikin Inverter Window AC, U4 error code" shows the code and the options', async ({ page }) => {
  await open(page);
  await say(page, 'Daikin Inverter Window AC, U4 error code');
  await expect(replies(page).last()).toContainText('Daikin AC, error code U4 ka matlab: indoor aur outdoor unit ke beech communication (transmission) fail ho raha hai.');
  await expect(page.getByTestId('guide-meaning').last()).toContainText('U4');
  await expect(page.getByTestId('guide-card').last().getByTestId('guide-code')).toHaveText('U4');
  await expect(page.getByTestId('answers').getByRole('button', { name: 'Nahi bana' })).toBeVisible();
});

test('"Daikin AC AF error code": a letters-only code is read back too, with the options', async ({ page }) => {
  await open(page);
  await say(page, 'Daikin AC AF error code');
  // AF is in the chart, so its meaning comes first, as the brand gives it.
  await expect(replies(page).last()).toContainText('Daikin AC, error code AF ka matlab:');
  await expect(page.getByTestId('guide-card').last().getByTestId('guide-code')).toHaveText('AF');
});

test('"IFB washing machine mein ACH error": the code is read back, with the options', async ({ page }) => {
  await open(page);
  await say(page, 'IFB washing machine mein ACH error aa raha hai');
  await expect(replies(page).last()).toContainText('IFB washing machine, error code ACH ka matlab: high voltage alert');
  await expect(page.getByTestId('guide-card').last().getByTestId('guide-code')).toHaveText('ACH');
  await expect(page.getByTestId('answers').getByRole('button', { name: 'Nahi bana' })).toBeVisible();
});

test('a first-time "how to use" card on Home: three steps, and once closed it stays closed', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  await page.getByTestId('nav-home').click();
  const howto = page.getByTestId('home-howto');
  await expect(howto.locator('li')).toHaveCount(3);
  await expect(howto).toContainText('Bolo button dabao');
  await page.getByTestId('home-howto-close').click();
  await expect(howto).toHaveCount(0);
  // Back again later (the demo starts at the landing page): still closed.
  await page.reload();
  await login(page, 'u_rohan');
  await page.getByTestId('nav-home').click();
  await expect(page.getByTestId('home-ask')).toBeVisible();
  await expect(page.getByTestId('home-howto')).toHaveCount(0);
});

