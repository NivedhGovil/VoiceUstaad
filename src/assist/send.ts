import type { SendRequest, SendResult } from '../domain/types';
import { runtimeConfig } from '../store/config';

/**
 * Sending a record through the server's WhatsApp Cloud API number. The
 * token stays on the server; the page only learns that sending is set up.
 */

/** WhatsApp sending is set up on the server and this device is online. */
export function messagingAvailable(): boolean {
  if (runtimeConfig().messaging !== 'whatsapp') return false;
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

const CLIENT_TIMEOUT_MS = 70_000;
const REASONS = new Set(['not_set_up', 'key_rejected', 'window_closed', 'template_rejected', 'bad_recipient', 'busy', 'unreachable', 'error']);

/** POST /api/send. Only a reply that WhatsApp accepted the messages counts as sent. */
export async function sendRecord(request: SendRequest, fetcher: typeof fetch = fetch, key?: string): Promise<SendResult> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CLIENT_TIMEOUT_MS);
  try {
    const response = await fetcher('./api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The key makes a retry of the same send (a double tap, a reload) send nothing twice.
      body: JSON.stringify(key ? { ...request, key } : request),
      signal: abort.signal,
    });
    let body: { status?: string; reason?: string; messageIds?: unknown; sent?: unknown } = {};
    try {
      body = await response.json();
    } catch {
      /* no body */
    }
    if (response.ok && body.status === 'ok' && Array.isArray(body.messageIds) && body.messageIds.length) {
      return { status: 'ok', messageIds: body.messageIds.filter((id): id is string => typeof id === 'string') };
    }
    const reason = response.status === 404 ? 'not_set_up' : REASONS.has(String(body.reason)) ? (body.reason as Extract<SendResult, { status: 'error' }>['reason']) : 'error';
    return { status: 'error', reason, sent: typeof body.sent === 'number' ? body.sent : 0 };
  } catch {
    return { status: 'error', reason: 'unreachable', sent: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export interface ReportedStatus {
  status: 'sent' | 'delivered' | 'read' | 'failed';
  at: number;
  error?: { code: number; title: string };
}

/** GET /api/send/status: what WhatsApp reported for these message ids (needs the webhook). */
export async function deliveryStatuses(ids: string[], fetcher: typeof fetch = fetch): Promise<Record<string, ReportedStatus>> {
  if (!ids.length) return {};
  try {
    const response = await fetcher(`./api/send/status?ids=${ids.map(encodeURIComponent).join(',')}`, { headers: { Accept: 'application/json' } });
    if (!response.ok) return {};
    const body = (await response.json()) as { statuses?: Record<string, ReportedStatus> };
    return body.statuses && typeof body.statuses === 'object' ? body.statuses : {};
  } catch {
    return {};
  }
}
