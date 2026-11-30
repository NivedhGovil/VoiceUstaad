import { expect, test } from '@playwright/test';
import { A1, answer, expectReply, JOB, JOB_CONFIRM, login, open, openMenu, Q1, replies, sample, say, switchTo, throughGuide } from './helpers';

/**
 * The scripted voice flow, step by step, in a real browser against the built
 * app. Every quoted reply in the brief is asserted word for word.
 */

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await open(page);
  (page as unknown as { problems: string[] }).problems = problems;
});

test.afterEach(async ({ page }) => {
  expect((page as unknown as { problems: string[] }).problems, 'no errors in the browser console').toEqual([]);
});

test('opens on the Technician screen as Rohan, ready to speak', async ({ page }) => {
  await expect(page.getByTestId('user-chip')).toContainText('Rohan');
  await expect(page.getByTestId('bolo')).toBeVisible();
  await expect(page.getByTestId('bolo')).toContainText('Bolo');
  await expect(page.getByTestId('open-job')).toContainText('Shah ji · LG microwave');
  await expect(page.getByTestId('composer-input')).toBeFocused();
  // No login wall, no password field anywhere.
  await expect(page.locator('input[type=password]')).toHaveCount(0);
});

test('steps 1–3: verified answer with the evidence behind it, then the next fix', async ({ page }) => {
  await sample(page, Q1);
  await expectReply(page, A1);

  const card = page.getByTestId('diagnosis-card');
  await expect(card).toContainText('Plug nikaalo, capacitor discharge karo.');
  await expect(card.getByTestId('evidence-count').first()).toHaveText('9 of 11 LG jobs');
  await expect(card.getByTestId('evidence-count').nth(1)).toHaveText('2 of 11 LG jobs');
  await expect(card).toContainText('Rameshbhai ki tip');
  await expect(card).toContainText('Magnetron se pehle ₹40 ka diode check karo.');
  // The count can be inspected: the eleven jobs it comes from.
  await card.getByRole('button', { name: /Kyun\? 11 job dekho/ }).click();
  await expect(card.getByTestId('evidence-list').locator('.jobline')).toHaveCount(11);
  // Counts only: no percentage is shown anywhere.
  await expect(page.locator('body')).not.toContainText('%');

  await sample(page, 'Diode theek hai.');
  await expectReply(page, 'Toh magnetron check karo. 11 mein se 2 baar wahi nikla.');
});

test('step 4: no symptom named, so it asks the either-or question with buttons', async ({ page }) => {
  await say(page, 'Microwave nahi chal raha');
  await expectReply(page, 'Display band hai, ya light chalu hai par garam nahi ho raha?');
  const answers = page.getByTestId('answers');
  await expect(answers.getByRole('button', { name: 'Display band hai' })).toBeVisible();
  await expect(answers.getByRole('button', { name: 'Light chalu, garam nahi' })).toBeVisible();
  await answer(page, 'Light chalu, garam nahi');
  await expectReply(page, /Microwave ke aise 15 mein se 12 mein HV diode kharab nikla\./);
});

test('steps 5–7: one sentence logs the job, only "yes" saves, four outputs follow', async ({ page }) => {
  await say(page, JOB);
  await expectReply(page, JOB_CONFIRM);
  await expect(page.getByTestId('job-draft-card')).toContainText('Shah ji');

  // "haan" and "hmm" never save. Neither does a name that sounds like yes, or a yes taken back.
  for (const word of ['haan', 'hmm', 'Yash bhai', 'yes nahi']) {
    await say(page, word);
    await expectReply(page, 'Yes ya no boliye.');
    await expect(page.getByTestId('job-done-card')).toHaveCount(0);
  }

  await say(page, 'Yes.');
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');
  const done = page.getByTestId('job-done-card');
  await expect(done).toContainText('Shah ji · LG microwave');
  await expect(done).toContainText('HV diode badla · ₹350');
  await expect(done).toContainText('Verified');
  for (const tile of ['bill', 'hisaab', 'skill', 'diagnostic']) await expect(page.getByTestId(`tile-${tile}`)).toBeVisible();

  // The count is real: one more LG job, one more diode.
  await say(page, Q1);
  await expectReply(page, /LG ke aise 12 mein se 10 mein HV diode kharab nikla\./);
});

test('on "no" it asks what is wrong and re-asks only that', async ({ page }) => {
  await say(page, JOB);
  await answer(page, 'No');
  await expectReply(page, 'Kya galat hai: machine, part ya paisa?');
  await answer(page, 'Paisa');
  await expectReply(page, 'Kitna paisa liya?');
  await say(page, '400');
  await expectReply(page, 'Shah ji ka LG microwave, HV diode badla, bill ₹400. Yes ya no?');
});

test('an amount over three times the usual bill is checked', async ({ page }) => {
  await say(page, 'LG microwave, heating issue, HV diode badla, 3500 rupaye.');
  await expectReply(page, '₹3,500 ya ₹350?');
  await answer(page, '₹350');
  await expectReply(page, JOB_CONFIRM);
});

test('no record: it never makes up a fix, it offers to ask Rameshbhai', async ({ page }) => {
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  await expect(page.getByTestId('diagnosis-card')).toHaveCount(0);
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');
  await expect(page.getByTestId('question-card')).toContainText('Jawab aane tak part mat badlo.');
  await expect(page.getByTestId('ustaad-badge')).toHaveText('2');
});

test('steps 8–9: Rameshbhai approves, tips and answers; Rohan and the next asker hear it', async ({ page }) => {
  await say(page, 'IFB microwave mein sparking');
  // Two rounds of guided troubleshooting first, then the offer.
  await throughGuide(page);
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');

  await page.getByTestId('nav-ustaad').click();
  await expect(page.getByTestId('user-chip')).toContainText('Rameshbhai');
  await expectReply(page, 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
  await expect(page.getByTestId('fix-card').last()).toContainText('Samsung microwave, garam nahi ho raha, HV capacitor badla, 650 rupaye.');

  await say(page, 'haan');
  await expectReply(page, 'Yes ya no boliye.');
  await answer(page, 'Yes');
  await expectReply(page, 'Pakka ho gaya.');
  await say(page, 'HV fuse bhi check karna');
  await expectReply(page, 'Tip: HV fuse bhi check karna. Yes ya no?');
  await answer(page, 'Yes');
  await expect(replies(page).nth(-2)).toHaveText('Pakka ho gaya.');
  await expectReply(page, 'Rohan ka sawaal: IFB microwave mein sparking. mica sheet, andar ki body (cavity), magnetron check ho chuka hai.');

  await say(page, 'Mica sheet jal gayi hogi, badal do');
  await expectReply(page, 'Jawab: Mica sheet jal gayi hogi, badal do. Yes ya no?');
  await answer(page, 'Yes');
  await expect(replies(page).nth(-2)).toHaveText('Pakka ho gaya. Rohan ko bhej diya.');
  await expectReply(page, 'Abhi koi sawaal ya naya fix baaki nahi hai.');
  await expect(page.getByTestId('ustaad-badge')).toHaveCount(0);

  // Rohan hears both decisions when he opens his screen.
  await page.getByTestId('nav-technician').click();
  await expect(page.getByTestId('user-chip')).toContainText('Rohan');
  await expect(replies(page).nth(-2)).toHaveText('Rameshbhai ne aapka fix pakka kar diya: Samsung microwave, HV capacitor badla. Tip: HV fuse bhi check karna.');
  await expectReply(page, 'Jawab aa gaya. IFB microwave, sparking. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.');

  // Whoever asks next hears it too.
  await switchTo(page, 'u_imran');
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, 'IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.');
  // And the approved fix is available at once, with its tip.
  await say(page, 'Samsung microwave garam nahi ho raha');
  await expectReply(page, /Microwave ke aise 16 mein se 12 mein HV diode kharab nikla\./);
  await expect(page.getByTestId('diagnosis-card').last()).toContainText('1 of 16 microwave jobs');
});

test('a rejected fix never enters the knowledge base', async ({ page }) => {
  await page.getByTestId('nav-ustaad').click();
  await answer(page, 'No');
  await expect(replies(page).nth(-2)).toHaveText('Theek hai. Ye fix record mein nahi jayega.');
  await expect(page.getByTestId('fix-card').last()).toContainText('Reject');

  await switchTo(page, 'u_imran');
  await say(page, 'Samsung microwave garam nahi ho raha');
  await expectReply(page, /Microwave ke aise 15 mein se 12 mein HV diode kharab nikla\./);
  await expect(page.getByTestId('diagnosis-card')).not.toContainText('HV capacitor');

  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-knowledge').click();
  await page.getByTestId('filter-status').selectOption('rejected');
  await expect(page.getByTestId('fix-row')).toHaveCount(1);
  await expect(page.getByTestId('fix-row')).toContainText('HV capacitor badla');
  await expect(page.getByTestId('fix-row')).toContainText('Rameshbhai ne reject kiya');
  await page.getByTestId('filter-status').selectOption('approved');
  await expect(page.locator('[data-testid=fix-row][data-status=approved]')).toHaveCount(14);
  await expect(page.getByTestId('fix-row').filter({ hasText: 'HV capacitor' })).toHaveCount(0);
});

test('noise: two unclear tries switch to tap buttons, machine then symptom', async ({ page }) => {
  // Typed, so nothing about the microphone or the phone: only that it was not understood.
  await say(page, 'khrrr shhh');
  await expectReply(page, 'Ye samajh nahi aaya. Machine aur dikkat likho, jaise "LG microwave garam nahi ho raha".');
  await say(page, 'bzzzt krrr');
  await expectReply(page, 'Abhi bhi samajh nahi aaya. Button dabakar batao: kaunsi machine hai?');
  await answer(page, 'Microwave');
  await expectReply(page, 'Microwave mein kya dikkat hai?');
  await answer(page, 'Garam nahi ho raha');
  await expectReply(page, /Microwave ke aise 15 mein se 12 mein HV diode kharab nikla\./);
});

test('accents: unsure of "megnetron", it asks once and then remembers', async ({ page }) => {
  await say(page, 'Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye');
  await expectReply(page, 'Magnetron bola?');
  await answer(page, 'Yes');
  await expect(replies(page).nth(-2)).toHaveText('Yaad rakh liya: megnetron matlab magnetron.');
  await expectReply(page, 'Samsung microwave, magnetron badla, bill ₹2,400. Yes ya no?');
});

test('teaching a word by voice, and it survives a refresh', async ({ page }) => {
  await say(page, 'Naya shabd: pankho matlab fan');
  await expectReply(page, 'Pankho matlab fan?');
  await answer(page, 'Yes');
  await expectReply(page, 'Yaad rakh liya: pankho matlab fan.');
  await say(page, 'pankho dheere chal raha hai');
  await expectReply(page, /Fan ke aise 3 mein se 3 mein capacitor kharab nikla\./);

  // The demo starts again from the landing page after a refresh; what was taught is still there.
  await page.reload();
  await login(page, 'u_rohan');
  await page.getByTestId('nav-records').click();
  await page.getByTestId('tab-dictionary').click();
  await expect(page.getByTestId('word-row')).toContainText('pankho matlab fan');
});

test('mixed languages: Gujarati, Hinglish and English are one symptom', async ({ page }) => {
  for (const line of ['LG microwave garam nathi thatu', 'LG microwave not heating', 'एलजी माइक्रोवेव गरम नहीं हो रहा']) {
    await say(page, line);
    await expectReply(page, A1);
  }
});

test('everything is still there after a refresh', async ({ page }) => {
  await say(page, JOB);
  await answer(page, 'Yes');
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');
  // The demo starts again from the landing page after a refresh; the conversation is still there.
  await page.reload();
  await login(page, 'u_rohan');
  await expect(replies(page).filter({ hasText: 'Ho gaya. Bill tayyar hai.' })).toHaveCount(1);
  await expect(page.getByTestId('job-done-card')).toContainText('Shah ji · LG microwave');
  await expect(page.getByTestId('open-job')).toHaveCount(0);
});

test('the last save can be undone in one step', async ({ page }) => {
  await say(page, JOB);
  await answer(page, 'Yes');
  await page.getByTestId('undo-job').click();
  await expectReply(page, 'Job hata diya.');
  await expect(page.getByTestId('open-job')).toContainText('Shah ji · LG microwave');
});

test('reply language follows the person: Hindi and English', async ({ page }) => {
  await openMenu(page, 'profile');
  await page.getByTestId('lang-hi').click();
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('bolo')).toContainText('बोलें');
  await say(page, Q1);
  await expectReply(page, 'LG माइक्रोवेव, गरम नहीं हो रहा। प्लग निकालो, कैपेसिटर डिस्चार्ज करो। LG के ऐसे 11 में से 9 में HV डायोड ख़राब निकला। मैग्नेट्रॉन से पहले ₹40 का डायोड चेक करो। बिल लगभग ₹350।');

  await openMenu(page, 'profile');
  await page.getByTestId('lang-en').click();
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('bolo')).toContainText('Speak');
  await say(page, 'LG microwave is not heating');
  // The warning was given with the Hindi answer a moment ago; it is not repeated in English.
  await expectReply(page, 'LG microwave, not heating. In 9 of 11 LG jobs like this, the HV diode was faulty. Check the ₹40 HV diode before replacing the magnetron. Bill is about ₹350.');
});

test('the demo guide runs scripted steps in one tap each', async ({ page }) => {
  await openMenu(page, 'demo');
  await page.getByTestId('demo-step-1').click();
  await expectReply(page, A1);
  await expect(page.getByTestId('source-sample').first()).toBeVisible();
  await openMenu(page, 'demo');
  await page.getByTestId('demo-step-8').click();
  await expect(page.getByTestId('user-chip')).toContainText('Rameshbhai');
  await expectReply(page, 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?');
});

test('reset restores the seeded demo and says what it will erase', async ({ page }) => {
  await say(page, JOB);
  await answer(page, 'Yes');
  await openMenu(page, 'reset');
  await expect(page.getByTestId('reset-sheet')).toContainText('40 verified job');
  await expect(page.getByTestId('reset-sheet')).toContainText('sab kuch mit jayega');
  await page.getByTestId('reset-confirm').click();
  // A reset also logs this device out: the portal comes first again.
  await login(page, 'u_rohan');
  await expect(page.getByTestId('open-job')).toContainText('Shah ji · LG microwave');
  await say(page, Q1);
  await expectReply(page, A1);
});
