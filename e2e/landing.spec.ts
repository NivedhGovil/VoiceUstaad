import { expect, test } from '@playwright/test';

/**
 * The landing page: what the app is, the two ways in (start free, watch the
 * demo), a real reply from the demo shop, and nothing that scrolls sideways.
 */

test('the landing page says what the app is and offers setup, the demo and the free plan', async ({ page }) => {
  await page.goto('./');
  const lp = page.getByTestId('welcome');
  await expect(lp.getByRole('heading', { level: 1 })).toHaveText('Shop ka sabse senior Ustaad, har technician ki jeb mein.');
  await expect(page.getByTestId('lp-free')).toContainText('free');
  // The example reply is the engine's own answer on the demo shop, not a picture of one.
  await expect(page.getByTestId('lp-demo-reply')).toContainText('LG ke aise 11 mein se 9 mein HV diode kharab nikla');
  await expect(page.getByTestId('lp-price')).toContainText('₹0');
  // Where things are, folded into one question.
  await page.getByTestId('lp-map').locator('summary').click();
  await expect(page.getByTestId('lp-map')).toContainText('Records');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the page follows the chosen language, the example reply included', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-lang').selectOption('kn');
  await expect(page.getByTestId('welcome').getByRole('heading', { level: 1 })).toHaveText('ಅಂಗಡಿಯ ಅತ್ಯಂತ ಹಿರಿಯ ಉಸ್ತಾದ್, ಪ್ರತಿಯೊಬ್ಬ ಟೆಕ್ನೀಷಿಯನ್ ಜೇಬಿನಲ್ಲಿ.');
  await expect(page.getByTestId('lp-demo-reply')).toContainText(/[ಀ-೿]/);
  await page.getByTestId('welcome-lang').selectOption('en');
  await expect(page.getByTestId('lp-demo-reply')).toContainText('In 9 of 11 LG jobs like this, the HV diode was faulty');
});

test('"Watch the demo" opens the demo shop and starts the guided story', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-watch').click();
  await expect(page.getByTestId('story')).toHaveAttribute('data-act', 'problem');
  await expect(page.getByTestId('screen-technician')).toBeVisible();
});

test('"Start free" opens shop setup', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-setup').click();
  await expect(page.getByTestId('welcome')).toHaveCount(0);
  await expect(page.getByTestId('ob-step-1')).toBeVisible();
});
