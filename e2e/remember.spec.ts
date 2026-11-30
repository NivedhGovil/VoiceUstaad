import { expect, test } from '@playwright/test';
import { answer, expectReply, login, replies, say } from './helpers';

/**
 * Prompt 9: the phone remembers its shops and who was last in; people can
 * be added from the login portal; a solved problem goes into the records by
 * itself; and the app answers conversation like a person.
 */

test('the landing page remembers the shop and who was last in, and carries on in one tap', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-setup').click();
  await page.getByTestId('ob-shop-name').fill('Gita Repairs');
  await page.getByTestId('ob-owner').fill('Gitaben');
  await page.getByTestId('ob-city').fill('Surat');
  await page.getByTestId('ob-later').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();

  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-leave').click();
  const shops = page.getByTestId('lp-shops');
  await expect(shops).toContainText('Gita Repairs');
  await expect(shops).toContainText('Surat');
  await expect(shops).toContainText('Gitaben');
  // Still there after a reload: it is kept on this phone.
  await page.reload();
  const carryOn = page.getByTestId('lp-shops').getByRole('button', { name: 'Gitaben ban kar kholo' });
  await carryOn.click();
  // Gitaben is the owner: she carries on in her portal.
  await expect(page.getByTestId('owner-portal')).toBeVisible();
  await expect(page.getByTestId('login-screen')).toHaveCount(0);
  // A real shop opens where it was left after a refresh (only the demo starts again on the landing page).
  await page.reload();
  await expect(page.getByTestId('owner-portal')).toBeVisible();

  // "Someone else" opens the login portal with the last person chosen already.
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-leave').click();
  await page.getByTestId('lp-shops').getByRole('button', { name: 'Koi aur' }).click();
  await expect(page.getByTestId('login-screen')).toBeVisible();
  await expect(page.getByTestId('login-name').locator('option:checked')).toHaveText('Gitaben');
});

test('someone new can be added from the login portal and log straight in', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-demo').click();
  await expect(page.getByTestId('login-screen')).toBeVisible();
  await page.getByTestId('login-add').click();
  await page.getByTestId('login-add-name').fill('Kiran');
  await page.getByTestId('login-add-save').click();
  await expect(page.getByTestId('login-name').locator('option:checked')).toHaveText('Kiran');
  await page.getByTestId('login-start').click();
  await expect(page.getByTestId('user-chip')).toContainText('Kiran');
});

test('"Kaam ban gaya" after a shop answer saves the job by itself, then the amount', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  await say(page, 'LG microwave garam nahi ho raha');
  await expect(replies(page).last()).toContainText('HV diode kharab nikla');
  await expect(page.getByTestId('answers').getByRole('button')).toHaveText(['Kaam ban gaya', 'Nahi bana', 'Rehne do']);
  await answer(page, 'Kaam ban gaya');
  await expectReply(page, 'Record mein daal diya. Kitna paisa liya? Baad mein bhi daal sakte ho.');
  await expect(page.getByTestId('job-done-card').last().getByTestId('solved-with')).toHaveText(/Shop record se hal/);
  await say(page, '350');
  await expectReply(page, '₹350 record mein jod diya. Bill tayyar hai.');
  // It is in Records, marked as solved from the shop's record.
  await page.getByTestId('nav-records').click();
  await expect(page.getByTestId('solved-with').first()).toBeVisible();
});

test('it answers conversation like a person', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  await say(page, 'namaste');
  await expectReply(page, 'Namaste Rohan! Machine aur dikkat bolo, jaise "LG microwave garam nahi ho raha". Main shop ke record se jawab dunga.');
  await say(page, 'tum kya kar sakte ho');
  await expect(replies(page).last()).toHaveText(/^Main is shop ka repair madadgaar hoon\. Aap ye kar sakte ho: 1\)/);
});
