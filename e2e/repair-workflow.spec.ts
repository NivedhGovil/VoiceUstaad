import { expect, test, type Page } from '@playwright/test';
import { answer, expectReply, login, replies, say } from './helpers';

/**
 * The repair workflow end to end, in a real browser against the real server: the shop's records
 * first, the guide, the internet, follow-ups, a finished job, a sale, the bill by WhatsApp with
 * its delivery status, retries, failures, and an empty shop. One test per scenario.
 *
 * Stand-ins (e2e/serve-all.mjs), never a real provider: the open web (fake-web.mjs, :4180,
 * searched by the app on :4181), search sites out of reach (:4183), and the WhatsApp Cloud API
 * (fake-whatsapp.mjs, :4178, used by the app on :4179 with a stand-in webhook secret). These are
 * mock integrations: they show the app's side works, not that a real provider was reached.
 */
const KEYLESS = process.env.E2E_KEYLESS_URL ?? 'http://localhost:4181';
const NO_SEARCH = process.env.E2E_NO_SEARCH_URL ?? 'http://localhost:4183';

test.use({ serviceWorkers: 'block' });

const TV_FAULT = 'TV mein picture nahi aa rahi';
const TV_JOB = 'TV ka LCD display badla, picture nahi aa rahi thi, 5000 rupaye';

async function rohan(page: Page): Promise<void> {
  await page.goto('./');
  await login(page, 'u_rohan');
  await expect(page.getByTestId('screen-technician')).toBeVisible();
}

test.describe('the shop app as it ships (no keys, internet search off)', () => {
  test('1. a TV with a blank screen: the shop records are asked first, then the guide gives the checks', async ({ page }) => {
    await rohan(page);
    await say(page, TV_FAULT);
    await expect(replies(page).last()).toContainText('Pehle ye do cheezein dekho: 1) Backlight');
    await expect(page.getByTestId('guide-card').last()).toBeVisible();
    await say(page, 'pehle bhi aaya hai kya?');
    await expectReply(page, 'Nahi. Is dukaan ke record mein TV picture nahi aa rahi ka koi job abhi tak nahi hai.');
  });

  test('2. similar cases in the shop: the real counts, the fixes that worked, and the card', async ({ page }) => {
    await rohan(page);
    await say(page, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    await expect(replies(page).last()).toContainText('LG ke aise 11 mein se 9 mein HV diode kharab nikla');
    await expect(page.getByTestId('diag-history').last()).toContainText('11');
    await say(page, 'pehle bhi aaya hai kya?');
    await expectReply(page, /^Haan\. Is dukaan mein LG microwave garam nahi ho raha ke 11 job hue: HV diode badla \(9\), magnetron badla \(2\)\. Koi customer wapas nahi aaya\./);
  });

  test('4. a check that already failed is kept, and never suggested again', async ({ page }) => {
    await rohan(page);
    await say(page, TV_FAULT);
    await say(page, 'power supply dekh liya, phir bhi wahi');
    await expectReply(page, /torch/);
    await answer(page, 'No');
    await expect(replies(page).last()).toContainText('T-con board');
    await expect(replies(page).last()).not.toContainText('Power board');
  });

  test('5. an LCD display replaced for ₹5,000 is saved, and is in Records and the accounts', async ({ page }) => {
    await rohan(page);
    await say(page, TV_JOB);
    await expectReply(page, 'TV, display badla, bill ₹5,000. Yes ya no?');
    await answer(page, 'Yes');
    await expect(page.getByTestId('job-done-card').last()).toBeVisible();
    await page.getByTestId('nav-records').click();
    const row = page.getByTestId('job-row').filter({ hasText: '₹5,000' }).first();
    await expect(row).toBeVisible();
    await row.click();
    await expect(page.getByTestId('job-detail')).toContainText('TV');
    await expect(page.getByTestId('receipt-status')).toHaveAttribute('data-status', 'made');
  });

  test('7. WhatsApp not set up: the bill is made, the reply says the key is not set, and nothing is called sent', async ({ page }) => {
    await rohan(page);
    await say(page, `${TV_JOB}, bill 98765 43210 pe bhejo`);
    await expectReply(page, 'TV, display badla, bill ₹5,000. Yes ya no?');
    await answer(page, 'Yes');
    await expectReply(page, /^TV ka bill tayyar hai\. Key set nahi \(WHATSAPP_TOKEN\)/);
    await expect(page.locator('a[href^="https://wa.me/919876543210"]').last()).toBeAttached();
  });

  test('8. the part corrected while it is read back: the job changes, the conversation carries on', async ({ page }) => {
    await rohan(page);
    await say(page, TV_JOB);
    await expectReply(page, 'TV, display badla, bill ₹5,000. Yes ya no?');
    await say(page, 'display nahi, backlight badli');
    await expectReply(page, 'TV, backlight badli, bill ₹5,000. Yes ya no?');
  });

  test('9. a follow-up question about the answer is answered in the same case', async ({ page }) => {
    await rohan(page);
    await say(page, TV_FAULT);
    await say(page, 'doosra wala samjhao');
    await expectReply(page, /^2\) Power board: .* Dekh ke batao kya mila\.$/);
  });

  test('10. the same job said again is caught, and nothing is saved twice', async ({ page }) => {
    await rohan(page);
    await say(page, TV_JOB);
    await answer(page, 'Yes');
    await expect(page.getByTestId('job-done-card').last()).toBeVisible();
    await say(page, TV_JOB);
    await expectReply(page, 'Ye job abhi save hua hai. Dobara save karoon? Yes ya no?');
    await answer(page, 'No');
    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row').filter({ hasText: '₹5,000' })).toHaveCount(1);
  });

  test('a part sold over the counter is a sale, not a repair', async ({ page }) => {
    await rohan(page);
    await say(page, 'TV ka LCD display becha, 5000 rupaye');
    await expectReply(page, 'TV, display becha, bill ₹5,000. Yes ya no?');
    await answer(page, 'Yes');
    await expect(page.getByTestId('job-done-card').last()).toBeVisible();
  });
});

test.describe('3. no shop record: the internet only (stand-in web)', () => {
  test.use({ baseURL: `${KEYLESS}/` });
  test('the internet answer, marked as not shop-verified, with no site named, and no guide checks', async ({ page }) => {
    await rohan(page);
    await say(page, TV_FAULT);
    const card = page.getByTestId('web-card').last();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await expect(replies(page).last()).toContainText(/torch|backlight|T-con/i);
    await expect(card).toContainText('shop ka pakka record nahi');
    await expect(card.locator('a[href]')).toHaveCount(0);
    await expect(page.getByTestId('guide-card')).toHaveCount(0);
  });

  test('with shop records: the shop\'s answer alone; the internet only once the records have nothing left', async ({ page }) => {
    await rohan(page);
    await say(page, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    await expect(page.getByTestId('diagnosis-card').last()).toBeVisible();
    await expect(replies(page).filter({ hasText: 'LG ke aise 11 mein se 9 mein HV diode kharab nikla' })).toHaveCount(1);
    await expect(page.getByTestId('answers').getByRole('button', { name: 'Kaam ban gaya' })).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('web-card')).toHaveCount(0);
  });
});

test.describe('11. the search sites cannot be reached', () => {
  test.use({ baseURL: `${NO_SEARCH}/` });
  test('says why the search failed, then the guide\'s checks as the backup, and the Ustaad', async ({ page }) => {
    await rohan(page);
    await say(page, TV_FAULT);
    await expect(replies(page).filter({ hasText: /^Internet search nahi ho paya: (server se search sites tak pahunch nahi hui|search ka jawab nahi aaya)\.$/ })).toHaveCount(1, { timeout: 20_000 });
    await expect(replies(page).last()).toContainText('Pehle ye do cheezein dekho');
    await expect(page.getByTestId('answers').getByRole('button', { name: 'Rameshbhai ko bhejo' })).toBeVisible();
  });
});

// 6 and 10 (the bill by WhatsApp, its delivery and a repeat) are in send.spec.ts, whose tests share the WhatsApp stand-in one at a time.

test.describe('12. a new shop with no records at all', () => {
  test('a question about past cases says there are none, the guide still helps, and Records shows no jobs', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('welcome')).toBeVisible();
    await page.getByTestId('welcome-setup').click();
    await page.getByTestId('ob-shop-name').fill('Navrang TV Repair');
    await page.getByTestId('ob-owner').fill('Kiran Shah');
    await page.getByTestId('ob-city').fill('Vadodara');
    await page.getByTestId('ob-type-electronics').click();
    await page.getByTestId('ob-next').click();
    await page.getByTestId('ob-ustaad-name').fill('Javedbhai');
    await page.getByTestId('ob-next').click();
    await page.getByTestId('ob-tech-name-0').fill('Sunil');
    await page.getByTestId('ob-next').click();
    await page.getByTestId('ob-finish').click();
    await expect(page.getByTestId('dashboard')).toBeVisible();
    await page.getByTestId('user-chip').click();
    await page.getByTestId('user-u_03').click();
    await page.getByTestId('nav-technician').click();
    await say(page, 'TV mein picture nahi aa rahi. pehle bhi aaya hai kya?');
    await expect(replies(page).nth(-2)).toHaveText('Nahi. Is dukaan ke record mein TV picture nahi aa rahi ka koi job abhi tak nahi hai.');
    await expect(replies(page).last()).toContainText('Pehle ye do cheezein dekho');
    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(0);
  });
});
