import { expect, test, type Page } from '@playwright/test';
import { answer, captureSpeech, expectReply, open, replies, say, spokenLines, login } from './helpers';

/**
 * Internet answers, in the browser. The server's reply is scripted here, the
 * way the microphone is scripted elsewhere: the real route needs a paid key.
 * The route itself, and the call it makes, are tested in server/assist.test.ts.
 */

// Let the scripted replies below be seen by the page rather than by the offline cache.
test.use({ serviceWorkers: 'block' });

// A fault the guide has no entry for, so the internet is the guidance on its own (a fault the guide
// covers gets its checks first, with the internet searched beside them: see the last test here).
const SHOCK = 'IFB microwave mein current lag raha hai';
const MICA = 'Current aksar earthing na hone se lagta hai. Pehle socket ki earthing check karo, phir power cord dekho';
const SOURCES = [
  { title: 'Why a microwave arcs', url: 'https://repair.example.org/microwave/arcing' },
  { title: 'IFB support: sparking inside the oven', url: 'https://www.ifbappliances.com/support/sparking' },
];
const SEARCHING = 'Ek pal, dekh raha hoon.';
const NO_RECORD = 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?';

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
  await say(page, SHOCK);
  await expectReply(page, SEARCHING);
  await expectReply(
    page,
    `IFB microwave, current lag raha hai. Plug nikaalo, capacitor discharge karo. ${MICA}. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.`,
  );

  // The card is plainly not a shop answer: no counts, no "verified", the pages, and a note.
  const card = page.getByTestId('web-card');
  await expect(card).toContainText('Internet se');
  // The source is a small silent tag on the card, not words; the note only says whom to ask.
  await expect(card).not.toContainText('internet');
  await expect(card.getByTestId('provenance')).toHaveText('Internet se · shop ka pakka record nahi');
  await expect(card).toContainText('Shak ho toh Rameshbhai se poochho.');
  await expect(card).toContainText('High voltage');
  await expect(page.getByTestId('diagnosis-card')).toHaveCount(0);
  const links = card.getByTestId('web-source');
  await expect(links).toHaveCount(2);
  await expect(links.first()).toHaveAttribute('href', 'https://repair.example.org/microwave/arcing');
  await expect(links.first()).toHaveAttribute('target', '_blank');
  await expect(links.first()).toHaveAttribute('rel', /noopener/);
  await expect(page.getByTestId('answers').getByRole('button')).toHaveText(['Kaam ban gaya', 'Nahi bana', 'Rameshbhai ko bhejo', 'Rehne do']);

  // Only the solution is spoken: never "from the internet".
  await expect.poll(async () => (await spokenLines(page)).map((line) => line.text).join(' | ')).toMatch(/अर्थिंग|earthing/i);
  expect((await spokenLines(page)).map((line) => line.text).join(' | ')).not.toMatch(/इंटरनेट|internet/i);

  // What left the device: the machine and the fault, in English, and nothing about the customer.
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ lang: 'hinglish', machine: 'microwave', brand: 'IFB', fault: 'giving an electric shock', statement: SHOCK, turns: [] });
  expect(JSON.stringify(sent[0])).not.toMatch(/Shah|Rohan/);
});

test('a back-and-forth, and then the standard line when it still does not work', async ({ page }) => {
  const sent = await internet(page, [
    { text: MICA, sources: SOURCES },
    { text: 'Toh waveguide ke aas-paas jala hua paint dekho' },
    { text: 'Toh stirrer motor dekho' },
  ]);
  await open(page);
  await say(page, SHOCK);
  await expect(page.getByTestId('web-card')).toHaveCount(1);

  await say(page, 'wire theek hai, ab kya dekhun');
  await expectReply(page, 'Aur dekh raha hoon.');
  await expectReply(
    page,
    'Toh waveguide ke aas-paas jala hua paint dekho. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.',
  );
  expect(sent[1].turns).toEqual([
    { role: 'assistant', text: MICA },
    { role: 'technician', text: 'wire theek hai, ab kya dekhun' },
  ]);
  expect(sent[1].ruledOut).toEqual(['wire']);

  // Not fixed: one more search (the app keeps its count to itself), then the brief's own line.
  await answer(page, 'Nahi bana');
  await expectReply(page, /Toh stirrer motor dekho\. Kaam bane toh batao\./);
  await answer(page, 'Nahi bana');
  await expectReply(page, NO_RECORD);
  await say(page, 'haan');
  await expectReply(page, 'Yes ya no boliye.');
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');

  // Rameshbhai hears the usual question, with what was checked, and sees what the internet had suggested.
  await page.getByTestId('nav-ustaad').click();
  await answer(page, 'No');
  await expectReply(page, /^Rohan ka sawaal: IFB microwave mein current lag raha hai\. wire check ho chuka hai\.$/);
  await expect(page.getByTestId('question-web').last()).toContainText('Toh stirrer motor dekho');
});

test('it worked: the job is saved by itself; its fix is a trial, not sent to the Ustaad', async ({ page }) => {
  await internet(page, [{ text: MICA, sources: SOURCES }]);
  await open(page);
  await say(page, SHOCK);
  await expect(page.getByTestId('web-card')).toHaveCount(1);
  await answer(page, 'Kaam ban gaya');
  // "It worked" is the confirmation: it asks what fixed it, then saves the job by itself.
  await expectReply(page, 'Badhiya! Kis cheez se kaam bana? Record mein wahi likhunga.');
  await say(page, 'wire badli, 250 rupaye');
  await expectReply(page, 'Record mein daal diya, ₹250 ke saath. Bill tayyar hai.');
  // Worked on one job: trusted after one more, and nothing waits for the Ustaad.
  await expect(page.getByTestId('job-done-card')).toContainText('Ek job par kaam kiya');
  await expect(page.getByTestId('job-done-card')).not.toContainText('Approval baaki');
});

test('nothing found, or the search fails: it says so and goes to the standard line', async ({ page }) => {
  await internet(page, [{ status: 'not_found', text: 'Kuch pakka nahi mila' }, 'fail']);
  await open(page);
  await say(page, SHOCK);
  await expectReply(page, NO_RECORD);
  await expect(replies(page).nth(-2)).toHaveText('Iska pakka jawab nahi mila.');
  await expect(page.getByTestId('web-card')).toHaveCount(0);
  await answer(page, 'No');

  await say(page, 'Samsung fridge mein current lag raha hai');
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');
  // Why it failed, in plain words.
  await expect(replies(page).nth(-2)).toHaveText('Internet search nahi ho paya: server se search sites tak pahunch nahi hui.');
});

test('"theek hai" while it searches does not cancel the search', async ({ page }) => {
  const sent = await internet(page, [{ text: MICA, sources: SOURCES }]);
  await open(page);
  await say(page, SHOCK);
  await expectReply(page, SEARCHING);
  await say(page, 'theek hai');
  await expect(replies(page).filter({ hasText: 'Abhi dekh raha hoon. Ek pal ruko.' })).toHaveCount(1);
  // The answer still arrives, and only one search was made.
  await expect(page.getByTestId('web-card')).toBeVisible();
  await expectReply(page, /Current aksar earthing na hone se lagta hai\./);
  expect(sent).toHaveLength(1);
});

test('a reload while it searches: the search is asked again by itself', async ({ page }) => {
  // The first request is never answered in time: the page is reloaded while it is out.
  const sent = await internet(page, [{ text: 'never seen' }, { text: MICA, sources: SOURCES }]);
  await open(page);
  await say(page, SHOCK);
  await expectReply(page, SEARCHING);
  // The demo starts again from the landing page; back in, the search is asked again by itself.
  await page.reload();
  await login(page, 'u_rohan');
  await expect(page.getByTestId('web-card')).toBeVisible();
  await expectReply(page, /Current aksar earthing na hone se lagta hai\./);
  expect(sent).toHaveLength(2);
});

test('an answer that comes back while he is on Records is spoken when he returns, warning first', async ({ page }) => {
  await captureSpeech(page);
  await internet(page, [{ text: MICA, sources: SOURCES }]);
  await open(page);
  await say(page, SHOCK);
  await expectReply(page, SEARCHING);
  await page.getByTestId('nav-records').click();
  // Long enough for the answer to have come back while he is elsewhere.
  await page.waitForTimeout(900);
  // (Replies are spoken in Devanagari to the Hindi voice.)
  expect((await spokenLines(page)).map((line) => line.text).join(' ')).not.toMatch(/अर्थिंग|earthing/i);
  await page.getByTestId('nav-technician').click();
  await expect(page.getByTestId('web-card')).toBeVisible();
  await expect
    .poll(async () => (await spokenLines(page)).map((line) => line.text).join(' '))
    .toMatch(/प्लग निकालो, कैपेसिटर डिस्चार्ज करो। .*(अर्थिंग|earthing)/i);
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
  await say(page, SHOCK);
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
  await say(page, SHOCK);
  await expectReply(page, NO_RECORD);
  expect(sent).toHaveLength(0);
});

test('machine said, fault not clear: a guess first, then the internet, then the Ustaad after three answers', async ({ page }) => {
  const sent = await internet(page, [
    { text: 'Microwave mein aksar HV fuse ya door switch kharab hota hai. Pehle door switch ki continuity dekho', sources: SOURCES },
    { text: 'Toh HV fuse dekho, capacitor discharge karke' },
    { text: 'Toh door switch ka wire dekho' },
  ]);
  await open(page);
  await say(page, 'microwave kharab hai');
  await expectReply(page, 'Display band hai, ya light chalu hai par garam nahi ho raha?');
  // Naming the machine again is not "could not tell the machine": a guess, to confirm.
  await say(page, 'microwave mein dikkat hai');
  await expectReply(page, /^Microwave samajh gaya, par dikkat pakki nahi samjhi\. Mera andaaza: garam nahi ho raha/);
  await answer(page, 'No');
  // Asked twice: it looks it up with what it has, and answers with its sources.
  await expect(page.getByTestId('web-card')).toHaveCount(1);
  expect(sent[0]).toMatchObject({ machine: 'microwave', fault: 'not clear (see his words)' });
  await expect(page.getByTestId('web-card').getByTestId('web-source').first()).toHaveAttribute('href', /^https:\/\//);
  // Answers that do not help: the internet again, and after the third, the Ustaad, without any count said.
  await answer(page, 'Nahi bana');
  await expectReply(page, /HV fuse dekho/);
  await answer(page, 'Nahi bana');
  await expectReply(page, /door switch ka wire dekho/);
  await answer(page, 'Nahi bana');
  await expectReply(page, NO_RECORD);
});

test('a fault the guide covers: its checks at once, and the internet answer added below them with its sources', async ({ page }) => {
  const sent = await internet(page, [{ text: 'Sparking aksar jali hui mica sheet se hoti hai', sources: SOURCES }]);
  await open(page);
  await say(page, 'IFB microwave mein sparking');
  await expect(page.getByTestId('guide-card').last()).toBeVisible();
  await expect(replies(page).filter({ hasText: 'Internet par bhi dhoondh raha hoon; jo milega, neeche source ke saath aayega.' })).toHaveCount(1);
  await expectReply(page, 'Sparking aksar jali hui mica sheet se hoti hai. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.');
  const card = page.getByTestId('web-card').last();
  await expect(card).toContainText('shop ka pakka record nahi');
  await expect(card.getByTestId('web-source')).toHaveCount(2);
  expect(sent).toHaveLength(1);
  // The guide carries on: "Nahi bana" moves to its question, not another search.
  await answer(page, 'Nahi bana');
  await expect(replies(page).last()).toContainText('?');
  expect(sent).toHaveLength(1);
});
