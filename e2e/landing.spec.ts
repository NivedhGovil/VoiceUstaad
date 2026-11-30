import { expect, test } from '@playwright/test';

/**
 * The landing page: what the app is, the two ways in (start free, watch the
 * demo), a real reply from the demo shop, and nothing that scrolls sideways.
 */

test('the landing page says what the app is and offers setup, the demo and the free plan', async ({ page }) => {
  await page.goto('./');
  const lp = page.getByTestId('welcome');
  // The name is the main heading; the promise sits under it.
  await expect(lp.getByRole('heading', { level: 1 })).toHaveText('Voice Ustaad');
  await expect(lp.locator('.lp__tagline')).toHaveText('Shop ka sabse senior Ustaad, har technician ki jeb mein.');
  await expect(page.getByTestId('lp-free')).toContainText('free');
  // The example reply is the engine's own answer on the demo shop, not a picture of one.
  await expect(page.getByTestId('lp-demo-reply')).toContainText('LG ke aise 11 mein se 9 mein HV diode kharab nikla');
  await expect(page.getByTestId('lp-price')).toContainText('₹0');
  // Where things are, folded into one question.
  await page.getByTestId('lp-map').locator('summary').click();
  await expect(page.getByTestId('lp-map')).toContainText('Records');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the page follows the chosen language, the example reply included', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-lang').selectOption('kn');
  // The name in Kannada script (never translated), and the promise in Kannada.
  await expect(page.getByTestId('welcome').getByRole('heading', { level: 1 })).toHaveText('ವಾಯ್ಸ್ ಉಸ್ತಾದ್');
  await expect(page.getByTestId('welcome').locator('.lp__tagline')).toHaveText('ಅಂಗಡಿಯ ಅತ್ಯಂತ ಹಿರಿಯ ಉಸ್ತಾದ್, ಪ್ರತಿಯೊಬ್ಬ ಟೆಕ್ನೀಷಿಯನ್ ಜೇಬಿನಲ್ಲಿ.');
  await expect(page.getByTestId('lp-demo-reply')).toContainText(/[ಀ-೿]/);
  await page.getByTestId('welcome-lang').selectOption('en');
  await expect(page.getByTestId('lp-demo-reply')).toContainText('In 9 of 11 LG jobs like this, the HV diode was faulty');
});

test('"Watch the demo" opens the demo shop and starts the guided story', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-watch').click();
  await expect(page.getByTestId('story')).toHaveAttribute('data-act', 'ask');
  await expect(page.getByTestId('screen-technician')).toBeVisible();
});

test('"Start free" opens shop setup', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('welcome-setup').click();
  await expect(page.getByTestId('welcome')).toHaveCount(0);
  await expect(page.getByTestId('ob-step-1')).toBeVisible();
});

test('a new shop does not start from zero: the built-in library, counted from the app', async ({ page }) => {
  await page.goto('./');
  const lib = page.getByTestId('lp-library');
  await expect(lib.getByRole('heading', { level: 2 })).toHaveText('Aap zero se shuru nahi karte');
  for (const id of ['machines', 'parts', 'brands', 'faults', 'codes', 'steps']) {
    expect(Number(await lib.getByTestId(`lp-lib-${id}`).locator('strong').innerText())).toBeGreaterThan(9);
  }
  await expect(lib.getByTestId('lp-lib-langs').locator('strong')).toHaveText('6');
  // Every machine and brand, grouped as a household thinks of them; "All" shows the whole field.
  await lib.getByTestId('lp-field-tab-all').click();
  await expect(lib.getByTestId('lp-lib-chips')).toContainText('Microwave');
  await expect(lib.locator('.field__machines li')).toHaveCount(Number(await lib.getByTestId('lp-lib-machines').locator('strong').innerText()));
  await expect(lib.locator('.field__brands li')).toHaveCount(Number(await lib.getByTestId('lp-lib-brands').locator('strong').innerText()));
  await lib.getByTestId('lp-field-tab-water').click();
  await expect(lib.locator('.field__group')).toHaveCount(1);
  await expect(lib.getByTestId('lp-field-water')).toContainText('Kent');
  // It says what the numbers are, and what they are not.
  await expect(lib).toContainText('Ye customers ya repairs ki ginti nahi hai.');
});

test('the demo shop stories are labelled as examples, drawn not photographed, and in the chosen language', async ({ page }) => {
  await page.goto('./');
  const stories = page.getByTestId('lp-stories');
  await expect(stories.getByTestId('lp-story-tag')).toHaveCount(7);
  await expect(stories.getByTestId('lp-story-tag').first()).toHaveText('Demo shop ka udaharan');
  await expect(page.getByTestId('lp-story-shah')).toContainText('Hema Shah');
  await expect(page.getByTestId('lp-story-barot')).toContainText('Meena Barot');
  await expect(page.getByTestId('lp-story-makwana')).toContainText('Harish Makwana');
  await expect(page.getByTestId('lp-story-vaghela')).toContainText('Sunita Vaghela');
  // Four customers and the team, each in its own swipe-through row.
  await expect(page.getByTestId('lp-customers').locator('.carousel__slide')).toHaveCount(4);
  await expect(page.getByTestId('lp-team').locator('.carousel__slide')).toHaveCount(3);
  await expect(stories).toContainText('demo shop ke kaalpanik log hain, asli log nahi');
  // A portrait, when there is one, is captioned as an AI image of a fictional person.
  // No "AI-generated image" captions on the pictures.
  await expect(stories.getByTestId('lp-story-ai')).toHaveCount(0);
  await expect(page.getByTestId('lp-story-ramesh')).toContainText('Rameshbhai');
  await page.getByTestId('welcome-lang').selectOption('gu');
  await expect(page.getByTestId('lp-story-rohan').locator('blockquote')).toContainText('મશીન પાસે ઊભા ઊભા બોલી દઉં છું');
  await expect(stories.getByTestId('lp-story-tag').first()).toHaveText('ડેમો દુકાનનું ઉદાહરણ');
});

test('real stories: none are made up, and without a review key the form says it is off', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('lp-real-story')).toHaveCount(0);
  await expect(page.getByTestId('lp-real-empty')).toHaveCount(0);
  await page.getByTestId('lp-share').locator('summary').click();
  await expect(page.getByTestId('lp-share-off')).toContainText('review key');
  await expect(page.getByTestId('lp-share-name')).toHaveCount(0);
});

test.describe('with stories switched on', () => {
  const SERVER = process.env.E2E_WHATSAPP_URL ?? 'http://localhost:4179';
  const KEY = 'e2e-review-key-not-real';
  test.skip(!!process.env.E2E_BASE_URL && !process.env.E2E_WHATSAPP_URL, 'needs the copy of the app started with a review key');
  test.use({ baseURL: `${SERVER}/` });

  test('a story is sent, waits for review, and appears only once approved', async ({ page, request }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-real-empty')).toHaveText('Abhi tak koi anubhav nahi aaya. App use kiya hai? Sabse pehle aap likhiye.');
    await page.getByTestId('lp-share').locator('summary').click();
    await page.getByTestId('lp-share-name').fill('Sanjay');
    await page.getByTestId('lp-share-city').fill('Pune');
    await page.getByTestId('lp-share-role').selectOption('ustaad');
    await page.getByTestId('lp-share-quote').fill('Ek baar jawab diya, sab technician ko mil gaya.');
    // Nothing goes without consent.
    await expect(page.getByTestId('lp-share-send')).toBeDisabled();
    await page.getByTestId('lp-share-consent').check();
    await page.getByTestId('lp-share-send').click();
    await expect(page.getByTestId('lp-share-sent')).toHaveText('Shukriya! Review ke baad ye yahan dikhega.');

    // Not shown yet.
    expect((await (await request.get(`${SERVER}/api/stories`)).json()).stories).toEqual([]);
    // The reviewer needs the key.
    expect((await request.get(`${SERVER}/api/stories/review`)).status()).toBe(403);
    const waiting = (await (await request.get(`${SERVER}/api/stories/review`, { headers: { 'X-Review-Key': KEY } })).json()).stories;
    const mine = waiting.find((s: { name: string }) => s.name === 'Sanjay');
    expect(mine).toMatchObject({ city: 'Pune', role: 'ustaad', lang: 'hinglish', status: 'pending' });
    const decided = await request.post(`${SERVER}/api/stories/review`, { headers: { 'X-Review-Key': KEY }, data: { id: mine.id, decision: 'approve' } });
    expect(decided.status()).toBe(200);

    await page.reload();
    const shown = page.getByTestId('lp-real-story').filter({ hasText: 'Sanjay' });
    await expect(shown).toContainText('Ek baar jawab diya, sab technician ko mil gaya.');
    await expect(shown).toContainText('Ustaad (senior technician) · Pune');
  });
});

test('what the app does, how to start and who gains are swipe-through carousels with photos', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('lp-what-cards').locator('.carousel__slide')).toHaveCount(6);
  await expect(page.getByTestId('lp-steps-cards').locator('.carousel__slide')).toHaveCount(3);
  await expect(page.getByTestId('calls-gains').locator('.carousel__slide')).toHaveCount(4);
  // The customer's side of trust, said plainly, with no claims or figures.
  await expect(page.getByTestId('calls-gains')).toContainText('Customer ko sab saaf');
  await expect(page.getByTestId('calls-gains')).toContainText('Ghar ki machine jaldi chalu');
  // The arrow moves the row on.
  const track = page.getByTestId('lp-what-cards').locator('.carousel__track');
  await page.getByTestId('lp-what-cards').locator('.carousel__arrow').last().click();
  await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

test('real replies for seven machines, and what the app makes from a finished job, worked out by the app itself', async ({ page }) => {
  await page.goto('./');
  const replies = page.getByTestId('lp-replies-cards');
  await expect(replies.locator('.carousel__slide')).toHaveCount(7);
  for (const machine of ['microwave', 'ac', 'fridge', 'washing_machine', 'ro', 'fan', 'tv']) {
    await expect(page.getByTestId(`lp-reply-${machine}`).locator('.replycard__reply')).not.toBeEmpty();
  }
  const inside = page.getByTestId('lp-inside-cards');
  await expect(inside.locator('.carousel__slide')).toHaveCount(3);
  // The bill is ready to send; nothing claims it was sent.
  await expect(page.getByTestId('lp-inside-bill')).toContainText('WhatsApp');
  await expect(page.getByTestId('lp-inside-bill')).not.toContainText(/bhej diya|sent to/i);
  await expect(page.getByTestId('lp-inside-map').locator('li')).not.toHaveCount(0);
});

test('the page ends with opening a shop by its key, then how to contact us', async ({ page }) => {
  await page.goto('./');
  const contact = page.getByTestId('lp-contact');
  await expect(contact).toContainText('202 Gods Gift, Alkapuri, Vadodara, Gujarat 390007, India');
  await expect(page.getByTestId('lp-contact-email')).toHaveAttribute('href', 'mailto:nivedhgovil@gmail.com');
  // The key box (when server storage is on) comes after everything but the contact.
  const order = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'));
    return { key: ids.indexOf('lp-key'), founders: ids.indexOf('lp-founders'), contact: ids.indexOf('lp-contact') };
  });
  if (order.key >= 0) {
    expect(order.key).toBeGreaterThan(order.founders);
    expect(order.key).toBeLessThan(order.contact);
  }
});

test('the name is Voice Ustaad in every language, written in that script, and never translated', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('translate', 'no');
  const want = { hi: 'वॉइस उस्ताद', gu: 'વૉઇસ ઉસ્તાદ', mr: 'व्हॉइस उस्ताद', kn: 'ವಾಯ್ಸ್ ಉಸ್ತಾದ್', en: 'Voice Ustaad' } as const;
  for (const [lang, name] of Object.entries(want)) {
    await page.getByTestId('welcome-lang').selectOption(lang);
    await expect(page.locator('.lp__brand strong')).toHaveText(name);
    await expect(page.getByTestId('welcome')).not.toContainText(/master|मास्टर|માસ્ટર|ಮಾಸ್ಟರ್/i);
  }
});

test('the idea in thirty seconds, with faces, and every part of the page one tap away', async ({ page }) => {
  await page.goto('./');
  const how = page.getByTestId('lp-how');
  await expect(how.getByRole('heading', { level: 2 })).toHaveText('Teen kadam. Bas itna.');
  await expect(how.locator('.how30__step')).toHaveCount(3);
  await expect(how.locator('.how30__step img')).toHaveCount(3);
  await expect(page.getByTestId('lp-how-1')).toContainText('Technician bolta hai');
  // The jump buttons take the reader straight to each part.
  const jumps = page.getByTestId('lp-jump').getByRole('button');
  await expect(jumps).toHaveCount(6);
  await page.getByTestId('lp-jump-lp-price').click();
  await expect(page.getByTestId('lp-price')).toBeInViewport();
});

test('customer stories come from different cities in Gujarat', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('lp-story-shah')).toContainText('Ahmedabad');
  await expect(page.getByTestId('lp-story-makwana')).toContainText('Rajkot');
  await expect(page.getByTestId('lp-story-barot')).toContainText('Vadodara');
  await expect(page.getByTestId('lp-story-vaghela')).toContainText('Surat');
});

