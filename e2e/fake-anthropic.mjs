/**
 * A stand-in for the Anthropic Messages API, for the browser tests only.
 *
 * Internet answers need a paid key, so the tests cannot call the real API.
 * This small server speaks the same streaming protocol, which lets one test
 * run the whole chain for real: the page, the app's server, the official SDK
 * and the wire format. Only the last hop, to Anthropic itself, is replaced.
 *
 * It is never part of the app: nothing in src/ or server/ refers to it.
 *
 *   POST /v1/messages   answers like the API, from the small script below
 *   GET  /__seen        what the app's server sent, for the tests to inspect
 *   POST /__reset       forget what was seen
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4175);

const page = (url, title) => ({ type: 'web_search_result', url, title, encrypted_content: 'x', page_age: null });
const cite = (url, title) => ({ type: 'web_search_result_location', url, title, cited_text: '…', encrypted_index: 'i' });
const text = (value, citations = null) => ({ type: 'text', text: value, citations });

const ARCING = 'https://repair.example.org/microwave/arcing';
const WAVEGUIDE = 'https://repair.example.org/microwave/waveguide';

/** What the stand-in says, decided from what it was asked. */
function replyTo(body) {
  const content = body.messages?.[0]?.content;
  if (Array.isArray(content) && content.some((block) => block?.type === 'image')) {
    // A photo check: what the photos show, said plainly.
    return { stop_reason: 'end_turn', content: [text('Waveguide cover par jalne ka kaala nishaan dikh raha hai. Cover badal kar dekho.')] };
  }
  const first = String(content ?? '');
  const turns = (body.messages ?? []).length;
  // Nothing found for a fridge (or a smell): the standard line follows.
  if (/smell|fridge/i.test(first)) {
    return {
      stop_reason: 'end_turn',
      content: [
        { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'smell' } },
        { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [] },
        text('STATUS: NOT_FOUND\nIske liye koi bharosemand page nahi mila.'),
      ],
    };
  }
  if (turns > 1) {
    // A follow-up searches again: the app takes no answer without a page from the same turn.
    return {
      stop_reason: 'end_turn',
      content: [
        { type: 'server_tool_use', id: 'srvtoolu_2', name: 'web_search', input: { query: 'microwave waveguide burnt paint' } },
        { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_2', content: [page(WAVEGUIDE, 'Waveguide damage in a microwave oven')] },
        text('STATUS: FOUND\nToh waveguide ke aas-paas jala hua paint dekho.', [cite(WAVEGUIDE, 'Waveguide damage in a microwave oven')]),
      ],
    };
  }
  return {
    stop_reason: 'end_turn',
    content: [
      text('Dekhta hoon.'),
      { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'microwave sparking cause' } },
      {
        type: 'web_search_tool_result',
        tool_use_id: 'srvtoolu_1',
        content: [page('https://www.ifbappliances.com/support/sparking', 'IFB support: sparking inside the oven'), page(ARCING, 'Why a microwave arcs')],
      },
      text('STATUS: FOUND\nSparking aksar '),
      text('jali hui mica sheet se hoti hai.', [cite(ARCING, 'Why a microwave arcs')]),
      text(' Pehle andar jama khana saaf karo, phir **mica sheet** par jalne ka nishaan dekho.'),
    ],
  };
}

/** One message, written as the server-sent events the real API streams. */
function streamOf(message, model) {
  const events = [
    {
      type: 'message_start',
      message: { id: 'msg_e2e', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } },
    },
  ];
  message.content.forEach((block, index) => {
    if (block.type === 'text') {
      events.push({ type: 'content_block_start', index, content_block: { type: 'text', text: '', citations: block.citations ? [] : null } });
      for (const citation of block.citations ?? []) events.push({ type: 'content_block_delta', index, delta: { type: 'citations_delta', citation } });
      events.push({ type: 'content_block_delta', index, delta: { type: 'text_delta', text: block.text } });
    } else if (block.type === 'server_tool_use') {
      events.push({ type: 'content_block_start', index, content_block: { ...block, input: {} } });
      events.push({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(block.input) } });
    } else {
      events.push({ type: 'content_block_start', index, content_block: block });
    }
    events.push({ type: 'content_block_stop', index });
  });
  const searches = message.content.filter((block) => block.type === 'server_tool_use').length;
  events.push({
    type: 'message_delta',
    delta: { stop_reason: message.stop_reason, stop_sequence: null },
    usage: { output_tokens: 42, server_tool_use: { web_search_requests: searches, web_fetch_requests: 0 } },
  });
  events.push({ type: 'message_stop' });
  return events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('');
}

let seen = [];

const server = createServer((req, res) => {
  const path = (req.url ?? '').split('?')[0];
  if (req.method === 'GET' && path === '/__seen') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(seen));
    return;
  }
  if (req.method === 'POST' && path === '/__reset') {
    seen = [];
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok\n');
    return;
  }
  if (req.method !== 'POST' || path !== '/v1/messages') {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ type: 'error', error: { type: 'not_found_error', message: 'not found' } }));
    return;
  }
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    let body = {};
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      // Left empty: the reply below is then the plain first answer.
    }
    // The key itself is not kept: only whether one arrived.
    const credential = `${req.headers.authorization ?? ''} ${req.headers['x-api-key'] ?? ''}`.trim();
    seen.push({ hasKey: credential.length > 0, beta: String(req.headers['anthropic-beta'] ?? ''), body });
    if (body.stream !== true) {
      // A plain (not streamed) request gets the whole message at once, as the API does.
      res.writeHead(200, { 'content-type': 'application/json' });
      const message = replyTo(body);
      res.end(JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: String(body.model ?? ''), stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, ...message }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(streamOf(replyTo(body), String(body.model ?? '')));
  });
});

server.listen(PORT, '127.0.0.1', () => console.log(`Stand-in Anthropic API for tests on http://127.0.0.1:${PORT}`));

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
