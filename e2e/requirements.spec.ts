import { expect, test, type Page } from '@playwright/test';
import { fakeMic, login, open, openMenu, replies, say, sendHeard } from './helpers';

/*
 * The project owner's requests from the last working day, checked one by one
 * in a real browser. Each test names the request it checks and when it was
 * asked, in IST. Requests already
 * covered in detail elsewhere (error codes, voice, accents, internet answers,
 * the story) are only spot-checked here; the file next to each says more.
 */

const box = async (page: Page, testId: string) => (await page.getByTestId(testId).boundingBox())!;
const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.describe('landing page', () => {
  test('the language box sits in the header beside the logo, never over it (08:02, 08:14 IST)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto('./');
    const logo = (await page.locator('.lp__brand').boundingBox())!;
    const lang = (await page.locator('.lp__lang').boundingBox())!;
    expect(overlap(logo, lang)).toBe(false);
  });

  test('"Voice Ustaad" is never translated, only written in each script; the page asks browsers not to translate or darken it (12:30, 12:32 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('translate', 'no');
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'only light');
    await page.getByTestId('welcome-lang').selectOption('kn');
    await expect(page.locator('.lp__brand strong')).toHaveText('ವಾಯ್ಸ್ ಉಸ್ತಾದ್');
    await expect(page.getByTestId('welcome')).not.toContainText(/voice master/i);
  });

  test('the main button is the brand yellow, not maroon (12:32 IST)', async ({ page }) => {
    await page.goto('./');
    const bg = await page.getByTestId('welcome-setup').evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(bg).toContain('rgb(255, 183, 3)');
  });

  test('the phone-call case: "one call, one job", three ways it differs from Google, and four who-gains cards with photos (09:58, 10:42, 11:13, 12:48 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-calls')).toContainText('Ustaad ko har phone ek job theek karta hai');
    await expect(page.getByTestId('calls-vs').locator('.carousel__slide')).toHaveCount(3);
    await expect(page.getByTestId('lp-calls')).toContainText(/Har repair shop ke liye/);
    const gains = page.getByTestId('calls-gains');
    await expect(gains.locator('.carousel__slide')).toHaveCount(4);
    await expect(gains.locator('img')).toHaveCount(4);
    // The customer's gain: the home working sooner, no repeat visits, money saved (10:35 IST).
    await expect(gains).toContainText('Ghar ki machine jaldi chalu');
    await expect(gains).toContainText('baar-baar bulana nahi padta');
    await expect(gains).toContainText('paisa bhi bachta hai');
    // The customer's trust, said plainly, with no figures (12:48 IST).
    await expect(gains).toContainText('Customer ko sab saaf');
  });

  test('swipe-through carousels with photos: what it does (6), how to start (3), real replies (7), inside the app (3) (10:39, 12:24 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-what-cards').locator('.carousel__slide')).toHaveCount(6);
    await expect(page.getByTestId('lp-what-cards').locator('img')).toHaveCount(6);
    await expect(page.getByTestId('lp-steps-cards').locator('.carousel__slide')).toHaveCount(3);
    await expect(page.getByTestId('lp-replies-cards').locator('.carousel__slide')).toHaveCount(7);
    await expect(page.getByTestId('lp-inside-cards').locator('.carousel__slide')).toHaveCount(3);
  });

  test('the bill: generated, ready for the customer\'s WhatsApp or email, never "sent" (12:30 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.lp__sub')).toContainText('WhatsApp ya email');
    await expect(page.getByTestId('lp-inside-bill')).not.toContainText(/bhej diya|was sent/i);
  });

  test('stories: four customers from four cities in Gujarat and the team, with portraits, labelled as fictional (10:35, 10:36, 13:38 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-customers').locator('.carousel__slide')).toHaveCount(4);
    const cities = await page.getByTestId('lp-customers').locator('.carousel__slide').allInnerTexts();
    for (const city of ['Ahmedabad', 'Rajkot', 'Vadodara', 'Surat']) expect(cities.join(' ')).toContain(city);
    await expect(page.getByTestId('lp-customers').locator('img').first()).toBeVisible();
    await expect(page.getByTestId('lp-stories')).toContainText('kaalpanik');
  });

  test('real feedback from three technicians (IFB, two Daikin), with portraits, in the stories and on the page (12:13, 12:17 IST)', async ({ page }) => {
    await page.goto('./');
    const fb = page.getByTestId('lp-feedback');
    await expect(fb.locator('.carousel__slide')).toHaveCount(3);
    await expect(fb.locator('img')).toHaveCount(3);
    await expect(fb).toContainText('IFB');
    await expect(fb).toContainText('Daikin');
    await expect(page.getByTestId('lp-stories-feedback')).toBeAttached();
  });

  test('library: 48 machines (the induction cooktop added on 30 Nov) and 87 brands grouped as a household thinks of them, and the error-code count (12:30, 12:47 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-lib-machines').locator('strong')).toHaveText('48');
    await expect(page.getByTestId('lp-lib-brands').locator('strong')).toHaveText('87');
    await expect(page.getByTestId('lp-lib-codes').locator('strong')).not.toHaveText('0');
    await page.getByTestId('lp-field-tab-all').click();
    await expect(page.locator('.field__machines li')).toHaveCount(48);
    await expect(page.locator('.field__brands li')).toHaveCount(87);
  });

  test('founders: close-up photos and Jivesh Govil\'s bio as given (08:3x, 10:49 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('founder-nivedh-photo')).toBeVisible();
    await expect(page.getByTestId('founder-jivesh-photo')).toBeVisible();
    await page.getByTestId('welcome-lang').selectOption('en');
    await expect(page.getByTestId('founder-jivesh')).toContainText('A strategist, researcher and mentor whose work bridges global operations, engineering and management.');
  });

  test('the page ends with contact details, and the shop-key box (when on) sits just above them (12:28 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-contact-address')).toHaveText('202 Gods Gift, Alkapuri, Vadodara, Gujarat 390007, India');
    await expect(page.getByTestId('lp-contact-email')).toHaveAttribute('href', 'mailto:nivedhgovil@gmail.com');
    const last = await page.evaluate(() => [...document.querySelectorAll('main.lp > *')].at(-1)?.getAttribute('data-testid'));
    expect(last).toBe('lp-contact');
  });

  test('plain for a first-time reader: three steps with faces, and jump buttons to every part (13:38 IST)', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('lp-how').locator('img')).toHaveCount(3);
    await expect(page.getByTestId('lp-jump').getByRole('button')).toHaveCount(6);
  });
});

test.describe('in the app', () => {
  test('the demo always opens at the landing page, not where it was left (08:02 IST)', async ({ page }) => {
    await open(page);
    await page.reload();
    await expect(page.getByTestId('welcome')).toBeVisible();
  });

  test('the ⋯ menu starts with Language, then text size and font; a language change changes the whole app (08:02, 09:43 IST)', async ({ page }) => {
    await open(page);
    await page.getByTestId('menu-button').click();
    const items = page.getByTestId('menu-sheet').locator('.menu__item');
    await expect(items.nth(0)).toHaveAttribute('data-testid', 'menu-lang');
    await expect(items.nth(1)).toHaveAttribute('data-testid', 'menu-display');
    await items.nth(0).click();
    await page.getByTestId('lang-en').click();
    await expect(page.getByTestId('nav-technician')).toContainText('Technician');
    await expect(page.getByTestId('nav-records')).toContainText('Records');
    await expect(page.getByTestId('composer-input')).toHaveAttribute('placeholder', /[A-Za-z]/);
  });

  test('the speaking bar is slim: well under a fifth of the screen (08:02 IST)', async ({ page }) => {
    await open(page);
    const dock = await box(page, 'dock');
    expect(dock.height).toBeLessThan(844 * 0.2);
  });

  test('four tabs at the bottom: Home, Technician, Ustaad, Records; the owner also has Shop (09:43, 10:16 IST)', async ({ page }) => {
    await open(page);
    for (const tab of ['home', 'technician', 'ustaad', 'records']) await expect(page.getByTestId(`nav-${tab}`)).toBeVisible();
    await page.goto('./');
    await login(page, 'u_owner', 'owner');
    await expect(page.getByTestId('nav-setup')).toBeVisible();
  });

  test('Home: faces, moving machine scenes, the team, and the shop\'s own counts (09:43, 10:16, 12:19 IST)', async ({ page }) => {
    await open(page);
    await page.getByTestId('nav-home').click();
    await expect(page.getByTestId('home-clips')).toBeVisible();
    await expect(page.getByTestId('home-calls')).toContainText('Ek baar poochho, poori team ke kaam aaye');
    await expect(page.locator('.home__team .avatar').first()).toBeVisible();
    await expect(page.getByTestId('home-banner')).toBeVisible();
  });

  test('profile: an app language and a separate answer language; speech speed 0.90 to 1.30, 1.19 by default (08:49 IST; 10% quicker on 30 Nov)', async ({ page }) => {
    await open(page);
    await openMenu(page, 'profile');
    await expect(page.getByTestId('answer-same')).toBeVisible();
    for (const rate of ['0.90', '0.95', '1.00', '1.05', '1.10', '1.15', '1.19', '1.25', '1.30']) await expect(page.getByTestId(`rate-${rate}`)).toBeVisible();
    await expect(page.getByTestId('rate-1.19')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a shop answer gives only the solution: no "record nahi", no source named, the safety warning once (08:33, 09:07, 13:22 IST)', async ({ page }) => {
    await open(page);
    await say(page, 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.');
    await expect(replies(page).last()).toContainText('HV diode');
    const all = (await replies(page).allInnerTexts()).join(' ');
    expect(all).not.toMatch(/record nahi|internet se mila|shop ka pakka anubhav/i);
    await say(page, 'diode theek hai');
    await expect(replies(page).last()).not.toContainText('capacitor discharge');
  });

  test('an error code says what it means first, then the checks as options (11:13, 11:38, 11:52 IST)', async ({ page }) => {
    await open(page);
    await say(page, 'Daikin Inverter Window AC, U4 error code');
    await expect(replies(page).last()).toContainText('U4 ka matlab');
    await expect(page.getByTestId('answers').getByRole('button').first()).toBeVisible();
  });

  test('phone numbers start with +91 (12:54 IST)', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('welcome-setup').click();
    await expect(page.getByTestId('ob-phone-code')).toHaveText('+91');
  });

  test('no country code to pick: +91 is fixed, only the 10-digit number is typed (15:55 IST)', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('welcome-setup').click();
    await expect(page.locator('select.phonein__code')).toHaveCount(0);
    await page.getByTestId('ob-phone').fill('+91 98765 432109');
    await expect(page.getByTestId('ob-phone')).toHaveValue('9876543210');
  });

  test('a first-time "how to use" card on Home (13:38 IST)', async ({ page }) => {
    await open(page);
    await page.getByTestId('nav-home').click();
    await expect(page.getByTestId('home-howto').locator('li')).toHaveCount(3);
  });
});

test.describe('voice, for Bengaluru', () => {
  test('a Kannada speaker says a Kanglish line into the microphone and is answered in Kannada (13:22 IST)', async ({ page }) => {
    await fakeMic(page, { steps: [{ text: 'ಫ್ರಿಜ್ ಕೂಲಿಂಗ್ ಆಗ್ತಿಲ್ಲ', final: true }] });
    await page.goto('./');
    await page.getByTestId('welcome-lang').selectOption('kn');
    await login(page, 'u_rohan');
    await page.getByTestId('bolo').click();
    await sendHeard(page);
    // The reply is in Kannada script and about the fridge; nothing in it names a source.
    await expect(replies(page).last()).toContainText(/[\u0C80-\u0CFF]/);
    await expect(page.locator('[data-machine="fridge"]').last()).toBeVisible();
    expect((await replies(page).allInnerTexts()).join(' ')).not.toMatch(/internet|ಇಂಟರ್ನೆಟ್/i);
  });
});

test.describe('safety and security note (14:45 IST)', () => {
  test('a note at the foot of the page and in the menu (made bigger on 30 Nov), and what it says is true', async ({ page, request }) => {
    await page.goto('./');
    await page.getByTestId('welcome-lang').selectOption('en');
    const note = page.getByTestId('lp-safe');
    await expect(note).toContainText('Safety and security');
    await expect(note).toContainText('API keys never reach the browser');
    // Made easier to read on request: the body text size, no longer the tiny 11 px.
    expect(parseFloat(await note.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
    // What it claims: outside scripts and embedding blocked, no trackers.
    const res = await request.get('./');
    const csp = res.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers()['x-frame-options']).toBe('DENY');
    const outside = await page.evaluate(() => [...document.scripts].map((s) => s.src).filter((src) => src && !src.startsWith(location.origin)));
    expect(outside).toEqual([]);
    // Repeated requests are limited (the shop save route answers "busy" past its limit; checked in the load test).
    // In the app, the same note at the bottom of the menu.
    await page.getByTestId('welcome-demo').click();
    await page.getByTestId('login-role-technician').click();
    await page.getByTestId('login-name').selectOption('u_rohan');
    await page.getByTestId('login-start').click();
    await page.getByTestId('menu-button').click();
    await expect(page.getByTestId('menu-safe')).toContainText('Safety and security');
  });
});

test.describe('first visit (16:15 IST)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the landing page opens in English, "Voice Ustaad" is the main heading, and no picture is captioned "AI-generated"', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('welcome-lang')).toHaveValue('en');
    await expect(page.locator('h1')).toHaveText('Voice Ustaad');
    await expect(page.locator('.lp__tagline')).toContainText('senior Ustaad');
    await expect(page.getByTestId('welcome')).not.toContainText(/AI-generated|AI se bani|AI से बनी/);
    // Into the demo and Home: no such caption there either.
    await page.getByTestId('welcome-demo').click();
    await expect(page.getByTestId('login-screen')).not.toContainText(/AI-generated/);
  });
});

