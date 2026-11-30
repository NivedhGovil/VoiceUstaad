import { expect, test, type Page } from '@playwright/test';
import { answer, expectReply, replies, say, switchTo } from './helpers';

/**
 * The acceptance scenarios for a shop that sets itself up: nothing in these
 * tests comes from the example shop in the brief. Scenario letters match the
 * follow-up brief (A to F).
 */

type Setup = {
  shop: string;
  owner: string;
  city: string;
  type: string;
  ustaad: string;
  technicians: string[];
};

const SHAKTI: Setup = {
  shop: 'Shakti Electronics',
  owner: 'Amit Patel',
  city: 'Surat',
  type: 'electronics',
  ustaad: 'Imranbhai',
  technicians: ['Nish', 'Arjun'],
};

// Ids are given in the order people are added: the Ustaad, the owner, then each technician.
const USTAAD = 'u_01';
const OWNER = 'u_02';
const NISH = 'u_03';

/** Fill in the four onboarding steps. `fresh` opens the app first; otherwise the welcome page is already showing. */
async function setUpShop(page: Page, s: Setup, fresh = true): Promise<void> {
  if (fresh) await page.goto('./');
  await expect(page.getByTestId('welcome')).toBeVisible();
  await page.getByTestId('welcome-setup').click();
  await expect(page.getByTestId('ob-step-1')).toBeVisible();
  await page.getByTestId('ob-shop-name').fill(s.shop);
  await page.getByTestId('ob-owner').fill(s.owner);
  await page.getByTestId('ob-city').fill(s.city);
  await page.getByTestId(`ob-type-${s.type}`).click();
  await page.getByTestId('ob-next').click();

  await expect(page.getByTestId('ob-step-2')).toBeVisible();
  await page.getByTestId('ob-ustaad-name').fill(s.ustaad);
  await page.getByTestId('ob-next').click();

  await expect(page.getByTestId('ob-step-3')).toBeVisible();
  for (const [i, name] of s.technicians.entries()) {
    if (i > 0) await page.getByTestId('ob-tech-add').click();
    await page.getByTestId(`ob-tech-name-${i}`).fill(name);
  }
  await page.getByTestId('ob-next').click();

  await expect(page.getByTestId('ob-summary')).toBeVisible();
  await page.getByTestId('ob-finish').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
}

/** Nish asks a question the new shop has no record for; Imranbhai answers it. */
async function askAndAnswer(page: Page): Promise<void> {
  await switchTo(page, NISH);
  await say(page, 'Samsung TV mein picture nahi aa rahi');
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Imranbhai ko bhej doon?');
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');

  await page.getByTestId('nav-ustaad').click();
  await expect(page.getByTestId('user-chip')).toContainText('Imranbhai');
  await expectReply(page, /^Nish ka sawaal: Samsung TV/);
  await say(page, 'T-con board check karo, cable dhili hogi');
  await expectReply(page, 'Jawab: T-con board check karo, cable dhili hogi. Yes ya no?');
  await answer(page, 'Yes');
  await expect(replies(page).nth(-2)).toHaveText('Pakka ho gaya. Nish ko bhej diya.');
}

test.describe('a new shop sets itself up', () => {
  test('A: onboarding creates Shakti Electronics with its own Ustaad and team, and no sample data', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('welcome-setup').click();

    // Required fields are checked before moving on; optional ones are not.
    await page.getByTestId('ob-next').click();
    await expect(page.getByTestId('ob-step-1')).toBeVisible();
    await expect(page.getByTestId('ob-step-1')).toContainText(/naam|name/i);

    await page.getByTestId('ob-cancel').click();
    await setUpShop(page, SHAKTI);

    await expect(page.getByTestId('dash-shop')).toContainText('Shakti Electronics');
    await expect(page.getByTestId('dash-greet')).toContainText('Amit Patel');
    await expect(page.getByTestId('dash-ustaad')).toContainText('Imranbhai');
    await expect(page.getByTestId('dash-team')).toContainText('Nish');
    await expect(page.getByTestId('dash-team')).toContainText('Arjun');

    // Nothing from the example shop has leaked in.
    const body = page.locator('body');
    for (const name of ['Rohan', 'Rameshbhai', 'Vadodara', 'Demo Appliance Repair', 'microwave']) {
      await expect(body).not.toContainText(name);
    }
    await expect(page.getByTestId('demo-bar')).toHaveCount(0);
    await expect(page.locator('.sample')).toHaveCount(0);

    // Records start empty: no invented jobs, fixes or money.
    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(0);
    await page.getByTestId('tab-knowledge').click();
    await expect(page.getByTestId('fix-row')).toHaveCount(0);
    await page.getByTestId('tab-finance').click();
    await expect(page.getByTestId('hisaab-row')).toHaveCount(0);

    // A refresh opens the same shop, not onboarding again.
    await page.reload();
    await expect(page.getByTestId('welcome')).toHaveCount(0);
    await expect(page.getByTestId('ob-step-1')).toHaveCount(0);
    await expect(page.getByTestId('user-chip')).toContainText('Amit Patel');
  });

  test('B: the question goes to the Ustaad the shop named, and the answer comes back to the technician', async ({ page }) => {
    await setUpShop(page, SHAKTI);
    await askAndAnswer(page);

    await page.getByTestId('nav-technician').click();
    await expect(page.getByTestId('user-chip')).toContainText('Nish');
    await expectReply(page, /^Jawab aa gaya\. Samsung TV.*Imranbhai ka jawab: T-con board check karo, cable dhili hogi\.$/);

    // Arjun asks the same thing next and hears the answer straight away.
    await switchTo(page, 'u_04');
    await say(page, 'Samsung TV mein picture nahi aa rahi');
    await expectReply(page, /Imranbhai ka jawab: T-con board check karo, cable dhili hogi\.$/);
  });

  test('B: a new fix from Nish waits for Imranbhai, and only then becomes shop knowledge', async ({ page }) => {
    await setUpShop(page, SHAKTI);
    await switchTo(page, NISH);
    await say(page, 'Sony TV mein picture nahi aa rahi, backlight badli, 1800 rupaye');
    await expectReply(page, 'Sony TV, backlight badli, bill ₹1,800. Yes ya no?');
    await answer(page, 'Yes');
    await expectReply(page, 'Ho gaya. Bill tayyar hai.');

    await page.getByTestId('nav-records').click();
    await page.getByTestId('tab-approvals').click();
    await expect(page.getByTestId('approval-row')).toHaveCount(1);
    await expect(page.getByTestId('approval-row')).toContainText('Nish');
    // Nish cannot approve his own fix.
    await expect(page.getByTestId('approve-fix')).toHaveCount(0);
    await expect(page.getByTestId('approval-row')).toContainText('Sirf Imranbhai faisla kar sakte hain.');

    await switchTo(page, USTAAD);
    await page.getByTestId('nav-records').click();
    await page.getByTestId('tab-approvals').click();
    await page.getByTestId('approve-fix').click();
    await expect(page.getByTestId('approval-row')).toHaveCount(0);
    await page.getByTestId('tab-knowledge').click();
    await expect(page.getByTestId('fix-row')).toHaveCount(1);
    await expect(page.getByTestId('fix-row')).toContainText('Imranbhai ne pakka kiya');

    // One approved job is not yet evidence: an answer needs three verified jobs (the brief's rule).
    await switchTo(page, 'u_04');
    await page.getByTestId('nav-technician').click();
    await say(page, 'Sony TV mein picture nahi aa rahi');
    await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Imranbhai ko bhej doon?');
    await answer(page, 'No');

    // Two more jobs with the approved fix count as verified at once, with no new approval.
    for (const amount of [1700, 1900]) {
      await say(page, `Sony TV mein picture nahi aa rahi, backlight badli, ${amount} rupaye`);
      await expectReply(page, `Sony TV, backlight badli, bill ₹${amount.toLocaleString('en-IN')}. Yes ya no?`);
      await answer(page, 'Yes');
      await expectReply(page, 'Ho gaya. Bill tayyar hai.');
    }
    await say(page, 'Sony TV mein picture nahi aa rahi');
    await expectReply(page, /Sony ke aise 3 mein se 3 mein/);
    await expect(page.getByTestId('diagnosis-card').last()).toContainText('3 of 3 Sony jobs');
    await page.getByTestId('nav-records').click();
    await page.getByTestId('tab-approvals').click();
    await expect(page.getByTestId('approval-row')).toHaveCount(0);
  });

  test('C: the Records Portal shows the shop\'s own jobs, knowledge, technicians and money', async ({ page }) => {
    await setUpShop(page, SHAKTI);
    await switchTo(page, NISH);
    await say(page, 'Sony TV mein picture nahi aa rahi, backlight badli, 1800 rupaye');
    await answer(page, 'Yes');
    await expectReply(page, 'Ho gaya. Bill tayyar hai.');
    await switchTo(page, 'u_04');
    await say(page, 'HP laptop charge nahi ho raha, charging port badla, 900 rupaye');
    await answer(page, 'Yes');
    await expectReply(page, 'Ho gaya. Bill tayyar hai.');

    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(2);
    await page.getByTestId('records-search').fill('laptop');
    await expect(page.getByTestId('job-row')).toHaveCount(1);
    await page.getByTestId('job-row').click();
    await expect(page.getByTestId('job-detail')).toContainText('Arjun');
    await expect(page.getByTestId('job-detail')).toContainText('₹900');
    await page.getByTestId('job-tech-profile').click();
    await expect(page.getByTestId('tech-detail')).toContainText('Arjun');

    await page.getByTestId('portal-back').click();
    await page.getByTestId('records-search').fill('');
    await page.getByTestId('tab-approvals').click();
    await expect(page.getByTestId('approval-row')).toHaveCount(2);

    await page.getByTestId('tab-technicians').click();
    await page.getByTestId('skill-person').filter({ hasText: 'Nish' }).click();
    const nish = page.getByTestId('tech-detail');
    await expect(nish).toContainText('Nish');
    await expect(page.getByTestId('tech-equipment')).toContainText(/TV/);
    await expect(page.getByTestId('tech-activity')).toContainText(/backlight/i);
    await expect(nish).not.toContainText('laptop');

    await page.getByTestId('tab-finance').click();
    await expect(page.getByTestId('hisaab-row')).toHaveCount(2);
    await expect(page.getByTestId('screen-records')).toContainText('₹2,700');
  });

  test('D: a second shop of another type has its own people and none of the first shop', async ({ page }) => {
    await setUpShop(page, SHAKTI);
    await switchTo(page, NISH);
    await say(page, 'Sony TV mein picture nahi aa rahi, backlight badli, 1800 rupaye');
    await answer(page, 'Yes');
    await expectReply(page, 'Ho gaya. Bill tayyar hai.');

    await switchTo(page, OWNER);
    await page.getByTestId('nav-setup').click();
    await page.getByTestId('setup-new-shop').click();
    await setUpShop(
      page,
      { shop: 'Kaveri Auto Works', owner: 'Lakshmi Rao', city: 'Mysuru', type: 'automobile', ustaad: 'Gowda sir', technicians: ['Ravi'] },
      false,
    );
    await expect(page.getByTestId('dash-shop')).toContainText('Kaveri Auto Works');
    await expect(page.getByTestId('dash-ustaad')).toContainText('Gowda sir');
    const body = page.locator('body');
    for (const name of ['Shakti', 'Imranbhai', 'Nish', 'Arjun', 'Amit Patel']) await expect(body).not.toContainText(name);

    // The vehicle words are understood here, and the question goes to this shop's Ustaad.
    await switchTo(page, 'u_03');
    await say(page, 'Honda Activa start nahi ho rahi');
    await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Gowda sir ko bhej doon?');

    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(0);

    // Back in the first shop, its job is still there and nothing from the second came across.
    await page.getByTestId('menu-button').click();
    await page.getByTestId('menu-leave').click();
    await page.getByTestId(/^welcome-row-/).filter({ hasText: 'Shakti Electronics' }).getByTestId(/^welcome-shop-/).click();
    await page.getByTestId('login-role-owner').click();
    await page.getByTestId('login-name').selectOption(OWNER);
    await page.getByTestId('login-start').click();
    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(1);
    await expect(page.locator('body')).not.toContainText('Gowda');
  });

  test('E: everything survives a refresh, and renaming the Ustaad changes the name everywhere', async ({ page }) => {
    await setUpShop(page, SHAKTI);

    // Add a technician later, in Settings.
    await page.getByTestId('nav-setup').click();
    await page.getByTestId('setup-add-technician').click();
    await page.getByTestId('person-name').fill('Meera');
    await page.getByTestId('person-save').click();
    await expect(page.getByTestId('screen-setup')).toContainText('Meera');

    await switchTo(page, NISH);
    await say(page, 'Sony TV mein picture nahi aa rahi, backlight badli, 1800 rupaye');
    await answer(page, 'Yes');
    await expectReply(page, 'Ho gaya. Bill tayyar hai.');

    await page.reload();
    await expect(page.getByTestId('user-chip')).toContainText('Nish');
    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(1);
    await page.getByTestId('tab-approvals').click();
    await expect(page.getByTestId('approval-row')).toContainText('Imranbhai');

    // Rename the Ustaad.
    await switchTo(page, OWNER);
    await page.getByTestId('nav-setup').click();
    await page.getByTestId(`setup-edit-${USTAAD}`).click();
    await page.getByTestId('person-name').fill('Imran Sheikh');
    await page.getByTestId('person-save').click();
    await page.reload();

    await page.getByTestId('nav-technician').click();
    await expect(page.getByTestId('dash-ustaad')).toContainText('Imran Sheikh');
    await page.getByTestId('nav-records').click();
    await page.getByTestId('tab-approvals').click();
    await expect(page.getByTestId('approval-row')).toContainText('Imran Sheikh');
    await switchTo(page, 'u_05');
    await page.getByTestId('nav-technician').click();
    await say(page, 'HP laptop charge nahi ho raha');
    await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Imran Sheikh ko bhej doon?');
    await expect(page.locator('body')).not.toContainText('Imranbhai');
  });

  test('F: the demo shop is labelled, has the LG microwave record, and resets without touching a real shop', async ({ page }) => {
    await setUpShop(page, SHAKTI);
    await switchTo(page, NISH);
    await say(page, 'Sony TV mein picture nahi aa rahi, backlight badli, 1800 rupaye');
    await answer(page, 'Yes');
    await expectReply(page, 'Ho gaya. Bill tayyar hai.');

    await page.getByTestId('menu-button').click();
    await page.getByTestId('menu-leave').click();
    await page.getByTestId('welcome-demo').click();
    await expect(page.getByTestId('demo-bar')).toBeVisible();
    await page.getByTestId('login-name').selectOption('u_rohan');
    await page.getByTestId('login-start').click();
    await expect(page.getByTestId('demo-bar')).toBeVisible();
    await say(page, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    await expectReply(page, /LG ke aise 11 mein se 9 mein HV diode kharab nikla\./);

    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('sample-chip').first()).toBeVisible();

    // Reset the demo from Settings: the demo's own job goes, the real shop keeps its job.
    await page.getByTestId('menu-button').click();
    await page.getByTestId('menu-reset').click();
    await page.getByTestId('reset-confirm').click();
    await page.getByTestId('demo-leave').click();
    await page.getByTestId(/^welcome-row-/).filter({ hasText: 'Shakti Electronics' }).getByTestId(/^welcome-shop-/).click();
    await page.getByTestId('login-role-technician').click();
    await page.getByTestId('login-name').selectOption(NISH);
    await page.getByTestId('login-start').click();
    await page.getByTestId('nav-records').click();
    await expect(page.getByTestId('job-row')).toHaveCount(1);
    await expect(page.getByTestId('sample-chip')).toHaveCount(0);
  });
});
