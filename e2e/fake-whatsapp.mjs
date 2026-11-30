/**
 * A stand-in for the WhatsApp Cloud API (graph.facebook.com), for the
 * browser tests only. It answers the three calls a send makes the way
 * WhatsApp does, and keeps what it was sent so a test can read it back.
 *
 *   POST /{version}/{phone-number-id}/media     -> { id }
 *   POST /{version}/{phone-number-id}/messages  -> { messages: [{ id }] }
 *   GET  /__seen     what was received
 *   POST /__mode     { "mode": "ok" | "window_closed" } and clears what was seen
 */
import { createServer } from 'node:http';

let seen = [];
let mode = 'ok';
let n = 0;

const read = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });

createServer(async (req, res) => {
  const body = await read(req);
  const json = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(value));
  };
  const path = (req.url ?? '').split('?')[0];
  if (req.method === 'GET' && path === '/__seen') return json(200, seen);
  if (req.method === 'POST' && path === '/__mode') {
    mode = JSON.parse(body.toString() || '{}').mode ?? 'ok';
    seen = [];
    return json(200, { mode });
  }
  if (req.headers.authorization !== 'Bearer e2e-test-token-not-real') return json(401, { error: { code: 190, message: 'Invalid OAuth access token' } });
  if (req.method === 'POST' && /^\/v\d+\.\d+\/\d+\/media$/.test(path)) {
    seen.push({ kind: 'media', size: body.length, text: body.toString('utf8') });
    return json(200, { id: `media-${++n}` });
  }
  if (req.method === 'POST' && /^\/v\d+\.\d+\/\d+\/messages$/.test(path)) {
    const message = JSON.parse(body.toString('utf8'));
    seen.push({ kind: 'message', message });
    if (mode === 'window_closed' && message.type === 'text') {
      return json(400, { error: { code: 131047, message: 'Re-engagement message' } });
    }
    return json(200, { messaging_product: 'whatsapp', messages: [{ id: `wamid.HBgL${++n}AA` }] });
  }
  json(404, { error: { code: 100, message: 'Unknown path' } });
}).listen(Number(process.env.PORT ?? 4178), '127.0.0.1');
