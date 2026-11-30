import { expect, test } from '@playwright/test';
import { answer, enterDemo, expectReply, login, open, say } from './helpers';

/**
 * The login portal, Ustaads by product, and the owner's Setup page.
 * Names are examples: Rameshbhai covers microwaves, Mukeshbhai covers fridges.
 */

const FRIDGE_Q = 'Samsung fridge se awaaz aa rahi hai';

test('in the demo shop, the login portal: name from a list, no password', async ({ page }) => {
  await page.goto('./');
  await enterDemo(page);
  const portal = page.getByTestId('login-screen');
  await expect(portal).toBeVisible();
  await expect(page.getByTestId('composer-input')).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);

  // Technicians are offered by name; nothing starts until one is chosen.
  await expect(page.getByTestId('login-name').locator('option')).toHaveText(['Naam chuniye', 'Rohan', 'Imran', 'Jignesh', 'Sunil']);
  await expect(page.getByTestId('login-start')).toBeDisabled();
  await page.getByTestId('login-name').selectOption('u_rohan');

  // The Ustaad varies by product, and the technician sees who it is for each machine.
  await expect(page.getByTestId('login-ustaad-microwave')).toHaveValue('u_ramesh');
  await expect(page.getByTestId('login-ustaad-fridge')).toHaveValue('u_mukesh');
  // The original ten machines, plus the vacuum cleaner, the laptop and the mobile.
  await expect(page.getByTestId('login-ustaad-list').locator('select')).toHaveCount(13);

  await page.getByTestId('login-start').click();
  await expect(page.getByTestId('screen-technician')).toBeVisible();
  await expect(page.getByTestId('user-chip')).toContainText('Rohan');

  // The demo has no one's profile to return to: a refresh starts again on the landing page.
  await page.reload();
  await expect(page.getByTestId('welcome')).toBeVisible();
});

test('a fridge question goes to the fridge Ustaad, a microwave question to the microwave Ustaad', async ({ page }) => {
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  await answer(page, 'No');
  await say(page, FRIDGE_Q);
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');

  // The Ustaad tab opens whoever has the newest thing waiting: Mukeshbhai.
  await page.getByTestId('nav-ustaad').click();
  await expect(page.getByTestId('user-chip')).toContainText('Mukeshbhai');
  await expectReply(page, 'Rohan ka sawaal: Samsung fridge mein awaaz aa rahi hai. fan motor, mounting aur screw, drip tray, stand aur paaye, defrost heater check ho chuka hai.');
  await say(page, 'Condenser fan check karo');
  await answer(page, 'Yes');
  await page.getByTestId('nav-technician').click();
  await expectReply(page, 'Jawab aa gaya. Samsung fridge, awaaz aa rahi hai. Mukeshbhai ka jawab: Condenser fan check karo.');
});

test('a technician can choose a different Ustaad for a machine at login', async ({ page }) => {
  await page.goto('./');
  await enterDemo(page);
  await page.getByTestId('login-name').selectOption('u_imran');
  await page.getByTestId('login-ustaad-fridge').selectOption('u_ramesh');
  await page.getByTestId('login-start').click();
  await say(page, FRIDGE_Q);
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');

  // The choice is his alone, and it is remembered the next time he logs in.
  await page.getByTestId('user-chip').click();
  await page.getByTestId('logout').click();
  await page.getByTestId('login-name').selectOption('u_imran');
  await expect(page.getByTestId('login-ustaad-fridge')).toHaveValue('u_ramesh');
  await page.getByTestId('login-name').selectOption('u_rohan');
  await expect(page.getByTestId('login-ustaad-fridge')).toHaveValue('u_mukesh');
});

test('an Ustaad logs in and sees the machines he covers and what is waiting for him', async ({ page }) => {
  await page.goto('./');
  await enterDemo(page);
  await page.getByTestId('login-role-ustaad').click();
  await expect(page.getByTestId('login-name').locator('option')).toHaveText(['Naam chuniye', 'Rameshbhai', 'Mukeshbhai']);
  await page.getByTestId('login-name').selectOption('u_mukesh');
  await expect(page.getByTestId('login-covers')).toHaveText('Fridge');
  await page.getByTestId('login-start').click();
  await expect(page.getByTestId('screen-ustaad')).toBeVisible();
  await expect(page.getByTestId('queue')).toContainText('Kuch baaki nahi');

  await page.getByTestId('user-chip').click();
  await page.getByTestId('logout').click();
  await login(page, 'u_ramesh', 'ustaad');
  await expectReply(page, 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
});

// No app language chosen on this phone: each person sees their own language (Farhan: English).
test.describe('with no language chosen on the phone', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Hasmukhbhai adds a new technician and a new Ustaad on the Setup page', async ({ page }) => {
    await page.goto('./');
    await login(page, 'u_owner', 'owner');
    await expect(page.getByTestId('user-chip')).toContainText('Hasmukhbhai');
    await page.getByTestId('nav-setup').click();
    const setup = page.getByTestId('screen-setup');
    await expect(setup.getByTestId('setup-technicians').locator('.list__item')).toHaveCount(4);
    await expect(setup.getByTestId('setup-ustaads')).toContainText('Mukeshbhai');
    await expect(setup.getByTestId('setup-person-u_mukesh')).toContainText('Fridge');

    // A newly empanelled technician.
    await page.getByTestId('setup-add-technician').click();
    await page.getByTestId('person-save').click();
    await expect(page.getByTestId('person-sheet')).toContainText('Naam likho.');
    await page.getByTestId('person-name').fill('Farhan');
    await page.getByTestId('person-lang-en').click();
    await page.getByTestId('person-save').click();
    await expect(page.locator('.toast')).toContainText('Farhan jud gaye');
    await expect(setup.getByTestId('setup-technicians').locator('.list__item')).toHaveCount(5);

    // A new Ustaad who takes over ACs and coolers.
    await page.getByTestId('setup-add-ustaad').click();
    await page.getByTestId('person-name').fill('Sureshbhai');
    await page.getByTestId('person-machine-ac').click();
    await page.getByTestId('person-machine-cooler').click();
    await page.getByTestId('person-save').click();
    const suresh = setup.getByTestId('setup-ustaads').locator('.list__item', { hasText: 'Sureshbhai' });
    await expect(suresh).toContainText('AC, Cooler');
    // The shop's list can also be changed one machine at a time.
    const sureshId = await page.getByTestId('setup-ustaad-ac').inputValue();
    await page.getByTestId('setup-ustaad-tv').selectOption(sureshId);
    await expect(suresh).toContainText('AC, TV, Cooler');

    // Farhan now appears at login, and his AC questions go to Sureshbhai.
    await page.getByTestId('user-chip').click();
    await page.getByTestId('logout').click();
    await page.getByTestId('login-role-technician').click();
    await page.getByTestId('login-name').selectOption({ label: 'Farhan' });
    await expect(page.getByTestId('login-ustaad-ac').locator('option:checked')).toHaveText('Sureshbhai');
    await expect(page.getByTestId('login-ustaad-microwave').locator('option:checked')).toHaveText('Rameshbhai');
    await page.getByTestId('login-start').click();
    await expect(page.getByTestId('bolo')).toContainText('Speak');
    await say(page, 'Voltas AC is making noise');
    await expectReply(page, 'We have tried what we could. Shall I send it to Sureshbhai now?');
  });
});

test('someone who leaves is no longer offered at login, and the shop always keeps an Ustaad', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  await page.getByTestId('nav-setup').click();
  // Removing takes two taps.
  await page.getByTestId('setup-remove-u_mukesh').click();
  await expect(page.getByTestId('setup-remove-u_mukesh')).toHaveText('Pakka hatao?');
  await page.getByTestId('setup-remove-u_mukesh').click();
  await expect(page.locator('.toast')).toContainText('Mukeshbhai ko hata diya');
  // His machine passes to the Ustaad who remains.
  await expect(page.getByTestId('setup-person-u_ramesh')).toContainText('Fridge');
  await page.getByTestId('setup-remove-u_ramesh').click();
  await page.getByTestId('setup-remove-u_ramesh').click();
  await expect(page.locator('.toast')).toContainText('Kam se kam ek Ustaad chahiye.');

  await page.getByTestId('user-chip').click();
  await page.getByTestId('logout').click();
  await page.getByTestId('login-role-ustaad').click();
  await expect(page.getByTestId('login-name').locator('option')).toHaveText(['Naam chuniye', 'Rameshbhai']);
});

test('the last Ustaad cannot be turned into a technician', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  await page.getByTestId('nav-setup').click();
  await page.getByTestId('setup-remove-u_mukesh').click();
  await page.getByTestId('setup-remove-u_mukesh').click();
  await page.getByTestId('setup-edit-u_ramesh').click();
  await page.getByTestId('person-role-technician').click();
  await page.getByTestId('person-save').click();
  await expect(page.getByTestId('person-sheet')).toContainText('Kam se kam ek Ustaad chahiye.');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('setup-ustaads')).toContainText('Rameshbhai');
});

test('the demo guide never speaks as someone else once its person has left the shop', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  await page.getByTestId('nav-setup').click();
  await page.getByTestId('setup-remove-u_ramesh').click();
  await page.getByTestId('setup-remove-u_ramesh').click();
  await expect(page.locator('.toast')).toContainText('Rameshbhai ko hata diya');

  // Imran is at a read-back: a "Yes" now would save his job.
  await page.getByTestId('user-chip').click();
  await page.getByTestId('user-u_imran').click();
  await say(page, 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
  await expectReply(page, 'LG microwave, HV diode badla, bill ₹350. Yes ya no?');

  // Every demo step that was Rameshbhai's is switched off, and says why.
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-demo').click();
  for (const n of [8, 9, 10, 11, 12, 13]) await expect(page.getByTestId(`demo-step-${n}`)).toBeDisabled();
  await expect(page.getByTestId('demo-sheet')).toContainText('wo ab shop ki list mein nahi hain');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('job-done-card')).toHaveCount(0);
  await expect(page.getByTestId('user-chip')).toContainText('Imran');
});

test('only the owner has the Setup page', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('nav-setup')).toHaveCount(0);
  await page.getByTestId('user-chip').click();
  await page.getByTestId('user-u_owner').click();
  await expect(page.getByTestId('nav-setup')).toBeVisible();
});
