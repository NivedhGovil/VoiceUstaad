import { expect, test } from '@playwright/test';
import { login } from './helpers';

/**
 * Prompt 6: start a real shop now and fill the rest in later; the shop is
 * kept on the server and reopens with its key; demo and real shops stay
 * apart; Home works from every section; the founders section.
 */

test('a shop can start with only the owner\'s name; what is entered is kept, and Settings asks only for what is missing', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-setup').click();
  await page.getByTestId('ob-owner').fill('Niteshbhai');
  await page.getByTestId('ob-city').fill('Vadodara');
  // Leaving the setup keeps what was typed, and the landing page offers to carry on.
  await page.getByTestId('ob-cancel').click();
  await expect(page.getByTestId('welcome-resume')).toContainText('Niteshbhai · Vadodara');
  await page.reload();
  await page.getByTestId('welcome-resume').click();
  await expect(page.getByTestId('ob-owner')).toHaveValue('Niteshbhai');

  // Start now: no shop name, no Ustaad, no technician, and none is made up.
  await page.getByTestId('ob-later').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.locator('.brand__shop')).toContainText('Shop ka naam abhi nahi daala');
  await page.getByTestId('nav-setup').click();
  const todo = page.getByTestId('setup-todo');
  await expect(todo).toBeVisible();
  for (const gap of ['name', 'trade', 'ustaad', 'tech']) await expect(todo.getByTestId(`setup-todo-${gap}`)).toBeVisible();
  // The city was entered, so it is not asked for again.
  await expect(todo.getByTestId('setup-todo-city')).toHaveCount(0);

  // Filling in the name later: saved, and no longer asked for, after a reload too.
  await page.getByTestId('set-shop-name').fill('Nitesh Electronics');
  await page.getByTestId('setup-shop').getByRole('button').last().click();
  await page.reload();
  await page.getByTestId('nav-setup').click();
  await expect(page.locator('.brand__shop')).toContainText('Nitesh Electronics');
  await expect(page.getByTestId('setup-todo-name')).toHaveCount(0);
  await expect(page.getByTestId('setup-todo-ustaad')).toBeVisible();
});

test('a real shop is kept on the server and reopens with its key after the browser is cleared; the demo stays apart', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-setup').click();
  await page.getByTestId('ob-shop-name').fill('Gita Repairs');
  await page.getByTestId('ob-owner').fill('Gitaben');
  await page.getByTestId('ob-later').click();
  await page.getByTestId('nav-setup').click();
  await expect(page.getByTestId('sync-status')).toHaveAttribute('data-state', 'saved', { timeout: 10000 });
  const key = (await page.getByTestId('setup-key-value').innerText()).trim();
  expect(key).toMatch(/^s_[a-z0-9]+\.[A-Za-z0-9_-]{40,}$/);

  // Everything in this browser is gone.
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('welcome')).toBeVisible();
  await page.getByTestId('lp-key').locator('summary').click();
  await page.getByTestId('lp-key-input').fill(key.slice(0, -3) + 'xyz');
  await page.getByTestId('lp-key-open').click();
  await expect(page.getByTestId('lp-key-error')).toBeVisible();
  await page.getByTestId('lp-key-input').fill(key);
  await page.getByTestId('lp-key-open').click();
  await expect(page.getByTestId('login-screen')).toBeVisible();
  await page.getByTestId('login-role-owner').click();
  const owner = page.getByTestId('login-name').locator('option', { hasText: 'Gitaben' });
  await page.getByTestId('login-name').selectOption(await owner.getAttribute('value'));
  await page.getByTestId('login-start').click();
  await expect(page.locator('.brand__shop')).toContainText('Gita Repairs');
  // A real shop has none of the demo's records.
  await page.getByTestId('nav-records').click();
  await expect(page.getByTestId('job-row')).toHaveCount(0);

  // The demo shop has its own records, and is never sent to the server.
  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/shop') && r.method() === 'PUT') sent.push(r.postData() ?? '');
  });
  await page.getByTestId('home-button').click();
  await page.getByTestId('welcome-demo').click();
  await login(page, 'u_rohan');
  await page.getByTestId('nav-records').click();
  await expect(page.getByTestId('job-row').first()).toBeVisible();
  await page.waitForTimeout(2000);
  expect(sent.filter((body) => body.includes('"demo":true'))).toEqual([]);
});

test('Home returns to the landing page from every section', async ({ page }) => {
  await page.goto('./');
  for (const screen of ['technician', 'ustaad', 'records', 'setup'] as const) {
    await page.getByTestId('welcome-demo').click();
    await login(page, 'u_owner', 'owner');
    await page.getByTestId(`nav-${screen}`).click();
    await page.getByTestId('home-button').click();
    await expect(page.getByTestId('welcome'), `from ${screen}`).toBeVisible();
  }
  // From the guided demo too: the story stops.
  await page.getByTestId('welcome-watch').click();
  await expect(page.getByTestId('story')).toBeVisible();
  await page.getByTestId('home-button').click();
  await expect(page.getByTestId('welcome')).toBeVisible();
  await expect(page.getByTestId('story')).toHaveCount(0);
});

test('the founders section shows the founders, with working profile links and the biographies supplied for them', async ({ page }) => {
  await page.goto('./');
  const founders = page.getByTestId('lp-founders');
  await expect(founders.getByTestId('founder-nivedh')).toContainText('Nivedh Govil');
  await expect(founders.getByTestId('founder-nivedh-github')).toHaveAttribute('href', 'https://github.com/NivedhGovil');
  await expect(founders.getByTestId('founder-nivedh-site')).toHaveAttribute('href', 'https://nivedhgovil.vercel.app/');
  await expect(founders.getByTestId('founder-jivesh')).toContainText('Jivesh Govil');
  await expect(founders.getByTestId('founder-jivesh')).toContainText('Co-founder, Voice Ustaad');
  await page.getByTestId('welcome-lang').selectOption('en');
  await expect(founders.getByTestId('founder-jivesh')).toContainText('A strategist, researcher and mentor whose work bridges global operations, engineering and management.');
});
