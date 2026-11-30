import { createHmac } from 'node:crypto';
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

const APP_SECRET = 'e2e-app-secret-not-real';

test.describe('a customer\'s bill to the number said, with its delivery status (stand-in WhatsApp API and webhook)', () => {
  test.use({ baseURL: `${SENDING}/` });

  test('sent only after "yes", to the number said; delivery shown when WhatsApp reports it; a repeat asks first', async ({ page }) => {
    await fetch(`${WA}/__mode`, { method: 'POST', body: JSON.stringify({ mode: 'ok' }) });
    await page.goto('./');
    await login(page, 'u_rohan');
    await say(page, `TV ka LCD display badla, picture nahi aa rahi thi, 5000 rupaye, bill 98765 43210 pe bhejo`);
    await expectReply(page, 'TV, display badla, bill ₹5,000. Yes ya no?');
    await answer(page, 'Yes');
    await expectReply(page, /^\+91 98765 43210 ko WhatsApp par bhejun: TV, ₹5,000, bill VU-\d+, receipt ke saath\? Yes ya no\?$/);
    // Nothing goes before "yes".
    expect(((await (await fetch(`${WA}/__seen`)).json()) as unknown[]).filter((s) => (s as { kind: string }).kind === 'message')).toHaveLength(0);
    await answer(page, 'Yes');
    // What WhatsApp received, once the send is done.
    const messagesSeen = async () => ((await (await fetch(`${WA}/__seen`)).json()) as Array<{ kind: string; message?: { to: string } }>).filter((s) => s.kind === 'message');
    await expect.poll(async () => (await messagesSeen()).length, { timeout: 15_000 }).toBeGreaterThan(1);
    const sent = await messagesSeen();
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.every((s) => s.message?.to === '919876543210')).toBe(true);

    // WhatsApp reports delivery to the webhook, signed with the app secret; the job shows it.
    const ids = await page.evaluate(() => {
      const raw = Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').find((v) => v.includes('wamid.'));
      return raw ? [...new Set(raw.match(/wamid\.[A-Za-z0-9]+/g) ?? [])] : [];
    });
    expect(ids.length).toBeGreaterThan(0);
    const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { statuses: ids.map((id) => ({ id, status: 'delivered', timestamp: String(Math.floor(Date.now() / 1000)) })) } }] }] });
    const signature = `sha256=${createHmac('sha256', APP_SECRET).update(body).digest('hex')}`;
    const hook = await fetch(`${SENDING}/api/whatsapp/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signature }, body });
    expect(hook.status).toBe(200);
    // A forged report is refused.
    const forged = await fetch(`${SENDING}/api/whatsapp/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=00' }, body });
    expect(forged.status).toBe(401);

    await page.getByTestId('nav-records').click();
    await page.getByTestId('job-row').filter({ hasText: '₹5,000' }).first().click();
    await expect(page.getByTestId('receipt-status')).toHaveAttribute('data-status', /accepted|delivered/);
    // While the app is open it asks the server what WhatsApp reported (every 20 s).
    await expect(page.getByTestId('receipt-status')).toHaveAttribute('data-status', 'delivered', { timeout: 30_000 });
    await expect(page.getByTestId('receipt-status')).toContainText('Phone par pahunch gaya');

    // Said again: it already went, so it is not sent again without a fresh "yes".
    await page.getByTestId('nav-technician').click();
    await say(page, 'bill 98765 43210 pe bhejo');
    await expectReply(page, /pehle hi bheja ja chuka hai.*Dobara bhejun\? Yes ya no\?$/);
    await answer(page, 'No');
    const after = ((await (await fetch(`${WA}/__seen`)).json()) as Array<{ kind: string }>).filter((s) => s.kind === 'message');
    expect(after).toHaveLength(sent.length);
  });
});
