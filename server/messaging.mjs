// @ts-check
/**
 * Sending a job record and its receipt to someone in the shop, through the
 * WhatsApp Cloud API (Meta's official API for businesses).
 *
 * Off unless the shop sets WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID on the
 * server. Without them the app says sending is not set up and never claims
 * that anything was sent.
 *
 * A send is three calls to graph.facebook.com:
 *   1. upload the receipt as a document (POST /{phone-number-id}/media),
 *   2. send the record as a text message (POST /{phone-number-id}/messages),
 *   3. send the receipt document with a caption (same endpoint).
 * The result says exactly which of them WhatsApp accepted, with its message
 * ids. "Accepted" means WhatsApp took the message for delivery; delivery and
 * reading are reported by WhatsApp later, by webhook (whatsappStatus.mjs, on
 * when WHATSAPP_VERIFY_TOKEN and WHATSAPP_APP_SECRET are set).
 *
 * WhatsApp only delivers free-form messages inside the 24 hours after the
 * recipient last wrote to the business number; outside that window it answers
 * with error 131047. A customer who has never written to the shop's number is
 * outside it. For them, set WHATSAPP_RECEIPT_TEMPLATE to an approved message
 * template with a DOCUMENT header and three body variables ({{1}} the job,
 * {{2}} the amount, {{3}} the bill number): the receipt then goes as one
 * template message, which WhatsApp delivers at any time.
 */

/**
 * @typedef {object} MessagingSettings
 * @property {boolean} enabled
 * @property {string} baseURL
 * @property {string} version
 * @property {string} phoneNumberId
 * @property {number} timeoutMs
 * @property {string} [template] An approved template's name, for receipts outside the 24-hour window.
 * @property {string} [templateLang] Its language code, such as "en" or "hi".
 */
/**
 * @typedef {object} SendRequest
 * @property {string} to Digits only, with the country code.
 * @property {string} text The record, as a message.
 * @property {{ filename: string, body: string, caption: string }} receipt
 * @property {{ summary: string, amount: string, billNo: string }} [fields] The bill's parts, for the template.
 */

export const DEFAULT_BASE_URL = 'https://graph.facebook.com';
export const DEFAULT_VERSION = 'v21.0';
const MAX_TEXT = 4000;
const MAX_RECEIPT = 32 * 1024;

export class SendError extends Error {
  /**
   * @param {string} reason
   * @param {number} status
   * @param {string} [detail]
   * @param {string[]} [sent] Message ids WhatsApp had already accepted before the failure.
   */
  constructor(reason, status, detail, sent = []) {
    super(detail ?? reason);
    this.reason = reason;
    this.status = status;
    this.sent = sent;
  }
}

/** @param {string | undefined} value */
function safeBase(value) {
  const text = typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
  if (!text) return DEFAULT_BASE_URL;
  try {
    const url = new URL(text);
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return text;
  } catch {
    /* fall through */
  }
  console.warn('WHATSAPP_BASE_URL must be an https:// address. Using https://graph.facebook.com.');
  return DEFAULT_BASE_URL;
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {MessagingSettings}
 */
export function messagingSettings(env) {
  const phoneNumberId = (env.WHATSAPP_PHONE_NUMBER_ID ?? '').trim();
  const version = (env.WHATSAPP_API_VERSION ?? '').trim();
  return {
    enabled: !!env.WHATSAPP_TOKEN?.trim() && /^\d{5,20}$/.test(phoneNumberId),
    baseURL: safeBase(env.WHATSAPP_BASE_URL),
    version: /^v\d+\.\d+$/.test(version) ? version : DEFAULT_VERSION,
    phoneNumberId,
    timeoutMs: 20_000,
    ...(/^[a-z0-9_]{1,512}$/.test((env.WHATSAPP_RECEIPT_TEMPLATE ?? '').trim())
      ? { template: (env.WHATSAPP_RECEIPT_TEMPLATE ?? '').trim(), templateLang: /^[a-z]{2,3}(_[A-Z]{2})?$/.test((env.WHATSAPP_TEMPLATE_LANG ?? '').trim()) ? (env.WHATSAPP_TEMPLATE_LANG ?? '').trim() : 'en' }
      : {}),
  };
}

/**
 * @param {any} body
 * @returns {SendRequest}
 */
export function validateSend(body) {
  const to = String(body?.to ?? '').replace(/\D/g, '');
  if (to.length < 10 || to.length > 15) throw new SendError('bad_recipient', 400, 'The phone number must have 10 to 15 digits, with the country code.');
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > MAX_TEXT) throw new SendError('bad_request', 400, 'The message is empty or too long.');
  const r = body?.receipt;
  const filename = typeof r?.filename === 'string' && /^[\w.-]{1,80}\.txt$/.test(r.filename) ? r.filename : 'receipt.txt';
  const receiptBody = typeof r?.body === 'string' ? r.body : '';
  if (!receiptBody || Buffer.byteLength(receiptBody, 'utf8') > MAX_RECEIPT) throw new SendError('bad_request', 400, 'The receipt is empty or too large.');
  const caption = typeof r?.caption === 'string' ? r.caption.slice(0, 900) : '';
  const f = body?.fields;
  const clean = (/** @type {unknown} */ v) => (typeof v === 'string' ? v.replace(/[\n\t]+/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, 200) : '');
  const fields = f && clean(f.summary) && clean(f.amount) && clean(f.billNo) ? { summary: clean(f.summary), amount: clean(f.amount), billNo: clean(f.billNo) } : undefined;
  return { to, text, receipt: { filename, body: receiptBody, caption }, ...(fields ? { fields } : {}) };
}

/**
 * What WhatsApp's error means for the person sending.
 * @param {number} status
 * @param {any} body
 * @param {string[]} sent
 */
function failureOf(status, body, sent) {
  const code = Number(body?.error?.code ?? 0);
  const message = String(body?.error?.message ?? '').slice(0, 300);
  if (status === 401 || code === 190) return new SendError('key_rejected', 502, `WhatsApp refused the token (${code}). Check WHATSAPP_TOKEN.`, sent);
  if (code === 131047 || code === 131051) return new SendError('window_closed', 502, `WhatsApp: outside the 24-hour window or unsupported (${code}): ${message}. Set WHATSAPP_RECEIPT_TEMPLATE to an approved template to reach customers who have not written first.`, sent);
  if (code === 132000 || code === 132001 || code === 132005 || code === 132007 || code === 132012) return new SendError('template_rejected', 502, `WhatsApp refused the template (${code}): ${message}. Check WHATSAPP_RECEIPT_TEMPLATE, its language and its variables.`, sent);
  if (code === 131026 || code === 131009 || code === 100) return new SendError('bad_recipient', 502, `WhatsApp could not deliver to that number (${code}): ${message}`, sent);
  if (status === 429 || code === 4 || code === 80007 || code === 130429) return new SendError('busy', 429, `WhatsApp rate limit (${code}).`, sent);
  return new SendError('unavailable', 503, `WhatsApp error ${status} ${code}: ${message}`, sent);
}

/**
 * @param {{ token: string, settings: MessagingSettings, fetchImpl?: typeof fetch, log?: (line: string) => void }} deps
 */
export function createSender({ token, settings, fetchImpl = fetch, log = () => {} }) {
  const root = `${settings.baseURL}/${settings.version}/${settings.phoneNumberId}`;
  /**
   * @param {string} url
   * @param {RequestInit} init
   * @param {string[]} sent
   */
  const call = async (url, init, sent) => {
    let response;
    try {
      response = await fetchImpl(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(settings.timeoutMs) });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
      throw new SendError(timedOut ? 'timeout' : 'unreachable', 502, `Could not reach WhatsApp: ${error instanceof Error ? error.message : String(error)}`, sent);
    }
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) throw failureOf(response.status, body, sent);
    return body;
  };
  /** @param {string} to @param {object} message @param {string[]} sent */
  const message = async (to, message, sent) => {
    const body = await call(`${root}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, ...message }),
    }, sent);
    const id = body?.messages?.[0]?.id;
    if (typeof id !== 'string') throw new SendError('bad_reply', 502, 'WhatsApp did not return a message id.', sent);
    return id;
  };

  /**
   * @param {SendRequest} request
   * @returns {Promise<{ status: 'ok', messageIds: string[] }>}
   */
  return async function send(request) {
    /** @type {string[]} */
    const sent = [];
    // 1. The receipt, uploaded as a plain-text document (every script reads correctly in it).
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', 'text/plain');
    form.append('file', new Blob([request.receipt.body], { type: 'text/plain' }), request.receipt.filename);
    const media = await call(`${root}/media`, { method: 'POST', body: form }, sent);
    const mediaId = media?.id;
    if (typeof mediaId !== 'string') throw new SendError('bad_reply', 502, 'WhatsApp did not return a media id.', sent);
    // With an approved template: one message, the receipt as its document header. It reaches a
    // customer who has never written to the shop's number.
    if (settings.template && request.fields) {
      sent.push(
        await message(request.to, {
          type: 'template',
          template: {
            name: settings.template,
            language: { code: settings.templateLang ?? 'en' },
            components: [
              { type: 'header', parameters: [{ type: 'document', document: { id: mediaId, filename: request.receipt.filename } }] },
              { type: 'body', parameters: [request.fields.summary, request.fields.amount, request.fields.billNo].map((text) => ({ type: 'text', text })) },
            ],
          },
        }, sent),
      );
      log('WhatsApp: receipt template accepted for delivery (1 message).');
      return { status: 'ok', messageIds: sent };
    }
    // 2. The record. 3. The receipt.
    sent.push(await message(request.to, { type: 'text', text: { preview_url: false, body: request.text } }, sent));
    sent.push(
      await message(request.to, { type: 'document', document: { id: mediaId, filename: request.receipt.filename, caption: request.receipt.caption || undefined } }, sent),
    );
    log(`WhatsApp: record and receipt accepted for delivery (${sent.length} messages).`);
    return { status: 'ok', messageIds: sent };
  };
}

/** @param {unknown} error */
export function toSendError(error) {
  if (error instanceof SendError) return error;
  return new SendError('unavailable', 503, error instanceof Error ? error.message : String(error));
}
