import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createSender, messagingSettings, SendError, validateSend } from './messaging.mjs';
import { createStatusStore, signatureValid, statusesIn, verifySubscription, webhookSettings } from './whatsappStatus.mjs';

/* WhatsApp's own reports (sent, delivered, read, failed), only from Meta, and receipts by template. */

const body = (statuses: unknown[]) => ({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { statuses } }] }] });

describe('the WhatsApp webhook', () => {
  it('is on only with a verify token and the app secret', () => {
    expect(webhookSettings({}).enabled).toBe(false);
    expect(webhookSettings({ WHATSAPP_VERIFY_TOKEN: 'verify-me-123' }).enabled).toBe(false);
    expect(webhookSettings({ WHATSAPP_VERIFY_TOKEN: 'verify-me-123', WHATSAPP_APP_SECRET: 'app-secret-123' }).enabled).toBe(true);
  });

  it("answers Meta's subscription check only with the right token", () => {
    const q = (token: string) => new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': token, 'hub.challenge': '1158201444' });
    expect(verifySubscription(q('verify-me-123'), 'verify-me-123')).toBe('1158201444');
    expect(verifySubscription(q('wrong-token-12'), 'verify-me-123')).toBeNull();
    expect(verifySubscription(new URLSearchParams({ 'hub.mode': 'other' }), 'verify-me-123')).toBeNull();
  });

  it('believes a report only when it is signed with the app secret', () => {
    const raw = Buffer.from(JSON.stringify(body([{ id: 'wamid.HBgAx', status: 'delivered', timestamp: '1764500000' }])));
    const good = `sha256=${createHmac('sha256', 'app-secret-123').update(raw).digest('hex')}`;
    expect(signatureValid(raw, good, 'app-secret-123')).toBe(true);
    expect(signatureValid(raw, good, 'another-secret')).toBe(false);
    expect(signatureValid(Buffer.from(`${raw.toString()} `), good, 'app-secret-123')).toBe(false);
    expect(signatureValid(raw, undefined, 'app-secret-123')).toBe(false);
  });

  it('reads each status, with the reason when it failed, and nothing else', () => {
    const got = statusesIn(body([
      { id: 'wamid.HBgAx', status: 'delivered', timestamp: '1764500000', recipient_id: '919876543210' },
      { id: 'wamid.HBgBx', status: 'failed', timestamp: '1764500001', errors: [{ code: 131047, title: 'Re-engagement message' }] },
      { id: 'bad id!', status: 'read' },
      { id: 'wamid.HBgCx', status: 'deleted' },
    ]));
    expect(got).toEqual([
      { id: 'wamid.HBgAx', status: 'delivered', at: 1764500000000 },
      { id: 'wamid.HBgBx', status: 'failed', at: 1764500001000, error: { code: 131047, title: 'Re-engagement message' } },
    ]);
    expect(JSON.stringify(got)).not.toContain('919876543210');
  });

  it('keeps the furthest status of each message, and keeps it over a restart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vu-wa-'));
    const file = join(dir, 'whatsapp.statuses.json');
    const store = createStatusStore({ file });
    const t = Date.now();
    store.record({ id: 'wamid.HBgAx', status: 'read', at: t + 3 });
    store.record({ id: 'wamid.HBgAx', status: 'delivered', at: t + 2 }); // late, out of order
    store.record({ id: 'wamid.HBgBx', status: 'sent', at: t + 1 });
    expect(store.get(['wamid.HBgAx', 'wamid.HBgBx', 'wamid.HBgXx'])).toEqual({ 'wamid.HBgAx': { status: 'read', at: t + 3 }, 'wamid.HBgBx': { status: 'sent', at: t + 1 } });
    await new Promise((r) => setTimeout(r, 700));
    expect(JSON.parse(readFileSync(file, 'utf8'))['wamid.HBgAx'].status).toBe('read');
    expect(createStatusStore({ file }).get(['wamid.HBgAx'])['wamid.HBgAx'].status).toBe('read');
  });
});

describe('receipts to a customer by an approved template', () => {
  const fields = { summary: 'Samsung TV, replaced display panel', amount: '₹5,000', billNo: 'VU-0042' };
  const request = validateSend({ to: '919876543210', text: 'Bill', receipt: { filename: 'receipt-VU-0042.txt', body: 'Bill VU-0042', caption: 'Receipt' }, fields });

  it('sends one template message with the receipt as its document and the three variables', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const answers = [{ id: 'media-1' }, { messages: [{ id: 'wamid.HBgTx' }] }];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: typeof init.body === 'string' ? JSON.parse(init.body) : 'form' });
      return new Response(JSON.stringify(answers.shift()), { status: 200 });
    }) as unknown as typeof fetch;
    const settings = messagingSettings({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '1234567890', WHATSAPP_RECEIPT_TEMPLATE: 'job_receipt', WHATSAPP_TEMPLATE_LANG: 'hi' });
    await expect(createSender({ token: 't', settings, fetchImpl })(request)).resolves.toEqual({ status: 'ok', messageIds: ['wamid.HBgTx'] });
    expect(calls).toHaveLength(2);
    const sent = calls[1].body as { type: string; template: { name: string; language: { code: string }; components: Array<{ type: string; parameters: Array<{ text?: string; document?: { id: string } }> }> } };
    expect(sent.type).toBe('template');
    expect(sent.template.name).toBe('job_receipt');
    expect(sent.template.language.code).toBe('hi');
    expect(sent.template.components[0].parameters[0].document?.id).toBe('media-1');
    expect(sent.template.components[1].parameters.map((p) => p.text)).toEqual(['Samsung TV, replaced display panel', '₹5,000', 'VU-0042']);
  });

  it('without a template, a customer outside the 24 hours gets a clear reason that names the setting', async () => {
    const answers = [{ status: 200, body: { id: 'media-1' } }, { status: 400, body: { error: { code: 131047, message: 'Re-engagement message' } } }];
    const fetchImpl = (async () => {
      const a = answers.shift() as { status: number; body: unknown };
      return new Response(JSON.stringify(a.body), { status: a.status });
    }) as unknown as typeof fetch;
    const settings = messagingSettings({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '1234567890' });
    const error = await createSender({ token: 't', settings, fetchImpl })(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SendError);
    expect((error as SendError).reason).toBe('window_closed');
    expect((error as SendError).message).toContain('WHATSAPP_RECEIPT_TEMPLATE');
  });
});
