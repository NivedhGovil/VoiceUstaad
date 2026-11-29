import { expect, type Page, test } from '@playwright/test';
import { answer, expectReply, login, replies, say, throughGuide } from './helpers';

/**
 * When the Ustaad's answer does not fix it: photos are asked for, added on the
 * question card, and the question goes back to him with them. With the
 * internet-answers key on the server, the photos are first looked at by the
 * model (here the stand-in API) and what they show is said, marked as an AI reading.
 */

// A long conversation across two people.
test.describe.configure({ timeout: 90_000 });

const KEYED = process.env.E2E_KEYED_URL ?? 'http://localhost:4174';
const ANSWERED = 'Jawab aa gaya. IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.';

/** A real small JPEG, drawn in the page. */
async function jpeg(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const g = canvas.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = '#884422';
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#111';
    g.fillRect(20, 12, 20, 20);
    return canvas.toDataURL('image/jpeg', 0.8);
  });
  return Buffer.from(url.split(',')[1], 'base64');
}

/** Rohan asks; the question reaches Rameshbhai through the guide, and the web if it is on. */
async function askAndAnswer(page: Page, web: boolean): Promise<void> {
  await page.goto('./');
  await login(page, 'u_rohan');
  await say(page, 'IFB microwave mein sparking');
  if (web) {
    await expect(replies(page).last()).toHaveText(/Na bane toh bolo, Rameshbhai ko bhej dunga\.$/);
    await answer(page, 'Nahi bana');
    await expectReply(page, /^Internet par do baar dekh liya\./);
    await answer(page, 'Rameshbhai ko bhejo');
    await expectReply(page, 'Iska pakka record nahi hai. Rameshbhai ko bhejoon?');
  } else {
    await throughGuide(page);
  }
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');

  await page.getByTestId('nav-ustaad').click();
  await expect(page.getByTestId('user-chip')).toContainText('Rameshbhai');
  await expectReply(page, /^Rohan ka naya fix: Samsung microwave/);
  await answer(page, 'Yes');
  await expectReply(page, 'Pakka ho gaya.');
  await say(page, 'HV fuse bhi check karna');
  await expectReply(page, 'Tip: HV fuse bhi check karna. Yes ya no?');
  await answer(page, 'Yes');
  await expectReply(page, /^Rohan ka sawaal: IFB microwave mein sparking\./);
  await say(page, 'Mica sheet jal gayi hogi, badal do');
  await expectReply(page, 'Jawab: Mica sheet jal gayi hogi, badal do. Yes ya no?');
  await answer(page, 'Yes');
  await expect(replies(page).nth(-2)).toHaveText('Pakka ho gaya. Rohan ko bhej diya.');

  await page.getByTestId('nav-technician').click();
  await expectReply(page, ANSWERED);
  // Then: did it fix it?
  await expect(page.getByTestId('answers').getByRole('button')).toHaveText(['Kaam ban gaya', 'Nahi bana', 'Rehne do']);
}

async function addPhoto(page: Page): Promise<void> {
  await answer(page, 'Nahi bana');
  await expectReply(page, /^Theek hai\. Machine aur kharab hisse ki 2-3 saaf photo lo/);
  // Only the newest card for the question takes photos.
  await expect(page.getByTestId('photo-input')).toHaveCount(1);
  const card = page.getByTestId('question-card').last();
  await card.getByTestId('photo-input').setInputFiles({ name: 'machine.jpg', mimeType: 'image/jpeg', buffer: await jpeg(page) });
  await expect(card.getByTestId('question-photo')).toHaveCount(1);
  await answer(page, 'Photo bhej di');
}

test('no key: the photos go straight back to the Ustaad, and that is said', async ({ page }) => {
  await askAndAnswer(page, false);
  await addPhoto(page);
  await expect(replies(page).nth(-2)).toHaveText(/^Photo ki AI jaanch is app mein chalu nahi hai/);
  await expectReply(page, 'Rameshbhai ko dobara bhej diya, 1 photo ke saath, aur ye bhi ki unki baat se kaam nahi bana. Jawab aane tak part mat badlo.');
  // Rameshbhai sees the photo and what happened, on the question.
  await page.getByTestId('nav-ustaad').click();
  const card = page.getByTestId('question-card').last();
  await expect(card.getByTestId('question-photo')).toHaveCount(1);
  await expect(card.getByTestId('question-followups')).toContainText('Mica sheet jal gayi hogi, badal do');
});

test.describe('with the key', () => {
  test.skip(!!process.env.E2E_BASE_URL && !process.env.E2E_KEYED_URL, 'needs a copy of the app started with a key and the stand-in API');
  test.use({ baseURL: `${KEYED}/` });

  test('the photos are looked at first, and what they show is said and sent on', async ({ page }) => {
    await askAndAnswer(page, true);
    await addPhoto(page);
    await expect(replies(page).filter({ hasText: 'Photo dekh kar (AI ki jaanch, shop ka record nahi): Waveguide cover par jalne ka kaala nishaan dikh raha hai. Cover badal kar dekho.' })).toHaveCount(1);
    await expectReply(page, 'Rameshbhai ko dobara bhej diya, 1 photo ke saath, aur ye bhi ki unki baat se kaam nahi bana. Jawab aane tak part mat badlo.');
    await page.getByTestId('nav-ustaad').click();
    await expect(page.getByTestId('question-card').last().getByTestId('question-followups')).toContainText('Waveguide cover par jalne ka kaala nishaan');
  });
});
