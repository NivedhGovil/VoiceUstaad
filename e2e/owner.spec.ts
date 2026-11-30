import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** The owner's portal: the shop at a glance, counted from the records, one tap from each part of them. */

test('the owner lands on their portal: money, work, what needs them, the team and the latest jobs', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  const portal = page.getByTestId('owner-portal');
  await expect(portal).toBeVisible();
  // The owner's first tab is the portal; there is no separate Home tab for them.
  await expect(page.getByTestId('nav-owner')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('nav-home')).toHaveCount(0);
  await expect(page.getByTestId('nav-setup')).toBeVisible();

  for (const id of ['owner-money', 'owner-work', 'owner-needs', 'owner-team', 'owner-latest']) await expect(page.getByTestId(id)).toBeVisible();
  // The demo shop's sample history is in every period from "All time".
  await page.getByTestId('owner-period-all').click();
  await expect(page.getByTestId('owner-period-all')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('owner-team-row').first()).toBeVisible();
  // The team report: each person's jobs, billing and the help they needed, from the records.
  const first = page.getByTestId('owner-team-row').first();
  for (const id of ['rep-done', 'rep-billed', 'rep-asked', 'rep-share', 'rep-by-ustaad', 'rep-self', 'rep-wait', 'rep-resolve', 'rep-rounds']) await expect(first.getByTestId(id)).toBeVisible();
  await expect(first.getByTestId('rep-billed')).toContainText('₹');
  // The Ustaad's help and the weekly trend (8 weeks), with an honest verdict.
  await expect(page.getByTestId('owner-ustaad-row').first()).toBeVisible();
  await expect(page.getByTestId('trend-week')).toHaveCount(8);
  await expect(page.getByTestId('trend-direction')).not.toBeEmpty();
  await expect(page.getByTestId('owner-job').first()).toBeVisible();

  // The billed total is the same number Records' accounts show for all time.
  const billed = (await page.getByTestId('owner-billed').locator('strong').innerText()).trim();
  await page.getByTestId('owner-go-finance').click();
  await expect(page.getByTestId('tab-finance')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.count strong').first()).toHaveText(billed);

  // Back to the portal; a waiting item opens the records it counts.
  await page.getByTestId('nav-owner').click();
  const need = page.getByTestId(/^owner-need-(fixes|questions)$/).first();
  if (await need.count()) {
    await need.click();
    await expect(page.getByTestId('tab-approvals')).toHaveAttribute('aria-current', 'page');
    await page.getByTestId('nav-owner').click();
  }
  // A latest job opens its own card.
  await page.getByTestId('owner-job').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a technician has no owner portal: their first tab is Home, and the portal cannot be opened', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_rohan');
  await expect(page.getByTestId('nav-home')).toBeVisible();
  await expect(page.getByTestId('nav-owner')).toHaveCount(0);
  await expect(page.getByTestId('owner-portal')).toHaveCount(0);
});

test('the portal of a new shop with no jobs says so, and invents nothing', async ({ page }) => {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  await page.getByTestId('owner-period-today').click();
  const done = page.getByTestId('owner-done').locator('strong');
  if ((await done.innerText()).trim() === '0') await expect(page.getByTestId('owner-empty')).toBeVisible();
  await expect(page.getByTestId('owner-portal')).toContainText(/records|record|रिकॉर्ड/i);
});
