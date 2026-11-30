import { expect, test } from '@playwright/test';
import { expectReply, open, login } from './helpers';

test('once loaded, the app opens again with no network and still answers from the device', async ({ page, context }) => {
  await open(page);
  // Let the service worker take control and store the files this visit loaded.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(async () => page.evaluate(async () => (await caches.keys()).length), { timeout: 10_000 })
    .toBeGreaterThan(0);
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const cache = await caches.open((await caches.keys())[0]);
          return (await cache.keys()).some((request) => /\/assets\/index-.*\.js$/.test(request.url));
        }),
      { timeout: 10_000 },
    )
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  // The demo starts again from the landing page; it opens with no network.
  await login(page, 'u_rohan');
  await expect(page.getByTestId('screen-technician')).toBeVisible();
  await expect(page.getByTestId('offline-banner')).toBeVisible();
  await expect(page.getByTestId('open-job')).toContainText('Shah ji · LG microwave');

  // No network, no speech: tap buttons, and the shop record answers.
  await page.getByTestId('tap-panel').getByRole('button', { name: 'Fan' }).click();
  await page.getByTestId('answers').getByRole('button', { name: 'Dheere chal raha hai' }).click();
  await expectReply(page, 'Fan, dheere chal raha hai. Main switch band karo. Fan ke aise 3 mein se 3 mein capacitor kharab nikla. Bill lagbhag ₹180.');
});
