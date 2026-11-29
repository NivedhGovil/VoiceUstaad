import { expect, test, type Page } from '@playwright/test';
import { answer, captureSpeech, expectReply, open, replies, say, spokenLines } from './helpers';

/**
 * Internet answers, in the browser. The server's reply is scripted here, the
 * way the microphone is scripted elsewhere: the real route needs a paid key.
 * The route itself, and the call it makes, are tested in server/assist.test.ts.
 */

// Let the scripted replies below be seen by the page rather than by the offline cache.
test.use({ serviceWorkers: 'block' });

const MICA = 'Sparking aksar jali hui mica sheet se hoti hai. Pehle andar jama khana saaf karo, phir mica sheet par jalne ka nishaan dekho';
const SOURCES = [
  { title: 'Why a microwave arcs', url: 'https://repair.example.org/microwave/arcing' },
  { title: 'IFB support: sparking inside the oven', url: 'https://www.ifbappliances.com/support/sparking' },
];
const SEARCHING = 'Shop ke record mein iska pakka jawab nahi hai. Internet par dhoondh raha hoon.';
const NO_RECORD = 'Iska pakka record nahi hai. Rameshbhai ko bhejoon?';

type Scripted = { status?: string; text?: string; sources?: typeof SOURCES } | 'fail';

/** Turn internet answers on for this page and script what the server says. Returns what the page sent. */
async function internet(page: Page, script: Scripted[]): Promise<Array<Record<string, unknown>>> {
  const sent: Array<Record<string, unknown>> = [];
  await page.route('**/config.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.__VU_CONFIG__ = {"assist":true};\n' }));
  await page.route('**/api/assist', async (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    const next = script.shift() ?? 'fail';
    // Long enough to see that the app says it is searching.
    await new Promise((resolve) => setTimeout(resolve, 400));
    if (next === 'fail') {
      await route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ status: 'error', reason: 'unreachable' }) });
      return;
    }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 'found', text: '', sources: [], ...next }) });
  });
  return sent;
}

test('no record in the shop: it searches the internet, says so, and shows where the answer came from', async ({ page }) => {
  await captureSpeech(page);
  const sent = await internet(page, [{ text: MICA, sources: SOURCES }]);
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, SEARCHING);
  await expectReply(
    page,
    `IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Internet se mila, shop ka pakka record nahi: ${MICA}. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.`,
  );

  // The card is plainly not a shop answer: no counts, no "verified", the pages, and a note.
  const card = page.getByTestId('web-card');
  await expect(card).toContainText('Internet se · pakka record nahi');
  await expect(card).toContainText('Is shop ka verified record nahi hai');
  await expect(card).toContainText('High voltage');
  await expect(page.getByTestId('diagnosis-card')).toHaveCount(0);
  const links = card.getByTestId('web-source');
  await expect(links).toHaveCount(2);
  await expect(links.first()).toHaveAttribute('href', 'https://repair.example.org/microwave/arcing');
  await expect(links.first()).toHaveAttribute('target', '_blank');
  await expect(links.first()).toHaveAttribute('rel', /noopener/);
  await expect(page.getByTestId('answers').getByRole('button')).toHaveText(['Kaam ban gaya', 'Nahi bana', 'Rameshbhai ko bhejo', 'Rehne do']);

  // It is spoken as coming from the internet too.
  expect((await spokenLines(page)).map((line) => line.text).join(' | ')).toMatch(/इंटरनेट से मिला|Internet se mila/);

  // What left the device: the machine and the fault, in English, and nothing about the customer.
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ lang: 'hinglish', machine: 'microwave', brand: 'IFB', fault: 'sparking', statement: 'IFB microwave mein sparking', turns: [] });
  expect(JSON.stringify(sent[0])).not.toMatch(/Shah|Rohan/);
});

test('a back-and-forth, and then the standard line when it still does not work', async ({ page }) => {
  const sent = await internet(page, [{ text: MICA, sources: SOURCES }, { text: 'Toh waveguide ke aas-paas jala hua paint dekho' }]);
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expect(page.getByTestId('web-card')).toHaveCount(1);

  await say(page, 'mica sheet theek hai, ab kya dekhun');
  await expectReply(page, 'Internet par aur dekh raha hoon.');
  await expectReply(
    page,
    'Internet se mila, shop ka pakka record nahi: Toh waveguide ke aas-paas jala hua paint dekho. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.',
  );
  expect(sent[1].turns).toEqual([
    { role: 'assistant', text: MICA },
    { role: 'technician', text: 'mica sheet theek hai, ab kya dekhun' },
  ]);
  expect(sent[1].ruledOut).toEqual(['mica sheet']);

  // Still not fixed: the brief's own line, and nothing is sent until "yes".
  await answer(page, 'Nahi bana');
  await expectReply(page, NO_RECORD);
  await say(page, 'haan');
  await expectReply(page, 'Yes ya no boliye.');
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');

  // Rameshbhai hears the usual question, with what was checked, and sees what the internet had suggested.
  await page.getByTestId('nav-ustaad').click();
  await answer(page, 'No');
  await expectReply(page, 'Rohan ka sawaal: IFB microwave mein sparking. mica sheet check ho chuka hai.');
  await expect(page.getByTestId('question-web').last()).toContainText('Toh waveguide ke aas-paas jala hua paint dekho');
});

test('it worked: the job is logged in one line, and its fix still waits for the Ustaad', async ({ page }) => {
  await internet(page, [{ text: MICA, sources: SOURCES }]);
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expect(page.getByTestId('web-card')).toHaveCount(1);
  await answer(page, 'Kaam ban gaya');
  await expectReply(page, 'Badhiya. Kaam poora ho jaaye toh ek line mein bolo: machine, kya badla, kitna paisa.');
  await say(page, 'mica sheet badli, 250 rupaye');
  await expectReply(page, 'IFB microwave, mica sheet badli, bill ₹250. Yes ya no?');
  await answer(page, 'Yes');
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');
  // An internet suggestion does not make a fix verified.
  await expect(page.getByTestId('job-done-card')).toContainText('Approval baaki');
});

test('nothing found, or the search fails: it says so and goes to the standard line', async ({ page }) => {
  await internet(page, [{ status: 'not_found', text: 'Kuch pakka nahi mila' }, 'fail']);
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, NO_RECORD);
  await expect(replies(page).nth(-2)).toHaveText('Internet par bhi pakka jawab nahi mila.');
  await expect(page.getByTestId('web-card')).toHaveCount(0);
  await answer(page, 'No');

  await say(page, 'Samsung fridge se awaaz aa rahi hai');
  await expectReply(page, 'Iska pakka record nahi hai. Mukeshbhai ko bhejoon?');
  await expect(replies(page).nth(-2)).toHaveText('Internet se jawab nahi aa paya.');
});

test('a fault the shop knows never goes to the internet', async ({ page }) => {
  const sent = await internet(page, []);
  await open(page);
  await say(page, 'LG microwave garam nahi ho raha');
  await expectReply(page, /LG ke aise 11 mein se 9 mein HV diode kharab nikla\./);
  expect(sent).toHaveLength(0);
});

test('with no key on the server the app behaves as before, and says the feature is off', async ({ page }) => {
  // No scripting here: this is the real server, which has no key in tests.
  let asked = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/assist')) asked += 1;
  });
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, NO_RECORD);
  expect(asked).toBe(0);
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-voice').click();
  await expect(page.getByTestId('web-status')).toContainText('Band hai: server par key nahi lagi');
});

test('offline: no search is attempted', async ({ page, context }) => {
  const sent = await internet(page, [{ text: MICA, sources: SOURCES }]);
  await open(page);
  await context.setOffline(true);
  await page.getByTestId('tap-panel').waitFor();
  await say(page, 'IFB microwave mein sparking');
  await expectReply(page, NO_RECORD);
  expect(sent).toHaveLength(0);
});
