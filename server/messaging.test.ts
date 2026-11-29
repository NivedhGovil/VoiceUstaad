import { describe, expect, it } from 'vitest';
import { createSender, messagingSettings, SendError, validateSend } from './messaging.mjs';

const settings = messagingSettings({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '1234567890' });
const request = validateSend({ to: '+91 98765 43210', text: 'Job record', receipt: { filename: 'receipt-VU-0001.txt', body: 'Bill VU-0001', caption: 'Receipt VU-0001' } });

function fakeWhatsApp(answers: Array<{ status: number; body: unknown }>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = answers.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe('WhatsApp sending', () => {
  it('is off without both the token and a numeric phone number id', () => {
    expect(messagingSettings({}).enabled).toBe(false);
    expect(messagingSettings({ WHATSAPP_TOKEN: 't' }).enabled).toBe(false);
    expect(messagingSettings({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: 'abc' }).enabled).toBe(false);
    expect(settings.enabled).toBe(true);
    expect(messagingSettings({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '123456', WHATSAPP_BASE_URL: 'http://evil.example' }).baseURL).toBe('https://graph.facebook.com');
  });

  it('checks the number and the content before anything is sent', () => {
    expect(request.to).toBe('919876543210');
    expect(() => validateSend({ to: '123', text: 'x', receipt: { body: 'y' } })).toThrow(SendError);
    expect(() => validateSend({ to: '919876543210', text: '', receipt: { body: 'y' } })).toThrow(SendError);
    expect(validateSend({ to: '919876543210', text: 'x', receipt: { filename: '../../etc', body: 'y' } }).receipt.filename).toBe('receipt.txt');
  });

  it('uploads the receipt, then sends the record and the receipt, and returns what WhatsApp accepted', async () => {
    const wa = fakeWhatsApp([
      { status: 200, body: { id: 'media-1' } },
      { status: 200, body: { messages: [{ id: 'wamid.A' }] } },
      { status: 200, body: { messages: [{ id: 'wamid.B' }] } },
    ]);
    const send = createSender({ token: 'secret-token', settings, fetchImpl: wa.fetchImpl });
    await expect(send(request)).resolves.toEqual({ status: 'ok', messageIds: ['wamid.A', 'wamid.B'] });
    expect(wa.calls.map((c) => c.url)).toEqual([
      'https://graph.facebook.com/v21.0/1234567890/media',
      'https://graph.facebook.com/v21.0/1234567890/messages',
      'https://graph.facebook.com/v21.0/1234567890/messages',
    ]);
    expect((wa.calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
    const doc = JSON.parse(String(wa.calls[2].init.body));
    expect(doc).toMatchObject({ to: '919876543210', type: 'document', document: { id: 'media-1', filename: 'receipt-VU-0001.txt' } });
  });

  it('says why WhatsApp refused, and what had already gone', async () => {
    const window = fakeWhatsApp([
      { status: 200, body: { id: 'media-1' } },
      { status: 200, body: { messages: [{ id: 'wamid.A' }] } },
      { status: 400, body: { error: { code: 131047, message: 'Re-engagement message' } } },
    ]);
    const failure = await createSender({ token: 't', settings, fetchImpl: window.fetchImpl })(request).catch((e: unknown) => e);
    expect(failure).toMatchObject({ reason: 'window_closed', sent: ['wamid.A'] });

    const key = fakeWhatsApp([{ status: 401, body: { error: { code: 190, message: 'Invalid OAuth access token' } } }]);
    await expect(createSender({ token: 't', settings, fetchImpl: key.fetchImpl })(request)).rejects.toMatchObject({ reason: 'key_rejected', sent: [] });

    const down = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await expect(createSender({ token: 't', settings, fetchImpl: down })(request)).rejects.toMatchObject({ reason: 'unreachable' });
  });
});
