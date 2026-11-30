import { expect, test } from '@playwright/test';

/** A shop can be deleted for good from "Your shops on this phone": on a second tap, here and on the server. */
test.use({ serviceWorkers: 'block' });

test('delete a shop: a second tap confirms; it is gone from this phone and from the server', async ({ page, request }) => {
  await page.goto('./');
  await page.getByTestId('welcome-setup').click();
  await page.getByTestId('ob-shop-name').fill('Delete Me Repairs');
  await page.getByTestId('ob-owner').fill('Test Owner');
  await page.getByTestId('ob-city').fill('Surat');
  await page.getByTestId('ob-type-electronics').click();
  await page.getByTestId('ob-next').click();
  await page.getByTestId('ob-ustaad-name').fill('Test Ustaad');
  await page.getByTestId('ob-next').click();
  await page.getByTestId('ob-tech-name-0').fill('Test Tech');
  await page.getByTestId('ob-next').click();
  await page.getByTestId('ob-finish').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  // Saved on the server with its key (made with the first save).
  const keyOf = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('voice-ustaad:shop-keys:v1') ?? '{}') as Record<string, string>)[0] ?? '');
  await expect.poll(keyOf, { timeout: 15_000 }).not.toBe('');
  const key = await keyOf();
  await expect.poll(async () => (await request.get('./api/shop', { headers: { 'X-Shop-Key': key } })).status(), { timeout: 15_000 }).toBe(200);

  await page.getByTestId('home-button').click();
  const id = key.split('.')[0];
  const del = page.getByTestId(`welcome-delete-${id}`);
  await expect(del).toHaveText('Dukaan delete karo');
  await del.click();
  await expect(del).toContainText('Phir se dabao');
  await expect(page.getByTestId(`welcome-row-${id}`)).toBeVisible();
  await del.click();
  await expect(page.getByTestId(`welcome-row-${id}`)).toHaveCount(0);
  expect((await request.get('./api/shop', { headers: { 'X-Shop-Key': key } })).status()).toBe(404);
});
