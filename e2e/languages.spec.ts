import { expect, test, type Page } from '@playwright/test';
import type { Lang } from '../src/domain/types';
import '../src/i18n/locales';
import { S7 } from '../src/i18n/ui7';
import { tr, UI_BASE, type UiKey } from '../src/i18n/ui';
import { login, openMenu } from './helpers';

/**
 * Every screen in each of the six languages, from the one translation
 * table. A screen fails if any whole interface sentence is still in Hinglish
 * (a string left untranslated), or if the screen's own script is missing.
 */

const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
const SCRIPT: Partial<Record<Lang, RegExp>> = { hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, gu: /[઀-૿]/, kn: /[ಀ-೿]/ };
const KEYS = [...Object.keys(UI_BASE), ...Object.keys(S7)] as UiKey[];

/** Hinglish interface sentences that read differently in `lang`: none may show. Placeholders are cut out. */
function leaks(lang: Lang): string[] {
  const out: string[] = [];
  for (const key of KEYS) {
    const own = tr(key, lang);
    const hinglish = tr(key, 'hinglish');
    if (own === hinglish) continue;
    for (const piece of hinglish.split(/\{[^}]+\}/)) {
      const text = piece.trim();
      // Only stretches long enough to be a sentence of interface text, not a shared word or name.
      if (text.length >= 18 && /\s/.test(text) && !own.includes(text)) out.push(text);
    }
  }
  return [...new Set(out)];
}

async function shown(page: Page): Promise<string> {
  return page.evaluate(() => document.body.innerText);
}

// The Ustaad tab moves to the Ustaad himself, whose screen is in his own language.
const SCREENS = ['technician', 'records', 'setup'] as const;

for (const lang of LANGS) {
  test(`every screen in ${lang}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('./');
    await login(page, 'u_owner', 'owner');
    await openMenu(page, 'profile');
    await page.getByTestId(`lang-${lang}`).click();
    await page.getByTestId('profile-save').click();
    await expect(page.getByTestId('nav-records')).toContainText(tr('nav.records', lang));
    const forbidden = lang === 'hinglish' ? [] : leaks(lang);
    for (const screen of SCREENS) {
      const tab = page.getByTestId(`nav-${screen}`);
      if (!(await tab.count())) continue;
      await tab.click();
      await page.waitForTimeout(150);
      const text = await shown(page);
      const found = forbidden.filter((s) => text.includes(s));
      expect(found, `${screen}: Hinglish interface text on the ${lang} screen`).toEqual([]);
      if (SCRIPT[lang]) expect(text, `${screen}: no ${lang} script on screen`).toMatch(SCRIPT[lang] as RegExp);
      if (screen !== 'records') continue;
      // Every tab of Records: jobs, knowledge, approvals, the map, finance, people, customers, dictionary.
      const tabs = page.locator('[data-testid^="tab-"]');
      for (let i = 0; i < (await tabs.count()); i++) {
        const name = await tabs.nth(i).getAttribute('data-testid');
        await tabs.nth(i).click();
        await page.waitForTimeout(120);
        const inTab = await shown(page);
        expect(forbidden.filter((s) => inTab.includes(s)), `records ${name}: Hinglish interface text on the ${lang} screen`).toEqual([]);
      }
    }
  });

  test(`the Ustaad's screen in ${lang}`, async ({ page }) => {
    await page.goto('./');
    await login(page, 'u_ramesh', 'ustaad');
    await openMenu(page, 'profile');
    await page.getByTestId(`lang-${lang}`).click();
    await page.getByTestId('profile-save').click();
    await expect(page.getByTestId('nav-records')).toContainText(tr('nav.records', lang));
    const text = await shown(page);
    const forbidden = lang === 'hinglish' ? [] : leaks(lang);
    expect(forbidden.filter((s) => text.includes(s)), `Hinglish interface text on the Ustaad's ${lang} screen`).toEqual([]);
    if (SCRIPT[lang]) expect(text).toMatch(SCRIPT[lang] as RegExp);
  });
}

/** Interface sentences of every other language that read differently in `lang`: none may show. */
function foreign(lang: Lang): string[] {
  const out = new Set<string>();
  for (const other of LANGS) {
    if (other === lang) continue;
    for (const key of KEYS) {
      const own = tr(key, lang);
      for (const piece of tr(key, other).split(/\{[^}]+\}/)) {
        const text = piece.trim();
        if (text.length >= 18 && /\s/.test(text) && !own.includes(text)) out.add(text);
      }
    }
  }
  return [...out];
}

for (const lang of LANGS) {
  test(`chosen once on the landing page, ${lang} stays on every screen, for every person, after a reload`, async ({ page }) => {
    test.setTimeout(90_000);
    const forbidden = foreign(lang);
    const check = async (where: string) => {
      const text = await shown(page);
      expect(forbidden.filter((s) => text.includes(s)), `${where}: text from another language on the ${lang} screen`).toEqual([]);
      if (SCRIPT[lang]) expect(text, `${where}: no ${lang} script`).toMatch(SCRIPT[lang] as RegExp);
    };
    await page.goto('./');
    await page.getByTestId('welcome-lang').selectOption(lang);
    await check('landing');
    await page.getByTestId('welcome-demo').click();
    await expect(page.getByTestId('login-screen')).toBeVisible();
    await check('login');
    await page.getByTestId('login-role-owner').click();
    await page.getByTestId('login-name').selectOption('u_owner');
    await page.getByTestId('login-start').click();
    // The language lives in the ⋯ menu, first item, and is the one chosen on the landing page.
    const chosen = async () => {
      await page.getByTestId('menu-button').click();
      await page.getByTestId('menu-lang').click();
      const on = await page.getByTestId('lang-sheet').locator('[aria-checked="true"]').getAttribute('data-testid');
      await page.keyboard.press('Escape');
      return on;
    };
    expect(await chosen()).toBe(`lang-${lang}`);
    for (const screen of ['owner', 'technician', 'records', 'setup', 'ustaad'] as const) {
      await page.getByTestId(`nav-${screen}`).click();
      await page.waitForTimeout(200);
      await check(screen);
    }
    // The person changed (the Ustaad tab is Rameshbhai's): the language did not.
    expect(await chosen()).toBe(`lang-${lang}`);
    // The demo starts again from the landing page after a reload, still in the same language.
    await page.reload();
    await expect(page.getByTestId('welcome-lang')).toHaveValue(lang);
    await check('landing again');
  });
}
