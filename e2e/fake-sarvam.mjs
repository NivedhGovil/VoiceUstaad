/**
 * A stand-in for Sarvam's speech-to-text API, for the browser tests only.
 *
 * Sarvam needs a paid key, so the tests cannot call it. This server accepts
 * the same request (POST /speech-to-text, multipart, api-subscription-key)
 * and keeps the audio it was sent, so a test can check that the browser
 * really recorded and finished the clip. It cannot understand speech: what it
 * answers is set by the test beforehand, and the tests say so.
 *
 * It is never part of the app: nothing in src/ or server/ refers to it.
 *
 *   POST /speech-to-text   answers like Sarvam, with the next scripted reply
 *   POST /__next           queue a reply: { status, body } (default: 200, empty transcript)
 *   GET  /__seen           what was sent: fields, key, file type and size
 *   GET  /__audio          the last recording, as sent
 *   POST /__reset          forget everything
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4176);
let queue = [];
let seen = [];
let lastAudio = null;

const read = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  const url = (req.url ?? '').split('?')[0];
  if (req.method === 'POST' && url === '/speech-to-text') {
    const body = await read(req);
    const form = await new Request('http://fake/', { method: 'POST', headers: { 'content-type': req.headers['content-type'] ?? '' }, body }).formData();
    const fields = {};
    let file = null;
    for (const [name, value] of form.entries()) {
      if (typeof value === 'string') fields[name] = value;
      else {
        file = { type: value.type, name: value.name, size: value.size };
        lastAudio = { type: value.type, bytes: Buffer.from(await value.arrayBuffer()) };
      }
    }
    seen.push({ key: req.headers['api-subscription-key'] ?? null, fields, file });
    const next = queue.shift() ?? { status: 200, body: { request_id: 'fake', transcript: '', language_code: null } };
    if (next.delayMs) await new Promise((r) => setTimeout(r, next.delayMs));
    return json(res, next.status, next.body);
  }
  if (req.method === 'POST' && url === '/__next') {
    queue.push(JSON.parse((await read(req)).toString('utf8')));
    return json(res, 200, { queued: queue.length });
  }
  if (req.method === 'GET' && url === '/__seen') return json(res, 200, seen);
  if (req.method === 'GET' && url === '/__audio') {
    if (!lastAudio) return json(res, 404, {});
    res.writeHead(200, { 'Content-Type': lastAudio.type });
    return res.end(lastAudio.bytes);
  }
  if (req.method === 'POST' && url === '/__reset') {
    queue = [];
    seen = [];
    lastAudio = null;
    return json(res, 200, {});
  }
  json(res, 404, {});
}).listen(PORT, '127.0.0.1');
