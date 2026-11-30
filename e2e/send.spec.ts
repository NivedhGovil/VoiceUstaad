import { expect, test, type Page } from '@playwright/test';
import { answer, expectReply, JOB, login, replies, say, switchTo } from './helpers';

/**
 * "Send that record to the owner with a copy of the receipt", in a real
 * browser, against the real server, with the WhatsApp Cloud API replaced by
 * a stand-in that answers the way it does (fake-whatsapp.mjs).
 */

const SENDING = process.env.E2E_WHATSAPP_URL ?? 'http://localhost:4179';
const WA = process.env.E2E_FAKE_WHATSAPP_URL ?? 'http://127.0.0.1:4178';

type Seen = { kind: 'media'; text: string } | { kind: 'message'; message: { to: string; type: string; text?: { body: string }; document?: { filename: string } } };
const seen = async (): Promise<Seen[]> => (await (await fetch(`${WA}/__seen`)).json()) as Seen[];
const setMode = (mode: 'ok' | 'window_closed') => fetch(`${WA}/__mode`, { method: 'POST', body: JSON.stringify({ mode }) });

test.use({ serviceWorkers: 'block' });
test.describe.configure({ mode: 'serial' });

/** The owner saves his number, then Rohan finishes the ₹350 LG job. */
async function ownerNumberAndJob(page: Page): Promise<void> {
  await page.goto('./');
  await login(page, 'u_owner', 'owner');
  await page.getByTestId('nav-setup').click();
  await page.getByTestId('setup-edit-u_owner').click();
  await page.getByTestId('person-phone').fill('98765 43210');
  await page.getByTestId('person-save').click();
  await switchTo(page, 'u_rohan');
  await page.getByTestId('nav-technician').click();
  await say(page, JOB);
  await expectReply(page, /Yes ya no\?$/);
  await answer(page, 'Yes');
  await expect(page.getByTestId('job-done-card').last()).toBeVisible();
}

test.describe('with WhatsApp set up on the server', () => {
  test.use({ baseURL: `${SENDING}/` });

  test('the record and receipt go to the owner only after "yes", and the reply says what WhatsApp accepted', async ({ page }) => {
    await setMode('ok');
    await ownerNumberAndJob(page);
    await say(page, 'send that record to the owner with a copy of the receipt');
    await expectReply(page, /^Hasmukhbhai ko WhatsApp par bhejun: Shah ji ka LG microwave, ₹350, bill VU-\d+, receipt ke saath\? Yes ya no\?$/);
    await expect(page.getByTestId('send-card').last()).toHaveAttribute('data-status', 'confirm');
    // Nothing reaches WhatsApp before the yes.
    expect(await seen()).toHaveLength(0);

    await answer(page, 'Yes');
    await expectReply(page, /^WhatsApp ne le liya: record aur receipt Hasmukhbhai ko bheje gaye \(2 message\)/);
    await expect(page.getByTestId('send-card').last()).toHaveAttribute('data-status', 'sent');
    const calls = await seen();
    expect(calls.map((c) => c.kind)).toEqual(['media', 'message', 'message']);
    const [media, text, doc] = calls as [Extract<Seen, { kind: 'media' }>, Extract<Seen, { kind: 'message' }>, Extract<Seen, { kind: 'message' }>];
    expect(media.text).toContain('₹350');
    expect(text.message).toMatchObject({ to: '919876543210', type: 'text' });
    expect(text.message.text?.body).toMatch(/^Job record, Rohan ki taraf se/);
    expect(doc.message.document?.filename).toMatch(/^receipt-VU-\d+\.txt$/);
  });

  test('WhatsApp\'s refusal is reported as a refusal, never as sent', async ({ page }) => {
    await setMode('window_closed');
    await ownerNumberAndJob(page);
    await say(page, 'LG microwave ka 350 wala record malik ko bhejo receipt ke saath');
    await expectReply(page, /^Hasmukhbhai ko WhatsApp par bhejun: .*Yes ya no\?$/);
    await answer(page, 'Yes');
    await expectReply(page, /^Nahi bheja gaya\. WhatsApp aise message tabhi deta hai .*24 ghante/);
    await expect(page.getByTestId('send-card').last()).toHaveAttribute('data-status', 'failed');
    await expect(replies(page).filter({ hasText: 'WhatsApp ne le liya' })).toHaveCount(0);
    await setMode('ok');
  });

  test('"no" sends nothing', async ({ page }) => {
    await setMode('ok');
    await ownerNumberAndJob(page);
    await say(page, 'send that record to the owner with a copy of the receipt');
    await expectReply(page, /Yes ya no\?$/);
    await answer(page, 'No');
    await expectReply(page, 'Theek hai, kuch nahi badla.');
    expect(await seen()).toHaveLength(0);
  });
});

test('without WhatsApp keys nothing is sent, the reply says so, and a link lets the person send it by hand', async ({ page }) => {
  await ownerNumberAndJob(page);
  await say(page, 'send that record to the owner with a copy of the receipt');
  await expectReply(page, /WhatsApp bhejne ki key set nahi hai \(WHATSAPP_TOKEN\), isliye maine kuch nahi bheja/);
  const card = page.getByTestId('send-card').last();
  await expect(card).toHaveAttribute('data-status', 'not_set_up');
  await expect(card.getByTestId('send-share')).toHaveAttribute('href', /^https:\/\/wa\.me\/919876543210\?text=/);
  await expect(card).toContainText('app ne kuch nahi bheja');
});
