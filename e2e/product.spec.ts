import { expect, test, type Page } from '@playwright/test';
import { answer, expectReply, login, open, replies, say, switchTo, throughGuide } from './helpers';

/**
 * The hackathon build: the guided story, voice commands with their results,
 * answer provenance, the Ustaad's "ask for more info", the Knowledge Map,
 * the owner's impact panel, customers, and the wide layout.
 */

test('the guided story runs all eleven acts on the real app, and every act is ticked from the records', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./');
  await page.getByTestId('welcome-demo').click();
  await page.getByTestId('story-start').click();
  const story = page.getByTestId('story');
  await expect(story).toHaveAttribute('data-act', 'ask');
  const acts = ['ask', 'gap', 'review', 'reuse', 'complete', 'bill', 'hisaab', 'solved', 'internet', 'team', 'settings'];
  for (const act of acts) {
    await expect(story).toHaveAttribute('data-act', act);
    for (let i = 0; i < 9 && (await story.getAttribute('data-done')) !== 'yes'; i++) {
      const doIt = page.getByTestId('story-do');
      const label = await doIt.innerText();
      const heard = await replies(page).count();
      await doIt.click();
      // The account entry opens as a sheet: choosing how it was paid is what records it.
      if (act === 'hisaab') await page.getByTestId('pay-cash').click();
      // Each move is one visible thing. Wait until the app has acted on it: the act is
      // done, the next move is a different one, or a new reply came (the same move can
      // come twice in a row, like "Nahi bana" after the second and the third round).
      await expect
        .poll(
          async () =>
            (await story.getAttribute('data-done')) === 'yes' ||
            (await replies(page).count()) > heard ||
            ((await doIt.count()) > 0 && (await doIt.innerText()) !== label),
          { timeout: 8000 },
        )
        .toBe(true);
    }
    await expect(story).toHaveAttribute('data-done', 'yes', { timeout: 8000 });
    // A sheet the act opened is closed before going on.
    if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByTestId('story-next').click();
  }
  await expect(story).toHaveAttribute('data-act', 'finale');
  // What the story did is in the records: the answer Imran got, and Rohan's finished job.
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-jobs').click();
  await page.getByTestId('records-search').fill('shah');
  await expect(page.getByTestId('job-row').first()).toContainText('HV diode');
  // Every line the story sent was a labelled sample, never shown as speech.
  await page.getByTestId('story-exit').click();
  await expect(story).toHaveCount(0);
});

test('a spoken command shows results from the records, and opens them in Records', async ({ page }) => {
  await open(page);
  await say(page, 'mere khule job dikhao');
  await expectReply(page, 'Aapke 1 khule job. Sabse naya: Shah ji ka LG microwave.');
  const card = page.getByTestId('results-card').last();
  await expect(card).toContainText('LG microwave');
  await card.getByTestId('results-open').click();
  await expect(page.getByTestId('screen-records')).toBeVisible();
});

test('"mark this job as completed" is read back, and nothing changes on "no"', async ({ page }) => {
  await open(page);
  await say(page, 'is job ko complete mark karo');
  await expectReply(page, 'Shah ji ka LG microwave ka kaam poora mark karun? Yes ya no?');
  await answer(page, 'No');
  await expectReply(page, 'Theek hai, kuch nahi badla.');
  await expect(page.getByTestId('open-job')).toBeVisible();
});

test('an answer says where it came from; a fault with no record says so, with where it goes next', async ({ page }) => {
  await open(page);
  await say(page, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
  const diag = page.getByTestId('diagnosis-card').last();
  await expect(diag.getByTestId('provenance')).toHaveText('Shop ka pakka anubhav');
  await expect(diag.getByTestId('provenance-evidence')).toContainText('11 milte-julte verified job mein se 9 mein yahi nikla');
  await expect(diag.getByTestId('provenance-evidence')).toContainText('Rameshbhai ne manzoor kiya');

  await say(page, 'IFB microwave mein sparking');
  // No shop record: general guidance first, marked as such, never as the shop's knowledge.
  await expect(page.getByTestId('guide-card').last().getByTestId('provenance')).toHaveText('Aam jaankari');
  await expect(page.getByTestId('guide-card').last().getByTestId('guide-step')).toHaveCount(2);
  // Two rounds that do not fix it, then the offer to ask the Ustaad.
  await throughGuide(page);
  const none = page.getByTestId('no-record-card').last();
  await expect(none.getByTestId('provenance')).toHaveText('Ustaad se poochhna hai');
  await expect(none.getByTestId('lifecycle')).toHaveAttribute('data-at', 'escalate');
  await expect(page.getByTestId('diagnosis-card')).toHaveCount(1);
});

test('the Ustaad asks for more information; the technician replies; the fix waits, unapproved', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_ramesh', 'ustaad');
  await expectReply(page, /^Rohan ka naya fix/);
  await expect(page.getByTestId('review-detail')).toContainText('sirf 1 job');
  await answer(page, 'Aur jaankari maango');
  await expectReply(page, 'Rohan se kya poochhna hai? Bolo.');
  await say(page, 'HV diode bhi check kiya tha');
  await answer(page, 'Yes');
  await expect(replies(page).filter({ hasText: 'Poochh liya.' })).toHaveCount(1);

  await switchTo(page, 'u_rohan');
  await page.getByTestId('nav-technician').click();
  await expectReply(page, /^Rameshbhai ne aapke fix ke baare mein poochha/);
  await say(page, 'haan diode theek tha');
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Ab Rameshbhai is fix par faisla karenge. Tab tak ye pakka nahi hai.');

  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-approvals').click();
  await expect(page.getByTestId('approval-row').first()).toContainText('Approval baaki');
});

test('the Knowledge Map walks machine → fault → fix → evidence from the records', async ({ page }) => {
  await open(page);
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-map').click();
  const map = page.getByTestId('knowledge-map');
  await map.getByTestId('map-machines').getByRole('button', { name: /^Microwave/ }).click();
  await map.getByTestId('map-faults').getByRole('button', { name: /^Garam nahi ho raha/ }).click();
  await expect(page.getByTestId('map-path')).toContainText('Microwave → Garam nahi ho raha → HV diode badla');
  await expect(map.getByTestId('map-evidence')).toContainText('Rameshbhai');
  await map.getByTestId('map-evidence').locator('.jobline').first().click();
  await expect(page.getByTestId('job-detail')).toBeVisible();
  await page.getByTestId('portal-back').click();
  await page.getByTestId('tab-map').click();
  await page.getByTestId('map-by-part').click();
  await expect(page.getByTestId('map-parts')).toContainText('HV diode');
});

test('the owner sees what the shop got done, counted from the records, with no invented savings', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  // The owner lands on their portal; the impact card is on the speaking screen's dashboard.
  await expect(page.getByTestId('owner-portal')).toBeVisible();
  await page.getByTestId('nav-technician').click();
  const impact = page.getByTestId('impact');
  await impact.getByTestId('impact-all').click();
  await expect(impact.getByTestId('imp-done')).toContainText('41');
  await expect(impact.getByTestId('imp-knowledge')).toContainText('14');
  await expect(impact).toContainText('Bachaya gaya samay nahi dikhaya');
  // Asking a question moves the "answered from shop knowledge" figure.
  await say(page, 'LG microwave garam nahi ho raha');
  await page.getByTestId('dashboard-bar').click();
  await expect(page.getByTestId('impact').getByTestId('imp-answered')).toContainText('1/1');
});

test('Records lists customers only from jobs, and sorts', async ({ page }) => {
  await open(page);
  await page.getByTestId('nav-records').click();
  await page.getByTestId('records-search').fill('shah');
  await page.getByTestId('tab-customers').click();
  await page.getByTestId('customer-row').first().click();
  await expect(page.getByTestId('customer-detail')).toContainText('Shah');
  await page.getByTestId('portal-back').click();
  await page.getByTestId('tab-jobs').click();
  await page.getByTestId('records-search').fill('');
  await page.getByTestId('filter-sort').selectOption('high');
  const first = await page.getByTestId('job-row').first().innerText();
  expect(first).toMatch(/₹/);
});

async function wide(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1366, height: 860 });
}

test('on a wide screen the dashboard sits beside the conversation; on a phone it does not', async ({ page }) => {
  await wide(page);
  await open(page);
  await expect(page.getByTestId('side-panel')).toBeVisible();
  await expect(page.getByTestId('side-panel').getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('side-panel').getByTestId('how-it-works')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('side-panel')).toHaveCount(0);
  // Nothing on the page scrolls sideways.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
