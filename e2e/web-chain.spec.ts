import { expect, test } from '@playwright/test';
import { answer, expectReply, login, openMenu, replies, say } from './helpers';

/**
 * Internet answers, the whole chain. Nothing is scripted in the browser here:
 * the real page talks to the app's real server, which calls out through the
 * official Anthropic SDK. Only the last hop is replaced, by a stand-in for the
 * Anthropic API that speaks the same protocol (e2e/fake-anthropic.mjs),
 * because the real one needs a paid key.
 */

const KEYED = process.env.E2E_KEYED_URL ?? 'http://localhost:4174';
const API = process.env.E2E_FAKE_API_URL ?? 'http://127.0.0.1:4175';

test.skip(!!process.env.E2E_BASE_URL && !process.env.E2E_KEYED_URL, 'needs a copy of the app started with a key and the stand-in API');
test.use({ baseURL: `${KEYED}/` });
// The stand-in keeps one list of what it was sent, so these tests take turns.
test.describe.configure({ mode: 'serial' });

const SEARCHING = 'Ek pal, dekh raha hoon.';
// A fault the guide has no entry for, so the internet is asked on its own and talked through. (The
// stand-in API's answers are fixed text; what matters here is the chain, not what they say.)
const FAULT = 'IFB microwave mein current lag raha hai';
const FIRST =
  'IFB microwave, current lag raha hai. Plug nikaalo, capacitor discharge karo. Sparking aksar jali hui mica sheet se hoti hai. Pehle andar jama khana saaf karo, phir mica sheet par jalne ka nishaan dekho. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.';

type Sent = { hasKey: boolean; beta: string; body: { model: string; system: string; messages: Array<{ role: string; content: unknown }>; tools: Array<Record<string, unknown>>; fallbacks?: string } };
const seen = async (): Promise<Sent[]> => (await (await fetch(`${API}/__seen`)).json()) as Sent[];

test.beforeEach(async () => {
  await fetch(`${API}/__reset`, { method: 'POST' });
});

test('a real lookup: the page asks its own server, the server asks the API, and the answer comes back marked and sourced', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  // The page was told the feature is on, and nothing more.
  const config = await (await page.request.get('./config.js')).text();
  expect(config).toMatch(/^window\.__VU_CONFIG__ = \{"assist":true,"photos":true(,"storage":true)?\};\n$/);
  await openMenu(page, 'voice');
  await expect(page.getByTestId('web-status')).toContainText('Chalu hai');
  await page.keyboard.press('Escape');

  await say(page, FAULT);
  await expect(replies(page).filter({ hasText: SEARCHING })).toHaveCount(1);
  await expectReply(page, FIRST);
  const card = page.getByTestId('web-card').last();
  await expect(card).toContainText('Internet se');
  // The cited page first, then the other page the search returned.
  await expect(card.getByTestId('web-source')).toHaveText([/Why a microwave arcs/, /IFB support: sparking inside the oven/]);
  await expect(card.getByTestId('web-source').first()).toHaveAttribute('href', 'https://repair.example.org/microwave/arcing');

  // What went over the wire for it.
  const [first] = await seen();
  expect(first.hasKey).toBe(true);
  expect(first.beta).toContain('server-side-fallback-2026-07-01');
  expect(first.body).toMatchObject({
    model: 'claude-opus-5-5',
    fallbacks: 'default',
    // Search, then open the most useful pages and read them.
    tools: [
      { type: 'web_search_20260209', name: 'web_search', max_uses: 3 },
      { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 2, citations: { enabled: true } },
    ],
    messages: [{ role: 'user', content: 'Machine: IFB microwave\nFault: giving an electric shock\nIn his words: "IFB microwave mein current lag raha hai"' }],
  });
  // The model is told which warning the app has already spoken, in English like the rest of what it is asked.
  expect(first.body.system).toContain('The app speaks this warning before your reply: "Unplug it and discharge the capacitor."');

  // A back-and-forth: what he found goes back with the conversation so far.
  await say(page, 'mica sheet theek hai, ab kya dekhun');
  await expectReply(
    page,
    'Toh waveguide ke aas-paas jala hua paint dekho. Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.',
  );
  // The second answer comes with the page it was found on in that turn.
  await expect(page.getByTestId('web-card').last().getByTestId('web-source')).toHaveText([/Waveguide damage in a microwave oven/]);
  const second = (await seen())[1];
  expect(second.body.messages.map((message) => message.role)).toEqual(['user', 'assistant', 'user']);
  expect(second.body.messages[0].content).toContain('Already checked and found fine: mica sheet');
  expect(second.body.messages[2].content).toBe('mica sheet theek hai, ab kya dekhun');

  // It still does not work: a third search, then the brief's own line; nothing is sent until "yes".
  await answer(page, 'Nahi bana');
  await expect(page.getByTestId('web-card')).toHaveCount(3);
  await answer(page, 'Nahi bana');
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?');
  await answer(page, 'Yes');
  await expectReply(page, 'Bhej diya. Jawab aane tak part mat badlo.');
  expect(await seen()).toHaveLength(3);
});

test('nothing about the customer or the shop goes with a lookup', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  // Rohan has an open job for a named customer; a job is logged first, so there is plenty that must not travel.
  await say(page, 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
  await expectReply(page, 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?');
  await answer(page, 'Yes');
  await expectReply(page, 'Ho gaya. Bill tayyar hai.');

  await say(page, 'Whirlpool fridge mein current lag raha hai');
  // The stand-in finds nothing for this one, so the standard line follows, naming the fridge Ustaad.
  await expect(replies(page).filter({ hasText: 'Iska pakka jawab nahi mila.' })).toHaveCount(1);
  await expectReply(page, 'Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?');

  const sent = JSON.stringify((await seen()).map((request) => request.body));
  expect(sent).toContain('Machine: Whirlpool fridge');
  for (const secret of ['Shah', 'Vasna', 'Rohan', 'Mukesh', 'Ramesh', '350', 'upi', 'phone', 'e2e-test-key']) expect(sent, secret).not.toContain(secret);
});

test('a name and a phone number said in the question itself are taken out before it leaves', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  await say(page, 'Sharma ji ke IFB microwave mein current lag raha hai, unka number 9825012345 hai');
  await expect(page.getByTestId('web-card').first()).toBeVisible();
  await say(page, 'mica sheet theek hai, Sharma ji bol rahe hain 9825012345 par call karo');
  await expect(page.getByTestId('web-card')).toHaveCount(2);

  const requests = await seen();
  expect(requests).toHaveLength(2);
  const sent = JSON.stringify(requests.map((request) => request.body));
  expect(sent).toContain('IFB microwave mein current lag raha hai');
  expect(sent).toContain('mica sheet theek hai');
  for (const secret of ['Sharma', '9825012345']) expect(sent, secret).not.toContain(secret);
});
