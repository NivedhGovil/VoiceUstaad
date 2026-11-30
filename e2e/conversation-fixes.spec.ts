import { expect, test, type Page } from '@playwright/test';
import { expectReply, login, replies, say } from './helpers';

/**
 * The conversation fixes in a real browser: a receipt asked for in plain words, a confirmed
 * repair saved without a second diagnosis, and an internet answer shown as its checks, one per
 * line. The internet is the stand-in web (e2e/fake-web.mjs), never a real provider.
 */
const KEYLESS = process.env.E2E_KEYLESS_URL ?? 'http://localhost:4181';

test.use({ serviceWorkers: 'block' });

async function rohan(page: Page): Promise<void> {
  await page.goto('./');
  await login(page, 'u_rohan');
  await expect(page.getByTestId('screen-technician')).toBeVisible();
}

test('"bill bana do" after a job shows that job\'s bill and how to send it', async ({ page }) => {
  await rohan(page);
  await say(page, 'LG microwave garam nahi ho raha, HV diode badla, 350 rupaye');
  await expectReply(page, /Yes ya no\?$/);
  await say(page, 'yes');
  await expect(page.getByTestId('job-done-card').last()).toBeVisible();
  await say(page, 'bill bana do');
  await expectReply(page, /ka bill VU-\d+ tayyar hai, ₹350\. WhatsApp par bhejna ho toh number bolo/);
});

test('induction: "ho gaya", "IGBT badla", 1200 is saved once, with no question asked twice', async ({ page }) => {
  await rohan(page);
  await say(page, 'induction garam nahi ho raha');
  await say(page, 'ho gaya');
  await expectReply(page, 'Badhiya! Kis cheez se kaam bana? Record mein wahi likhunga.');
  await say(page, 'IGBT badla');
  await expectReply(page, /^Record mein daal diya\./);
  await say(page, '1200');
  await expectReply(page, '₹1,200 record mein jod diya. Bill tayyar hai.');
  const texts = await replies(page).allInnerTexts();
  for (let i = 1; i < texts.length; i++) if (texts[i].trim().endsWith('?')) expect(texts[i]).not.toBe(texts[i - 1]);
});

test.describe('an internet answer (stand-in web)', () => {
  test.use({ baseURL: `${KEYLESS}/` });
  test('is shown as its checks, one bulleted line each', async ({ page }) => {
    await rohan(page);
    await say(page, 'TV mein picture nahi aa rahi');
    await expect(page.getByTestId('web-card').last()).toBeVisible({ timeout: 20_000 });
    const shown = await replies(page).last().innerText();
    const bullets = shown.split('\n').filter((line) => line.startsWith('• '));
    expect(bullets.length).toBeGreaterThanOrEqual(1);
    expect(shown.split('\n').length).toBeGreaterThan(bullets.length);
  });
});
