import { expect, test } from '@playwright/test';
import { answer, expectReply, JOB, open, openMenu, say, throughGuide, login } from './helpers';

/** Records, the four job outputs, and that they all come from one job record. */

async function finishJob(page: import('@playwright/test').Page): Promise<void> {
  await say(page, JOB);
  await answer(page, 'Yes');
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');
}

test('one confirmed job, four working outputs that agree with each other', async ({ page }) => {
  await open(page);
  await finishJob(page);

  // 1. WhatsApp bill. No UPI ID is set, so no payment link is invented.
  await page.getByTestId('tile-bill').click();
  const bill = page.getByTestId('bill-text');
  await expect(bill).toContainText('Demo Appliance Repair, Vadodara');
  await expect(bill).toContainText('Customer: Shah ji');
  await expect(bill).toContainText('Machine: LG microwave');
  await expect(bill).toContainText('Kaam: HV diode badla');
  await expect(bill).toContainText('Amount: ₹350');
  await expect(bill).not.toContainText('upi://');
  await expect(bill).not.toContainText('Warranty');
  await expect(page.getByTestId('upi-missing')).toContainText('UPI ID set nahi hai');
  const href = await page.getByTestId('whatsapp-link').getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
  expect(decodeURIComponent((href as string).split('text=')[1])).toContain('Amount: ₹350');

  // Add the shop's own UPI ID: now the bill carries a real upi://pay link.
  await page.getByRole('button', { name: 'Shop ki UPI ID daalo' }).click();
  await page.getByTestId('shop-upi').fill('not a upi id');
  await page.getByTestId('shop-save').click();
  await expect(page.getByTestId('shop-sheet')).toContainText('UPI ID sahi nahi lag rahi');
  await page.getByTestId('shop-upi').fill('demoshop@okbank');
  await page.getByTestId('shop-save').click();
  await page.getByTestId('tile-bill').click();
  await expect(page.getByTestId('upi-link')).toHaveText(/^upi:\/\/pay\?pa=demoshop%40okbank&pn=Demo%20Appliance%20Repair&am=350\.00&cu=INR&tn=/);
  await expect(page.getByTestId('bill-text')).toContainText('UPI se pay karein: upi://pay?pa=demoshop%40okbank');
  await page.getByTestId('customer-phone').fill('91 98765 00000');
  await page.getByTestId('customer-phone').blur();
  await expect(page.getByTestId('whatsapp-link')).toHaveAttribute('href', /^https:\/\/wa\.me\/919876500000\?text=/);
  await page.keyboard.press('Escape');

  // 2. Hisaab and warranty: nothing assumed, then recorded by a tap.
  await page.getByTestId('tile-hisaab').click();
  const entry = page.getByTestId('hisaab-entry');
  await expect(entry).toContainText('₹350');
  await expect(entry).toContainText('record nahi hua');
  await page.getByTestId('warranty-3').click();
  await page.getByTestId('pay-upi').click();
  await expect(entry).toContainText('3 mahine');
  await expect(entry).toContainText('UPI');
  await page.keyboard.press('Escape');
  // The bill is a view of the same record, so it now shows the warranty too.
  await page.getByTestId('tile-bill').click();
  await expect(page.getByTestId('bill-text')).toContainText('Warranty: 3 mahine (HV diode)');
  await page.keyboard.press('Escape');

  // 3. Skill log line for the technician.
  await page.getByTestId('tile-skill').click();
  await expect(page.getByTestId('skill-line')).toContainText('Rohan · LG microwave · garam nahi ho raha → HV diode badla');
  await expect(page.getByTestId('skill-line')).toContainText('Verified');
  await page.keyboard.press('Escape');

  // 4. Diagnostic card with the evidence count, recomputed from the records.
  await page.getByTestId('tile-diagnostic').click();
  const card = page.getByTestId('diagnostic-view');
  await expect(card).toContainText('LG microwave · garam nahi ho raha');
  await expect(card).toContainText('Plug nikaalo, capacitor discharge karo.');
  await expect(card).toContainText('10 of 12 LG jobs');
  await expect(card).toContainText('Magnetron se pehle ₹40 ka diode check karo.');
  await expect(page.getByTestId('diagnostic-text')).toContainText('Record: 10 of 12 LG jobs');
  await page.keyboard.press('Escape');

  // Records shows the same job, with the same amount and customer.
  await page.getByTestId('nav-records').click();
  await page.getByTestId('records-search').fill('shah');
  await expect(page.getByTestId('job-row')).toHaveCount(1);
  await expect(page.getByTestId('job-row')).toContainText('LG microwave · HV diode badla');
  await expect(page.getByTestId('job-row')).toContainText('₹350');
  await page.getByTestId('tab-finance').click();
  await expect(page.getByTestId('hisaab-row')).toContainText('Warranty: 3 mahine');
});

test('records: every job, searchable and filterable', async ({ page }) => {
  await open(page);
  await page.getByTestId('nav-records').click();
  await expect(page.getByTestId('records-count')).toHaveText('42 mile');
  await expect(page.getByTestId('job-row')).toHaveCount(42);

  // Search does not care about spelling or script.
  await page.getByTestId('records-search').fill('megnetron');
  await expect(page.getByTestId('job-row')).toHaveCount(0);
  await page.getByTestId('records-search').fill('magnetron');
  await expect(page.getByTestId('job-row')).toHaveCount(3);
  await page.getByTestId('records-search').fill('phuse');
  await expect(page.getByTestId('job-row')).toHaveCount(3);
  await page.getByTestId('records-search').fill('');

  await page.getByTestId('filter-machine').selectOption('microwave');
  await expect(page.getByTestId('job-row')).toHaveCount(21);
  await page.getByTestId('filter-brand').selectOption('lg');
  await expect(page.getByTestId('job-row')).toHaveCount(14);
  await page.getByTestId('filter-status').selectOption('open');
  await expect(page.getByTestId('job-row')).toHaveCount(1);
  await expect(page.getByTestId('job-row')).toContainText('Shah ji');
  await page.getByTestId('filter-status').selectOption('pending');
  await expect(page.getByTestId('job-row')).toHaveCount(0);
  await page.getByTestId('filter-brand').selectOption('samsung');
  await expect(page.getByTestId('job-row')).toHaveCount(1);
  await expect(page.getByTestId('job-row')).toContainText('HV capacitor badla');
  await page.getByRole('button', { name: 'Filter hatao' }).click();
  await page.getByTestId('filter-tech').selectOption('u_rohan');
  await expect(page.getByTestId('job-row')).toHaveCount(5);
  await page.getByTestId('filter-date').selectOption('7d');
  await expect(page.getByTestId('job-row')).toHaveCount(3);

  // A job opens with its details and its outputs.
  await page.getByRole('button', { name: 'Filter hatao' }).click();
  await page.getByTestId('records-search').fill('bhavsar');
  await page.getByTestId('job-row').locator('button').click();
  await expect(page.getByTestId('job-detail')).toContainText('Bajaj fan');
  await expect(page.getByTestId('job-detail')).toContainText('Capacitor badla');
  await page.getByTestId('open-diagnostic').click();
  await expect(page.getByTestId('diagnostic-view')).toContainText('3 of 3 fan jobs');
});

test('records: fixes, questions, skill log and the shop word list', async ({ page }) => {
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  // Two rounds of guided troubleshooting first, then the offer.
  await throughGuide(page);
  await answer(page, 'Yes');
  await page.getByTestId('nav-records').click();

  // Verified knowledge: the approved fixes; every decision is a filter away.
  await page.getByTestId('tab-knowledge').click();
  await expect(page.getByTestId('fix-row')).toHaveCount(14);
  await page.getByTestId('filter-status').selectOption('all');
  await expect(page.getByTestId('fix-row')).toHaveCount(15);

  // What waits for the Ustaad: the new fix and the new question.
  await page.getByTestId('tab-approvals').click();
  await expect(page.getByTestId('approval-row')).toHaveCount(1);
  await expect(page.getByTestId('approval-row')).toContainText('HV capacitor badla');
  await expect(page.getByTestId('approval-row')).toContainText('Sirf Rameshbhai faisla kar sakte hain.');
  await expect(page.getByTestId('question-row')).toHaveCount(1);
  await expect(page.getByTestId('question-row')).toContainText('IFB microwave mein sparking');
  await expect(page.getByTestId('question-row')).toContainText('Jawab baaki');

  await page.getByTestId('tab-technicians').click();
  await expect(page.getByTestId('skill-person').filter({ hasText: 'Rohan' })).toContainText('Rohan: 4 job, 3 verified');

  // Words can be added by hand as well as by voice.
  await page.getByTestId('tab-dictionary').click();
  await page.getByTestId('word-phrase').fill('tharmas');
  await page.getByTestId('word-meaning').fill('xyz');
  await page.getByTestId('word-add').click();
  await expect(page.locator('.field__error')).toHaveText('Matlab list mein nahi mila.');
  await page.getByTestId('word-meaning').fill('thermostat');
  await page.getByTestId('word-add').click();
  await expect(page.getByTestId('word-row')).toContainText('tharmas matlab thermostat');
  await page.reload();
  await login(page, 'u_rohan');
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-dictionary').click();
  await expect(page.getByTestId('word-row')).toHaveCount(1);
  // A technician cannot change or remove the shop's words; the owner can.
  await expect(page.getByTestId('word-remove')).toHaveCount(0);
  await page.getByTestId('user-chip').click();
  await page.getByTestId('user-u_owner').click();
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-dictionary').click();
  await page.getByTestId('word-row').getByRole('button', { name: 'Hatao' }).click();
  await expect(page.getByTestId('word-row')).toHaveCount(0);
});

test('people: switch without a password; a profile is set once', async ({ page }) => {
  await open(page);
  await page.getByTestId('user-chip').click();
  await expect(page.getByTestId('users-sheet').locator('.person')).toHaveCount(7);
  await page.getByTestId('user-u_imran').click();
  await expect(page.getByTestId('user-chip')).toContainText('Imran');
  await openMenu(page, 'profile');
  await page.getByTestId('profile-name').fill('');
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('profile-sheet')).toContainText('Naam likho.');
  await page.getByTestId('profile-name').fill('Imran Sheikh');
  await page.getByTestId('lang-en').click();
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('user-chip')).toContainText('Imran Sheikh');
  await expect(page.getByTestId('bolo')).toContainText('Speak');
  await say(page, 'IFB microwave is sparking');
  await expectReply(page, 'There is no confirmed record for this. Shall I send it to Rameshbhai?');
});

test('two tabs stay in step: an approval in one shows up in the other', async ({ context }) => {
  const rohan = await context.newPage();
  await open(rohan);
  // The second tab shares the device's records; the demo opens on its landing page, so it logs in too.
  const ramesh = await context.newPage();
  await ramesh.goto('./');
  await login(ramesh, 'u_rohan');
  await expect(ramesh.getByTestId('screen-technician')).toBeVisible();
  await ramesh.getByTestId('nav-ustaad').click();
  await answer(ramesh, 'Yes');
  await expectReply(ramesh, 'Pakka ho gaya.');
  await rohan.bringToFront();
  await openMenu(rohan, 'demo');
  await rohan.keyboard.press('Escape');
  await expect(rohan.getByTestId('ustaad-badge')).toHaveCount(0);
});

test('two repeat visits send a fix back to Rameshbhai; until he decides, every answer says so', async ({ page }) => {
  await open(page);
  await say(page, 'fan dheere chal raha hai');
  await expectReply(page, /Fan ke aise 3 mein se 3 mein capacitor kharab nikla\./);

  // Record two repeat visits on one of the fan jobs.
  await page.getByTestId('nav-records').click();
  await page.getByTestId('records-search').fill('bhavsar');
  await page.getByTestId('job-row').locator('button').click();
  await page.getByTestId('open-job-sheet').click();
  await page.getByTestId('repeat-plus').click();
  await expect(page.getByTestId('job-sheet')).toContainText('1 repeat visit');
  await page.getByTestId('repeat-plus').click();
  await expect(page.locator('.toast')).toContainText('Rameshbhai ke paas dobara check ke liye gaya');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ustaad-badge')).toHaveText('2');

  // The fix is still named with its counts, and the caution is said and shown.
  await page.getByTestId('nav-technician').click();
  await say(page, 'fan dheere chal raha hai');
  await expectReply(
    page,
    'Fan, dheere chal raha hai. Main switch band karo. Fan ke aise 3 mein se 3 mein capacitor kharab nikla. Is fix ke baad 2 baar customer wapas aaya, Rameshbhai dobara check kar rahe hain. Bill lagbhag ₹180.',
  );
  await expect(page.getByTestId('fix-recheck').last()).toHaveText('2 baar customer wapas aaya · Rameshbhai dobara check kar rahe hain');

  // Rameshbhai is asked again and confirms; the caution goes.
  await page.getByTestId('nav-ustaad').click();
  await page.getByTestId('queue-fix').nth(1).click();
  await expectReply(page, 'Dobara check: Fan, dheere chal raha hai, capacitor badla. Is par 2 baar customer wapas aaya. Abhi bhi pakka hai? Yes ya no?');
  await answer(page, 'Yes');
  await expectReply(page, 'Pakka ho gaya.');
  await page.getByTestId('nav-technician').click();
  await say(page, 'fan dheere chal raha hai');
  await expectReply(page, 'Fan, dheere chal raha hai. Main switch band karo. Fan ke aise 3 mein se 3 mein capacitor kharab nikla. Bill lagbhag ₹180.');
  await expect(page.getByTestId('fix-recheck')).toHaveCount(0);
});

test('a decided fix can be sent back by hand from Records', async ({ page }) => {
  await open(page);
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-knowledge').click();
  await page.getByTestId('records-search').fill('membrane');
  await expect(page.getByTestId('fix-row')).toHaveCount(1);
  await page.getByTestId('recheck-fix').click();
  // It stays approved while he looks, is marked, and cannot be sent twice.
  await expect(page.getByTestId('fix-row')).toHaveAttribute('data-status', 'approved');
  await expect(page.getByTestId('fix-row')).toContainText('Dobara check');
  await expect(page.getByTestId('recheck-fix')).toHaveCount(0);
  await expect(page.getByTestId('ustaad-badge')).toHaveText('2');
});

test('a double tap on a button answers one question, not the next one too', async ({ page }) => {
  await open(page);
  await say(page, 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye');
  await expectReply(page, 'Magnetron bola?');
  await page.getByTestId('answers').getByRole('button', { name: 'Yes', exact: true }).dblclick();
  // The word was learned; the job is read back and still waits for its own yes.
  await expectReply(page, 'Samsung microwave, magnetron badla, bill ₹2,400. Yes ya no?');
  await expect(page.getByTestId('job-done-card')).toHaveCount(0);
  await answer(page, 'Yes');
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');
});

test('an answer belongs to whoever gave it, even if the screen changes at once', async ({ page }) => {
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, 'Iska pakka record nahi hai. Rameshbhai ko bhejoon?');
  // Tap "No" and switch to the Ustaad in the same breath.
  await answer(page, 'No');
  await page.getByTestId('nav-ustaad').click();
  await expectReply(page, 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
  // Rohan's "No" did not reject the Ustaad's pending fix...
  await expect(page.getByTestId('fix-card').last()).toContainText('Approval baaki');
  // ...it answered Rohan's own question.
  await page.getByTestId('nav-technician').click();
  await expectReply(page, 'Theek hai, nahi bheja. Pakke record ke bina part mat badlo.');
});
