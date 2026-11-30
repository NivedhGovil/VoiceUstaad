import { expect, test } from '@playwright/test';
import { login, replies, say } from './helpers';

/**
 * Internet answers with no API and no key: the app server searches a stand-in for the web
 * (e2e/fake-web.mjs), reads the result pages and answers with sentences quoted from them,
 * with the pages as sources. The real server code runs; only the web is a stand-in.
 */
const KEYLESS = process.env.E2E_KEYLESS_URL ?? 'http://localhost:4181';
test.use({ baseURL: `${KEYLESS}/`, serviceWorkers: 'block' });

test('a fault the shop has no record of is looked up on the web with no key, and answered with quoted steps as bullets, naming no site', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  await say(page, 'IFB microwave mein sparking');
  const card = page.getByTestId('web-card').last();
  await expect(card).toBeVisible({ timeout: 20_000 });
  // The reply: steps from the pages, not from any model (the mica sheet, the cavity), in the pages' own words.
  const answer = replies(page).last();
  await expect(answer).toContainText(/mica sheet/i);
  await expect(answer).toContainText(/cavity/i);
  // Never the pages' adverts or contact lines.
  await expect(answer).not.toContainText(/newsletter|Call us/i);
  // Only what to do: no site is named and no page is listed (the owner's instruction, 30 Nov).
  await expect(card.locator('a[href]')).toHaveCount(0);
  await expect(card.getByTestId('web-check').first()).toBeVisible();
});
